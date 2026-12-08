// Critério 9: anexos só abrem por URL assinada; o caminho direto do bucket sem assinatura dá erro.
import { describe, expect, it } from "vitest";
import { URL as SUPA, clienteAnon, clienteLogado, clienteServico } from "../helpers";

describe("critério 9 — anexos por URL assinada", () => {
  it("URL assinada abre; caminho direto, público ou sem sessão, não", async () => {
    const svc = clienteServico();
    const path = `ocorrencias/${crypto.randomUUID()}/${crypto.randomUUID()}-teste.txt`;
    const up = await svc.storage.from("anexos").upload(path, new Blob(["conteudo secreto"], { type: "text/plain" }));
    expect(up.error).toBeNull();

    // bucket privado
    const { data: bucket } = await svc.storage.getBucket("anexos");
    expect(bucket!.public).toBe(false);
    expect(bucket!.file_size_limit).toBe(25 * 1024 * 1024);

    const publico = await fetch(`${SUPA}/storage/v1/object/public/anexos/${path}`);
    expect(publico.ok).toBe(false);

    const direto = await fetch(`${SUPA}/storage/v1/object/anexos/${path}`);
    expect(direto.ok).toBe(false);

    const anon = await clienteAnon().storage.from("anexos").createSignedUrl(path, 60);
    expect(anon.data?.signedUrl ?? null).toBeNull();

    const intruso = await clienteLogado("intruso");
    const negado = await intruso.storage.from("anexos").createSignedUrl(path, 60);
    expect(negado.data?.signedUrl ?? null).toBeNull();

    const editor = await clienteLogado("editor");
    const { data, error } = await editor.storage.from("anexos").createSignedUrl(path, 300);
    expect(error).toBeNull();
    const assinada = await fetch(data!.signedUrl);
    expect(assinada.status).toBe(200);
    expect(await assinada.text()).toBe("conteudo secreto");
  });

  it("membro ativo envia por URL de upload assinada; não membro não consegue", async () => {
    const editor = await clienteLogado("editor");
    const path = `exames/${crypto.randomUUID()}/${crypto.randomUUID()}-foto.png`;
    const { data, error } = await editor.storage.from("anexos").createSignedUploadUrl(path);
    expect(error).toBeNull();
    const up = await editor.storage.from("anexos").uploadToSignedUrl(data!.path, data!.token, new Blob(["x"], { type: "image/png" }));
    expect(up.error).toBeNull();

    const intruso = await clienteLogado("intruso");
    const neg = await intruso.storage.from("anexos").createSignedUploadUrl(`exames/${crypto.randomUUID()}/x.png`);
    expect(neg.error).not.toBeNull();
  });
});
