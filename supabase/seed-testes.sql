-- Seed fictício completo do banco de TESTES (supabase-testes/, gerado por scripts/banco-testes.mjs). Pessoas e e-mails fictícios.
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
  ('00000000-0000-4000-8000-0000000000b1', 'admin@exemplo.test', 'Ana (admin)', 'admin', true, true),
  ('00000000-0000-4000-8000-0000000000b2', 'editor@exemplo.test', 'Beto (editor)', 'editor', true, false),
  ('00000000-0000-4000-8000-0000000000b4', 'inativo@exemplo.test', 'Caio (desativado)', 'editor', false, true);

-- Médicos ---------------------------------------------------------------------------
insert into public.medicos (id, nome, especialidade, crm, local) values
  ('00000000-0000-4000-8000-0000000000c1', 'Dra. Helena Prado', 'Cardiologia', 'CRM-SP 100001', 'Clínica Coração'),
  ('00000000-0000-4000-8000-0000000000c2', 'Dr. Marcos Lima', 'Geriatria', 'CRM-SP 100002', E'Consultório Vila Nova\nUnidade Jardim Fictício'),
  ('00000000-0000-4000-8000-0000000000c3', 'Dra. Sofia Reis', 'Endocrinologia', null, 'Hospital Central');

-- Consultas -------------------------------------------------------------------------
insert into public.consultas (id, data_hora, medico_id, local, modalidade, motivo, resumo, condutas, status) values
  ('00000000-0000-4000-8000-0000000000d1', ((current_date - 120) + time '10:00') at time zone 'America/Sao_Paulo', '00000000-0000-4000-8000-0000000000c1',
   'Clínica Coração', 'presencial', 'Pressão alta', 'Pressão 150/95. Ajustar medicação.',
   'Iniciar losartana 50 mg; pedir hemograma e perfil lipídico.', 'realizada'),
  ('00000000-0000-4000-8000-0000000000d2', ((current_date - 30) + time '14:30') at time zone 'America/Sao_Paulo', '00000000-0000-4000-8000-0000000000c1',
   'Clínica Coração', 'presencial', 'Retorno da pressão', 'Pressão ainda elevada (145/90).',
   'Aumentar losartana para 100 mg.', 'realizada'),
  ('00000000-0000-4000-8000-0000000000d3', ((current_date - 10) + time '09:00') at time zone 'America/Sao_Paulo', '00000000-0000-4000-8000-0000000000c2',
   null, 'tele', 'Revisão geral', 'Sem queixas novas.', 'Manter medicação.', 'realizada'),
  ('00000000-0000-4000-8000-0000000000d4', ((current_date + 7) + time '11:00') at time zone 'America/Sao_Paulo', '00000000-0000-4000-8000-0000000000c3',
   'Hospital Central', 'presencial', 'Avaliação da tireoide', null, null, 'agendada');

-- Exames (vários de sangue, em datas diferentes) ----------------------------------------
insert into public.exames (id, data, categoria, nome, medico_solicitante_id, consulta_id, laboratorio_local, resultado_resumo, status) values
  ('00000000-0000-4000-8000-0000000000e1', current_date - 200, 'sangue', 'Hemograma completo', '00000000-0000-4000-8000-0000000000c2', null, 'Lab Vida', 'Normal.', 'realizado'),
  ('00000000-0000-4000-8000-0000000000e2', current_date - 100, 'sangue', 'Perfil lipídico', '00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000d1', 'Lab Vida', 'LDL 160 mg/dL.', 'realizado'),
  ('00000000-0000-4000-8000-0000000000e3', current_date - 20, 'sangue', 'Glicemia de jejum', '00000000-0000-4000-8000-0000000000c3', null, 'Lab Vida', '98 mg/dL.', 'realizado'),
  ('00000000-0000-4000-8000-0000000000e4', current_date - 60, 'imagem', 'Ecocardiograma', '00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000d1', 'Clínica Coração', 'Fração de ejeção preservada.', 'realizado'),
  ('00000000-0000-4000-8000-0000000000e5', current_date - 15, 'urina', 'Urina tipo 1', '00000000-0000-4000-8000-0000000000c2', null, 'Lab Vida', 'Sem alterações.', 'realizado'),
  ('00000000-0000-4000-8000-0000000000e6', current_date + 3, 'sangue', 'TSH e T4 livre', '00000000-0000-4000-8000-0000000000c3', null, 'Lab Vida', null, 'agendado');

-- Prescrições (losartana teve a dose alterada: 50 mg encerrada, 100 mg em uso) -------------
insert into public.prescricoes (id, medicamento, principio_ativo, dose, posologia, inicio, fim, medico_id, consulta_id, motivo, substitui_id) values
  ('00000000-0000-4000-8000-0000000000f1', 'Losartana', 'losartana potássica', '50 mg', '1 comprimido de manhã',
   current_date - 120, current_date - 30, '00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000d1', 'Pressão alta', null),
  ('00000000-0000-4000-8000-0000000000f2', 'Losartana', 'losartana potássica', '100 mg', '1 comprimido de manhã',
   current_date - 30, null, '00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000d2', 'Pressão ainda elevada', '00000000-0000-4000-8000-0000000000f1'),
  ('00000000-0000-4000-8000-0000000000f3', 'Sinvastatina', 'sinvastatina', '20 mg', '1 comprimido à noite',
   current_date - 95, null, '00000000-0000-4000-8000-0000000000c1', null, 'Colesterol alto', null);

-- Remédio condicional (só em certas situações): aparece depois dos de uso contínuo em /remedios.
insert into public.prescricoes (id, medicamento, dose, posologia, condicao, inicio, medico_id, motivo) values
  ('00000000-0000-4000-8000-0000000000f4', 'Paracetamol', '500 mg', '1 comprimido até de 6 em 6 horas', 'Em caso de dor ou febre',
   current_date - 60, '00000000-0000-4000-8000-0000000000c1', 'Dor');

-- Condições e ocorrências ------------------------------------------------------------------
insert into public.condicoes (id, tipo, nome, desde, status, medico_id) values
  ('00000000-0000-4000-8000-000000000101', 'diagnostico', 'Hipertensão arterial', current_date - 120, 'ativa', '00000000-0000-4000-8000-0000000000c1'),
  ('00000000-0000-4000-8000-000000000102', 'alergia', 'Alergia a dipirona', current_date - 900, 'ativa', null);

insert into public.ocorrencias (id, data, tipo, descricao) values
  ('00000000-0000-4000-8000-000000000201', current_date - 45, 'queda', 'Escorregou no banheiro, sem fratura.');

-- Pendências (uma vencida, uma com prazo à frente, uma sem prazo e uma resolvida). Nenhuma vence hoje ou amanhã,
-- para não entrar nos lembretes dos testes.
insert into public.pendencias (id, titulo, detalhes, prazo, status, medico_id, consulta_id) values
  ('00000000-0000-4000-8000-000000000301', 'Perguntar sobre o horário da losartana', 'Tomar de manhã ou à noite?', null, 'aberta',
   '00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000d2'),
  ('00000000-0000-4000-8000-000000000302', 'Levar o resultado do TSH', null, current_date + 10, 'aberta',
   '00000000-0000-4000-8000-0000000000c3', null),
  ('00000000-0000-4000-8000-000000000303', 'Marcar o dentista', null, current_date - 3, 'aberta', null, null),
  ('00000000-0000-4000-8000-000000000304', 'Enviar as fotos da pressão', null, null, 'resolvida',
   '00000000-0000-4000-8000-0000000000c2', null);
