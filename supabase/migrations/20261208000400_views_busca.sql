-- Fase 1.8 e 1.9: views e busca em texto (portuguese + unaccent).

-- Colunas de busca --------------------------------------------------------------

alter table public.medicos add column busca tsvector generated always as (
  to_tsvector('portuguese', public.f_unaccent(
    coalesce(nome, '') || ' ' || coalesce(especialidade, '') || ' ' || coalesce(local, '') || ' ' ||
    coalesce(observacoes, '')))
) stored;

alter table public.consultas add column busca tsvector generated always as (
  to_tsvector('portuguese', public.f_unaccent(
    coalesce(motivo, '') || ' ' || coalesce(resumo, '') || ' ' || coalesce(condutas, '') || ' ' ||
    coalesce(local, '')))
) stored;

alter table public.exames add column busca tsvector generated always as (
  to_tsvector('portuguese', public.f_unaccent(
    coalesce(nome, '') || ' ' || coalesce(categoria, '') || ' ' || coalesce(laboratorio_local, '') || ' ' ||
    coalesce(resultado_resumo, '')))
) stored;

alter table public.prescricoes add column busca tsvector generated always as (
  to_tsvector('portuguese', public.f_unaccent(
    coalesce(medicamento, '') || ' ' || coalesce(principio_ativo, '') || ' ' || coalesce(dose, '') || ' ' ||
    coalesce(posologia, '') || ' ' || coalesce(motivo, '') || ' ' || coalesce(observacoes, '')))
) stored;

alter table public.condicoes add column busca tsvector generated always as (
  to_tsvector('portuguese', public.f_unaccent(
    coalesce(nome, '') || ' ' || coalesce(observacoes, '')))
) stored;

alter table public.ocorrencias add column busca tsvector generated always as (
  to_tsvector('portuguese', public.f_unaccent(coalesce(descricao, '')))
) stored;

alter table public.anexos add column busca tsvector generated always as (
  to_tsvector('portuguese', public.f_unaccent(
    coalesce(nome_arquivo, '') || ' ' || coalesce(texto_extraido, '')))
) stored;

alter table public.mensagens_importadas add column busca tsvector generated always as (
  to_tsvector('portuguese', public.f_unaccent(
    coalesce(autor, '') || ' ' || coalesce(texto, '')))
) stored;

create index medicos_busca_idx on public.medicos using gin (busca);
create index consultas_busca_idx on public.consultas using gin (busca);
create index exames_busca_idx on public.exames using gin (busca);
create index prescricoes_busca_idx on public.prescricoes using gin (busca);
create index condicoes_busca_idx on public.condicoes using gin (busca);
create index ocorrencias_busca_idx on public.ocorrencias using gin (busca);
create index anexos_busca_idx on public.anexos using gin (busca);
create index mensagens_importadas_busca_idx on public.mensagens_importadas using gin (busca);

-- Views -------------------------------------------------------------------------

-- Linha do tempo: uma linha por registro (sem os excluídos). Datas sem hora ficam à meia-noite de São Paulo.
create or replace view public.linha_do_tempo
with (security_invoker = true) as
  select
    'consulta'::text as tipo,
    c.id,
    c.data_hora as data,
    false as dia_inteiro,
    c.data_aproximada,
    'Consulta' || coalesce(' — ' || m.nome, '') as titulo,
    coalesce(c.motivo, c.resumo) as resumo,
    c.status::text as status,
    c.criado_em
  from public.consultas c
  left join public.medicos m on m.id = c.medico_id
  where c.excluido_em is null
union all
  select
    'exame', e.id,
    e.data::timestamp at time zone 'America/Sao_Paulo',
    true, e.data_aproximada,
    e.nome,
    e.resultado_resumo,
    e.status::text,
    e.criado_em
  from public.exames e
  where e.excluido_em is null
union all
  select
    'prescricao', p.id,
    coalesce(p.inicio::timestamp at time zone 'America/Sao_Paulo', p.criado_em),
    true, p.data_aproximada,
    p.medicamento || coalesce(' ' || p.dose, ''),
    coalesce(p.posologia, p.motivo),
    case when p.fim is null then 'em_uso' else 'encerrada' end,
    p.criado_em
  from public.prescricoes p
  where p.excluido_em is null
union all
  select
    'condicao', co.id,
    coalesce(co.desde::timestamp at time zone 'America/Sao_Paulo', co.criado_em),
    true, false,
    co.nome,
    co.observacoes,
    co.status::text,
    co.criado_em
  from public.condicoes co
  where co.excluido_em is null
union all
  select
    'ocorrencia', o.id,
    o.data::timestamp at time zone 'America/Sao_Paulo',
    true, o.data_aproximada,
    case o.tipo
      when 'internacao' then 'Internação'
      when 'queda' then 'Queda'
      when 'sintoma' then 'Sintoma'
      when 'pronto_socorro' then 'Pronto-socorro'
      else 'Ocorrência'
    end,
    o.descricao,
    o.tipo::text,
    o.criado_em
  from public.ocorrencias o
  where o.excluido_em is null;

-- Prescrições em uso: fim nulo e não excluídas.
create or replace view public.prescricoes_em_uso
with (security_invoker = true) as
  select
    p.id, p.medicamento, p.principio_ativo, p.dose, p.posologia, p.inicio, p.data_aproximada,
    p.medico_id, m.nome as medico_nome, p.consulta_id, p.motivo, p.substitui_id, p.observacoes,
    p.criado_em, p.atualizado_em
  from public.prescricoes p
  left join public.medicos m on m.id = p.medico_id
  where p.fim is null and p.excluido_em is null;

-- Busca unificada -----------------------------------------------------------------
-- Devolve um item por registro encontrado. Um acerto num anexo (ou numa mensagem vinculada)
-- aponta para a entidade-mãe; mensagens sem vínculo aparecem como tipo 'mensagem'.

create or replace function public.tipo_da_tabela(tabela text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case tabela
    when 'medicos' then 'medico'
    when 'consultas' then 'consulta'
    when 'exames' then 'exame'
    when 'prescricoes' then 'prescricao'
    when 'condicoes' then 'condicao'
    when 'ocorrencias' then 'ocorrencia'
  end
$$;

create or replace function public.buscar(
  termo text,
  tipos text[] default null,
  de date default null,
  ate date default null
)
returns table (
  tipo text,
  id uuid,
  data timestamptz,
  titulo text,
  resumo text,
  trecho text,
  via text,
  relevancia real
)
language sql
stable
security invoker
set search_path = ''
as $$
  with q as (
    select websearch_to_tsquery('portuguese', public.f_unaccent(coalesce(termo, ''))) as q
  ),
  acertos as (
    select 'consulta'::text as tipo, c.id, ts_rank(c.busca, q.q) as rel, 'registro'::text as via, null::text as trecho
      from public.consultas c, q where c.busca @@ q.q
    union all
    select 'exame', e.id, ts_rank(e.busca, q.q), 'registro', null
      from public.exames e, q where e.busca @@ q.q
    union all
    select 'prescricao', p.id, ts_rank(p.busca, q.q), 'registro', null
      from public.prescricoes p, q where p.busca @@ q.q
    union all
    select 'condicao', co.id, ts_rank(co.busca, q.q), 'registro', null
      from public.condicoes co, q where co.busca @@ q.q
    union all
    select 'ocorrencia', o.id, ts_rank(o.busca, q.q), 'registro', null
      from public.ocorrencias o, q where o.busca @@ q.q
    union all
    select 'medico', m.id, ts_rank(m.busca, q.q), 'registro', null
      from public.medicos m, q where m.busca @@ q.q and m.excluido_em is null
    union all
    select public.tipo_da_tabela(a.entidade_tipo), a.entidade_id, ts_rank(a.busca, q.q), 'anexo',
           ts_headline('portuguese', coalesce(a.texto_extraido, a.nome_arquivo), q.q,
                       'MaxWords=25, MinWords=10, StartSel=«, StopSel=»')
      from public.anexos a, q where a.busca @@ q.q and a.excluido_em is null
    union all
    select coalesce(public.tipo_da_tabela(mi.entidade_tipo), 'mensagem'),
           coalesce(mi.entidade_id, mi.id),
           ts_rank(mi.busca, q.q), 'mensagem',
           ts_headline('portuguese', coalesce(mi.texto, ''), q.q,
                       'MaxWords=25, MinWords=10, StartSel=«, StopSel=»')
      from public.mensagens_importadas mi, q where mi.busca @@ q.q and mi.excluido_em is null
  ),
  melhor as (
    select distinct on (a.tipo, a.id) a.tipo, a.id, a.rel, a.via, a.trecho
    from acertos a
    order by a.tipo, a.id, a.rel desc
  ),
  itens as (
    select l.tipo, l.id, l.data, l.titulo, l.resumo from public.linha_do_tempo l
    union all
    select 'medico', m.id, null::timestamptz, m.nome, m.especialidade
      from public.medicos m where m.excluido_em is null
    union all
    select 'mensagem', mi.id, mi.data_hora, 'Mensagem' || coalesce(' de ' || mi.autor, ''), mi.texto
      from public.mensagens_importadas mi where mi.excluido_em is null and mi.entidade_id is null
  )
  select i.tipo, i.id, i.data, i.titulo, i.resumo, b.trecho, b.via, b.rel
  from melhor b
  join itens i on i.tipo = b.tipo and i.id = b.id
  where (tipos is null or cardinality(tipos) = 0 or i.tipo = any (tipos))
    and (de is null or i.data >= (de::timestamp at time zone 'America/Sao_Paulo'))
    and (ate is null or i.data < ((ate + 1)::timestamp at time zone 'America/Sao_Paulo'))
  order by b.rel desc, i.data desc nulls last
  limit 200
$$;

revoke execute on function public.buscar(text, text[], date, date) from public, anon;
grant execute on function public.buscar(text, text[], date, date) to authenticated, service_role;
