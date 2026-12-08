-- Fase 1.1 a 1.3: extensões, tipos e tabelas.

create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- unaccent() não é imutável; este wrapper fixa o dicionário para poder ser usado em colunas geradas.
create or replace function public.f_unaccent(texto text)
returns text
language sql
immutable
parallel safe
strict
set search_path = ''
as $$
  select extensions.unaccent('extensions.unaccent'::regdictionary, texto)
$$;

-- Tipos -----------------------------------------------------------------------

create type public.papel_membro as enum ('admin', 'editor');
create type public.status_consulta as enum ('agendada', 'realizada', 'cancelada');
create type public.status_exame as enum ('agendado', 'realizado', 'cancelado');
create type public.modalidade_consulta as enum ('presencial', 'tele');
create type public.tipo_condicao as enum ('diagnostico', 'alergia');
create type public.status_condicao as enum ('ativa', 'resolvida');
create type public.tipo_ocorrencia as enum ('internacao', 'queda', 'sintoma', 'pronto_socorro', 'outro');
create type public.origem_registro as enum ('app', 'importacao');

-- Membros ---------------------------------------------------------------------

create table public.membros (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users (id) on delete set null,
  email text not null unique check (email = lower(email)),
  nome text,
  papel public.papel_membro not null default 'editor',
  ativo boolean not null default true,
  recebe_lembretes boolean not null default false,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- Tabelas de conteúdo ------------------------------------------------------------
-- Colunas comuns: id, criado_em, criado_por, atualizado_em, atualizado_por, origem, origem_ref, excluido_em.

create table public.medicos (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (btrim(nome) <> ''),
  especialidade text,
  crm text,
  telefone text,
  email text,
  local text,
  observacoes text,
  criado_em timestamptz not null default now(),
  criado_por uuid references public.membros (id),
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid references public.membros (id),
  origem public.origem_registro not null default 'app',
  origem_ref text,
  excluido_em timestamptz
);

create table public.consultas (
  id uuid primary key default gen_random_uuid(),
  data_hora timestamptz not null,
  data_aproximada boolean not null default false,
  medico_id uuid references public.medicos (id),
  local text,
  modalidade public.modalidade_consulta not null default 'presencial',
  motivo text,
  resumo text,
  condutas text,
  retorno_previsto date,
  status public.status_consulta not null default 'realizada',
  criado_em timestamptz not null default now(),
  criado_por uuid references public.membros (id),
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid references public.membros (id),
  origem public.origem_registro not null default 'app',
  origem_ref text,
  excluido_em timestamptz
);

create table public.exames (
  id uuid primary key default gen_random_uuid(),
  data date not null,
  data_aproximada boolean not null default false,
  categoria text not null default 'outro'
    check (categoria in ('sangue', 'urina', 'imagem', 'cardiologico', 'outro')),
  nome text not null check (btrim(nome) <> ''),
  medico_solicitante_id uuid references public.medicos (id),
  consulta_id uuid references public.consultas (id),
  laboratorio_local text,
  resultado_resumo text,
  status public.status_exame not null default 'realizado',
  criado_em timestamptz not null default now(),
  criado_por uuid references public.membros (id),
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid references public.membros (id),
  origem public.origem_registro not null default 'app',
  origem_ref text,
  excluido_em timestamptz
);

create table public.prescricoes (
  id uuid primary key default gen_random_uuid(),
  medicamento text not null check (btrim(medicamento) <> ''),
  principio_ativo text,
  dose text,
  posologia text,
  inicio date,
  fim date,
  data_aproximada boolean not null default false,
  medico_id uuid references public.medicos (id),
  consulta_id uuid references public.consultas (id),
  motivo text,
  substitui_id uuid references public.prescricoes (id),
  observacoes text,
  criado_em timestamptz not null default now(),
  criado_por uuid references public.membros (id),
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid references public.membros (id),
  origem public.origem_registro not null default 'app',
  origem_ref text,
  excluido_em timestamptz,
  check (fim is null or inicio is null or fim >= inicio),
  check (substitui_id is null or substitui_id <> id)
);

create table public.condicoes (
  id uuid primary key default gen_random_uuid(),
  tipo public.tipo_condicao not null default 'diagnostico',
  nome text not null check (btrim(nome) <> ''),
  desde date,
  status public.status_condicao not null default 'ativa',
  medico_id uuid references public.medicos (id),
  observacoes text,
  criado_em timestamptz not null default now(),
  criado_por uuid references public.membros (id),
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid references public.membros (id),
  origem public.origem_registro not null default 'app',
  origem_ref text,
  excluido_em timestamptz
);

create table public.ocorrencias (
  id uuid primary key default gen_random_uuid(),
  data date not null,
  data_aproximada boolean not null default false,
  tipo public.tipo_ocorrencia not null default 'outro',
  descricao text not null check (btrim(descricao) <> ''),
  criado_em timestamptz not null default now(),
  criado_por uuid references public.membros (id),
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid references public.membros (id),
  origem public.origem_registro not null default 'app',
  origem_ref text,
  excluido_em timestamptz
);

create table public.anexos (
  id uuid primary key default gen_random_uuid(),
  entidade_tipo text not null
    check (entidade_tipo in ('medicos', 'consultas', 'exames', 'prescricoes', 'condicoes', 'ocorrencias')),
  entidade_id uuid not null,
  storage_path text not null unique,
  mime text,
  nome_arquivo text not null,
  data_documento date,
  texto_extraido text,
  criado_em timestamptz not null default now(),
  criado_por uuid references public.membros (id),
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid references public.membros (id),
  origem public.origem_registro not null default 'app',
  origem_ref text,
  excluido_em timestamptz
);
create index anexos_entidade_idx on public.anexos (entidade_tipo, entidade_id);

create table public.mensagens_importadas (
  id uuid primary key default gen_random_uuid(),
  data_hora timestamptz not null,
  autor text,
  texto text,
  midia_ref text,
  entidade_tipo text
    check (entidade_tipo is null or entidade_tipo in ('medicos', 'consultas', 'exames', 'prescricoes', 'condicoes', 'ocorrencias')),
  entidade_id uuid,
  criado_em timestamptz not null default now(),
  criado_por uuid references public.membros (id),
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid references public.membros (id),
  origem public.origem_registro not null default 'importacao',
  origem_ref text,
  excluido_em timestamptz,
  check ((entidade_tipo is null) = (entidade_id is null))
);

-- origem_ref é único quando presente (carga idempotente da importação).
create unique index medicos_origem_ref_uq on public.medicos (origem_ref) where origem_ref is not null;
create unique index consultas_origem_ref_uq on public.consultas (origem_ref) where origem_ref is not null;
create unique index exames_origem_ref_uq on public.exames (origem_ref) where origem_ref is not null;
create unique index prescricoes_origem_ref_uq on public.prescricoes (origem_ref) where origem_ref is not null;
create unique index condicoes_origem_ref_uq on public.condicoes (origem_ref) where origem_ref is not null;
create unique index ocorrencias_origem_ref_uq on public.ocorrencias (origem_ref) where origem_ref is not null;
create unique index anexos_origem_ref_uq on public.anexos (origem_ref) where origem_ref is not null;
create unique index mensagens_importadas_origem_ref_uq on public.mensagens_importadas (origem_ref) where origem_ref is not null;

-- Índices de consulta frequentes.
create index consultas_data_hora_idx on public.consultas (data_hora desc);
create index consultas_medico_idx on public.consultas (medico_id);
create index exames_categoria_data_idx on public.exames (categoria, data desc);
create index exames_medico_idx on public.exames (medico_solicitante_id);
create index prescricoes_medico_idx on public.prescricoes (medico_id);
create index prescricoes_substitui_idx on public.prescricoes (substitui_id);
create index prescricoes_em_uso_idx on public.prescricoes (medicamento) where fim is null and excluido_em is null;
create index ocorrencias_data_idx on public.ocorrencias (data desc);
create index medicos_nome_trgm_idx on public.medicos using gin (nome extensions.gin_trgm_ops);

-- Auditoria e lembretes --------------------------------------------------------

create table public.historico_alteracoes (
  id bigint generated always as identity primary key,
  tabela text not null,
  registro_id uuid not null,
  operacao text not null check (operacao in ('UPDATE', 'DELETE')),
  antes jsonb not null,
  depois jsonb,
  por uuid references public.membros (id),
  em timestamptz not null default now()
);
create index historico_registro_idx on public.historico_alteracoes (tabela, registro_id, em desc);

create table public.lembretes_enviados (
  id uuid primary key default gen_random_uuid(),
  entidade_tipo text not null check (entidade_tipo in ('consultas', 'exames')),
  entidade_id uuid not null,
  membro_id uuid not null references public.membros (id),
  tentado_em timestamptz not null default now(),
  enviado_em timestamptz,
  erro text
);
-- Um envio bem-sucedido por evento e membro; falhas (enviado_em nulo) não bloqueiam nova tentativa.
create unique index lembretes_enviados_uq
  on public.lembretes_enviados (entidade_tipo, entidade_id, membro_id)
  where enviado_em is not null;
