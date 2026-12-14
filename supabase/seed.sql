-- Seed do Supabase local PRINCIPAL: só os usuários de teste, para entrar no app local por senha.
-- Nenhum paciente, médico ou consulta fictícia: este banco guarda a cópia dos dados reais (carga dos lotes).
-- O seed fictício completo, usado pelos testes, fica em supabase/seed-testes.sql (banco de testes).

-- Senha de todos os usuários de teste: senha-teste-123 (usada só pelo login por senha local dos testes).

-- Usuários do Auth -------------------------------------------------------------------
do $$
declare
  u record;
begin
  for u in
    select * from (values
      ('00000000-0000-4000-8000-00000000a001'::uuid, 'admin@exemplo.test'),
      ('00000000-0000-4000-8000-00000000a002'::uuid, 'editor@exemplo.test'),
      ('00000000-0000-4000-8000-00000000a003'::uuid, 'intruso@exemplo.test'),
      ('00000000-0000-4000-8000-00000000a004'::uuid, 'inativo@exemplo.test')
    ) as t(id, email)
  loop
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, email_change, email_change_token_new, recovery_token
    ) values (
      '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
      extensions.crypt('senha-teste-123', extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''
    );
    insert into auth.identities (
      id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
    ) values (
      gen_random_uuid(), u.id, u.id::text,
      jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
      'email', now(), now(), now()
    );
  end loop;
end;
$$;

-- Membros (o intruso não é convidado; user_id fica nulo até o primeiro login) ------------
insert into public.membros (id, email, nome, papel, ativo, recebe_lembretes) values
  ('00000000-0000-4000-8000-0000000000b1', 'admin@exemplo.test', 'Ana (admin)', 'admin', true, false),
  ('00000000-0000-4000-8000-0000000000b2', 'editor@exemplo.test', 'Beto (editor)', 'editor', true, false),
  ('00000000-0000-4000-8000-0000000000b4', 'inativo@exemplo.test', 'Caio (desativado)', 'editor', false, true);

