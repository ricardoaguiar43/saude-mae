-- Fase 1.11: bucket privado de anexos (25 MB por arquivo), acessível só a membros ativos.
-- Caminho: {entidade_tipo}/{entidade_id}/{uuid}-{nome}. Leitura sempre por URL assinada.

insert into storage.buckets (id, name, public, file_size_limit)
values ('anexos', 'anexos', false, 26214400)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit;

create policy anexos_storage_select on storage.objects
  for select to authenticated
  using (bucket_id = 'anexos' and public.is_membro_ativo());

create policy anexos_storage_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'anexos' and public.is_membro_ativo());
