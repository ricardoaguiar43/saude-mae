"""Transcreve áudios localmente com o faster-whisper, em português (D10).

Uso:
    python importacao/transcrever.py acervo/ importacao/trabalho/whatsapp/ [arquivo.opus ...]
        [--saida importacao/trabalho/transcricoes] [--modelo medium] [--compute int8] [--dispositivo cpu]

Para cada áudio grava <saida>/<nome>-<hash8>.json com o texto, a confiança média (0 a 1) e os segmentos.
Áudios já transcritos com o mesmo conteúdo (sha256) e o mesmo modelo são pulados, então dá para
interromper e retomar. Confiança baixa (< 0.5) ou texto vazio indicam áudio inaudível: o item de
revisão deve sair com confiança "baixa", e o anexo é preservado mesmo sem texto.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterable, Protocol

RAIZ = Path(__file__).resolve().parent.parent
EXTENSOES = {".opus", ".ogg", ".oga", ".m4a", ".mp3", ".wav", ".aac", ".amr", ".webm", ".mp4", ".flac"}
LIMIAR_BAIXA = 0.5


class Segmento(Protocol):
    start: float
    end: float
    text: str
    avg_logprob: float
    no_speech_prob: float


class Modelo(Protocol):
    def transcribe(self, audio: str, **kwargs): ...


def listar_audios(entradas: Iterable[Path], extensoes: set[str] = EXTENSOES) -> list[Path]:
    audios: set[Path] = set()
    for e in entradas:
        if e.is_dir():
            audios.update(p for p in e.rglob("*") if p.is_file() and p.suffix.lower() in extensoes)
        elif e.is_file() and e.suffix.lower() in extensoes:
            audios.add(e)
    return sorted(audios)


def sha256(caminho: Path) -> str:
    h = hashlib.sha256()
    with caminho.open("rb") as f:
        for bloco in iter(lambda: f.read(1 << 20), b""):
            h.update(bloco)
    return h.hexdigest()


def caminho_relativo(caminho: Path) -> str:
    try:
        return caminho.resolve().relative_to(RAIZ).as_posix()
    except ValueError:
        return caminho.resolve().as_posix()


def nome_saida(audio: Path, hash_: str) -> str:
    return f"{audio.stem}-{hash_[:8]}.json"


def confianca(segmentos: list[Segmento]) -> float | None:
    """Média de exp(avg_logprob) ponderada pela duração.

    O no_speech_prob não entra: com o filtro VAD ligado ele fica alto (0,4 a 0,8) mesmo em fala clara.
    """
    total = 0.0
    peso = 0.0
    for s in segmentos:
        dur = max(s.end - s.start, 0.01)
        p = math.exp(s.avg_logprob)
        total += p * dur
        peso += dur
    return round(total / peso, 3) if peso else None


def transcrever(modelo: Modelo, audio: Path, nome_modelo: str) -> dict:
    hash_ = sha256(audio)
    inicio = time.monotonic()
    segs_iter, info = modelo.transcribe(str(audio), language="pt", vad_filter=True, beam_size=5)
    segmentos = list(segs_iter)
    texto = " ".join(s.text.strip() for s in segmentos).strip()
    conf = confianca(segmentos)
    return {
        "arquivo": caminho_relativo(audio),
        "sha256": hash_,
        "modelo": nome_modelo,
        "idioma": getattr(info, "language", "pt"),
        "duracao": round(getattr(info, "duration", 0.0) or 0.0, 1),
        "texto": texto,
        "confianca_media": conf,
        "baixa_confianca": not texto or conf is None or conf < LIMIAR_BAIXA,
        "segmentos": [
            {"inicio": round(s.start, 1), "fim": round(s.end, 1), "texto": s.text.strip()} for s in segmentos
        ],
        "segundos_processamento": round(time.monotonic() - inicio, 1),
        "gerado_em": datetime.now(timezone.utc).isoformat(timespec="seconds"),
    }


def ja_transcrito(destino: Path, hash_: str, nome_modelo: str) -> bool:
    if not destino.is_file():
        return False
    try:
        dados = json.loads(destino.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return False
    return dados.get("sha256") == hash_ and dados.get("modelo") == nome_modelo


def processar(audios: list[Path], saida: Path, nome_modelo: str, carregar_modelo) -> tuple[int, int]:
    """Transcreve o que falta. carregar_modelo() só é chamado se houver algo a fazer."""
    saida.mkdir(parents=True, exist_ok=True)
    modelo = None
    feitos = pulados = 0
    for i, audio in enumerate(audios, 1):
        hash_ = sha256(audio)
        destino = saida / nome_saida(audio, hash_)
        if ja_transcrito(destino, hash_, nome_modelo):
            pulados += 1
            continue
        if modelo is None:
            modelo = carregar_modelo()
        print(f"[{i}/{len(audios)}] {audio.name}", file=sys.stderr, flush=True)
        try:
            resultado = transcrever(modelo, audio, nome_modelo)
        except Exception as erro:  # áudio corrompido: registra e segue
            resultado = {
                "arquivo": caminho_relativo(audio), "sha256": hash_, "modelo": nome_modelo,
                "texto": "", "confianca_media": None, "baixa_confianca": True, "erro": str(erro),
            }
        tmp = destino.with_suffix(".tmp")
        tmp.write_text(json.dumps(resultado, ensure_ascii=False, indent=2), encoding="utf-8")
        tmp.replace(destino)
        feitos += 1
    return feitos, pulados


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("entradas", nargs="+", type=Path, help="pastas ou arquivos de áudio")
    p.add_argument("--saida", type=Path, default=RAIZ / "importacao/trabalho/transcricoes")
    p.add_argument("--modelo", default="medium", help="tiny, base, small, medium, large-v3...")
    p.add_argument("--compute", default="int8", help="int8, int8_float16, float16, float32")
    p.add_argument("--dispositivo", default="cpu")
    p.add_argument("--threads", type=int, default=0, help="threads da CPU (0 = padrão do faster-whisper, 4)")
    p.add_argument("--extensoes", help="só estas extensões, separadas por vírgula (ex.: opus,m4a)")
    args = p.parse_args(argv)

    extensoes = EXTENSOES
    if args.extensoes:
        extensoes = {"." + e.strip().lower().lstrip(".") for e in args.extensoes.split(",") if e.strip()}
    audios = listar_audios(args.entradas, extensoes)
    print(f"{len(audios)} áudios encontrados", file=sys.stderr)

    def carregar():
        from faster_whisper import WhisperModel  # import tardio: os testes não precisam do pacote

        print(f"Carregando o modelo {args.modelo} ({args.compute}, {args.dispositivo})...", file=sys.stderr)
        return WhisperModel(args.modelo, device=args.dispositivo, compute_type=args.compute, cpu_threads=args.threads)

    feitos, pulados = processar(audios, args.saida, args.modelo, carregar)
    print(f"{feitos} transcritos, {pulados} já existiam -> {args.saida}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
