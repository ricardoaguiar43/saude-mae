-- Desempenho das policies de RLS (achado na carga do acervo, fase 8).
-- Com "using (public.is_membro_ativo())" o Postgres avalia a função uma vez por linha; com 31 mil
-- mensagens importadas, buscar() passou de 27 ms (sem RLS) para 8,8 s e estourava o statement_timeout.
-- "(select public.is_membro_ativo())" vira um InitPlan, avaliado uma vez por consulta.
-- As regras de acesso são as mesmas da migração 20261208000300_rls.sql.

alter policy membros_select on public.membros
  using ((select public.is_membro_ativo()));

do $$
declare
  t text;
begin
  foreach t in array array[
    'medicos', 'consultas', 'exames', 'prescricoes', 'condicoes', 'ocorrencias',
    'anexos', 'mensagens_importadas'
  ] loop
    execute format(
      'alter policy %1$s_select on public.%1$I using ((select public.is_membro_ativo()))', t);
    execute format(
      'alter policy %1$s_insert on public.%1$I with check ((select public.is_membro_ativo()))', t);
    execute format(
      'alter policy %1$s_update on public.%1$I
         using ((select public.is_membro_ativo())) with check ((select public.is_membro_ativo()))', t);
  end loop;
end;
$$;

alter policy historico_select on public.historico_alteracoes
  using ((select public.is_membro_ativo()));
