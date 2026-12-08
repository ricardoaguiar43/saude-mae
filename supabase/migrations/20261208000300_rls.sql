-- Fase 1.6: RLS em todas as tabelas. Não há policy de delete: a exclusão é lógica (excluido_em).

alter table public.membros enable row level security;
alter table public.medicos enable row level security;
alter table public.consultas enable row level security;
alter table public.exames enable row level security;
alter table public.prescricoes enable row level security;
alter table public.condicoes enable row level security;
alter table public.ocorrencias enable row level security;
alter table public.anexos enable row level security;
alter table public.mensagens_importadas enable row level security;
alter table public.historico_alteracoes enable row level security;
alter table public.lembretes_enviados enable row level security;

-- Membros: o admin gere; membros ativos leem (para mostrar autoria); cada um altera o próprio
-- recebe_lembretes (o trigger tg_membros_guarda impede mudar os demais campos).
create policy membros_select on public.membros
  for select to authenticated
  using (public.is_membro_ativo());

create policy membros_insert on public.membros
  for insert to authenticated
  with check (public.is_admin());

create policy membros_update on public.membros
  for update to authenticated
  using (public.is_admin() or (id = public.membro_atual() and public.is_membro_ativo()))
  with check (public.is_admin() or (id = public.membro_atual() and public.is_membro_ativo()));

-- Conteúdo: membros ativos leem, criam e editam.
do $$
declare
  t text;
begin
  foreach t in array array[
    'medicos', 'consultas', 'exames', 'prescricoes', 'condicoes', 'ocorrencias',
    'anexos', 'mensagens_importadas'
  ] loop
    execute format(
      'create policy %1$s_select on public.%1$I for select to authenticated
         using (public.is_membro_ativo())', t);
    execute format(
      'create policy %1$s_insert on public.%1$I for insert to authenticated
         with check (public.is_membro_ativo())', t);
    execute format(
      'create policy %1$s_update on public.%1$I for update to authenticated
         using (public.is_membro_ativo()) with check (public.is_membro_ativo())', t);
  end loop;
end;
$$;

-- Histórico: só leitura (gravado pelo trigger security definer).
create policy historico_select on public.historico_alteracoes
  for select to authenticated
  using (public.is_membro_ativo());

-- lembretes_enviados: sem policies; só o service role (que ignora RLS) acessa.
