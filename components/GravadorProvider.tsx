"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Mic } from "lucide-react";
import { enviarArquivo } from "@/lib/anexos/enviar";
import { BITS_POR_SEGUNDO, INTERVALO_PEDACO_MS, deveTrocarParte, escolherMime, formatarDuracao, nomeDaParte } from "@/lib/anexos/gravacao";
import { adicionarPedaco, apagarParte, criarParte, listarPartes, montarArquivo, type ParteLocal } from "@/lib/anexos/gravacoes-locais";

export type EstadoGravador = "parado" | "iniciando" | "gravando" | "pausado" | "interrompido" | "enviando";

type Gravador = {
  estado: EstadoGravador;
  consultaId: string | null;
  consultaTitulo: string;
  gravacaoId: string | null;
  decorridoMs: number;
  parte: number;
  nivel: number; // 0 a 1, volume do microfone
  erro: string | null;
  progresso: string | null;
  /** Muda quando as partes guardadas no aparelho mudam (para recarregar a lista de pendentes). */
  versao: number;
  discreto: boolean;
  iniciar: (consultaId: string, titulo: string) => Promise<void>;
  pausar: () => void;
  retomar: () => void;
  continuar: () => Promise<void>;
  encerrar: () => Promise<void>;
  enviarPendentes: (consultaId: string) => Promise<void>;
  descartar: (chaves: string[]) => Promise<void>;
  setDiscreto: (v: boolean) => void;
};

const Contexto = createContext<Gravador | null>(null);

export function useGravador(): Gravador {
  const g = useContext(Contexto);
  if (!g) throw new Error("useGravador fora do GravadorProvider.");
  return g;
}

type WakeLock = { release: () => Promise<void> };

/** Relógio fora do componente (as funções abaixo só rodam em eventos, não na renderização). */
const agora = () => Date.now();

export function GravadorProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();

  const [estado, setEstado] = useState<EstadoGravador>("parado");
  const [consulta, setConsulta] = useState<{ id: string; titulo: string } | null>(null);
  const [gravacaoId, setGravacaoId] = useState<string | null>(null);
  const [decorridoMs, setDecorridoMs] = useState(0);
  const [parte, setParte] = useState(1);
  const [nivel, setNivel] = useState(0);
  const [erro, setErro] = useState<string | null>(null);
  const [progresso, setProgresso] = useState<string | null>(null);
  const [versao, setVersao] = useState(0);
  const [discreto, setDiscreto] = useState(false);

  const estadoRef = useRef<EstadoGravador>("parado");
  const stream = useRef<MediaStream | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const parteAtual = useRef<ParteLocal | null>(null);
  const bytesParte = useRef(0);
  const fila = useRef<Promise<void>>(Promise.resolve());
  const deProposito = useRef(false);
  const audioCtx = useRef<AudioContext | null>(null);
  const analisador = useRef<AnalyserNode | null>(null);
  const wake = useRef<WakeLock | null>(null);
  const meta = useRef<{ consultaId: string; titulo: string; gravacaoId: string; mime: string } | null>(null);
  // Tempo ativo (sem pausas): total e da parte atual.
  const acumTotal = useRef(0);
  const acumParte = useRef(0);
  const desde = useRef<number | null>(null);

  const mudarEstado = useCallback((e: EstadoGravador) => {
    estadoRef.current = e;
    setEstado(e);
  }, []);

  const ativoDesde = () => (desde.current ? agora() - desde.current : 0);
  const duracaoParte = () => acumParte.current + ativoDesde();

  const congelarTempo = () => {
    const d = ativoDesde();
    acumTotal.current += d;
    acumParte.current += d;
    desde.current = null;
  };

  async function pedirTelaLigada() {
    try {
      const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<WakeLock> } };
      wake.current = (await nav.wakeLock?.request("screen")) ?? null;
    } catch {
      wake.current = null; // sem suporte ou sem permissão: segue gravando
    }
  }

  function liberarTela() {
    wake.current?.release().catch(() => {});
    wake.current = null;
  }

  function soltarMicrofone() {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    audioCtx.current?.close().catch(() => {});
    audioCtx.current = null;
    analisador.current = null;
    setNivel(0);
  }

  /** Para o MediaRecorder e espera o último pedaço ser salvo. */
  function pararRecorder(): Promise<void> {
    const rec = recorder.current;
    recorder.current = null;
    if (!rec || rec.state === "inactive") return fila.current;
    return new Promise<void>((resolve) => {
      rec.addEventListener("stop", () => resolve(fila.current), { once: true });
      rec.stop();
    });
  }

  const interromper = useCallback(() => {
    if (deProposito.current) return;
    if (estadoRef.current !== "gravando" && estadoRef.current !== "pausado") return;
    congelarTempo();
    void pararRecorder();
    soltarMicrofone();
    liberarTela();
    setDiscreto(false);
    mudarEstado("interrompido");
    setVersao((v) => v + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mudarEstado]);

  async function abrirMicrofone(): Promise<MediaStream> {
    const s = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true },
    });
    stream.current = s;
    s.getAudioTracks().forEach((t) => (t.onended = () => interromper()));
    try {
      const ctx = new AudioContext();
      const an = ctx.createAnalyser();
      an.fftSize = 512;
      ctx.createMediaStreamSource(s).connect(an);
      audioCtx.current = ctx;
      analisador.current = an;
    } catch {
      // sem medidor de nível; a gravação não depende dele
    }
    return s;
  }

  async function comecarParte(s: MediaStream, numero: number) {
    const m = meta.current!;
    const p = await criarParte({
      gravacaoId: m.gravacaoId, parte: numero, consultaId: m.consultaId, consultaTitulo: m.titulo,
      mime: m.mime || "audio/webm", inicio: agora(),
    });
    parteAtual.current = p;
    bytesParte.current = 0;
    acumParte.current = 0;
    setParte(numero);

    const rec = new MediaRecorder(s, { ...(m.mime ? { mimeType: m.mime } : {}), audioBitsPerSecond: BITS_POR_SEGUNDO });
    rec.ondataavailable = (e) => {
      if (!e.data.size) return;
      bytesParte.current += e.data.size;
      const duracao = duracaoParte();
      fila.current = fila.current
        .then(() => adicionarPedaco(p.chave, e.data, duracao))
        .catch(() => setErro("Não foi possível salvar a gravação no aparelho (pouco espaço?)."));
      if (rec === recorder.current && deveTrocarParte(bytesParte.current, duracao)) void trocarParte();
    };
    rec.onstop = () => {
      if (rec === recorder.current) interromper(); // parou sem ser pedido
    };
    rec.onerror = () => interromper();
    recorder.current = rec;
    rec.start(INTERVALO_PEDACO_MS);
  }

  async function trocarParte() {
    const s = stream.current;
    if (!s) return;
    deProposito.current = true;
    const pausado = recorder.current?.state === "paused";
    await pararRecorder();
    congelarTempo();
    await comecarParte(s, (parteAtual.current?.parte ?? 0) + 1);
    if (pausado) recorder.current?.pause();
    else desde.current = agora();
    deProposito.current = false;
  }

  const iniciar = useCallback(async (consultaId: string, titulo: string) => {
    if (estadoRef.current !== "parado") return;
    setErro(null);
    mudarEstado("iniciando");
    try {
      const s = await abrirMicrofone();
      const mime = escolherMime((t) => MediaRecorder.isTypeSupported(t));
      meta.current = { consultaId, titulo, gravacaoId: crypto.randomUUID(), mime };
      setConsulta({ id: consultaId, titulo });
      setGravacaoId(meta.current.gravacaoId);
      acumTotal.current = 0;
      setDecorridoMs(0);
      await comecarParte(s, 1);
      desde.current = agora();
      await pedirTelaLigada();
      mudarEstado("gravando");
      setVersao((v) => v + 1);
    } catch (e) {
      soltarMicrofone();
      mudarEstado("parado");
      setErro(
        e instanceof DOMException && e.name === "NotAllowedError"
          ? "O navegador não deu acesso ao microfone. Libere o microfone para este site e tente de novo."
          : "Não foi possível começar a gravar neste aparelho.",
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mudarEstado]);

  const pausar = useCallback(() => {
    if (recorder.current?.state !== "recording") return;
    recorder.current.pause();
    congelarTempo();
    mudarEstado("pausado");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mudarEstado]);

  const retomar = useCallback(() => {
    if (recorder.current?.state !== "paused") return;
    recorder.current.resume();
    desde.current = agora();
    mudarEstado("gravando");
  }, [mudarEstado]);

  const continuar = useCallback(async () => {
    if (estadoRef.current !== "interrompido" || !meta.current) return;
    setErro(null);
    try {
      const s = await abrirMicrofone();
      await comecarParte(s, (parteAtual.current?.parte ?? 0) + 1);
      desde.current = agora();
      await pedirTelaLigada();
      mudarEstado("gravando");
      setVersao((v) => v + 1);
    } catch {
      soltarMicrofone();
      setErro("Não foi possível voltar a gravar. A parte já gravada está salva no aparelho.");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mudarEstado]);

  const enviarPendentes = useCallback(async (consultaId: string) => {
    // Só com o microfone parado: enviar durante a gravação misturaria os estados.
    if (estadoRef.current !== "parado" && estadoRef.current !== "interrompido") return;
    if (estadoRef.current === "interrompido") {
      // Desistiu de continuar: a sessão de gravação termina aqui.
      meta.current = null;
      parteAtual.current = null;
      setGravacaoId(null);
    }
    mudarEstado("enviando");
    setErro(null);
    const partes = (await listarPartes(consultaId)).filter((p) => p.bytes > 0);
    let enviadas = 0;
    try {
      for (const p of partes) {
        setProgresso(`Enviando a gravação (${enviadas + 1} de ${partes.length})…`);
        const arquivo = await montarArquivo(p, nomeDaParte(p.inicio, p.parte, p.mime));
        await enviarArquivo("consultas", p.consultaId, arquivo);
        await apagarParte(p.chave);
        enviadas++;
      }
      // Partes vazias (gravação interrompida logo no começo) só são descartadas.
      for (const p of await listarPartes(consultaId)) if (p.bytes === 0) await apagarParte(p.chave);
      setProgresso(enviadas ? "Gravação enviada para os anexos da consulta." : null);
      router.refresh();
    } catch (e) {
      setProgresso(null);
      setErro(
        `${e instanceof Error ? e.message : "Falha no envio."} A gravação continua salva neste aparelho; tente enviar de novo quando houver internet.`,
      );
    } finally {
      mudarEstado("parado");
      setVersao((v) => v + 1);
    }
  }, [mudarEstado, router]);

  const encerrar = useCallback(async () => {
    const m = meta.current;
    if (!m) return;
    deProposito.current = true;
    congelarTempo();
    await pararRecorder();
    soltarMicrofone();
    liberarTela();
    setDiscreto(false);
    deProposito.current = false;
    parteAtual.current = null;
    meta.current = null;
    mudarEstado("parado");
    setGravacaoId(null);
    await enviarPendentes(m.consultaId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enviarPendentes, mudarEstado]);

  const descartar = useCallback(async (chaves: string[]) => {
    for (const c of chaves) await apagarParte(c);
    setVersao((v) => v + 1);
  }, []);

  // Cronômetro e medidor de nível.
  useEffect(() => {
    if (estado !== "gravando" && estado !== "pausado") return;
    const buf = new Uint8Array(512);
    const t = setInterval(() => {
      setDecorridoMs(acumTotal.current + ativoDesde());
      const an = analisador.current;
      if (an && estadoRef.current === "gravando") {
        an.getByteTimeDomainData(buf);
        let soma = 0;
        for (const v of buf) soma += ((v - 128) / 128) ** 2;
        setNivel(Math.min(1, Math.sqrt(soma / buf.length) * 4));
      } else setNivel(0);
    }, 250);
    return () => clearInterval(t);
  }, [estado]);

  // Volta à página: pede de novo a tela ligada (o sistema solta o Wake Lock quando a página some).
  useEffect(() => {
    const aoMudar = () => {
      if (document.visibilityState === "visible" && (estadoRef.current === "gravando" || estadoRef.current === "pausado")) {
        void pedirTelaLigada();
        audioCtx.current?.resume().catch(() => {});
      }
    };
    document.addEventListener("visibilitychange", aoMudar);
    return () => document.removeEventListener("visibilitychange", aoMudar);
  }, []);

  // Aviso ao fechar ou recarregar a página no meio da gravação.
  useEffect(() => {
    if (estado !== "gravando" && estado !== "pausado") return;
    const aviso = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", aviso);
    return () => window.removeEventListener("beforeunload", aviso);
  }, [estado]);

  const valor: Gravador = {
    estado, consultaId: consulta?.id ?? null, consultaTitulo: consulta?.titulo ?? "", gravacaoId,
    decorridoMs, parte, nivel, erro, progresso, versao, discreto,
    iniciar, pausar, retomar, continuar, encerrar, enviarPendentes, descartar, setDiscreto,
  };

  const ativo = estado === "gravando" || estado === "pausado" || estado === "interrompido";
  const naConsulta = consulta && pathname === `/consultas/${consulta.id}`;

  return (
    <Contexto.Provider value={valor}>
      {ativo && consulta && !naConsulta && (
        <Link
          href={`/consultas/${consulta.id}`}
          className="fixed inset-x-0 top-0 z-40 flex items-center justify-center gap-2 bg-red-600 px-4 py-2 text-sm font-medium text-white"
          data-testid="barra-gravando"
        >
          <Mic className="size-4" aria-hidden />
          {estado === "interrompido"
            ? "Gravação interrompida: toque para continuar"
            : `${estado === "pausado" ? "Pausado" : "Gravando"} ${formatarDuracao(decorridoMs)}: voltar à consulta`}
        </Link>
      )}
      {children}
      {discreto && <TelaDiscreta aoSair={() => setDiscreto(false)} />}
    </Contexto.Provider>
  );
}

/** Tela toda preta (parece apagada); dois toques seguidos voltam aos controles. */
function TelaDiscreta({ aoSair }: { aoSair: () => void }) {
  const ultimo = useRef(0);
  return (
    <div
      role="button"
      aria-label="Modo discreto: toque duas vezes para voltar"
      tabIndex={0}
      className="fixed inset-0 z-[100] cursor-none bg-black"
      data-testid="tela-discreta"
      onClick={() => {
        const t = agora();
        if (t - ultimo.current < 450) aoSair();
        ultimo.current = t;
      }}
      onKeyDown={(e) => e.key === "Escape" && aoSair()}
    />
  );
}
