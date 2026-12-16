# CLAUDE.md — Registro de saúde da mãe

@AGENTS.md

App Next.js + Supabase para a família registrar e consultar a saúde da mãe (consultas, exames, remédios, médicos,
condições, ocorrências, pendências, anexos e mensagens importadas). Tudo em português: tabelas, colunas, rotas e textos.

## Onde está o quê
- Spec: `docs/specs/2026-12-08-registro-saude-mae.md`. Plano e estado das fases: `docs/plans/2026-12-08-plano-registro-saude-mae.md` (seção "Estado da fase 8" para a importação).
- Banco: `supabase/migrations/` é a fonte da verdade (enums, RLS, histórico por trigger em `historico_alteracoes`).
- Importação (fase 8): `importacao/carga.ts` + `importacao/carregar.ts` (carga dos lotes), `importacao/schema-revisao.json` (formato dos lotes), scripts Python em `importacao/` (ambiente `importacao/.venv`).
- Fora do git, com dado pessoal: `acervo/`, `importacao/revisao/` (lotes `lote-NNN-*.json/.md`, `mensagens-excluidas.txt`) e `importacao/trabalho/` (geradores `gerar_lote_NNN.py`, `mensagens.jsonl`, transcrições, `ROTINA.md`, as notas de uso diário, `CONTINUACAO.md`, o diário da importação inicial, e `config-whatsapp.json` com a conversa principal).

## Comandos
- `npm run dev`, `npm run typecheck`, `npm run lint`, `npm test` (Vitest), `npm run test:e2e`.
- Dois Supabase locais. **Principal** (API 54321): cópia dos dados reais (carga dos lotes) e seed só de acesso (`supabase/seed.sql`); `npx supabase start`. Nunca resetar sem recarregar os lotes depois.
- **Testes** (API 54421, pasta gerada `supabase-testes/`): `npm run testes:banco` (sobe e gera `.env.testes`), `npm run testes:parar`, `npm run db:reset`. Seed fictício em `supabase/seed-testes.sql`. Vitest e Playwright só rodam nele (`tests/env-testes.ts` trava outra porta); o E2E o reseta a cada rodada.
- Nuvem: `npx supabase db push --remote` (a CLI mira o local por padrão).
- Simular a carga: `npx tsx importacao/carregar.ts --simular [--revisao <pasta>] [--env <arquivo>]`. Gravar: sem `--simular`; na nuvem, `--env importacao/.env.nuvem --confirmar-remoto`.
- Gerar um lote: `importacao/.venv/Scripts/python importacao/trabalho/gerar_lote_NNN.py`.
- Novidades do WhatsApp: `/atualizar-whatsapp` (skill em `.claude/skills/`). O usuário exporta a conversa pelo celular; `npx tsx importacao/ultima-mensagem-whatsapp.ts` dá o ponto de partida; `importacao/mesclar_whatsapp.py <zip> --desde <dia> --simular` → sem `--simular` e com `--apagar-export` acrescenta só as novidades ao `mensagens.jsonl`, extrai só as mídias novas e troca o zip por um `.txt` do trecho novo (o export original nunca é apagado).

## Uso diário: novidades e correções
- **Antes de criar ou alterar qualquer dado, ler `importacao/trabalho/ROTINA.md`** (o que entra, como alterar, pendências).
- Alteração pontual: mostrar o que vai mudar e esperar o ok antes de gravar.
- Antes de gerar um lote, mostrar ao usuário o plano (o que cria, o que só referencia, dúvidas). Fluxo: gerar → simular numa cópia com o lote aprovado → revisão do usuário → carga local → carga na nuvem, simulando antes e depois de cada carga.
- Itens aprovados: o `.json` vale. Correções vão direto no `.json` do lote de origem, com `nota_revisao`. Nunca rodar `gerar_lote_001.py` de novo. A mesma chave em dois lotes é erro na carga.
- A família também edita pelo app, e a carga sobrescreve o banco com o `.json`. Antes de corrigir um item num lote e antes de cada carga na nuvem: `npx tsx importacao/trabalho/edicoes-app.mts --desde <última carga>`. O que foi editado pelo app vai antes para o `.json` (valor da nuvem, com `nota_revisao`), e só então entra a correção.
- Antes de criar, corrigir ou revisar uma consulta, use a skill `resumo-consulta`.
- Pendências (o que falta resolver) vivem só no banco, **fora dos lotes**: a família as resolve no app. Listar, criar e resolver: `npx tsx importacao/trabalho/pendencias.mts` (`--env`, `--simular`); vale o ok antes de gravar.
- Dado sensível nas mensagens (senha, CPF, código): a ref vai para `importacao/revisao/mensagens-excluidas.txt` e a mensagem é apagada dos dois bancos com `importacao/trabalho/apagar_mensagens.mts`.
- Ao concluir um lote: atualizar o estado e as pendências no `ROTINA.md`. Se o trabalho for continuar, sugerir uma sessão nova e dar um prompt pronto.

## Nunca
- Commitar `.env*`, `acervo/`, `importacao/revisao/` ou `importacao/trabalho/`, nem pôr dado pessoal em arquivo versionado (este incluído).
- Gravar na nuvem sem simular antes.
