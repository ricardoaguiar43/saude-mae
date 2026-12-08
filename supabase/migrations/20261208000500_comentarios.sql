-- Fase 1.10: descrição de toda tabela e coluna (usada pela tela e pelo descrever_esquema da v1.1).

-- Colunas comuns, repetidas em cada tabela de conteúdo.
do $$
declare
  t text;
begin
  foreach t in array array[
    'medicos', 'consultas', 'exames', 'prescricoes', 'condicoes', 'ocorrencias',
    'anexos', 'mensagens_importadas'
  ] loop
    execute format('comment on column public.%I.id is %L', t, 'Identificador único do registro.');
    execute format('comment on column public.%I.criado_em is %L', t, 'Quando o registro foi criado.');
    execute format('comment on column public.%I.criado_por is %L', t, 'Membro da família que criou o registro (membros.id); nulo quando veio da importação.');
    execute format('comment on column public.%I.atualizado_em is %L', t, 'Quando o registro foi alterado pela última vez.');
    execute format('comment on column public.%I.atualizado_por is %L', t, 'Membro que fez a última alteração (membros.id).');
    execute format('comment on column public.%I.origem is %L', t, 'De onde veio o registro: app (digitado no app) ou importacao (acervo antigo: WhatsApp, Notion, fotos, áudios).');
    execute format('comment on column public.%I.origem_ref is %L', t, 'Identificador da fonte na importação; único quando presente. Garante que a carga não duplique registros.');
    execute format('comment on column public.%I.excluido_em is %L', t, 'Exclusão lógica: quando preenchido, o registro foi excluído e não aparece nas telas, mas continua na auditoria. Filtre por excluido_em is null.');
    execute format('comment on column public.%I.busca is %L', t, 'Vetor de busca em texto (português, sem acentos), gerado automaticamente. Use a função buscar().');
  end loop;
end;
$$;

-- membros
comment on table public.membros is 'Familiares com acesso ao app (lista de convidados). Login só com e-mail cadastrado e ativo.';
comment on column public.membros.id is 'Identificador do membro.';
comment on column public.membros.user_id is 'Usuário do Supabase Auth, gravado no primeiro login.';
comment on column public.membros.email is 'E-mail Google convidado (minúsculo).';
comment on column public.membros.nome is 'Nome de exibição.';
comment on column public.membros.papel is 'admin (convida e gerencia a família) ou editor (lê e registra).';
comment on column public.membros.ativo is 'Se falso, o membro não consegue entrar nem ver dados.';
comment on column public.membros.recebe_lembretes is 'Se verdadeiro, recebe e-mail um dia antes de consultas e exames agendados.';
comment on column public.membros.criado_em is 'Quando o membro foi convidado.';
comment on column public.membros.atualizado_em is 'Última alteração do cadastro do membro.';

-- medicos
comment on table public.medicos is 'Médicos e profissionais de saúde que atendem a paciente.';
comment on column public.medicos.nome is 'Nome do médico (único campo obrigatório).';
comment on column public.medicos.especialidade is 'Especialidade (ex.: cardiologia, geriatria).';
comment on column public.medicos.crm is 'Registro no conselho (CRM).';
comment on column public.medicos.telefone is 'Telefone de contato.';
comment on column public.medicos.email is 'E-mail de contato.';
comment on column public.medicos.local is 'Consultório, clínica ou hospital onde atende.';
comment on column public.medicos.observacoes is 'Observações livres.';

-- consultas
comment on table public.consultas is 'Consultas médicas da paciente, realizadas, agendadas ou canceladas.';
comment on column public.consultas.data_hora is 'Data e hora da consulta (timestamptz; exibir no fuso America/Sao_Paulo).';
comment on column public.consultas.data_aproximada is 'Verdadeiro quando a data é aproximada (ex.: só o mês era conhecido; grava-se o primeiro dia do período).';
comment on column public.consultas.medico_id is 'Médico que atendeu (medicos.id).';
comment on column public.consultas.local is 'Onde foi a consulta.';
comment on column public.consultas.modalidade is 'presencial ou tele (teleconsulta).';
comment on column public.consultas.motivo is 'Motivo da consulta.';
comment on column public.consultas.resumo is 'Resumo do que foi dito e examinado.';
comment on column public.consultas.condutas is 'Condutas e orientações do médico (pedidos de exame, mudanças de remédio, cuidados).';
comment on column public.consultas.retorno_previsto is 'Data prevista para o retorno.';
comment on column public.consultas.status is 'agendada, realizada ou cancelada.';

-- exames
comment on table public.exames is 'Exames da paciente (laboratoriais, de imagem etc.), agendados ou realizados.';
comment on column public.exames.data is 'Data do exame (coleta ou realização).';
comment on column public.exames.data_aproximada is 'Verdadeiro quando a data é aproximada.';
comment on column public.exames.categoria is 'Categoria: sangue, urina, imagem, cardiologico ou outro.';
comment on column public.exames.nome is 'Nome do exame (ex.: hemograma, ecocardiograma).';
comment on column public.exames.medico_solicitante_id is 'Médico que pediu o exame (medicos.id).';
comment on column public.exames.consulta_id is 'Consulta em que o exame foi pedido (consultas.id).';
comment on column public.exames.laboratorio_local is 'Laboratório ou local de realização.';
comment on column public.exames.resultado_resumo is 'Resumo do resultado (valores relevantes, laudo).';
comment on column public.exames.status is 'agendado, realizado ou cancelado.';

-- prescricoes
comment on table public.prescricoes is 'Prescrições de remédios. Nunca são sobrescritas: uma mudança de dose encerra a anterior (fim) e cria uma nova que aponta para ela (substitui_id). Em uso = fim nulo e não excluída.';
comment on column public.prescricoes.medicamento is 'Nome comercial ou genérico do remédio.';
comment on column public.prescricoes.principio_ativo is 'Princípio ativo.';
comment on column public.prescricoes.dose is 'Dose (ex.: 50 mg).';
comment on column public.prescricoes.posologia is 'Como tomar (ex.: 1 comprimido de manhã).';
comment on column public.prescricoes.inicio is 'Data de início desta prescrição.';
comment on column public.prescricoes.fim is 'Data em que foi encerrada ou substituída; nulo enquanto em uso.';
comment on column public.prescricoes.data_aproximada is 'Verdadeiro quando a data de início é aproximada.';
comment on column public.prescricoes.medico_id is 'Médico que prescreveu (medicos.id).';
comment on column public.prescricoes.consulta_id is 'Consulta em que foi prescrita ou alterada (consultas.id).';
comment on column public.prescricoes.motivo is 'Motivo da prescrição ou da mudança de dose.';
comment on column public.prescricoes.substitui_id is 'Prescrição anterior que esta substituiu (prescricoes.id), formando a cadeia de mudanças de dose.';
comment on column public.prescricoes.observacoes is 'Observações livres.';

-- condicoes
comment on table public.condicoes is 'Condições de saúde: diagnósticos e alergias.';
comment on column public.condicoes.tipo is 'diagnostico ou alergia.';
comment on column public.condicoes.nome is 'Nome da condição (ex.: hipertensão, alergia a dipirona).';
comment on column public.condicoes.desde is 'Desde quando (data do diagnóstico ou da descoberta).';
comment on column public.condicoes.status is 'ativa ou resolvida.';
comment on column public.condicoes.medico_id is 'Médico que diagnosticou (medicos.id).';
comment on column public.condicoes.observacoes is 'Observações livres.';

-- ocorrencias
comment on table public.ocorrencias is 'Ocorrências fora de consultas: internações, quedas, sintomas, idas ao pronto-socorro.';
comment on column public.ocorrencias.data is 'Data da ocorrência.';
comment on column public.ocorrencias.data_aproximada is 'Verdadeiro quando a data é aproximada.';
comment on column public.ocorrencias.tipo is 'internacao, queda, sintoma, pronto_socorro ou outro.';
comment on column public.ocorrencias.descricao is 'O que aconteceu.';

-- anexos
comment on table public.anexos is 'Arquivos (fotos, PDFs, áudios) ligados a um registro. O arquivo fica no bucket privado anexos do Storage.';
comment on column public.anexos.entidade_tipo is 'Tabela do registro dono do anexo: medicos, consultas, exames, prescricoes, condicoes ou ocorrencias.';
comment on column public.anexos.entidade_id is 'id do registro dono do anexo.';
comment on column public.anexos.storage_path is 'Caminho do arquivo no bucket anexos ({entidade_tipo}/{entidade_id}/{uuid}-{nome}).';
comment on column public.anexos.mime is 'Tipo do arquivo (ex.: image/jpeg, application/pdf, audio/ogg).';
comment on column public.anexos.nome_arquivo is 'Nome original do arquivo.';
comment on column public.anexos.data_documento is 'Data do documento (ex.: data da receita ou do laudo).';
comment on column public.anexos.texto_extraido is 'Texto extraído do arquivo: transcrição do áudio ou leitura (OCR) da imagem/PDF.';

-- mensagens_importadas
comment on table public.mensagens_importadas is 'Mensagens do grupo de WhatsApp da família importadas do acervo, para a busca.';
comment on column public.mensagens_importadas.data_hora is 'Data e hora da mensagem.';
comment on column public.mensagens_importadas.autor is 'Quem enviou a mensagem.';
comment on column public.mensagens_importadas.texto is 'Texto da mensagem.';
comment on column public.mensagens_importadas.midia_ref is 'Nome do arquivo de mídia citado na mensagem, se houver.';
comment on column public.mensagens_importadas.entidade_tipo is 'Tabela do registro ao qual a mensagem foi vinculada, se houver.';
comment on column public.mensagens_importadas.entidade_id is 'id do registro vinculado, se houver.';

-- historico_alteracoes
comment on table public.historico_alteracoes is 'Trilha de auditoria: uma linha por UPDATE ou DELETE em tabela de conteúdo, com o registro antes e depois.';
comment on column public.historico_alteracoes.id is 'Sequencial da alteração.';
comment on column public.historico_alteracoes.tabela is 'Tabela alterada.';
comment on column public.historico_alteracoes.registro_id is 'id do registro alterado.';
comment on column public.historico_alteracoes.operacao is 'UPDATE ou DELETE.';
comment on column public.historico_alteracoes.antes is 'Registro completo antes da alteração (JSON).';
comment on column public.historico_alteracoes.depois is 'Registro completo depois da alteração (JSON); nulo em DELETE.';
comment on column public.historico_alteracoes.por is 'Membro que fez a alteração (membros.id); nulo quando foi um processo do sistema.';
comment on column public.historico_alteracoes.em is 'Quando a alteração aconteceu.';

-- lembretes_enviados
comment on table public.lembretes_enviados is 'Registro de lembretes por e-mail, para não reenviar. Uma falha fica com erro e sem enviado_em.';
comment on column public.lembretes_enviados.id is 'Identificador da tentativa.';
comment on column public.lembretes_enviados.entidade_tipo is 'consultas ou exames.';
comment on column public.lembretes_enviados.entidade_id is 'id da consulta ou do exame.';
comment on column public.lembretes_enviados.membro_id is 'Membro que recebeu (membros.id).';
comment on column public.lembretes_enviados.tentado_em is 'Quando o envio foi tentado.';
comment on column public.lembretes_enviados.enviado_em is 'Quando o e-mail foi aceito pelo servidor; nulo se falhou.';
comment on column public.lembretes_enviados.erro is 'Mensagem de erro, se o envio falhou.';

-- views e funções
comment on view public.linha_do_tempo is 'Todos os registros (consultas, exames, prescrições, condições, ocorrências) numa só lista, sem os excluídos. Ordene por data desc.';
comment on column public.linha_do_tempo.tipo is 'consulta, exame, prescricao, condicao ou ocorrencia.';
comment on column public.linha_do_tempo.id is 'id do registro na tabela de origem.';
comment on column public.linha_do_tempo.data is 'Data do evento (datas sem hora ficam à meia-noite de São Paulo).';
comment on column public.linha_do_tempo.dia_inteiro is 'Verdadeiro quando a data não tem hora.';
comment on column public.linha_do_tempo.data_aproximada is 'Verdadeiro quando a data é aproximada.';
comment on column public.linha_do_tempo.titulo is 'Título curto do registro.';
comment on column public.linha_do_tempo.resumo is 'Resumo curto do registro.';
comment on column public.linha_do_tempo.status is 'Status do registro (ex.: agendada, realizado, em_uso, encerrada, ativa).';
comment on column public.linha_do_tempo.criado_em is 'Quando o registro foi criado.';

comment on view public.prescricoes_em_uso is 'Prescrições em uso agora (fim nulo e não excluídas), com o nome do médico.';

comment on function public.buscar(text, text[], date, date) is 'Busca em texto (português, sem acentos) em todos os registros, anexos (transcrições/OCR) e mensagens importadas. Parâmetros: termo, tipos (consulta, exame, prescricao, condicao, ocorrencia, medico, mensagem), de e ate (datas). Um acerto num anexo aponta para o registro dono.';
comment on function public.alterar_dose(uuid, text, text, date, uuid, uuid, text) is 'Muda a dose de um remédio: encerra a prescrição (fim = data) e cria a nova com substitui_id, numa transação.';
