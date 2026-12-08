-- Fase 1.4, 1.5 e 1.7: funções de acesso, triggers de autoria/auditoria e alterar_dose.

-- Acesso ----------------------------------------------------------------------

-- Membro ligado ao usuário logado: pelo user_id e, na falta dele (primeiro acesso), pelo e-mail do JWT.
create or replace function public.membro_atual()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.id
  from public.membros m
  where m.user_id = auth.uid()
     or (m.user_id is null and m.email = lower(auth.jwt() ->> 'email'))
  order by (m.user_id = auth.uid()) desc nulls last
  limit 1
$$;

create or replace function public.is_membro_ativo()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.membros m
    where m.id = public.membro_atual() and m.ativo
  )
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.membros m
    where m.id = public.membro_atual() and m.ativo and m.papel = 'admin'
  )
$$;

revoke execute on function public.membro_atual() from public, anon;
revoke execute on function public.is_membro_ativo() from public, anon;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.membro_atual() to authenticated, service_role;
grant execute on function public.is_membro_ativo() to authenticated, service_role;
grant execute on function public.is_admin() to authenticated, service_role;

-- Autoria (before insert/update) -------------------------------------------------

create or replace function public.tg_autoria()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_membro uuid := public.membro_atual();
  v_usuario boolean := auth.uid() is not null;
begin
  if tg_op = 'INSERT' then
    new.criado_em := now();
    -- Usuário do app: autoria sempre do membro logado. Service role (importação) pode informar.
    if v_usuario then
      new.criado_por := v_membro;
    end if;
    new.atualizado_em := new.criado_em;
    new.atualizado_por := new.criado_por;
    return new;
  end if;

  -- UPDATE
  new.id := old.id;
  new.criado_em := old.criado_em;
  new.criado_por := old.criado_por;
  new.atualizado_em := now();
  if v_usuario then
    new.atualizado_por := v_membro;
  end if;

  -- Restaurar um registro excluído é só para o admin.
  if old.excluido_em is not null and new.excluido_em is null
     and v_usuario and not public.is_admin() then
    raise exception 'Somente o administrador pode restaurar registros excluídos.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

-- Auditoria (after update/delete) ------------------------------------------------

create or replace function public.tg_auditoria()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_antes jsonb := to_jsonb(old) - 'busca';
  v_depois jsonb;
begin
  if tg_op = 'UPDATE' then
    v_depois := to_jsonb(new) - 'busca';
    if v_depois = v_antes then
      return null;
    end if;
  end if;

  insert into public.historico_alteracoes (tabela, registro_id, operacao, antes, depois, por)
  values (tg_table_name, old.id, tg_op, v_antes, v_depois, public.membro_atual());

  return null;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array[
    'medicos', 'consultas', 'exames', 'prescricoes', 'condicoes', 'ocorrencias',
    'anexos', 'mensagens_importadas'
  ] loop
    execute format(
      'create trigger tg_%1$s_autoria before insert or update on public.%1$I
         for each row execute function public.tg_autoria()', t);
    execute format(
      'create trigger tg_%1$s_auditoria after update or delete on public.%1$I
         for each row execute function public.tg_auditoria()', t);
  end loop;
end;
$$;

-- Membros: só o admin muda papel, ativo, e-mail e vínculo; cada membro muda só o próprio recebe_lembretes.

create or replace function public.tg_membros_guarda()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.atualizado_em := now();
  if auth.uid() is not null and not public.is_admin() then
    if (new.id, new.user_id, new.email, new.nome, new.papel, new.ativo, new.criado_em)
       is distinct from
       (old.id, old.user_id, old.email, old.nome, old.papel, old.ativo, old.criado_em) then
      raise exception 'Somente o administrador pode alterar esses dados do membro.'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create trigger tg_membros_guarda before update on public.membros
  for each row execute function public.tg_membros_guarda();

-- Alterar dose ------------------------------------------------------------------
-- Encerra a prescrição anterior (fim = data) e cria a nova com substitui_id, numa transação só.

create or replace function public.alterar_dose(
  prescricao_id uuid,
  nova_dose text,
  posologia text,
  data date,
  consulta_id uuid,
  medico_id uuid,
  motivo text
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_ant public.prescricoes%rowtype;
  v_nova uuid;
begin
  if not public.is_membro_ativo() and auth.uid() is not null then
    raise exception 'Acesso negado.' using errcode = '42501';
  end if;
  if nova_dose is null or btrim(nova_dose) = '' then
    raise exception 'Informe a nova dose.' using errcode = '22023';
  end if;
  if data is null then
    raise exception 'Informe a data da mudança.' using errcode = '22023';
  end if;

  select * into v_ant
  from public.prescricoes p
  where p.id = alterar_dose.prescricao_id
  for update;

  if not found or v_ant.excluido_em is not null then
    raise exception 'Prescrição não encontrada.' using errcode = 'P0002';
  end if;
  if v_ant.fim is not null then
    raise exception 'Esta prescrição já foi encerrada.' using errcode = '22023';
  end if;
  if v_ant.inicio is not null and alterar_dose.data < v_ant.inicio then
    raise exception 'A data da mudança é anterior ao início da prescrição.' using errcode = '22023';
  end if;

  update public.prescricoes p
     set fim = alterar_dose.data
   where p.id = v_ant.id;

  insert into public.prescricoes (
    medicamento, principio_ativo, dose, posologia, inicio,
    medico_id, consulta_id, motivo, substitui_id
  ) values (
    v_ant.medicamento, v_ant.principio_ativo, btrim(alterar_dose.nova_dose),
    coalesce(nullif(btrim(alterar_dose.posologia), ''), v_ant.posologia),
    alterar_dose.data,
    alterar_dose.medico_id, alterar_dose.consulta_id,
    nullif(btrim(alterar_dose.motivo), ''), v_ant.id
  )
  returning id into v_nova;

  return v_nova;
end;
$$;

revoke execute on function public.alterar_dose(uuid, text, text, date, uuid, uuid, text) from public, anon;
grant execute on function public.alterar_dose(uuid, text, text, date, uuid, uuid, text) to authenticated, service_role;
