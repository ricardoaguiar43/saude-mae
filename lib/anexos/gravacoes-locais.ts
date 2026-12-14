"use client";

// Gravações guardadas no próprio aparelho (IndexedDB) até o envio ser confirmado.
// Cada parte vira um anexo; os pedaços de 10 s vão sendo salvos para nada se perder se o navegador fechar.

export type ParteLocal = {
  chave: string; // `${gravacaoId}:${parte}`
  gravacaoId: string;
  parte: number;
  consultaId: string;
  consultaTitulo: string;
  mime: string;
  inicio: number; // ms
  duracaoMs: number;
  bytes: number;
};

const BANCO = "saude-mae-gravacoes";
const PARTES = "partes";
const PEDACOS = "pedacos";

let conexao: Promise<IDBDatabase> | null = null;

function abrir(): Promise<IDBDatabase> {
  conexao ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(BANCO, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      db.createObjectStore(PARTES, { keyPath: "chave" });
      db.createObjectStore(PEDACOS, { autoIncrement: true }).createIndex("chave", "chave");
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      conexao = null;
      reject(req.error);
    };
  });
  return conexao;
}

function concluida(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error("Transação abortada."));
  });
}

function resultado<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function chaveDaParte(gravacaoId: string, parte: number): string {
  return `${gravacaoId}:${parte}`;
}

export async function criarParte(p: Omit<ParteLocal, "chave" | "duracaoMs" | "bytes">): Promise<ParteLocal> {
  const parte: ParteLocal = { ...p, chave: chaveDaParte(p.gravacaoId, p.parte), duracaoMs: 0, bytes: 0 };
  const tx = (await abrir()).transaction(PARTES, "readwrite");
  tx.objectStore(PARTES).put(parte);
  await concluida(tx);
  return parte;
}

/** Salva um pedaço e atualiza tamanho e duração da parte, na mesma transação. */
export async function adicionarPedaco(chave: string, blob: Blob, duracaoMs: number): Promise<void> {
  // Safari antigo não guarda Blob no IndexedDB; ArrayBuffer funciona em todos.
  const dados = await blob.arrayBuffer();
  const tx = (await abrir()).transaction([PARTES, PEDACOS], "readwrite");
  tx.objectStore(PEDACOS).add({ chave, dados, tipo: blob.type });
  const partes = tx.objectStore(PARTES);
  const req = partes.get(chave);
  req.onsuccess = () => {
    const p = req.result as ParteLocal | undefined;
    if (p) partes.put({ ...p, bytes: p.bytes + dados.byteLength, duracaoMs });
  };
  await concluida(tx);
}

export async function listarPartes(consultaId?: string): Promise<ParteLocal[]> {
  const tx = (await abrir()).transaction(PARTES, "readonly");
  const todas = (await resultado(tx.objectStore(PARTES).getAll())) as ParteLocal[];
  return todas
    .filter((p) => !consultaId || p.consultaId === consultaId)
    .sort((a, b) => a.inicio - b.inicio || a.parte - b.parte);
}

export async function montarArquivo(parte: ParteLocal, nome: string): Promise<File> {
  const tx = (await abrir()).transaction(PEDACOS, "readonly");
  const pedacos = (await resultado(tx.objectStore(PEDACOS).index("chave").getAll(parte.chave))) as { dados: ArrayBuffer }[];
  // getAll no índice devolve na ordem da chave primária (autoIncrement), que é a ordem de gravação.
  return new File(pedacos.map((p) => p.dados), nome, { type: parte.mime.split(";")[0] || "audio/webm" });
}

export async function apagarParte(chave: string): Promise<void> {
  const db = await abrir();
  const tx = db.transaction([PARTES, PEDACOS], "readwrite");
  tx.objectStore(PARTES).delete(chave);
  const indice = tx.objectStore(PEDACOS).index("chave");
  const req = indice.openKeyCursor(IDBKeyRange.only(chave));
  req.onsuccess = () => {
    const cursor = req.result;
    if (cursor) {
      tx.objectStore(PEDACOS).delete(cursor.primaryKey);
      cursor.continue();
    }
  };
  await concluida(tx);
}
