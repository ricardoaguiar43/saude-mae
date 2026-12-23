-- Ocorrências: tipo "vacina", também na linha do tempo.
-- A view compara o tipo como texto: o valor novo do enum não pode ser usado na transação que o cria.

alter type public.tipo_ocorrencia add value 'vacina' before 'outro';

comment on column public.ocorrencias.tipo is 'internacao, queda, sintoma, pronto_socorro, vacina ou outro.';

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
    true, co.data_aproximada,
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
    case o.tipo::text
      when 'vacina' then 'Vacina'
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
