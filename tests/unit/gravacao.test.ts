import { describe, expect, it } from "vitest";
import {
  BYTES_MAX_PARTE,
  DURACAO_MAX_PARTE_MS,
  deveTrocarParte,
  ehIOS,
  escolherMime,
  extensao,
  formatarDuracao,
  nomeDaParte,
} from "@/lib/anexos/gravacao";

describe("escolherMime", () => {
  it("prefere webm/opus (Android/Chrome)", () => {
    expect(escolherMime(() => true)).toBe("audio/webm;codecs=opus");
  });
  it("cai para mp4 quando só ele é suportado (Safari)", () => {
    expect(escolherMime((m) => m === "audio/mp4")).toBe("audio/mp4");
  });
  it("devolve vazio quando nada é suportado (navegador escolhe)", () => {
    expect(escolherMime(() => false)).toBe("");
  });
});

describe("extensao e nomeDaParte", () => {
  it("mapeia o tipo para a extensão", () => {
    expect(extensao("audio/webm;codecs=opus")).toBe("webm");
    expect(extensao("audio/mp4")).toBe("m4a");
    expect(extensao("audio/ogg;codecs=opus")).toBe("ogg");
  });
  it("usa o horário de São Paulo do início", () => {
    // 16/12/2026 10:30 em São Paulo = 13:30 UTC
    expect(nomeDaParte(Date.parse("2026-12-16T13:30:00Z"), 2, "audio/webm;codecs=opus")).toBe(
      "gravacao-2026-12-16-10h30-parte-2.webm",
    );
  });
});

describe("deveTrocarParte", () => {
  it("troca perto de 20 MB ou com 60 min", () => {
    expect(deveTrocarParte(BYTES_MAX_PARTE - 1, DURACAO_MAX_PARTE_MS - 1)).toBe(false);
    expect(deveTrocarParte(BYTES_MAX_PARTE, 0)).toBe(true);
    expect(deveTrocarParte(0, DURACAO_MAX_PARTE_MS)).toBe(true);
  });
});

describe("ehIOS", () => {
  it("reconhece iPhone e iPad (que se apresenta como Mac com toque)", () => {
    expect(ehIOS("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)", 5)).toBe(true);
    expect(ehIOS("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 5)).toBe(true);
  });
  it("não confunde Android nem Mac de mesa", () => {
    expect(ehIOS("Mozilla/5.0 (Linux; Android 14; SM-S918B)", 5)).toBe(false);
    expect(ehIOS("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 0)).toBe(false);
  });
});

describe("formatarDuracao", () => {
  it("mm:ss e h:mm:ss", () => {
    expect(formatarDuracao(65_000)).toBe("01:05");
    expect(formatarDuracao(3_725_000)).toBe("1:02:05");
  });
});
