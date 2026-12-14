"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Camera, Mic, MoonStar, Pause, Play, Square, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EnviarAnexo } from "@/components/EnviarAnexo";
import { useGravador } from "@/components/GravadorProvider";
import { ehIOS, formatarDuracao } from "@/lib/anexos/gravacao";
import { listarPartes, type ParteLocal } from "@/lib/anexos/gravacoes-locais";

const semInscricao = () => () => {};

/** Gravar e fotografar durante a consulta. No iPhone, gravar no app Gravador e anexar o áudio. */
export function DuranteConsulta({ consultaId, titulo, destaque }: { consultaId: string; titulo: string; destaque: boolean }) {
  const g = useGravador();
  // null no servidor; no navegador, se é iPhone/iPad.
  const ios = useSyncExternalStore(
    semInscricao,
    () => ehIOS(navigator.userAgent, navigator.maxTouchPoints),
    () => null,
  );

  const destaConsulta = g.consultaId === consultaId;
  const emCurso = destaConsulta && (g.estado === "gravando" || g.estado === "pausado" || g.estado === "iniciando");
  const outraGravando = !destaConsulta && g.consultaId !== null && ["gravando", "pausado", "interrompido"].includes(g.estado);

  return (
    <section
      aria-labelledby="durante-titulo"
      className={`space-y-4 rounded-xl border p-4 ${destaque ? "border-primary/40 bg-primary/5" : "bg-background"}`}
      data-testid="durante-consulta"
    >
      <h2 id="durante-titulo" className="text-lg font-semibold">Durante a consulta</h2>

      {ios === true && (
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">
            No iPhone, grave com o app <strong>Gravador</strong> (Memos de Voz) e, ao final, toque em <strong>Anexar áudio</strong>.
          </p>
          <EnviarAnexo entidade="consultas" entidadeId={consultaId} rotulo="Anexar áudio" accept="audio/*" icone={Mic} />
        </div>
      )}

      {ios === false && (
        <div className="space-y-3">
          {outraGravando ? (
            <p className="text-sm text-muted-foreground">Há uma gravação em andamento em outra consulta ({g.consultaTitulo}).</p>
          ) : destaConsulta && g.estado === "interrompido" ? (
            <div role="alert" className="space-y-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-950">
              <p className="font-medium">A gravação foi interrompida. O que já foi gravado está salvo neste aparelho.</p>
              <div className="flex flex-wrap gap-2">
                <Button className="h-11" onClick={() => void g.continuar()}>
                  <Mic /> Continuar gravando
                </Button>
                <Button variant="outline" className="h-11" onClick={() => void g.enviarPendentes(consultaId)}>
                  <Upload /> Encerrar e enviar
                </Button>
              </div>
            </div>
          ) : emCurso ? (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <span className={`size-3 rounded-full ${g.estado === "gravando" ? "animate-pulse bg-red-600" : "bg-muted-foreground"}`} aria-hidden />
                <span className="text-2xl font-semibold tabular-nums" data-testid="cronometro">{formatarDuracao(g.decorridoMs)}</span>
                <span className="text-sm text-muted-foreground">
                  {g.estado === "pausado" ? "Pausado" : g.estado === "iniciando" ? "Iniciando…" : "Gravando"}
                  {g.parte > 1 && ` · parte ${g.parte}`}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-muted" aria-label="Nível do microfone">
                <div className="h-full bg-green-600 transition-[width] duration-200" style={{ width: `${Math.round(g.nivel * 100)}%` }} />
              </div>
              <div className="flex flex-wrap gap-2">
                {g.estado === "pausado" ? (
                  <Button variant="outline" className="h-11" onClick={g.retomar}><Play /> Retomar</Button>
                ) : (
                  <Button variant="outline" className="h-11" onClick={g.pausar} disabled={g.estado !== "gravando"}><Pause /> Pausar</Button>
                )}
                <Button variant="outline" className="h-11" onClick={() => g.setDiscreto(true)}><MoonStar /> Tela preta</Button>
                <Button
                  variant="destructive"
                  className="h-11"
                  onClick={() => {
                    if (window.confirm("Encerrar a gravação e enviar para os anexos da consulta?")) void g.encerrar();
                  }}
                >
                  <Square /> Encerrar e enviar
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Pode apagar a tela ou usar a <strong>tela preta</strong> (dois toques para voltar). Para consultar algo, use o
                próprio app: a gravação continua. Se abrir outro app e a gravação parar, ao voltar toque em Continuar.
              </p>
            </div>
          ) : (
            <Button
              className="h-12 text-base"
              disabled={g.estado === "enviando" || g.estado === "iniciando"}
              onClick={() => void g.iniciar(consultaId, titulo)}
            >
              <Mic /> Gravar a consulta
            </Button>
          )}
          {g.progresso && destaConsulta && <p role="status" className="text-sm text-muted-foreground">{g.progresso}</p>}
          {g.erro && (destaConsulta || g.consultaId === null) && <p role="alert" className="text-sm text-destructive">{g.erro}</p>}
          <Pendentes consultaId={consultaId} />
        </div>
      )}

      <EnviarAnexo
        entidade="consultas"
        entidadeId={consultaId}
        rotulo="Fotografar"
        accept="image/*"
        capture="environment"
        multiplos={false}
        icone={Camera}
        testId="fotografar"
      />
    </section>
  );
}

/** Gravações que ficaram no aparelho sem envio (navegador fechou, sem internet etc.). */
function Pendentes({ consultaId }: { consultaId: string }) {
  const g = useGravador();
  const [partes, setPartes] = useState<ParteLocal[]>([]);

  useEffect(() => {
    let vivo = true;
    listarPartes(consultaId)
      .then((ps) => vivo && setPartes(ps))
      .catch(() => vivo && setPartes([]));
    return () => {
      vivo = false;
    };
  }, [consultaId, g.versao]);

  // A gravação em curso (ou interrompida, com seus próprios botões) não conta como pendente.
  const visiveis = partes.filter((p) => !(g.gravacaoId && p.gravacaoId === g.gravacaoId));
  if (visiveis.length === 0) return null;
  const minutos = Math.max(1, Math.round(visiveis.reduce((s, p) => s + p.duracaoMs, 0) / 60000));
  const ocupado = g.estado !== "parado";

  return (
    <div role="status" className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950" data-testid="gravacao-pendente">
      <p>
        Gravação não enviada neste aparelho: cerca de {minutos} min
        {visiveis.length > 1 && ` em ${visiveis.length} partes`}.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button className="h-10" disabled={ocupado} onClick={() => void g.enviarPendentes(consultaId)}>
          <Upload /> Enviar agora
        </Button>
        <Button
          variant="outline"
          className="h-10"
          disabled={ocupado}
          onClick={() => {
            if (window.confirm("Descartar esta gravação? Ela será apagada do aparelho e não poderá ser recuperada.")) {
              void g.descartar(visiveis.map((p) => p.chave));
            }
          }}
        >
          Descartar
        </Button>
      </div>
    </div>
  );
}
