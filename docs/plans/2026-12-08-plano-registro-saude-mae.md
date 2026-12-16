# Plano — Registro de saúde da mãe (v1 e v1.1)

## Contexto
A spec aprovada [docs/specs/2026-12-08-registro-saude-mae.md](../specs/2026-12-08-registro-saude-mae.md) pede um registro único e online da saúde da mãe, que hoje está espalhada entre Notion, WhatsApp, áudios e fotos. A família consulta e alimenta pelo celular; o histórico nunca é sobrescrito; o acervo antigo é importado com revisão humana; e, na v1.1, o admin consulta tudo por IA via um conector MCP no Claude.ai.

A pasta do projeto só tem a spec (não é repositório git). Ambiente: Node 25, npm 11, Python 3.12, Docker 28 e Vercel CLI já instalados. Faltam a CLI do Supabase (usaremos `npx supabase`) e o ffmpeg (o `faster-whisper` usa o PyAV, que já traz o decodificador).

**Mudança em relação à spec (decidida agora):** o e-mail de lembrete sai por **Gmail SMTP com senha de app (nodemailer)**, e não pelo Resend, porque o Resend gratuito sem domínio só envia para o próprio dono. Isso altera a D16 e as variáveis: `RESEND_API_KEY` vira `SMTP_USER` e `SMTP_PASS`. A spec será atualizada na fase 0.

## Stack e convenções
- Next.js (App Router, TypeScript, versão estável atual), Tailwind e shadcn/ui, `@supabase/ssr`, zod nos formulários e Server Actions nas gravações.
- Supabase local (Docker, via `npx supabase start`) para desenvolver e testar; as migrações em `supabase/migrations/` são a fonte da verdade e sobem para o projeto na nuvem com `supabase db push`.
- Testes: Vitest (unidade e banco, rodando contra o Supabase local) e Playwright (E2E, viewports de 390 px e 1280 px).
- Nomes de tabelas, colunas e rotas em português, como na spec. Fuso `America/Sao_Paulo`: `data_hora` como `timestamptz` e datas como `date`.
- `.gitignore` desde o primeiro commit: `.env*`, `acervo/`, `importacao/revisao/`, `importacao/trabalho/`.

## Estrutura alvo
```
app/                      rotas (login, (app)/inicio, linha-do-tempo, consultas, exames, remedios, medicos, condicoes, ocorrencias, familia, preferencias, api/cron/lembretes, api/mcp)
components/               UI compartilhada (FormEntidade, Anexos, HistoricoAlteracoes, MedicoPicker, BottomNav)
lib/supabase/             clientes server/browser/admin
lib/entidades/            schemas zod e consultas por entidade
lib/email/                interface EnviadorEmail + implementação SMTP + fake de teste
supabase/migrations/      SQL
supabase/seed.sql         dados de teste
tests/db, tests/e2e       Vitest e Playwright
importacao/               scripts Python e TS da carga (sem dados)
docs/plans/               este plano
```

## Fase 0 — Preparação
1. `git init`, `.gitignore`, atualizar a D16 e as variáveis de ambiente na spec.
2. Criar o app Next.js (TS, Tailwind, ESLint) e instalar shadcn/ui, `@supabase/ssr`, `@supabase/supabase-js`, zod, nodemailer, `browser-image-compression`, Vitest e Playwright.
3. `npx supabase init` e `npx supabase start`; criar `.env.local` com as chaves locais.
4. Scripts npm: `dev`, `build`, `lint`, `test` (Vitest), `test:e2e` (Playwright), `db:reset`.
5. **Ações do usuário** (checklist neste plano, podem correr em paralelo às fases 1 a 5): criar o projeto Supabase (região São Paulo), o cliente OAuth no Google Cloud (redirect para o Supabase), o projeto na Vercel e a senha de app da conta Gmail remetente.
   - [x] Projeto Supabase criado (região São Paulo); anotar URL, anon key e service role key. *(Criado em us-east-1; ver Desvios, 7.1.)*
   - [x] Cliente OAuth no Google Cloud (tipo "Aplicativo da Web"), com o redirect `https://<projeto>.supabase.co/auth/v1/callback`; anotar client ID e secret.
   - [x] Projeto na Vercel ligado a este repositório.
   - [x] Senha de app da conta Gmail remetente (exige verificação em duas etapas); anotar o e-mail e a senha de app.
   - [x] E-mail Google real do admin, para cadastrar em `membros` na fase 7.

## Fase 1 — Banco (migrações)
1. Extensões `unaccent` e `pg_trgm`; função `f_unaccent` imutável (wrapper) para usar em colunas geradas.
2. Tipos enum: papel, status de consulta e de exame, modalidade, tipo de condição, status de condição e tipo de ocorrência. Categorias de exame ficam como `text` com `check`, para facilitar mudanças.
3. Tabela `membros` e as tabelas de conteúdo da spec, com as colunas comuns (`id`, `criado_em`, `criado_por`, `atualizado_em`, `atualizado_por`, `origem`, `origem_ref` com índice único parcial, `excluido_em`) e `data_aproximada boolean default false` em consultas, exames, prescrições e ocorrências.
4. Funções `security definer`: `membro_atual()` (pelo `auth.uid()` e, na falta dele, pelo e-mail do JWT), `is_membro_ativo()` e `is_admin()`.
5. Triggers:
   - `before insert/update`: preenche `criado_por`, `atualizado_em` e `atualizado_por`; impede que um editor limpe `excluido_em` (restaurar é só para o admin).
   - `after update/delete`: grava `antes` e `depois` em `historico_alteracoes`, aplicado em todas as tabelas de conteúdo.
6. RLS em todas as tabelas: membros ativos fazem `select`, `insert` e `update` no conteúdo; `membros` só é gerida pelo admin (cada membro lê e altera só o próprio `recebe_lembretes`); `historico_alteracoes` só para leitura; `lembretes_enviados` só pelo service role. Não há policy de `delete` para usuários, porque a exclusão é lógica.
7. Função `alterar_dose(prescricao_id, nova_dose, posologia, data, consulta_id, medico_id, motivo)`, que encerra a anterior e cria a nova com `substitui_id` numa transação só.
8. Views (com `security_invoker`): `linha_do_tempo` (união de consultas, exames, prescrições, condições e ocorrências, com tipo, data, título e resumo, sem os excluídos) e `prescricoes_em_uso`.
9. Busca: coluna gerada `busca tsvector` (`portuguese` mais `f_unaccent`) em cada tabela com texto, em `anexos.texto_extraido` e em `mensagens_importadas.texto`, com índices GIN, e a função `buscar(termo, tipos[], de, ate)`, que devolve resultados unificados. Um acerto num anexo aponta para a entidade-mãe dele.
10. `COMMENT ON` em toda tabela e coluna, já em português (serve à tela e ao `descrever_esquema` da v1.1).
11. Storage: bucket privado `anexos` com `file_size_limit` de 25 MB e policies de leitura e escrita só para membros ativos. Caminho: `{entidade_tipo}/{entidade_id}/{uuid}-{nome}`.
12. `seed.sql`: um admin, um editor, um e-mail não convidado e alguns médicos, consultas, exames (vários "sangue") e prescrições.
13. **Testes de banco (Vitest):** critério 2 (anon e não membro veem zero linhas em todas as tabelas), critério 5 (edição gera histórico com antes e depois), `alterar_dose`, restauração bloqueada para editor e unicidade de `origem_ref`.

## Fase 2 — Autenticação e esqueleto
1. Clientes Supabase (server, browser e admin) e middleware/proxy que renova a sessão e redireciona quem não está logado para `/login`.
2. `/login` com "Entrar com Google". A rota `/auth/callback` troca o código, confere o e-mail em `membros` (ativo), grava `user_id` no primeiro acesso, e, se não for convidado ou estiver desativado, encerra a sessão e mostra "Acesso restrito. Peça um convite ao administrador.".
3. Layout mobile-first: barra inferior (Início, Linha do tempo, Novo, Remédios, Mais) e menu "Mais" com as demais listas, Família e Preferências.
4. Telas **Família** (admin: convidar por e-mail, papel, ativo, recebe lembretes) e **Preferências**.
5. Tela de indisponibilidade quando o Supabase não responde (error boundary e checagem de erro de conexão).
6. **E2E:** a sessão de teste é criada por senha no Supabase local para os usuários do seed, já que o Google real não é automatizável. Testes: convidado entra; não convidado e desativado são barrados no callback. O login com o Google de verdade é conferido à mão no deploy (fase 7).

## Fase 3 — Entidades (CRUD)
Um padrão único, repetido por entidade (médicos, consultas, exames, prescrições, condições e ocorrências):
- `lib/entidades/<entidade>.ts`: schema zod (essenciais primeiro), as consultas de lista e de detalhe e as Server Actions criar, editar, excluir (lógica) e restaurar (admin).
- Rotas `/<entidade>`, `/<entidade>/novo`, `/<entidade>/[id]` e `/<entidade>/[id]/editar`.
- Componentes compartilhados:
  - `FormEntidade`, com campos curtos, "mostrar mais" e checkbox de data aproximada.
  - `MedicoPicker`, que busca e cria um médico ali mesmo, só com o nome.
  - `Anexos`: envio direto ao Storage por `createSignedUploadUrl` (evita o limite de corpo da Vercel), compressão de imagem no navegador, visualização de imagem e PDF, player de áudio e a transcrição, sempre por URL assinada de 5 minutos.
  - `HistoricoAlteracoes`, que mostra quem criou, quem editou e o diff de cada alteração.
- Fluxo "registrar consulta": no formulário da consulta, a seção "adicionar ou alterar prescrição" cria prescrições ligadas à consulta.
- **E2E (critério 3):** um CRUD por entidade em 390 px e um em desktop.

## Fase 4 — Telas específicas
1. **Remédios:** abas "Em uso" (`prescricoes_em_uso`) e "Histórico" (agrupado por medicamento, com a cadeia de `substitui_id`, dose, período, médico e consulta) e o formulário "Alterar dose", que chama a RPC `alterar_dose`.
2. **Exames:** filtro por categoria, ordenado pela data decrescente, com a data em destaque no primeiro item.
3. **Médicos (detalhe):** consultas, exames pedidos e prescrições do médico.
4. **E2E:** critério 4 (alterar a dose e ver as duas no Histórico) e critério 6 (o filtro "sangue" mostra o mais recente no topo).

## Fase 5 — Linha do tempo, busca e Início
1. `/linha-do-tempo`: a view com paginação por cursor, os filtros por tipo e período e a caixa de busca, que usa `buscar()` quando há termo.
2. `/inicio`: "Próximos" (consultas e exames agendados a partir de hoje) e as últimas entradas.
3. **Teste do critério 7:** um anexo com uma palavra só na transcrição é achado pela busca, que leva ao registro.

## Fase 6 — Lembretes
1. `lib/email`: a interface `EnviadorEmail`, a implementação com nodemailer no SMTP do Gmail (`SMTP_USER`, `SMTP_PASS`, `LEMBRETES_REMETENTE`) e um fake para os testes.
2. `GET /api/cron/lembretes`: exige `Authorization: Bearer ${CRON_SECRET}`, faz o ping no banco e busca consultas e exames `agendad*` para amanhã (no fuso de São Paulo). Para cada membro ativo com `recebe_lembretes`, verifica `lembretes_enviados` e envia. Um sucesso grava `enviado_em`; uma falha grava `erro` sem `enviado_em`, e o índice único parcial (evento, membro) `where enviado_em is not null` permite tentar de novo.
3. `vercel.json`: cron diário `0 10 * * *` (7h em Brasília; o plano Hobby permite um por dia).
4. **Teste do critério 8**, com o enviador fake: um e-mail por membro optante na primeira execução e nenhum na segunda.

## Fase 7 — Deploy
1. `supabase link` e `db push` para o projeto na nuvem; configurar o provedor Google e as URLs de redirect no Supabase; cadastrar o admin em `membros`.
2. Projeto na Vercel com as variáveis de ambiente e o deploy.
3. Testes de fumaça manuais: login Google real no celular (convidado e não convidado), envio de anexo, URL direta do bucket sem assinatura dando erro (critério 9) e o cron disparado à mão com o `CRON_SECRET`.

### Notas para a fase 7 (escritas ao fim das fases 0 a 6, em 2026-12-08)
- **Estado:** fases 0 a 6 concluídas e commitadas (um commit por fase); lint, typecheck, build, 29 testes Vitest e 44 E2E passando. Fases 7 a 9 pendentes.
- **Ambiente local** (para rodar os testes): Docker Desktop aberto, `npx supabase start` e um `.env.local`, que não é versionado. Para recriá-lo: copie o `.env.example`; tire `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY` de `npx supabase status -o env` (`API_URL`, `ANON_KEY` e `SERVICE_ROLE_KEY`); gere um `CRON_SECRET` aleatório; e acrescente `HABILITAR_LOGIN_SENHA=1`, usado pelos E2E. O `npm run test:e2e` recria o banco com o seed sozinho.
- **Variáveis na Vercel:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `APP_URL` (a URL pública, sem barra no fim), `CRON_SECRET` (novo, aleatório), `SMTP_USER`, `SMTP_PASS` e `LEMBRETES_REMETENTE`. **Nunca** `HABILITAR_LOGIN_SENHA`. Mesmo assim, o formulário de senha só aparece com o Supabase em 127.0.0.1/localhost.
- **Supabase na nuvem:**
  - `supabase db push` aplica só as migrações. O `seed.sql`, com usuários e senhas fictícios, não deve ir para a nuvem: não use `--include-seed`.
  - Em Auth > URL Configuration: Site URL = `APP_URL`; Redirect URLs inclui `APP_URL/auth/callback`.
  - Ligue o provedor Google com o client ID e o secret.
  - Desligue o cadastro por e-mail e senha em Auth > Providers > Email. O app só usa Google; um cadastro avulso pela API não veria nenhum dado (RLS), mas não há motivo para deixá-lo aberto.
- **Admin:** no SQL Editor da nuvem, `insert into public.membros (email, nome, papel, recebe_lembretes) values (lower('<e-mail Google real>'), '<nome>', 'admin', true);`. O `user_id` é gravado no primeiro login.
- **Cron:** a Vercel envia `Authorization: Bearer <CRON_SECRET>` sozinha. Para testar à mão: `curl -H "Authorization: Bearer <CRON_SECRET>" <APP_URL>/api/cron/lembretes`, que deve responder `{"ok":true,...}`. Sem SMTP configurado, a resposta é 500 com "falha ao processar lembretes".
- **Critério 9 à mão:** `<SUPABASE_URL>/storage/v1/object/public/anexos/<caminho de um anexo>` tem de dar erro; o caminho aparece em `anexos.storage_path`.

### Estado da fase 7 (2026-12-08)
- **Feito:** remoto `origin` no GitHub e push; `supabase link` e `db push --remote` (6 migrações, sem seed; 11 tabelas, todas com RLS; bucket `anexos` privado, 25 MB); `vercel link`; na Vercel (produção), `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `APP_URL` e `CRON_SECRET`; deploy pronto em `https://saude-mae-six.vercel.app`.
- **Fumaça feita:** `/` e `/inicio` redirecionam para `/login`; `/login` mostra "Entrar com Google" e não mostra o formulário de senha; o cron sem token dá 401; com token dá 500 "falha ao processar lembretes" (esperado sem SMTP); a URL pública do bucket dá 400 "Bucket not found".
- **Feito depois, pelo usuário, e conferido:** SMTP na Vercel; admin em `membros`, já com `user_id` (o login Google real funcionou); provedor Google ligado e o cadastro por e-mail desligado (`/auth/v1/signup` responde `email_provider_disabled`). O cron com token respondeu `{"ok":true,"eventos":0,...}` (o SMTP ainda não foi exercitado, porque não havia eventos).
- **Critério 1 (produção):** o login do admin funcionou e uma conta Google não convidada viu "Acesso restrito" (conferido pelo usuário).
- **Critério 9 (produção), com um anexo real enviado pelo app:** a URL pública sem assinatura dá 400 "Bucket not found"; a chave anônima sem login dá 400 "Object not found" (RLS); uma URL assinada dá 200 (`image/jpeg`, 311 574 bytes).
- **Critério 8 (produção), SMTP real:** com uma consulta agendada para amanhã e 1 membro optante, o cron à mão respondeu `enviados: 1` na primeira execução e `enviados: 0, jaEnviados: 1` na segunda; `lembretes_enviados` tem a linha com `enviado_em` e sem erro. **Fase 7 concluída.**

## Fase 8 — Importação do acervo (local)
Pode começar logo depois da fase 1. Vale iniciar a transcrição cedo, porque ela é demorada na CPU.
1. `importacao/requirements.txt` (`faster-whisper`) e scripts:
   - `extrair_whatsapp.py`: lê o `_chat.txt` nos formatos Android e iOS e gera `trabalho/mensagens.jsonl` (data/hora, autor, texto, mídia referenciada).
   - `transcrever.py`: `faster-whisper` em português (modelo `medium`, int8, CPU, ajustável) para cada áudio, gerando `trabalho/transcricoes/*.json` com o texto e a confiança média.
2. **Claude Code** lê as mensagens, as transcrições, as fotos e PDFs e o Notion exportado, e escreve `revisao/lote-*.json` seguindo `importacao/schema-revisao.json`. Cada item traz `chave` (vira `origem_ref`), `entidade`, `campos`, `fontes[]`, `confianca`, `conflitos[]`, `status: "pendente"` e referências a outros itens pela `chave`. Cada lote ganha também um `lote-*.md` legível para a revisão.
3. O usuário revisa e marca os itens como `aprovado` ou `rejeitado`.
4. `importacao/carregar.ts` (Node, reusa os schemas zod do app, usa o service role):
   - valida;
   - grava na ordem médicos, consultas, exames, prescrições (resolvendo `substitui_id`), condições, ocorrências, anexos e mensagens, com upsert por `origem_ref` e `origem = 'importacao'`;
   - sobe os anexos para um caminho determinístico (sem duplicar);
   - grava `mensagens_importadas`;
   - tem um modo `--simular`.
5. **Critério 10:** um teste que roda a carga duas vezes sobre um lote de exemplo e não acha duplicatas, mais a conferência de uma amostra pelo usuário.

### Estado da fase 8 (atualizado em 2026-12-09)
- **Concluída em 16/12/2026** (lote-021). O uso diário segue `importacao/trabalho/ROTINA.md` (fora do git).
- **Feito:** 8.1 (scripts e `requirements.txt`), o contrato `importacao/schema-revisao.json` (formato que a etapa 8.2 segue), 8.4 (`carga.ts` e `carregar.ts`) e a parte automática do critério 10 (`tests/db/importacao.test.ts`: duas cargas sem duplicatas nem histórico novo, simulação sem gravar, upsert de uma mudança, validação que bloqueia a carga inteira e referências a lotes anteriores e a registros do app). Testes Python em `importacao/tests` (12). Transcrição real conferida com o modelo `tiny` num áudio sintético.
- **Pendente, depende do acervo:** o usuário coloca o material em `acervo/`; o Claude Code faz a 8.2; o usuário revisa (8.3); a carga local é conferida e o usuário confere uma amostra (critério 10, parte manual); por fim, a carga na nuvem, disparada pelo usuário.
- **Acervo real (2026-12-08/09):** `acervo/whatsapp/` com o zip do grupo "Notícias dona Leia" (10/11/2025 a 05/12/2026): 32.254 mensagens, 2.337 mídias no zip; 1.374 mídias saíram como `<Mídia oculta>` (não vieram na exportação). Decisões do usuário: só documentos clínicos entram (ficam de fora processo judicial, checklist da ação, orçamento e relatório de consumo do FOLFOX, notas fiscais, comprovante Pix, carteirinha e a folha de higiene em branco); lotes = `lote-001` com os documentos e depois um lote por mês da conversa.
  - `lote-001` (27 documentos → 78 itens: 12 médicos, 9 condições, 2 ocorrências, 2 consultas, 17 exames, 9 prescrições, 27 anexos) gerado por `importacao/trabalho/gerar_lote_001.py` (ignorado pelo git; contém dados). **Revisado e aprovado pelo usuário (78 itens) e carregado no Supabase local** em 2026-12-09, com as 31.074 mensagens; uma segunda carga deu tudo "inalterado". Ainda não está na nuvem: antes, a migração `20261209000100_rls_desempenho.sql` tem de subir (`db push --remote`), senão a busca em produção estoura o tempo limite.
  - Observação: o `npm run test:e2e` recria o banco local e apaga a carga; depois dele, rode `npx tsx importacao/carregar.ts` de novo.
  - Apoio à leitura: texto dos PDFs em `importacao/trabalho/pdfs/*.txt` (com a mensagem e o contexto de envio); `pymupdf`, `pillow` e `pypdf` instalados só no `.venv` (não estão no `requirements.txt`, que é o mínimo da transcrição).
  - Transcrição geral (modelo `medium`, 8 threads, ordem alfabética `AUD-*`, `AUDIO-*`, `PTT-*`) **parada de propósito** em 655/1.029 (até `PTT-20260125`); log em `importacao/trabalho/transcricao.log`. Não retomar sem o usuário pedir: a decisão é transcrever só o que foi escolhido. Se for retomada, o mesmo comando pula o que já foi feito.
- **Continuação (2026-12-09) — leia também `importacao/trabalho/CONTINUACAO.md`** (ignorado pelo git; tem a linha do tempo, as gravações escolhidas, os contatos, a lista das mensagens "resumo" e as transcrições dos dias de consulta). Decisões do usuário para os próximos lotes:
  - **Ignorar** vídeos (`.mp4`) e figurinhas (`.webp`).
  - **Importar os contatos** (`.vcf`, 52): propor médicos e profissionais novos e acrescentar telefones aos médicos do `lote-001` pela mesma `chave` (ex.: `lote-003-contatos`). Feito em 2026-12-11 (aguardando revisão): só profissionais que atenderam a paciente, a cuidadora Sandra e nenhuma clínica, por decisão do usuário. Como a carga recusa a mesma chave em dois lotes, os telefones de médicos já aprovados ficam em `importacao/revisao/atualizacoes-medicos.json`, com status próprio; o gerador grava as aprovadas no .json do lote de origem.
  - **Áudios:** só as gravações de consulta escolhidas (lista no `CONTINUACAO.md`, todas transcritas) e, nesses dias, os PTT curtos que continuam a consulta (36 transcritos; falta ler e decidir quais entram). Cada gravação aproveitada vira fonte `audio` de uma `consulta` do dia.
  - **Fotos:** a maioria fica de fora; o usuário aponta as que interessam (pode-se oferecer uma lista curta).
  - **Texto:** só mensagens de saúde, não as 32 mil. As mensagens com a palavra **"resumo"** são resumos manuais de consulta e são a melhor fonte (56 no total, 34 com mais de 300 caracteres).
  - **Novembro e dezembro de 2025:** mapear a internação da cirurgia (nov) e a da infecção hospitalar (dez) como ocorrências, com os exames e prescrições principais, e pular o resto desses meses (é repetitivo).
  - Material futuro: o usuário pode pôr no `acervo/` resumos, fotos e áudios que estão no Google Drive.
  - **Passo 1 feito (2026-12-09):** `lote-002-consultas` (7 médicos e 16 consultas, de dez/2025 a out/2026), gerado por `importacao/trabalho/gerar_lote_002.py`. Cada gravação escolhida virou fonte `audio` da consulta do dia, com os PTT que a continuam; as mensagens "resumo" de consulta viraram consultas também. Validado com a carga simulada, com tudo aprovado numa cópia: 23 criados, nenhum erro. **Aguardando a revisão do usuário.** As prescrições novas citadas nas consultas ficam para os lotes mensais.
  - Revisão parcial do usuário (2026-12-10): correções aplicadas ao lote-001 (direto no JSON, que vale depois de revisado; recarregado localmente, a nuvem precisa da mesma carga) e ao lote-002, que ganhou consultas citadas pelo usuário, as visitas à Telex (sempre registradas como consulta) e as gravações como anexos de áudio (as maiores que 24 MB são regravadas em AAC mono 32 kbps). Novas fontes no acervo: `google-drive/` (gravações de consultas, em transcrição) e `fotos-whatsapp/` (vão para os lotes mensais).
  - **Carga local (2026-12-11):** lote-001 (78 itens) e lote-002-consultas (108 itens) aprovados pelo usuário e carregados no Supabase local (10 médicos, 32 consultas novas e 1 atualizada, 1 ocorrência, 65 anexos com arquivo no Storage; nenhum erro; nova simulação sem mudanças).
  - **Carga na nuvem (2026-12-11, pelo Claude a pedido do usuário):** migração `rls_desempenho` aplicada; lotes 1 e 2 carregados (22 médicos, 34 consultas, 17 exames, 9 prescrições, 9 condições, 3 ocorrências, 92 anexos com arquivo no Storage, 31.073 mensagens; nenhum erro; nova simulação sem mudanças). A nuvem não tinha mensagens antes, então a mensagem excluída nunca chegou lá.
  - **Próximos passos, em ordem:** (1) ~~consultas dos dias gravados~~ (feito e carregado no local); (2) `lote-003-contatos`; (3) lotes mensais a partir de jan/2026 guiados pelos "resumo" e pelos termos de saúde, mais um lote de nov–dez/2025 só com as duas internações; (4) gerar cada lote com um script em `importacao/trabalho/` no molde de `gerar_lote_001.py` (preserva o `status` ao regerar).
  - **lote-004-nov-dez-2025 (2026-12-11):** as duas internações de nov–dez/2025 e o resto de dezembro (consultas, exames, remédios e anexos do período), gerado por `importacao/trabalho/gerar_lote_004.py`; correções em itens aprovados dos lotes 1 e 2 feitas direto nos .json. Aprovado pelo usuário e carregado no local e na nuvem (26 itens novos e 3 atualizados; nova simulação sem mudanças). Próximo: lote de jan/2026.
  - **lote-005-jan-2026 (2026-12-11):** janeiro de 2026 (cirurgião do cateter, mamografia, remédios do mês e documentos), gerado por `importacao/trabalho/gerar_lote_005.py`; correções em itens aprovados dos lotes 1, 2 e 4 direto nos .json; duas mensagens com dado sensível excluídas da carga e apagadas do banco local e da nuvem (`importacao/trabalho/apagar_mensagens.mts`). Aprovado pelo usuário e carregado no local e na nuvem (20 itens novos e 6 atualizados; nova simulação sem mudanças). Pendência: laudos no app da Dasa. Próximo: lote de fev/2026.
  - **lote-006-fev-2026 (2026-12-11):** fevereiro de 2026 (implante do cateter, consultas da clínica geral, do otorrino e da psicóloga, exames e remédios do mês), gerado por `importacao/trabalho/gerar_lote_006.py`; correções em itens aprovados dos lotes 1, 2 e 5 direto nos .json; oito mensagens com dado sensível excluídas da carga e apagadas do banco local e da nuvem. Aprovado pelo usuário e carregado no local e na nuvem (21 itens novos e 5 atualizados; nova simulação sem mudanças). Pendências: laudos no app da Dasa e na Leve Saúde. Próximo: lote de mar/2026.
  - **lote-007-mar-2026 (2026-12-11):** março de 2026 (início da quimioterapia FOLFOX, consultas da oncologista, exames de sangue e remédios da quimio), gerado por `importacao/trabalho/gerar_lote_007.py`. A quimioterapia é uma prescrição única com os ciclos nas observações, acrescentados a cada lote mensal; fotos de receituário com credenciais de portal entram tarjadas; gravações curtas do WhatsApp transcritas e anexadas em m4a. Correções em itens aprovados dos lotes 2 e 6 direto nos .json; nove mensagens com dado sensível excluídas da carga e apagadas do banco local e da nuvem. Aprovado pelo usuário e carregado no local e na nuvem (19 itens novos e 3 atualizados; nova simulação sem mudanças). Pendência: laudos dos exames de sangue. Próximo: lote de abr/2026.
  - **lote-008-abr-2026 (2026-12-11):** abril de 2026 (4º e 5º ciclos da quimioterapia, consulta gravada da oncologista, dor no braço, raio-X e ida à emergência por causa do cateter), gerado por `importacao/trabalho/gerar_lote_008.py`. Ciclos acrescentados à prescrição da quimioterapia (lote-007) e correções em itens aprovados do lote 6 direto nos .json; duas mensagens com dado sensível excluídas da carga e apagadas do banco local e da nuvem. Aprovado pelo usuário e carregado no local e na nuvem (20 itens novos e 4 atualizados; nova simulação sem mudanças). Pendências: laudos do exame de sangue e do raio-X; nome do relaxante muscular. Próximo: lote de mai/2026.
  - **lote-009-mai-2026 (2026-12-11):** maio de 2026 (6º e último ciclo da quimioterapia, suspensa pela oncologista; consultas de ortopedia, oncologia e do cirurgião do cateter; exames de sangue, ultrassom e tomografia), gerado por `importacao/trabalho/gerar_lote_009.py`. Nova fonte: a exportação de um segundo grupo de WhatsApp da família, usada só como fonte de arquivo (as mensagens dele não são importadas). Correções em itens aprovados dos lotes 1, 6, 7 e 8 direto nos .json; cinco mensagens com dado sensível excluídas da carga e apagadas do banco local e da nuvem. Aprovado pelo usuário e carregado no local e na nuvem (17 itens novos e 12 atualizados; nova simulação sem mudanças). Pendências: gravações de uma consulta (a consulta entrou com o resumo escrito e será completada); laudos do ultrassom e da tomografia. Próximo: lote de jun/2026.
  - **lote-010-jun-2026 (2026-12-12):** junho de 2026 (consulta que confirmou o fim da quimioterapia, ida à emergência, exames de sangue e de imagem, exames antigos encontrados pela família) mais complementos de meses anteriores com arquivos novos do acervo (laudos de exames, pedidos fotografados e gravações de quatro consultas), gerado por `importacao/trabalho/gerar_lote_010.py`. Itens novos de meses anteriores ficam neste lote; correções em itens aprovados dos lotes 1, 2, 4, 6, 7, 8 e 9 direto nos .json. Texto de laudos em PDF extraído sem documento de identificação nem token de validação. Mensagens com dado sensível excluídas da carga e apagadas do banco local e da nuvem. Aprovado pelo usuário e carregado no local e na nuvem (45 itens novos e 9 atualizados; nova simulação sem mudanças). Pendências: laudos a buscar no site do laboratório; gravações de julho já no acervo. Próximo: lote de jul/2026.
  - **lote-011-jul-2026 (2026-12-12):** julho de 2026 (consulta de pneumologia gravada, segunda opinião em neurocirurgia, nova rotina de remédios definida pela clínica, início de um anti-hipertensivo, tomografia dos seios da face e uma tomografia de tórax antiga), gerado por `importacao/trabalho/gerar_lote_011.py`, em paralelo com o lote de agosto (sessões coordenadas, cada uma no seu lote). Os fins de remédios que só se definem em agosto entraram neste lote. Correções em itens aprovados dos lotes 1, 2, 6, 9 e 10 direto nos .json; mensagens com dado sensível excluídas da carga e apagadas do banco local e da nuvem. Aprovado pelo usuário e carregado no local e na nuvem (34 itens novos e 11 atualizados; nova simulação sem mudanças). Pendências: exames oftalmológicos, um resultado de exame de sangue, o laudo em PDF da tomografia e duas gravações não exportadas. Próximo: lote de ago/2026 (já em andamento).
  - **lote-012-ago-2026 (2026-12-12):** agosto de 2026 (audiometria e endoscopia, manutenção do cateter, corticoide e novo protetor gástrico receitados nas consultas do mês, retomada de um antialérgico e um suplemento alimentar), gerado por `importacao/trabalho/gerar_lote_012.py`, em paralelo com o lote de julho. Correções em itens aprovados dos lotes 1, 2 e 11 direto nos .json, inclusive o texto de dois anexos sem documento de identificação; as versões antigas desses textos foram apagadas do histórico com `importacao/trabalho/limpar_historico_cpf.mts`. Mensagens com dado sensível ou sobre a saúde de terceiros excluídas da carga e apagadas do banco local e da nuvem. Aprovado pelo usuário e carregado no local e na nuvem (12 itens novos e 7 atualizados; nova simulação sem mudanças). Pendências: documento de identificação no texto de outros anexos já carregados (limpeza à parte) e um resultado de exame de sangue. Próximo: lote de set/2026.
  - **lote-013-set-2026 (2026-12-12):** setembro de 2026 (queda em casa, xarope para a volta da tosse, laudo da audiometria de agosto e receita do ortopedista), gerado por `importacao/trabalho/gerar_lote_013.py`. As consultas do mês já estavam aprovadas e foram completadas: a ortopedia com as remarcações, as condutas e os remédios receitados que a família decidiu não dar (registrados só na consulta); a oncologia com os sintomas em casa desde o fim de agosto. Correções em itens aprovados dos lotes 1, 2 e 12 direto nos .json, inclusive o texto de um anexo sem documento de identificação nem código de acesso (versão antiga apagada do histórico). Uma imagem anexada com trechos tarjados. Mensagens com dado sensível ou sobre a saúde de terceiros excluídas da carga e apagadas do banco local e da nuvem. Aprovado pelo usuário e carregado no local e na nuvem (5 itens novos e 4 atualizados; nova simulação sem mudanças). Pendências: gravação de uma consulta, pedida à família; fim do xarope (no lote de outubro). Próximo: lote de out/2026 (rascunho do plano já em andamento).
  - **lote-014-out-2026 (2026-12-12):** outubro de 2026 (exame de sangue de controle pedido pela oncologia, com coleta em casa, e o pedido anexado), gerado por `importacao/trabalho/gerar_lote_014.py`, depois de transcrever os áudios do mês. A ortopedia do mês, já aprovada, foi completada com o nome do médico e o local, as faltas a uma marcação anterior e os sintomas em casa na primeira quinzena; o xarope da tosse ganhou o fim. Correções em itens aprovados dos lotes 2 e 13 direto nos .json, com `importacao/trabalho/corrigir_lotes_014.py`. Mensagens com dado sensível ou sobre a saúde de terceiros excluídas da carga e apagadas do banco local e da nuvem. Aprovado pelo usuário e carregado no local e na nuvem (4 itens novos e 3 atualizados; nova simulação sem mudanças). Pendências: resultado do exame de sangue; um suplemento receitado, a esclarecer com a família; a tomografia e os sintomas do fim do mês ficam para novembro. Próximo: lote de nov/2026.
  - **lote-015-nov-2026 (2026-12-12):** novembro de 2026 (teleorientação do pneumologista numa crise de tosse, tomografia de controle com os laudos, limpeza do cateter, um mal-estar registrado como ocorrência, os remédios novos e os ajustes da consulta clínica de 19/11 e anexos), gerado por `importacao/trabalho/gerar_lote_015.py`, depois de transcrever os áudios do mês e um áudio novo do acervo complementar. Laudos baixados do portal do laboratório por outra sessão. Correções em itens aprovados dos lotes 1, 2, 11, 12 e 14 direto nos .json, com `importacao/trabalho/corrigir_lotes_015.py` (o exame de sangue de outubro ganhou o resultado). Mensagens com dado sensível ou sobre a saúde de terceiros excluídas da carga e apagadas do banco local e da nuvem. Aprovado pelo usuário e carregado no local e na nuvem (22 itens novos e 9 atualizados; nova simulação sem mudanças). Pendências: um suplemento receitado, a esclarecer com a família. Próximo: lote de dez/2026 (o acervo complementar já tem material de 10 a 12/12).
  - **lote-016-dez-2026 (2026-12-13):** dezembro de 2026 até o dia 12 (consulta de otorrino com limpeza de cera, encaminhamento ao centro auditivo e um sangramento no ouvido depois da consulta; um mal-estar e uma queimadura pela compressa de gelo registrados como ocorrências; dois anexos), gerado por `importacao/trabalho/gerar_lote_016.py`. O export do WhatsApp termina em 05/12: o resto do mês veio do acervo complementar, citado como fonte de arquivo. Cadastro do otorrino completado no lote 2 com `importacao/trabalho/corrigir_lotes_016.py`. Uma mensagem sobre a saúde de terceiros excluída da carga e apagada do banco local e da nuvem. Aprovado pelo usuário e carregado no local e na nuvem (5 itens novos e 1 atualizado; nova simulação sem mudanças). Pendências: um suplemento receitado, a esclarecer com a família. As conversas estão cobertas até 12/12/2026 (o arquivo complementar continua o export); não há conversa pendente.
  - **lote-017-notion-historico (2026-12-13):** histórico anterior ao WhatsApp (2016 a jan/2025), vindo de uma tabela do Notion exportada em Markdown com mídias (páginas por especialidade, fotos, gravações e vídeos de consultas) e de uma gravação de consulta de 2024 do acervo; gerado por `importacao/trabalho/gerar_lote_017.py`, com fonte do tipo `notion`. Cria 8 médicos, 18 consultas, 1 ocorrência, 11 exames, 6 prescrições antigas, 5 condições e 58 anexos (gravações reduzidas a AAC). Inclui dois documentos de set/2026 achados depois (um encaminhamento e a receita completa de uma consulta). Credenciais e dados de identificação das páginas e dos PDFs ficaram de fora. Correções em itens dos lotes 1, 6, 11 e 13 com `importacao/trabalho/corrigir_lotes_017.py` (origem de suplementos e da estatina, exame ligado à consulta que o pediu, condutas completas da consulta de set/2026). Aprovado pelo usuário e carregado no local e na nuvem (107 criados, 7 atualizados; nova simulação sem mudanças). Fase 8 em dia: o próximo lote (018) só quando houver conversas ou documentos novos.
  - **lote-018-agendamentos-dez-2026 (2026-12-14):** duas consultas agendadas informadas pelo usuário (retorno no consultório do otorrino e retorno oncológico remarcado), geradas por `importacao/trabalho/gerar_lote_018.py`. O mesmo script acrescentou, no lote 2, o histórico das remarcações às condutas da consulta oncológica de set/2026. Carregado no local e na nuvem (2 criados, 1 atualizado; nova simulação sem mudanças).
  - **lote-019-complemento-14-12 (2026-12-14):** fotos de papéis guardados pela família (receitas, laudos, imagens de exames, cartões de sessões de fisioterapia e de vacinação, de 2015 a 2026), a gravação e a conversa da consulta de otorrino de 14/12, geradas por `importacao/trabalho/gerar_lote_019.py`. Cria 2 médicos, 2 consultas antigas, 2 prescrições, 2 ocorrências e 30 anexos. O mesmo script leva aos lotes de origem as edições feitas pelo app (especialidades simplificadas, retorno remarcado, anexos excluídos → `rejeitado`), para que a carga não as desfaça, e corrige datas, resultados de exames e uma prescrição pelos papéis. A consulta de 14/12 passou a realizada no próprio lote 18. Carregado no local e na nuvem (38 criados; nova simulação sem mudanças). Lição: o app grava quebras de linha `\r\n`, e a carga as reescreve como `\n`. Antes de cada carga, `importacao/trabalho/edicoes-app.mts` lista as edições feitas pelo app.
  - **Limpeza de dados sensíveis (2026-12-14):** documentos de identificação, número do plano, códigos de acesso e tokens retirados do texto de 10 anexos já carregados (incluindo uma transcrição em que o documento é ditado). As versões antigas foram apagadas do histórico com `importacao/trabalho/limpar_historico_cpf.mts`, que ganhou a opção `--regex`. Uma varredura (`importacao/trabalho/varrer-sensivel.mts`) não encontrou mais nada no local nem na nuvem.
  - **lote-020-laudos-dasa (2026-12-14):** laudos baixados do portal do laboratório e ainda não carregados, gerados por `importacao/trabalho/gerar_lote_020.py`. Cria 2 exames de sangue (um amplo, de dez/2025, e os diários de uma internação, reunidos num registro só) e 13 anexos em PDF, e completa com o laudo 4 exames que estavam sem resultado. Os exames da internação da cirurgia não entram, por decisão do usuário. Carregado no local e na nuvem (15 criados, 4 atualizados; nova simulação sem mudanças).
  - **Amostra do critério 10 (produção, 2026-12-11):** o usuário conferiu no app as consultas de 29/05, 16/01 e 19/11; tudo correto.
- **Comandos** (da raiz do projeto):
  - Ambiente Python, uma vez: `python -m venv importacao/.venv` e `importacao/.venv/Scripts/python -m pip install --use-feature=truststore -r importacao/requirements.txt`.
  - Mensagens: `importacao/.venv/Scripts/python importacao/extrair_whatsapp.py acervo/<conversa>.zip`. Gera `importacao/trabalho/mensagens.jsonl` e extrai as mídias para `importacao/trabalho/whatsapp/<zip>/`.
  - Áudios (demorado; pode ser interrompido e retomado): `importacao/.venv/Scripts/python importacao/transcrever.py acervo importacao/trabalho/whatsapp`. Gera `importacao/trabalho/transcricoes/*.json`.
  - Carga local: `npx tsx importacao/carregar.ts --simular` e depois sem `--simular`. Lê `importacao/revisao/lote-*.json` e, se existir, `importacao/trabalho/mensagens.jsonl`.
  - Carga na nuvem: `importacao/.env.nuvem` (ignorado pelo git; já existe) tem `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` do projeto na nuvem; rode `npx tsx importacao/carregar.ts --env importacao/.env.nuvem --simular --confirmar-remoto` e, conferido, o mesmo sem `--simular`.

## Fase 9 — v1.1: MCP somente leitura
1. Migração: role `mcp_leitor` (LOGIN, senha) com `SELECT` só nas tabelas e views de conteúdo, sem `membros` nem `auth`, policies RLS `for select to mcp_leitor` e `default_transaction_read_only = on` e `statement_timeout = '5s'` no próprio role.
2. `app/api/mcp/[transport]/route.ts` com o `mcp-handler` (Vercel) e o driver `pg` no `MCP_READONLY_DATABASE_URL` (pooler do Supabase). Ferramentas:
   - `descrever_esquema`: lê os `COMMENT ON`.
   - `consultar_sql`: aceita só uma instrução `SELECT`/`WITH`, validada por um parser (`pgsql-ast-parser` ou `libpg-query`), roda dentro de `BEGIN READ ONLY` e limita a 200 linhas.
   - `buscar_texto`: chama `buscar()`.
   - `abrir_registro`: devolve o registro e `APP_URL/<entidade>/<id>`.

   Resultados vazios voltam com uma mensagem explícita.
3. OAuth exigido pelo conector do Claude.ai. **Spike primeiro:** usar o Supabase Auth como servidor OAuth 2.1 (login Google, registro dinâmico de cliente) e validar o token no endpoint com `withMcpAuth`, aceitando só `MCP_ALLOWED_EMAIL` e devolvendo 403 aos demais. Se o recurso do Supabase não servir, implementar um servidor OAuth mínimo no próprio Next.js. As variáveis finais entram na spec.
4. **Testes:** critério 13 (rejeita INSERT, UPDATE, DELETE, DDL e várias instruções; o role não lê `membros`) e critério 12 e 14 à mão no Claude.ai, com as três perguntas da spec sobre os dados reais.

## Melhorias de navegação e vínculos (2026-12-14)
Pedidas pelo usuário depois da fase 8.
1. **Navegação:** barra Início · Médicos · Novo · Pesquisa · Mais. A rota `/linha-do-tempo` foi mantida, com o título "Pesquisa"; Remédios foi para Mais.
2. **Início:** "Próximos" + lista de consultas realizadas.
3. **Listas no formato da linha do tempo** (`components/ItemRegistro.tsx`, `itemDaLista` em `lib/entidades/dados.ts`): consultas (médico em destaque, especialidade e motivo, data sem hora), exames, condições e ocorrências.
4. **Vínculos:** a consulta mostra "Exames desta consulta". As menções "consulta de DD/MM[/AAAA]" nos textos longos viram link para a consulta do dia (`lib/entidades/links-consulta.ts`), só quando há exatamente uma consulta naquela data. O seletor de consulta dos formulários deixou de ter limite de 100.
5. **Condições:** `data_aproximada` (migração `20261214000100`) e `desde` obrigatório no formulário e no banco (`20261214000200`, aplicada depois de preenchidas as datas que faltavam).
- **Dados:** as datas e os vínculos aprovados pelo usuário foram corrigidos nos lotes de origem, com `nota_revisao`, e carregados no local e na nuvem. Migrações aplicadas na nuvem.
- **Verificação:** typecheck, lint, build e unitários. E2E atualizado, mas não rodado: o `globalSetup` reseta o banco local, que guarda a cópia dos dados reais.

## Banco de testes separado (2026-12-14)
O E2E resetava o Supabase local, que também guardava a cópia dos dados reais. Por isso ele deixou de ser rodado, e os testes de banco deixavam sobras no meio dos dados.
- Segundo Supabase local só para testes: `scripts/banco-testes.mjs` gera `supabase-testes/` (fora do git) a partir de `supabase/`, com outro `project_id`, portas +100 (API 54421), studio/analytics/edge runtime desligados, as mesmas migrações e o seed fictício `supabase/seed-testes.sql`. O `subir` grava o `.env.testes`.
- `tests/env-testes.ts`: Vitest e Playwright carregam o `.env.testes` e param com erro se a URL não for a porta 54421. O servidor do E2E (3100) recebe essas variáveis em `webServer.env`. O `globalSetup` reseta só o banco de testes, e `npm run db:reset` passou a fazer o mesmo.
- O banco local principal ficou com o seed só de acesso (usuários de teste para o login local).
- Verificação: Vitest 39/39 e E2E 50/50 no banco de testes.

## Link da medicação e favoritos (2026-12-14)
Itens 9 a 11 pedidos pelo usuário (commit `a1b0799`).
9. **Mais:** entre Preferências e Sair, um cartão "Aplicativo para controle da medicação:" com o link para https://alerta-mae.web.app/ (abre em nova aba).
10. **Consultas favoritas:**
    - A estrela no cabeçalho do detalhe, ao lado de "Editar", marca e desmarca a consulta (`components/BotaoFavorito.tsx`, action `alternarFavorito` em `lib/entidades/acoes.ts`).
    - Nas listas de consultas (Início, Consultas e detalhe do médico), a favorita tem fundo cinza leve e uma estrela âmbar ao lado do título (`destaque` em `DadosItem`).
    - O filtro do Início ganhou "Mostrar apenas favoritos" (`?favoritas=1`).
    - O favorito vale para toda a família. Editar a consulta não o apaga, e a troca aparece no Histórico.
11. **Médicos favoritos:** a mesma estrela fica no detalhe do médico. O único efeito é a ordem (`compararMedicos` em `lib/entidades/ordem-medicos.ts`):
    - primeiro os favoritos, depois os "Dr./Dra.", depois os demais;
    - em cada grupo, ordem alfabética pelo nome sem o título;
    - vale na lista Médicos, no dropdown do filtro do Início (que continua só com médicos que têm consulta realizada) e no seletor de médico dos formulários.
- **Banco:** migração `20261214000300_favoritos.sql` (`favorito boolean not null default false` em `consultas` e `medicos`), aplicada no local principal (`migration up`, sem reset) e na nuvem antes do deploy do código.
- **Verificação:** typecheck, lint, Vitest 42/42 (unitário novo de `compararMedicos`) e E2E 56/56 (novo `tests/e2e/favoritos.spec.ts`). Também conferi as telas em capturas no banco de testes.

## Gravar e fotografar durante a consulta (2026-12-14)
Pedido do usuário para encurtar o caminho de hoje (gravação em app externo → WhatsApp → pasta → lote → nuvem).
- **Bloco "Durante a consulta"** no detalhe da consulta (`components/DuranteConsulta.tsx`). Fica no topo quando a consulta é de hoje e ainda está agendada, ou quando a página abre com `?gravar=1`; nos outros casos, fica acima dos Anexos.
- **Gravador (Android e computador):** `components/GravadorProvider.tsx` fica no layout `(app)`, então navegar pelo próprio app não interrompe a gravação; fora da consulta, uma barra vermelha mostra que está gravando e leva de volta a ela.
  - MediaRecorder grava em webm/opus a 32 kbps, cerca de 15 MB por hora.
  - Pedaços de 10 s são guardados no IndexedDB do aparelho (`lib/anexos/gravacoes-locais.ts`).
  - Uma parte nova começa a cada 60 min ou com 20 MB. Cada parte vira um anexo `gravacao-AAAA-MM-DD-HHhMM-parte-N.webm`.
  - Wake Lock e "Tela preta" (dois toques para voltar). Também há Pausar/Retomar e medidor de nível do microfone.
  - Se a gravação parar sem ser pedida (o sistema fechou o microfone), aparece "Continuar gravando", que segue numa parte nova.
  - Gravações não enviadas (navegador fechou ou faltou internet) aparecem como "Gravação não enviada — Enviar agora / Descartar".
  - Regras puras em `lib/anexos/gravacao.ts`.
- **iPhone:** em vez do gravador, uma orientação para gravar no app Gravador (Memos de Voz) e o botão "Anexar áudio". O motivo: o Safari para o microfone ao bloquear a tela ou trocar de app.
- **Fotografar:** `capture="environment"` abre a câmera; a foto vai direto para os anexos. `EnviarAnexo` ganhou parâmetros, e o envio ficou em `lib/anexos/enviar.ts`.
- **Consulta nova:** o formulário já vem com a data e hora atuais (editáveis); ao salvar, a consulta abre com `?gravar=1` (campo oculto `_depois`), com o bloco no topo. No Início, a consulta agendada para hoje ganha o botão "Gravar".
  - O atalho "Consulta agora" existiu só na primeira versão e foi retirado a pedido do usuário. Com a regra de salvar antes, ele só repetia "Consulta", e essas duas comodidades passaram para a consulta normal.
- **Importação:** gravações feitas pelo app ficam com `origem = app` e não passam pelos lotes. Se a mesma gravação aparecer no WhatsApp, não importar de novo.
- **Verificação:** typecheck, lint, Vitest 51/51 (novo `tests/unit/gravacao.test.ts`) e E2E 64/64 (novo `tests/e2e/gravacao.spec.ts`, com microfone falso do Chromium). Falta o teste de campo num Android real: 10 min com a tela apagada e o WhatsApp aberto no meio.
- **Desvio do plano:** não usei `fake-indexeddb` no unitário. O IndexedDB real é exercitado no E2E (recarregar a página no meio e enviar a pendente).

## Remédios condicionais (2026-12-15)
Pedido do usuário: alguns remédios em uso só são tomados em certas situações (SOS, "em caso de dor"). Eles precisam de um campo próprio e de ficar no fim da lista.
- **Banco:** migração `20261215000100_prescricoes_condicao.sql` cria a coluna `prescricoes.condicao` (nula = uso contínuo). A condição entra na `busca`, que foi recriada com o índice, e na view `prescricoes_em_uso`. `alterar_dose` passa a condição para a nova prescrição. Aplicada no local e na nuvem.
- **Formulário:** logo depois de "Como tomar" vem a caixa "Condicional", tipo de campo novo `condicional` em `components/FormEntidade.tsx`. Marcada, ela abre "Condição para tomar", que é obrigatória. Desmarcada, a condição não é enviada e fica nula. A caixa não é coluna: o schema descarta `condicional`. Na carga dos lotes a caixa não vem, e vale a condição do lote.
- **Lista:** em `/remedios` › Em uso, os de uso contínuo vêm primeiro e depois a seção "Só em certas situações". O Histórico e a lista genérica também mostram a condição.
- **Dados:** 14 prescrições corrigidas nos lotes, nos dois bancos (ver `CONTINUACAO.md`).
- **Verificação:**
  - Typecheck, lint e Vitest 55/55, com o novo `tests/unit/prescricao-condicao.test.ts` e o `alterar-dose` herdando a condição.
  - E2E: o teste novo do remédio condicional passou. O "critério 6" de exames falha depois das 21h de Brasília, porque o seed usa `current_date` em UTC e o teste usa a data de São Paulo. É um problema que já existia.

## Novidades do WhatsApp por export do celular (2026-12-16)
Pedido do usuário: atualizar a base sem separar as novidades à mão. Agora, `/atualizar-whatsapp` acrescenta só as novidades de um export novo da conversa.
- **Fluxo:** o usuário exporta pelo celular, com mídia. A skill `.claude/skills/atualizar-whatsapp` acha o ponto de partida, traduz pedidos como "a partir do dia 02/12/26, ignorando o dia 05/12 entre 14h e 18h" para as opções e mescla. Daí em diante segue o fluxo de lote de sempre.
- **Ponto de partida** (`importacao/ultima-mensagem-whatsapp.ts`): a última mensagem da conversa principal no local, na nuvem e no `mensagens.jsonl`, só leitura. Vale a mais antiga das três.
- **Mesclagem** (`importacao/mesclar_whatsapp.py`):
  - **Refs:** lê o export com o `extrair_whatsapp.py` e calcula as refs sob o nome canônico da conversa (`conversa_principal` em `importacao/trabalho/config-whatsapp.json`, fora do git). Assim, uma mensagem já importada tem a mesma ref.
  - **Repetidas e sobreposição:** as repetidas saem pela ref ou por (minuto, autor, texto). O dia da última mensagem é relido de propósito, e toda mensagem dele precisa estar no jsonl; senão, nada é gravado.
  - **Opções:** `--desde`, `--ate`, `--ignorar` (repetível) e `--selecionar`, que vale para outras conversas: delas só entram as mensagens escolhidas.
  - **Relatório:** `novidades-<data>.md`, com as mídias, as que não vieram no export e as suspeitas de dado sensível.
  - **Espaço em disco:** um export com mídia passa de 1 GB, e o histórico já importado não precisa ficar repetido. Por isso a simulação só lê o texto do zip. Ao gravar, saem do zip só as mídias das mensagens novas. Com `--apagar-export`, sobra ao lado do zip um `.txt` só com o trecho novo, e o zip é apagado. O export original (`export_original` no config) nunca é apagado.
- **Conferido com o export de 08/12:** desde 05/12, 7 repetidas; desde 01/11, 556 repetidas. Em nenhum dos dois houve mensagem nova ou divergente.
- **Testes:** `importacao/tests/test_mesclar_whatsapp.py` (13 testes, com dados fictícios).
- **Primeiro uso (16/12):** export do grupo de 16/12 mesclado a partir de 15/12 00:13 (10 mensagens novas, zip apagado) e carregado no lote-021 (consulta de oncologia de 16/12, com gravação, transcrição, cartão de retorno e pedido de exames), no local e na nuvem.
- **Desvio:** primeiro tentei ler as novidades pelo WhatsApp Web, automatizado e só leitura. O usuário desistiu dessa via. Ela era frágil: o histórico vinha aos poucos do celular, e a página só preenche as mensagens que estão na tela. Também envolvia automação no WhatsApp. O código foi removido.

## Pendências (2026-12-16)
Pedido do usuário (2026-12-11): ter onde registrar o que falta resolver, em vez de tópicos nas condutas.
- **Decisões:** uma lista só, com médico opcional; no Início, entre "Próximos" e "Consultas"; com prazo e aviso por e-mail.
- **Banco:** migração `20261216000100_pendencias.sql`. Um trigger preenche `resolvida_em`.
- **App:** entidade no CRUD genérico, mais `components/ListaPendencias.tsx` (resolver e reabrir) no Início, em `/pendencias`, na consulta e no médico. No Início dá para adicionar só com o texto; aparecem até 5.
- **Ordem:** vencidas e com prazo em até 30 dias; depois as sem prazo, da mais nova para a mais antiga; por último as de prazo distante, para não esconderem as demais no Início.
- **E-mail:** véspera do prazo, e a lista no lembrete da consulta com o médico. Mudar o prazo depois do aviso não gera outro.
- **Fora da importação:** pendências não entram nos lotes, porque a carga desfaria o que a família resolveu.
- **Fora do escopo:** responsável por pendência, busca, linha do tempo e recorrência.

## Verificação geral
- A cada fase: `npm run lint`, `npm run build`, `npm test` e `npm run test:e2e` contra o Supabase local (`npm run db:reset` recria o banco com o seed).
- Mapa dos critérios de aceite:

  | Critério | Onde é verificado |
  |---|---|
  | 1 | Fase 2 (E2E) e fase 7 (manual) |
  | 2 e 5 | Fase 1 |
  | 3 | Fase 3 |
  | 4 e 6 | Fase 4 |
  | 7 | Fase 5 |
  | 8 | Fase 6 |
  | 9 | Fase 3 (teste) e fase 7 (manual) |
  | 10 | Fase 8 |
  | 11 | Toda fase, mais um `git grep` por chaves antes de cada commit |
  | 12 a 14 | Fase 9 |
- Antes de dizer que uma fase terminou, rodar a skill `verification-before-completion`. A UI é conferida com o `playwright-cli` (capturas em 390 px).

## Desvios

Decisões do usuário no início da execução (2026-12-08): executar só as fases 0 a 6 nesta sessão; um commit por fase; e-mails fictícios no seed (o e-mail real do admin entra só na fase 7).

| Tarefa | O que mudou | Por quê |
|---|---|---|
| 0.2 | `cacheComponents` e `partialPrefetching`, que o `create-next-app` 16.5 liga por padrão, foram desligados no `next.config.ts`. | Todas as telas leem a sessão e mostram dados por usuário, então um shell estático não ajuda, e cada leitura de cookie exigiria `Suspense`. Sem mudança visível ao usuário. |
| 0.2 | A CLI do Supabase foi instalada como devDependency (`supabase`) em vez de baixada pelo `npx` a cada chamada; `dotenv` também entrou como devDependency, para os testes lerem o `.env.local`. | Versão fixa e reprodutível; os comandos continuam sendo `npx supabase ...`. |
| 1.12 | O seed cria também `inativo@exemplo.test` (membro desativado), além de admin, editor e não convidado. | Para testar o caso de borda "membro desativado" da spec. |
| 2.2 / 2.6 | Login por senha só para testes: a tela `/login` mostra um formulário extra quando `HABILITAR_LOGIN_SENHA=1` **e** o Supabase é local (127.0.0.1/localhost). Ele chama a mesma `concluirLogin()` do `/auth/callback`. Nova variável só local: `HABILITAR_LOGIN_SENHA`. | O plano pede sessão de teste por senha; assim o E2E exercita a mesma checagem de convite do callback do Google. Em produção o formulário não aparece (a URL não é local e a variável não existe). |
| 2.1 | Além do proxy, o layout `(app)` confere em cada requisição se o membro continua ativo (`obterMembro`); se não, encerra a sessão via `/auth/sair`. | Um membro desativado com sessão aberta perde o acesso na hora, como diz a spec. |
| 2.4 | Na tela Família, o admin não pode mudar o próprio papel nem se desativar. | Evita ficar sem nenhum admin. |
| 2.6 | O E2E recria o banco (`supabase db reset`) num `globalSetup` antes da suíte (`E2E_SEM_RESET=1` pula). | Dados previsíveis para os testes. |
| 3 | Em vez de um `lib/entidades/<entidade>.ts` com tudo, cada arquivo de entidade traz o schema zod e a definição dos campos; as consultas ficam em `lib/entidades/dados.ts` e as Server Actions (criar/editar, excluir, restaurar) são únicas e parametrizadas pela entidade (`lib/entidades/acoes.ts`). As rotas `/<entidade>`, `/novo`, `/[id]` e `/[id]/editar` saem de uma rota dinâmica `app/(app)/[entidade]/…`; as telas específicas da fase 4 são rotas estáticas que têm precedência. | Seis CRUDs iguais com um só código; as URLs são as do plano. |
| 3 | As Server Actions não chamam `redirect()`: devolvem o destino e o cliente navega (`router.push`). Vale também para o login por senha. | O `redirect()` dentro de action faz o Next buscar a página de destino internamente; neste ambiente (Windows, Node 25) essa busca falhou de forma intermitente (`ECONNRESET`, "other side closed") e às vezes travou a action. Sem mudança visível. |
| 3 | Links das listas sem prefetch (`prefetch={false}`). | Cada item disparava a renderização completa do detalhe; com listas longas isso saturava o servidor e travava a navegação. |
| 3 | No detalhe da consulta aparece a seção "Prescrições desta consulta"; anexos podem ser removidos (exclusão lógica). | Para conferir o fluxo "registrar consulta" e corrigir anexos enviados por engano, sem exclusão física. |
| 4.2 | Na tela Exames, os agendados aparecem numa seção "Agendados" acima; a lista "Realizados" vem por data decrescente e o primeiro tem a data em destaque. | Um exame agendado para o futuro ficaria no topo e esconderia a resposta a "quando foi o último exame de sangue?" (critério 6). |
| 4.1 | A tela "Alterar dose" de uma prescrição já encerrada mostra um aviso com links para o histórico, em vez de 404. O formulário navega na continuação da action (não num `useEffect`). | Logo após alterar a dose, a revalidação re-renderizava a própria tela com a prescrição já encerrada (404) e desmontava o formulário antes da navegação. |
| 4.3 | O detalhe do médico é a mesma rota genérica de detalhe, com as seções extras quando a entidade é `medicos`; o detalhe da prescrição mostra a cadeia (substituiu / substituída por) e o botão "Alterar dose". | Sem rota duplicada. |
| 5.1 | A paginação por cursor é por link "Ver mais antigos" (próxima página na URL), não por rolagem infinita. A busca com termo devolve até 200 resultados por relevância, sem cursor. | Funciona sem JavaScript extra e a URL pode ser compartilhada. |
| 5.1 / 3 | Conversões de data e hora de São Paulo usam o deslocamento real da data (`-02:00` nos horários de verão até 2019), não um `-03:00` fixo (`isoDeHorarioSP` em `lib/formato.ts`). | Com `-03:00` fixo, o filtro de período perdia registros à meia-noite de datas antigas, e consultas antigas digitadas no formulário ficariam 1 h deslocadas — relevante para o acervo. |
| 6.2 | O cron, além dos eventos de amanhã, reprocessa os eventos de hoje que ainda não aconteceram, mas só para os membros cujo envio falhou. A lógica fica em `lib/lembretes/processar.ts` e a rota usa `criarHandlerLembretes(fabricaDoEnviador)`; o teste injeta o `EnviadorFake` (sem modo de teste no código de produção). Nos testes, `server-only` vira um módulo vazio (alias no Vitest). | Com um cron por dia, "o próximo cron tenta de novo, se o evento ainda for futuro" (spec) só é possível no dia do próprio evento. |
| 7.1 | O projeto Supabase na nuvem (`gmjjkdpvweqmtunvxxwv`) foi criado pelo usuário em **us-east-1**, não em São Paulo. Mantido. | A região não muda sem recriar o projeto; a região padrão das funções na Vercel (iad1) também é o leste dos EUA, então app e banco ficam próximos. |
| 7.1 | Esta versão da CLI do Supabase aponta para o banco local por padrão: o push na nuvem é `npx supabase db push --remote`, e SQL avulso é `npx supabase db query --remote`. | Mudança da CLI. |
| 7.1 | O admin não foi cadastrado pelo agente: a gravação em produção pela CLI exige confirmação (`--yes`) e ela foi negada pelas permissões da sessão. Fica para o usuário (SQL Editor ou o comando com `--yes`). | Gravação em produção só com ação explícita do usuário. |
| 7.2 | `vercel.json` ganhou `"framework": "nextjs"`. | O projeto da Vercel foi criado com o preset "Other" e o primeiro deploy servia 404 em todas as rotas. |
| 7.2 | `APP_URL` = `https://saude-mae-six.vercel.app`. | O `saude-mae.vercel.app` pertence a outro app; o domínio público deste projeto é o `-six`. (O `saude-mae-ricardoaguiar43.vercel.app` fica atrás da proteção de SSO da Vercel.) |
| 7.2 | O `vercel link` acrescenta `.vercel` e `.env*` repetidos ao `.gitignore`; a mudança foi desfeita. | O `.env*` no fim anularia o `!.env.example`. |
| 8 | Decisões do usuário no início da fase 8 (2026-12-08): construir os scripts e testar com dados sintéticos agora, porque `acervo/` ainda não existe (8.2, 8.3 e a amostra do critério 10 ficam para quando o acervo chegar); carga local pelo agente e carga na nuvem pelo usuário; um commit da fase. | — |
| 8.1 | `requirements.txt` fixa `av<16` e inclui `tzdata`. O ambiente fica em `importacao/.venv` (ignorado), e o pip desta máquina precisa de `--use-feature=truststore`. | O faster-whisper 1.2.1 chama `av.open(metadata_errors=...)`, que o PyAV 19 removeu (falhou no teste de fumaça). O `zoneinfo` não tem banco de fusos no Windows. O pip falhava em `CERTIFICATE_VERIFY_FAILED`: a cadeia só é válida pelo repositório de certificados do Windows. A verificação TLS continua ligada. |
| 8.1 | `extrair_whatsapp.py` aceita o zip, a pasta ou o `_chat.txt`, extrai as mídias do zip para `trabalho/whatsapp/<zip>/` e descarta as mensagens de sistema. A `ref` de cada mensagem é um hash do conteúdo, estável entre execuções. | O `transcrever.py` e a etapa 8.2 precisam das mídias, e a `ref` vira `origem_ref` (carga idempotente). |
| 8.4 | A carga foi dividida em `importacao/carga.ts` (lógica, testada pelo Vitest) e `importacao/carregar.ts` (linha de comando), que roda com `tsx`, nova devDependency. | Reusar os schemas zod do app exige resolver o alias `@/`, e o Node puro não o resolve. |
| 8.4 | Regras da carga: qualquer erro de validação impede a gravação de tudo; um campo desconhecido é erro (não é descartado em silêncio); um campo ausente vale `null`, como um campo vazio do formulário; a chave começa pelo prefixo da entidade (`consulta:` etc.); uma referência pode ser a chave de um item aprovado, de um item já carregado antes ou o uuid de um registro do app; um item sem mudança não é regravado. | O upsert simples regravaria tudo, e o trigger de auditoria gera uma linha de histórico a cada UPDATE. As demais regras evitam carga parcial ou dados perdidos sem aviso. |
| 8.4 | As mensagens do `mensagens.jsonl` com texto ou mídia entram todas em `mensagens_importadas` (sem revisão item a item). A mensagem citada como fonte `whatsapp` de um item aprovado fica ligada a ele (a de um anexo, à entidade do anexo). | Cumpre a spec (as mensagens vão para a busca), e revisar milhares de mensagens uma a uma não é viável. A revisão vale para os registros propostos. |
| 8.4 | Se o destino não for local, a carga exige `--confirmar-remoto`. | A carga na nuvem é do usuário. Isso evita gravar em produção por engano com um `.env` trocado. |
| 8.5 | O teste do critério 10 acrescenta um sufixo único às chaves a cada execução. | O Vitest não recria o banco entre execuções, e o `origem_ref` é único. |
| 8.4 | A carga remove o caractere nulo (`\u0000`) dos textos antes de gravar (teste de regressão em `tests/db/importacao.test.ts`). | O texto extraído de um PDF real (relatório da geriatria) trazia `\u0000`, que o Postgres recusa em `text`; a primeira carga parou nesse anexo. |
| 1.6 (achado na 8) | Nova migração `20261209000100_rls_desempenho.sql`: as policies passam a usar `(select public.is_membro_ativo())` em vez de `public.is_membro_ativo()`. As regras de acesso não mudam (testes de RLS passando). | Com as 31 mil mensagens, a função era avaliada por linha: `buscar()` levava 8,8 s com RLS (27 ms sem) e estourava o `statement_timeout`, derrubando 2 testes de busca. Com a mudança, 33 a 58 ms. Precisa subir para a nuvem antes da carga lá. |
| 8.1 | Com o acervo real (2026-12-08): o extrator passou a descartar as mensagens apagadas e a tirar o sufixo `<Mensagem editada>`; o transcritor ganhou `--threads` e `--extensoes`; a confiança deixou de usar o `no_speech_prob`. | A conversa tinha 264 "Mensagem apagada". O padrão do faster-whisper usa 4 threads, e 8 rendem cerca de 0,5× o tempo real (16 não foram mais rápidas). Com o VAD ligado, o `no_speech_prob` fica entre 0,4 e 0,8 mesmo em fala clara, e marcava como baixa confiança áudios bem transcritos. |
