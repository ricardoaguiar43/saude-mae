// Carga dos lotes aprovados no Supabase (fase 8, passo 4).
//
//   npx tsx importacao/carregar.ts [--simular] [--revisao importacao/revisao]
//       [--mensagens importacao/trabalho/mensagens.jsonl] [--env .env.local] [--confirmar-remoto]
//
// Mensagens listadas em <revisao>/mensagens-excluidas.txt (uma ref por linha) não são gravadas.
//
// Lê SUPABASE_URL (ou NEXT_PUBLIC_SUPABASE_URL) e SUPABASE_SERVICE_ROLE_KEY do arquivo --env.
// Um Supabase que não é local (nuvem) só recebe gravações com --confirmar-remoto.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { createClient } from "@supabase/supabase-js";
import { config } from "dotenv";
import { carregar, lerLotes, lerMensagens, type Relatorio } from "./carga";

const RAIZ = path.resolve(import.meta.dirname, "..");

function imprimir(rel: Relatorio) {
  const titulo = rel.simulado ? "Simulação (nada foi gravado)" : "Carga concluída";
  console.log(`\n${titulo}`);
  console.table(rel.contagem);
  console.log(`Arquivos enviados ao Storage: ${rel.enviados}`);
  console.log(`Itens ignorados: ${rel.ignorados.pendente} pendentes, ${rel.ignorados.rejeitado} rejeitados`);
  for (const a of rel.avisos) console.warn(`aviso: ${a}`);
}

async function main() {
  const { values } = parseArgs({
    options: {
      simular: { type: "boolean", default: false },
      revisao: { type: "string", default: path.join(RAIZ, "importacao/revisao") },
      mensagens: { type: "string" },
      env: { type: "string", default: path.join(RAIZ, ".env.local") },
      "confirmar-remoto": { type: "boolean", default: false },
    },
  });

  config({ path: values.env, quiet: true });
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !chave) throw new Error(`SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY ausentes (arquivo ${values.env}).`);

  const local = ["127.0.0.1", "localhost"].includes(new URL(url).hostname);
  console.log(`Destino: ${url} (${local ? "local" : "NUVEM"})${values.simular ? " — simulação" : ""}`);
  if (!local && !values.simular && !values["confirmar-remoto"]) {
    throw new Error("Destino na nuvem: rode antes com --simular e, para gravar, acrescente --confirmar-remoto.");
  }

  if (!existsSync(values.revisao)) throw new Error(`Pasta de revisão não encontrada: ${values.revisao}`);
  const lotes = await lerLotes(values.revisao);
  if (!lotes.length) throw new Error(`Nenhum lote-*.json em ${values.revisao}`);
  console.log(`Lotes: ${lotes.map((l) => l.arquivo).join(", ")}`);

  const arqMensagens = values.mensagens ?? path.join(RAIZ, "importacao/trabalho/mensagens.jsonl");
  let mensagens;
  if (existsSync(arqMensagens)) {
    const lidas = lerMensagens(readFileSync(arqMensagens, "utf8"));
    if (lidas.erros.length) {
      lidas.erros.forEach((e) => console.error(e));
      process.exit(1);
    }
    mensagens = lidas.mensagens;
    console.log(`Mensagens: ${mensagens.length} (${arqMensagens})`);
    // Mensagens que não devem ir para o banco (dado sensível): uma ref por linha em <revisao>/mensagens-excluidas.txt.
    const arqExcluidas = path.join(values.revisao, "mensagens-excluidas.txt");
    if (existsSync(arqExcluidas)) {
      const excluidas = new Set(
        readFileSync(arqExcluidas, "utf8").split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#")),
      );
      mensagens = mensagens.filter((m) => !excluidas.has(m.ref));
      console.log(`Mensagens excluídas da carga: ${excluidas.size} (${arqExcluidas})`);
    }
  } else if (values.mensagens) {
    throw new Error(`Arquivo de mensagens não encontrado: ${values.mensagens}`);
  }

  const svc = createClient(url, chave, { auth: { persistSession: false, autoRefreshToken: false } });
  const rel = await carregar(svc, lotes, {
    simular: values.simular,
    raiz: RAIZ,
    mensagens,
    log: (m) => console.log(m),
  });

  if (rel.erros.length) {
    console.error(`\n${rel.erros.length} erro(s); nada foi gravado:`);
    rel.erros.forEach((e) => console.error(`- ${e}`));
    process.exit(1);
  }
  imprimir(rel);
}

main().catch((e: Error) => {
  console.error(`Erro: ${e.message}`);
  process.exit(1);
});
