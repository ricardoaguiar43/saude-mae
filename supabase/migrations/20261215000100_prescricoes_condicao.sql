-- Remédios condicionais: a condição para tomar (SOS, "em caso de dor"...) ganha coluna própria.
-- Nulo = uso contínuo. O "Condicional" do formulário é só interface.

alter table public.prescricoes add column condicao text;

comment on column public.prescricoes.condicao is
  'Condição para tomar (ex.: em caso de dor importante; se necessário, SOS). Nulo = uso contínuo.';

-- Busca: a condição sai de "Como tomar" e continua achável.
drop index public.prescricoes_busca_idx;
alter table public.prescricoes drop column busca;
alter table public.prescricoes add column busca tsvector generated always as (
  to_tsvector('portuguese', public.f_unaccent(
    coalesce(medicamento, '') || ' ' || coalesce(principio_ativo, '') || ' ' || coalesce(dose, '') || ' ' ||
    coalesce(posologia, '') || ' ' || coalesce(condicao, '') || ' ' || coalesce(motivo, '') || ' ' ||
    coalesce(observacoes, '')))
) stored;
create index prescricoes_busca_idx on public.prescricoes using gin (busca);

-- Prescrições em uso, agora com a condição (coluna nova no fim).
create or replace view public.prescricoes_em_uso
with (security_invoker = true) as
  select
    p.id, p.medicamento, p.principio_ativo, p.dose, p.posologia, p.inicio, p.data_aproximada,
    p.medico_id, m.nome as medico_nome, p.consulta_id, p.motivo, p.substitui_id, p.observacoes,
    p.criado_em, p.atualizado_em, p.condicao
  from public.prescricoes p
  left join public.medicos m on m.id = p.medico_id
  where p.fim is null and p.excluido_em is null;

-- Alterar dose: a nova prescrição herda a condição da anterior.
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
    medicamento, principio_ativo, dose, posologia, condicao, inicio,
    medico_id, consulta_id, motivo, substitui_id
  ) values (
    v_ant.medicamento, v_ant.principio_ativo, btrim(alterar_dose.nova_dose),
    coalesce(nullif(btrim(alterar_dose.posologia), ''), v_ant.posologia),
    v_ant.condicao,
    alterar_dose.data,
    alterar_dose.medico_id, alterar_dose.consulta_id,
    nullif(btrim(alterar_dose.motivo), ''), v_ant.id
  )
  returning id into v_nova;

  return v_nova;
end;
$$;
