# Spec — Registro de saúde da mãe

Data: 2026-12-08 · Status: aprovada

## Objetivo

Hoje as informações de saúde da mãe estão espalhadas: um Notion desatualizado, um ano de conversa no grupo de WhatsApp da família, áudios de consultas, fotos de exames e receitas. Na hora em que se precisa, por exemplo quando a médica pergunta "quando foi o último exame de sangue?", ninguém lembra.

O objetivo é ter **um registro único, online e organizado** que:
- a família consulte e alimente pelo celular, a qualquer momento;
- traga o histórico completo, importado do acervo atual;
- tenha dados estruturados e históricos o suficiente para que, numa segunda etapa, uma IA responda **perguntas livres e não previstas** a partir do banco, via Claude.ai.

Público: o responsável (admin) e os familiares convidados (editores).

## Escopo

### v1
- App web responsivo, pensado primeiro para o celular, em português.
- Login com Google, aceitando só e-mails convidados. Papéis: admin e editor.
- Cadastro, edição e consulta de: médicos, consultas, exames, prescrições (remédios), condições (diagnósticos e alergias), ocorrências, pendências e anexos.
- Linha do tempo única, com busca por texto e filtros por tipo e período.
- Agenda "Próximos" e lembrete por e-mail um dia antes, para quem optar por recebê-lo.
- Histórico preservado: nada é sobrescrito sem rastro.
- Importação única do acervo (WhatsApp, áudios, fotos, receitas e Notion), feita localmente com o Claude Code e com revisão humana antes de gravar.

### v1.1
- Servidor MCP **somente leitura**, usado como conector personalizado no Claude.ai, apenas pelo admin.

### Fora de escopo
- Chat com IA para a família, ou chat dentro do app.
- Leitura automática por IA dentro do app (preencher formulário a partir de foto ou áudio).
- Ficha-resumo para consulta, gráficos de valores de exames e exportação em PDF.
- Notificações push e integração com Google Agenda.
- Mais de uma paciente.
- Lembretes de horário de remédio.

## Decisões

| # | Decisão | Por quê |
|---|---------|---------|
| D1 | App web próprio, e não o Notion | O Notion chegou ao limite. Um app sob medida permite uma linha do tempo e consultas como "último exame por categoria", e deixa o banco pronto para a IA. |
| D2 | Stack: Next.js na Vercel e Supabase (Postgres, Auth, Storage), nos planos gratuitos | Gratuito para este volume. Login, banco e arquivos privados ficam num só lugar. *Premissa: decidido pelo Claude com o aval do usuário.* |
| D3 | Login Google com lista de convidados (tabela `membros`). Papéis: `admin` (convida e remove) e `editor` (lê e registra) | Um toque no celular e nada de senha para decorar. Dados de saúde exigem acesso fechado e rastreável. |
| D4 | A família também registra | Divide o trabalho. Todo registro guarda quem criou e quem editou. |
| D5 | Entrada na v1 por formulários curtos com anexos (foto, PDF, áudio) | Entrega rápida e sem custo de API. A leitura por IA fica para depois. |
| D6 | Histórico nunca sobrescrito: cada prescrição, resultado ou mudança é um registro novo com data e origem, e edições vão para uma trilha de auditoria | É **o** requisito que permite à IA (e a uma pessoa) responder perguntas sobre "quando", "quem" e "o que mudou", inclusive as que ninguém previu. |
| D7 | Prescrições como registros datados ligados à consulta e ao médico de origem. Uma mudança de dose encerra a prescrição anterior e cria uma nova (`substitui_id`) | É uma aplicação de D6, não um recurso para uma pergunta específica. |
| D8 | Lembretes: tela "Próximos" e e-mail um dia antes, disparados por um cron diário da Vercel | Simples e confiável. O mesmo cron faz um ping no Supabase, que evita a pausa do plano gratuito após 7 dias sem uso. |
| D9 | Importação do acervo com o Claude Code, localmente, fora do app. Gera arquivos de revisão, o usuário aprova e só então um script grava no banco | O histórico fica completo sem pôr dados no banco sem conferência. |
| D10 | Transcrição dos áudios com Whisper local (ex.: `faster-whisper`, em português) | Os áudios de consulta não saem da máquina e não há custo. |
| D11 | Notion importado a partir da exportação nativa (Markdown e CSV), sem usar a API do Notion | É uma operação única, então uma integração não compensa. *Premissa.* |
| D12 | IA (v1.1) por um conector MCP no Claude.ai, usando o plano Pro do admin, e não pela API | Sem custo de API. O uso é só do admin. O plano Pro não dá acesso à API, e por isso a família fica sem chat. |
| D13 | O MCP dá acesso **genérico** em vez de ferramentas por pergunta: esquema do banco, SQL só leitura, busca em texto livre e abertura de registro | Assim a IA responde perguntas não previstas. O limite passa a ser só o que foi registrado. |
| D14 | O modelo do chat é escolhido pelo admin no Claude.ai (preferência: Sonnet 5.5) | No modelo de conector, o app não controla o modelo. |
| D15 | Uma paciente só, interface em português, fuso America/Sao_Paulo | *Premissas.* |
| D16 | E-mail transacional via Gmail SMTP com senha de app (nodemailer) | Gratuito e envia para qualquer destinatário; o Resend gratuito sem domínio próprio só envia para o próprio dono. *Alterado no plano de 2026-12-08 (antes: Resend).* |

## Fluxos e telas

### Telas (v1)
1. **Login**: botão "Entrar com Google". Um e-mail não convidado vê "Acesso restrito. Peça um convite ao administrador.".
2. **Início**: próximos eventos (consultas e exames agendados) e as últimas entradas.
3. **Linha do tempo**: tudo em ordem cronológica decrescente, com busca por texto, filtro por tipo (consulta, exame, prescrição, ocorrência, condição) e filtro por período.
4. **Listas por entidade**: Consultas, Exames, Remédios, Médicos, Condições, Ocorrências e Pendências. As pendências abertas aparecem também no Início, entre "Próximos" e "Consultas", na consulta e na ficha do médico.
   - **Exames**: filtrar por categoria (ex.: "sangue") mostra o mais recente no topo, com a data em destaque.
   - **Remédios**: abas "Em uso" e "Histórico". Cada medicamento mostra a sequência de prescrições (dose, período, quem prescreveu, em qual consulta).
   - **Médicos**: o detalhe mostra as consultas, os exames pedidos e as prescrições daquele médico.
5. **Detalhe de registro**: todos os campos, anexos (visualização de imagem e PDF, player de áudio, transcrição), quem criou e editou, e o histórico de alterações.
6. **Formulários** de criação e edição para cada entidade, curtos, com os campos essenciais primeiro e anexos opcionais.
7. **Família** (só admin): convidar por e-mail, mudar o papel, desativar e marcar quem recebe lembretes.
8. **Preferências** (cada membro): ligar e desligar o lembrete por e-mail.

### Fluxo: registrar uma consulta realizada
Novo, depois Consulta. O membro preenche data, médico (escolhe ou cria), motivo, resumo e condutas, e pode anexar receita ou áudio. Ainda no fluxo, pode "adicionar ou alterar prescrição", ligada a essa consulta. Ao salvar, o registro aparece na linha do tempo.

### Fluxo: alterar a dose de um remédio
Remédio, depois "Alterar dose". O membro informa nova dose, data, consulta e médico de origem, e motivo. A prescrição anterior é encerrada (`fim` = data) e uma nova é criada com `substitui_id`.

### Fluxo: lembrete
O cron diário (manhã) busca consultas e exames com status agendado, e pendências abertas com prazo, para o dia seguinte e envia um e-mail para cada membro ativo com `recebe_lembretes = true`. O lembrete de uma consulta lista as pendências abertas com o médico dela. Cada envio é registrado em `lembretes_enviados`, para não repetir.

### Fluxo: importação do acervo (local, Claude Code)
1. O usuário coloca o material em `acervo/` (fora do controle de versão): zip do WhatsApp, áudios, fotos e exportação do Notion.
2. Scripts locais:
   - extraem o chat (mensagens, autor, data e mídias referenciadas);
   - transcrevem os áudios com Whisper;
   - o Claude Code lê as fotos e o PDF de exames e receitas e o Notion exportado.
3. O Claude Code consolida tudo em arquivos de revisão (`importacao/revisao/*.json` ou `.md`), cada item com uma proposta de entidade, campos, fonte (arquivo ou mensagem de origem) e nível de confiança. Duplicatas e conflitos ficam sinalizados.
4. O usuário revisa e aprova, editando os arquivos ou marcando itens.
5. Um script de carga grava os itens aprovados (com `origem = 'importacao'`), sobe os anexos para o Storage e grava as mensagens do WhatsApp em `mensagens_importadas`, para a busca.
6. A carga é idempotente: rodar de novo não duplica nada (chave de origem única).

### Fluxo: perguntar à IA (v1.1, só admin)
No Claude.ai, com o conector ativo, o admin faz uma pergunta livre. O Claude usa as ferramentas do MCP (esquema, depois SQL ou busca em texto, depois abrir o registro) e responde citando os registros, com os links para o app.

## Dados e integrações

### Colunas comuns a todas as tabelas de conteúdo
`id uuid`, `criado_em`, `criado_por` (membro), `atualizado_em`, `atualizado_por`, `origem` (`app` | `importacao`), `origem_ref` (identificador da fonte na importação, único quando presente), `excluido_em` (exclusão lógica).

### Tabelas
- **membros**: `user_id` (auth), `email`, `nome`, `papel` (`admin` | `editor`), `ativo`, `recebe_lembretes`.
- **medicos**: `nome`, `especialidade`, `crm`, `telefone`, `email`, `local`, `observacoes`.
- **consultas**: `data_hora`, `medico_id`, `local`, `modalidade` (presencial | tele), `motivo`, `resumo`, `condutas`, `retorno_previsto`, `status` (`agendada` | `realizada` | `cancelada`).
- **exames**: `data`, `categoria` (ex.: sangue, urina, imagem, cardiológico, outro), `nome`, `medico_solicitante_id`, `consulta_id`, `laboratorio_local`, `resultado_resumo`, `status` (`agendado` | `realizado` | `cancelado`).
- **prescricoes**: `medicamento`, `principio_ativo`, `dose`, `posologia`, `inicio`, `fim`, `medico_id`, `consulta_id`, `motivo`, `substitui_id` (a prescrição anterior), `observacoes`. A prescrição "em uso" é a que tem `fim` nulo e não foi excluída.
- **condicoes**: `tipo` (`diagnostico` | `alergia`), `nome`, `desde`, `status` (`ativa` | `resolvida`), `medico_id`, `observacoes`.
- **ocorrencias**: `data`, `tipo` (internação, queda, sintoma, pronto-socorro, outro), `descricao`.
- **pendencias**: `titulo`, `detalhes`, `prazo`, `status` (`aberta` | `resolvida`), `resolvida_em`, `medico_id`, `consulta_id`.
- **anexos**: `entidade_tipo`, `entidade_id`, `storage_path`, `mime`, `nome_arquivo`, `data_documento`, `texto_extraido` (transcrição ou OCR).
- **mensagens_importadas**: `data_hora`, `autor`, `texto`, `midia_ref`, `entidade_tipo`, `entidade_id` (vínculo opcional).
- **historico_alteracoes**: `tabela`, `registro_id`, `antes jsonb`, `depois jsonb`, `por`, `em`. Preenchida por trigger em todo UPDATE ou DELETE.
- **lembretes_enviados**: `entidade_tipo`, `entidade_id`, `membro_id`, `enviado_em` (único por evento e membro).

### Busca
Postgres full-text (configuração `portuguese` com `unaccent`) sobre os campos de texto (resumo, condutas, descrição, observações, `texto_extraido`, `mensagens_importadas.texto`).

### Segurança
- RLS ligada em todas as tabelas. Só membros ativos leem e escrevem. Só o admin gerencia `membros`.
- Bucket do Storage privado, com acesso por URLs assinadas de curta duração.
- A chave service role é usada só no servidor e nos scripts locais de importação.
- A pasta `acervo/` e os arquivos de revisão ficam fora do controle de versão.

### MCP (v1.1)
- Endpoint HTTP remoto no próprio app Next.js (ex.: `/api/mcp`), com autenticação OAuth exigida pelo conector do Claude.ai e acesso permitido apenas ao e-mail do admin.
- Conexão ao Postgres com um **role dedicado só leitura**: SELECT apenas nas tabelas de conteúdo, sem `membros` nem `auth`. As transações são `READ ONLY`, com `statement_timeout` de cerca de 5 s e limite de linhas por resposta (ex.: 200).
- Ferramentas:
  - `descrever_esquema`: tabelas, colunas e a descrição de cada uma (vinda de `COMMENT ON`).
  - `consultar_sql`: aceita apenas uma instrução SELECT ou WITH, e rejeita qualquer outra.
  - `buscar_texto`: busca full-text com filtros opcionais de tipo e período.
  - `abrir_registro`: detalhes de um registro e o link para ele no app.

### Variáveis de ambiente (só nomes)
- App: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `APP_URL`, `CRON_SECRET`, `SMTP_USER`, `SMTP_PASS`, `LEMBRETES_REMETENTE`.
- Auth Google (configurada no Supabase): `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`.
- Importação local: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`.
- MCP (v1.1): `MCP_READONLY_DATABASE_URL`, `MCP_ALLOWED_EMAIL`, mais as credenciais de OAuth que o plano definir.

## Casos de borda e erros

- **E-mail não convidado ou membro desativado**: o login é recusado com uma mensagem clara, sem nenhum dado exposto.
- **Dois membros editando o mesmo registro**: vale a última gravação, mas as duas versões ficam em `historico_alteracoes`.
- **Exclusão**: é sempre lógica, e o registro some das telas mas continua na auditoria. Só o admin pode restaurar.
- **Médico ainda não cadastrado no formulário**: dá para criá-lo ali mesmo, com só o nome obrigatório.
- **Datas incompletas na importação** (ex.: "março de 2025"): grava o primeiro dia do período e marca `data_aproximada = true`. *Premissa: a coluna existe em consultas, exames, prescrições e ocorrências.*
- **Duplicatas e conflitos na importação** (o mesmo exame citado no WhatsApp e no Notion): ficam sinalizados no arquivo de revisão, e nada entra sem aprovação.
- **Áudio inaudível ou foto ilegível**: o item é marcado com confiança baixa, e o anexo é preservado mesmo sem texto extraído.
- **Anexos grandes**: limite por arquivo (ex.: 25 MB). Imagens são comprimidas no envio.
- **Falha no envio de e-mail**: é registrada sem marcar como enviado, e o próximo cron tenta de novo, se o evento ainda for futuro.
- **Supabase pausado**: o ping diário do cron previne. Se acontecer mesmo assim, o app mostra uma mensagem de indisponibilidade em vez de quebrar.
- **MCP**: uma consulta que não seja SELECT é rejeitada. Timeout ou excesso de linhas devolvem um erro explicativo à IA. Um token de outro e-mail recebe 403.
- **Pergunta à IA sem dado registrado**: espera-se que a IA diga que não encontrou, e não que invente. As ferramentas devolvem um resultado vazio explícito.

## Critérios de aceite verificáveis

### v1
1. Um e-mail convidado entra com Google. Um não convidado é recusado (teste E2E com Playwright).
2. Com RLS: uma consulta direta à API do Supabase sem sessão, ou com um usuário não membro, devolve zero linhas em todas as tabelas (teste automatizado).
3. CRUD de cada entidade pelo app funciona no celular (viewport de 390 px) e no desktop (E2E).
4. Alterar a dose cria uma nova prescrição com `substitui_id` e encerra a anterior. A aba Histórico mostra as duas (E2E).
5. Toda edição gera uma linha em `historico_alteracoes` com o antes e o depois (teste de banco).
6. Na tela Exames, o filtro "sangue" mostra o exame mais recente no topo, com a data (E2E com dados de teste).
7. A busca por uma palavra presente só numa transcrição de áudio encontra o registro correspondente.
8. O cron de lembretes, chamado com `CRON_SECRET`, envia um e-mail por membro optante para eventos do dia seguinte e não reenvia numa segunda execução (teste com o provedor de e-mail mockado).
9. Os anexos só abrem por URL assinada. O path direto do bucket sem assinatura devolve um erro.
10. Importação: o script de carga, rodado duas vezes sobre o mesmo arquivo aprovado, não duplica registros. Uma amostra revisada pelo usuário confere com as fontes.
11. `npm run build`, lint e a suíte de testes passam. Nenhum segredo fica versionado.

### v1.1
12. O conector é adicionado no Claude.ai e autentica apenas com o e-mail do admin.
13. `consultar_sql` rejeita INSERT, UPDATE, DELETE, DDL e múltiplas instruções. O role só leitura não acessa `membros`.
14. Teste de aceite com perguntas não previstas, feitas sobre os dados reais importados, por exemplo:
    - "quando foi o último exame de sangue?"
    - "qual médico e qual consulta mudaram a dose do remédio de pressão?"
    - "quais médicos ela consultou em 2026?"

    A IA responde corretamente e cita registros com links válidos.
