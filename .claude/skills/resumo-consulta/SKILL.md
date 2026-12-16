---
name: resumo-consulta
description: Como escrever o resumo, as condutas e o motivo de uma consulta. Use sempre que for criar, completar, corrigir ou revisar uma consulta (em gerador de lote, no .json de um lote ou no app), inclusive quando chegar gravação, foto, receita ou mensagem que mude o que já está escrito.
---

# Resumo e condutas de consulta

O resumo espelha o que foi efetivamente falado e examinado. Quem lê é a família, que precisa saber o que aconteceu sem
voltar à gravação: registre o conteúdo completo, não uma sinopse.

## 1. Fontes

1. Prevalece o resumo escrito pelo usuário (mensagem no grupo) ou guardado no Google Drive.
2. A transcrição da gravação e as mensagens complementam. Sem resumo escrito, a gravação é a base.
3. Resumos de outras pessoas no grupo são fontes comuns: não prevalecem nem servem de modelo.
4. Receitas, pedidos e laudos confirmam nomes, doses e datas.

Divergência entre a gravação e um resumo já aprovado se resolve corrigindo o próprio resumo, não com nota no anexo,
mesmo em lote já aprovado: mostre ao usuário o que vai mudar e, com o ok, o item continua aprovado, com
`nota_revisao`.

## 2. Formato

- Tópicos em MAIÚSCULAS seguidos de dois-pontos, cada um em sua linha.
- Itens com "- ", uma informação por item, em frases completas.
- Uma linha em branco entre os tópicos.
- Texto puro: sem negrito, títulos ou numeração. O app preserva as quebras de linha.

### Ordem dos tópicos

1. `ACOMPANHANTES:` sempre primeiro (ver seção 3).
2. Os assuntos da consulta, um tópico por assunto, com o nome do próprio assunto. Exemplos: `TOSSE:`, `PRESSÃO:`,
   `MEMÓRIA:`, `ALIMENTAÇÃO:`, `EXAME DE SANGUE:`, `QUIMIOTERAPIA:`, `EMOCIONAL:`, `QUEIXAS:`.
3. `CUSTO:` quando houver valor pago.

Não há lista fechada de tópicos: não crie um tópico vazio só para seguir o modelo.

### Linguagem

- Português simples, em terceira pessoa ("a paciente", "ela", "a família").
- Termo médico vem explicado na primeira vez: "eventração (o diafragma fica mais alto de um lado)".
- Manter números, doses, datas, marcas e o motivo que o médico deu para cada orientação.
- Observação que não foi dita na consulta fica marcada: "- OBS da família: ...".
- O que está em dúvida é escrito como dúvida. Nunca completar com suposição.
- Para citar outra consulta, escrever "consulta de DD/MM": o app transforma a menção em link.

## 3. ACOMPANHANTES

- Serve para a família saber a quem perguntar sobre a consulta.
- Informar quem acompanhou a paciente, com nome e parentesco: "Nome (filha)". Há parentes com o mesmo nome: distinguir
  sempre pelo parentesco. Antes de escrever, ler quem é quem em `importacao/trabalho/familia.md` (fora do git).
- Acrescentar o papel quando ajudar: quem gravou, quem participou por chamada, quem escreveu o resumo.
- Pistas seguras: quem gravou ou enviou a gravação, "saímos da consulta" numa mensagem, nomes ditos na gravação.
  Resumo escrito pelo usuário indica que ele acompanhou.
- Sem pista segura, manter o tópico com um único item: "- Não informado".

## 4. Condutas

O resumo diz o que foi falado; as condutas dizem o que fazer a partir dali. Mesmo formato, com tópicos como
`MEDICAÇÃO:`, `EXAMES PEDIDOS:`, `ALIMENTAÇÃO:`, `CUIDADOS:`, `PRÓXIMOS PASSOS:` e, por último, `RETORNO:`.

- Cada remédio com nome, dose, horário e duração; dizer se começa, muda ou para.
- Cada exame pedido pelo nome, com o preparo e o prazo, se foram ditos.
- Uma orientação pode aparecer no resumo (com a explicação) e nas condutas (só a ação).
- O que a família ainda precisa resolver (perguntar a um médico, marcar, comprar, enviar) **não** vira tópico nas
  condutas: é uma pendência do app, ligada à consulta e ao médico. Só vira pendência o que é da família: o que fica por
  conta do médico (ex.: discutir um exame no retorno) ou é palpite fora da área dele fica só no texto da consulta. Proponha-as junto com o resumo, para o usuário
  aprovar; como gravar está em `importacao/trabalho/ROTINA.md`.

## 5. Outros campos

- `motivo`: uma linha, até 500 caracteres. Sem informação: "Não informado" e, entre parênteses, o que existe.
- `resumo`: até 12.000 caracteres.
- `retorno_previsto`: data (AAAA-MM-DD), só quando houver prazo definido.

Se só existir a receita ou o pedido, dizer isso no resumo em vez de reconstruir a consulta:

```
CONSULTA:
- A família não tem informação sobre esta consulta; o registro vem só da receita.
```

## 6. Exemplo (dados inventados)

Motivo: Retorno com os exames de sangue

Resumo:

```
ACOMPANHANTES:
- Ana (filha), que gravou a consulta.

PRESSÃO:
- 13x8 no consultório: boa.
- Em casa tem chegado a 15x9 à noite; o médico pediu para anotar de manhã e à noite por duas semanas.

EXAME DE SANGUE:
- Glicose 112 (um pouco alta); não é diabetes, mas pede atenção aos doces.
- Creatinina normal e ureia um pouco alta: sinal de que está bebendo pouca água.

SONO:
- Acorda duas vezes por noite. O médico não quis passar remédio para dormir por causa do risco de queda.
- OBS da família: o sono piorou depois que ela passou a cochilar à tarde.

CUSTO:
- Consulta: R$ 300.
```

Condutas:

```
PRESSÃO:
- Medir de manhã e à noite por 2 semanas e levar as anotações.

MEDICAÇÃO:
- Manter a losartana 50 mg, 1 comprimido pela manhã.

EXAMES PEDIDOS:
- Hemoglobina glicada e ureia, em 3 meses, em jejum de 8 horas.

CUIDADOS:
- Beber cerca de 2 litros de água por dia.
- Evitar cochilo longo à tarde.

RETORNO:
- Em 3 meses, com os exames.
```

## 7. Antes de entregar

- Cada afirmação tem origem numa fonte; nada foi deduzido.
- Remédios, doses e exames do texto batem com as prescrições e os exames registrados; se não baterem, avisar o usuário.
- Sem senha, CPF, código de acesso ou número de carteirinha no texto.
- Onde gravar e como carregar: `importacao/trabalho/ROTINA.md`.
