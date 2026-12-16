---
name: atualizar-whatsapp
description: Traz as novidades do WhatsApp (mensagens e mídias) de um export feito pelo celular e as prepara para um lote da importação, descartando o que já foi importado. Use quando o usuário pedir para atualizar a base com as conversas do WhatsApp, ou digitar /atualizar-whatsapp, com ou sem período ("a partir do dia 02/12/26", "ignorando as mensagens do dia 05/12 entre 14h e 18h", "do grupo X, dia 10/12").
---

# Atualizar a base com as novidades do WhatsApp

O usuário exporta a conversa pelo celular (com mídia). O export traz a conversa inteira; a mesclagem
(`importacao/mesclar_whatsapp.py`) tira o que já está no `importacao/trabalho/mensagens.jsonl` e acrescenta só as
novidades. Nada de automação no WhatsApp. A conversa principal fica em `importacao/trabalho/config-whatsapp.json`
(fora do git). Daí em diante vale o fluxo de lote do CLAUDE.md.

## 1. Pedir o export

Diga ao usuário: no celular, abrir o grupo → ⋮ → Mais → Exportar conversa → **Incluir mídia** → salvar o zip em
`acervo/whatsapp/AAAA-MM-DD/` (data de hoje). Se ele já deixou o zip em algum lugar, use esse caminho. O zip passa de
1 GB, mas é temporário: depois da mesclagem fica só o que é novo (passo 3.3). Se o export vier "sem mídia", siga assim mesmo: as mídias ficam listadas como
"não vieram no export" no relatório.

## 2. Traduzir o pedido em opções (e mostrar antes de rodar)

Datas `AAAA-MM-DD[THH:MM]`, horário de Brasília; ano de 2 dígitos = 20xx; data sem ano = ano corrente.

| O usuário diz | Opção |
|---|---|
| nada | rodar `npx tsx importacao/ultima-mensagem-whatsapp.ts` e usar `--desde <DESDE>` (dia da última mensagem gravada no banco; local, nuvem e jsonl, a mais antiga) |
| "a partir do dia 02/12/26" | `--desde 2026-12-02` |
| "a partir de 02/12 às 14h" | `--desde 2026-12-02T14:00` |
| "até 10/12" | `--ate 2026-12-10` (o dia inteiro) |
| "ignorando o dia 05/12/2026 entre 14h e 18h" | `--ignorar 2026-12-05T14:00/2026-12-05T18:00` |
| "ignorando o dia 06/12" | `--ignorar 2026-12-06` |
| vários trechos a ignorar | um `--ignorar` para cada |
| "do grupo Família, dia 10/12" | `--conversa "<nome do zip desse grupo>" --desde 2026-12-10 --ate 2026-12-10`, com `--selecionar` depois |

Escreva para o usuário, numa linha, o que vai entrar (conversa, de quando a quando, trechos ignorados) e só então rode.
Se o pedido for ambíguo (ex.: "semana passada"), pergunte as datas.

## 3. Mesclar

1. `importacao/.venv/Scripts/python importacao/mesclar_whatsapp.py <zip> <opções> --simular` (só lê o texto do zip;
   não extrai nada).
2. A sobreposição (o dia da última mensagem importada, relido de propósito) precisa dar "divergentes: 0". Se houver
   divergentes (mensagem editada depois, contato renomeado), mostre ao usuário; `--forcar` só com o acordo dele.
3. Conversa principal: rodar sem `--simular` e com `--apagar-export`. Outra conversa: mostrar a lista numerada e rodar
   com `--selecionar <números>` (ex.: `1,4-6`) e `--apagar-export`; só entram as escolhidas. Com isso:
   - só as mídias das mensagens novas saem do zip, para `importacao/trabalho/whatsapp/<conversa>/`;
   - ao lado do zip fica `<nome do zip> - desde <dia>.txt`, só com o trecho novo da conversa;
   - o zip é apagado. O export original (`export_original` no config, base da importação) nunca é apagado.
   Se a mesclagem parar (divergentes), o zip fica: nada é apagado sem a gravação ter dado certo.
4. Ler o relatório `importacao/trabalho/novidades-whatsapp/novidades-<data>.md`: novas por dia, mídias, mídias que não
   vieram, suspeitas de dado sensível.

## 4. Preparar o lote

1. Dado sensível (senha, CPF, código): a ref vai para `importacao/revisao/mensagens-excluidas.txt` (como sempre).
2. Áudios novos: transcrever com `importacao/transcrever.py`; o texto vai em `anexos.texto_extraido`.
3. Gravação ou foto de consulta: conferir se a consulta já tem o anexo vindo do app (não duplicar).
4. Ler `importacao/trabalho/CONTINUACAO.md` (seção "Próxima sessão" mais recente) e mostrar ao usuário o plano do lote:
   o que cria, o que só atualiza (consultas agendadas → realizadas no lote de origem, com `nota_revisao`), dúvidas.
5. Seguir o fluxo do CLAUDE.md: gerar → simular numa cópia → revisão do usuário → carga local → `edicoes-app.mts` →
   simular → carga na nuvem → simular sem mudanças. As mensagens novas entram na busca pela própria carga
   (`carregar.ts` lê o `mensagens.jsonl` inteiro).
6. Registrar em `CONTINUACAO.md` o export usado, até quando ele vai e os trechos ignorados.
