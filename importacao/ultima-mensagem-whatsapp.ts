// Mostra a última mensagem da conversa principal do WhatsApp gravada em cada banco (local e nuvem; só leitura)
// e no mensagens.jsonl. É o ponto de partida padrão de /atualizar-whatsapp.
//
//   npx tsx importacao/ultima-mensagem-whatsapp.ts
//
// Saída final: "DESDE=AAAA-MM-DD" (o dia da mais antiga das três, para relê-lo inteiro na mesclagem).
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { config } from "dotenv";

const RAIZ = path.resolve(import.meta.dirname, "..");

/** Horário de São Paulo (sem horário de verão desde 2019), "AAAA-MM-DD HH:MM". */
const emSP = (iso: string) => new Date(new Date(iso).getTime() - 3 * 3600_000).toISOString().slice(0, 16).replace("T", " ");

async function main() {
  const arqConfig = path.join(RAIZ, "importacao/trabalho/config-whatsapp.json");
  if (!existsSync(arqConfig)) throw new Error(`Falta ${arqConfig} (conversa_principal).`);
  const conversa = (JSON.parse(readFileSync(arqConfig, "utf8")) as { conversa_principal: string }).conversa_principal;

  const conversaDaRef = new Map<string, string>();
  let ultimaJsonl = "";
  for (const l of readFileSync(path.join(RAIZ, "importacao/trabalho/mensagens.jsonl"), "utf8").split("\n")) {
    if (!l.trim()) continue;
    const r = JSON.parse(l) as { ref: string; conversa: string; data_hora: string };
    conversaDaRef.set(r.ref, r.conversa);
    if (r.conversa === conversa && r.data_hora > ultimaJsonl) ultimaJsonl = r.data_hora;
  }
  const datas: string[] = [emSP(ultimaJsonl)];
  console.log(`mensagens.jsonl: ${emSP(ultimaJsonl)}`);

  for (const [banco, arq] of [["local", ".env.local"], ["nuvem", "importacao/.env.nuvem"]] as const) {
    const env = config({ path: path.join(RAIZ, arq), quiet: true, processEnv: {} }).parsed ?? {};
    const url = env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL;
    if (!url || !env.SUPABASE_SERVICE_ROLE_KEY) throw new Error(`Sem credenciais em ${arq}`);
    const s = createClient(url, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
    let achou: string | undefined;
    for (let i = 0; !achou; i += 500) {
      const r = await s
        .from("mensagens_importadas")
        .select("data_hora, origem_ref")
        .like("origem_ref", "whatsapp:%")
        .order("data_hora", { ascending: false })
        .range(i, i + 499);
      if (r.error) throw new Error(`${banco}: ${r.error.message}`);
      if (!r.data.length) break;
      achou = r.data.find((m) => conversaDaRef.get(m.origem_ref as string) === conversa)?.data_hora as string | undefined;
    }
    console.log(`banco ${banco}: ${achou ? emSP(achou) : "nenhuma mensagem da conversa"}`);
    if (achou) datas.push(emSP(achou));
  }
  if (new Set(datas).size > 1) console.warn("aviso: divergem; vale a mais antiga (nada fica de fora).");
  console.log(`DESDE=${datas.sort()[0].slice(0, 10)}`);
}

main().catch((e: Error) => {
  console.error(`Erro: ${e.message}`);
  process.exit(1);
});
