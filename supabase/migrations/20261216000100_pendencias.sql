-- Pendências: o que a família ainda precisa resolver (com um médico ou não).

create type public.status_pendencia as enum ('aberta', 'resolvida');

create table public.pendencias (
  id uuid primary key default gen_random_uuid(),
  titulo text not null check (btrim(titulo) <> ''),
  detalhes text,
  prazo date,
  status public.status_pendencia not null default 'aberta',
  resolvida_em date,
  medico_id uuid references public.medicos (id),
  consulta_id uuid references public.consultas (id),
  criado_em timestamptz not null default now(),
  criado_por uuid references public.membros (id),
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid references public.membros (id),
  origem public.origem_registro not null default 'app',
  origem_ref text,
  excluido_em timestamptz
);

create unique index pendencias_origem_ref_uq on public.pendencias (origem_ref) where origem_ref is not null;
create index pendencias_abertas_idx on public.pendencias (prazo) where status = 'aberta' and excluido_em is null;
create index pendencias_medico_idx on public.pendencias (medico_id);
create index pendencias_consulta_idx on public.pendencias (consulta_id);

-- resolvida_em acompanha a situação: a data de São Paulo ao resolver, vazia ao reabrir.
create or replace function public.tg_pendencias_resolucao()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'resolvida' then
    new.resolvida_em := coalesce(new.resolvida_em, (now() at time zone 'America/Sao_Paulo')::date);
  else
    new.resolvida_em := null;
  end if;
  return new;
end;
$$;

create trigger tg_pendencias_resolucao before insert or update on public.pendencias
  for each row execute function public.tg_pendencias_resolucao();
create trigger tg_pendencias_autoria before insert or update on public.pendencias
  for each row execute function public.tg_autoria();
create trigger tg_pendencias_auditoria after update or delete on public.pendencias
  for each row execute function public.tg_auditoria();

alter table public.pendencias enable row level security;

create policy pendencias_select on public.pendencias for select to authenticated
  using (public.is_membro_ativo());
create policy pendencias_insert on public.pendencias for insert to authenticated
  with check (public.is_membro_ativo());
create policy pendencias_update on public.pendencias for update to authenticated
  using (public.is_membro_ativo()) with check (public.is_membro_ativo());

-- Pendências aceitam anexos e entram no lembrete diário.
alter table public.anexos drop constraint anexos_entidade_tipo_check;
alter table public.anexos add constraint anexos_entidade_tipo_check
  check (entidade_tipo in ('medicos', 'consultas', 'exames', 'prescricoes', 'condicoes', 'ocorrencias', 'pendencias'));

alter table public.lembretes_enviados drop constraint lembretes_enviados_entidade_tipo_check;
alter table public.lembretes_enviados add constraint lembretes_enviados_entidade_tipo_check
  check (entidade_tipo in ('consultas', 'exames', 'pendencias'));

comment on table public.pendencias is 'O que a família ainda precisa resolver: perguntas a um médico, consultas a marcar, coisas a fazer ou enviar.';
comment on column public.pendencias.id is 'Identificador único do registro.';
comment on column public.pendencias.titulo is 'O que há a resolver, em uma linha.';
comment on column public.pendencias.detalhes is 'Contexto e informações para resolver.';
comment on column public.pendencias.prazo is 'Até quando resolver (opcional).';
comment on column public.pendencias.status is 'aberta ou resolvida.';
comment on column public.pendencias.resolvida_em is 'Quando foi resolvida; preenchida automaticamente.';
comment on column public.pendencias.medico_id is 'Médico com quem tratar (medicos.id), se for o caso.';
comment on column public.pendencias.consulta_id is 'Consulta em que a pendência surgiu (consultas.id), se for o caso.';
comment on column public.pendencias.criado_em is 'Quando o registro foi criado.';
comment on column public.pendencias.criado_por is 'Membro da família que criou o registro (membros.id); nulo quando veio de um script.';
comment on column public.pendencias.atualizado_em is 'Quando o registro foi alterado pela última vez.';
comment on column public.pendencias.atualizado_por is 'Membro que fez a última alteração (membros.id).';
comment on column public.pendencias.origem is 'De onde veio o registro: app ou importacao.';
comment on column public.pendencias.origem_ref is 'Identificador da fonte; único quando presente. Impede criar a mesma pendência duas vezes.';
comment on column public.pendencias.excluido_em is 'Exclusão lógica: quando preenchido, o registro não aparece nas telas. Filtre por excluido_em is null.';
comment on column public.membros.recebe_lembretes is 'Se verdadeiro, recebe e-mail na véspera de consultas, exames e prazos de pendências.';
