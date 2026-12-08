"""Extrai as mensagens de uma exportação de conversa do WhatsApp (Android ou iOS).

Uso:
    python importacao/extrair_whatsapp.py acervo/whatsapp/conversa.zip [outro.zip ou _chat.txt ou pasta ...]
        [--saida importacao/trabalho/mensagens.jsonl] [--midia importacao/trabalho/whatsapp]

Cada linha da saída é um JSON com:
    ref         "whatsapp:<hash>", estável entre execuções (vira origem_ref de mensagens_importadas)
    conversa    nome do arquivo de origem
    data_hora   ISO 8601 com o deslocamento de São Paulo
    autor       quem enviou
    texto       texto da mensagem, sem o marcador de mídia (None se só havia mídia)
    midia       nome do arquivo de mídia referenciado, se houver
    midia_caminho  caminho (relativo à raiz do projeto) do arquivo extraído, se ele existir
    midia_omitida  True quando a exportação foi feita "sem mídia"

Mensagens de sistema (sem autor, como "As mensagens são protegidas...") e mensagens apagadas são
descartadas; o sufixo "<Mensagem editada>" é removido.
As datas seguem o formato brasileiro (dia/mês/ano).
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
import zipfile
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

FUSO = ZoneInfo("America/Sao_Paulo")
RAIZ = Path(__file__).resolve().parent.parent

# Caracteres invisíveis que o WhatsApp insere (marca de direção, espaços especiais).
INVISIVEIS = dict.fromkeys(map(ord, "‎‏‪‬﻿"), None)
ESPACOS = {ord(" "): " ", ord(" "): " "}

# Android: "08/12/2025 14:30 - Autor: texto" (às vezes "08/12/2025, 14:30" ou ano com 2 dígitos)
ANDROID = re.compile(
    r"^(?P<d>\d{1,2})/(?P<m>\d{1,2})/(?P<a>\d{2,4}),? (?P<h>\d{1,2}):(?P<min>\d{2})(?::(?P<s>\d{2}))?"
    r"(?: ?(?P<ampm>[AaPp]\.? ?[Mm]\.?))? - (?P<resto>.*)$"
)
# iOS: "[08/12/2025, 14:30:05] Autor: texto"
IOS = re.compile(
    r"^\[(?P<d>\d{1,2})/(?P<m>\d{1,2})/(?P<a>\d{2,4}),? (?P<h>\d{1,2}):(?P<min>\d{2})(?::(?P<s>\d{2}))?"
    r"(?: ?(?P<ampm>[AaPp]\.? ?[Mm]\.?))?\] (?P<resto>.*)$"
)

# Marcadores de mídia.
MIDIA_ANDROID = re.compile(r"^(?P<arq>\S.*?\.\w{2,5}) \((?:arquivo anexado|file attached)\)\s*$", re.I)
MIDIA_IOS = re.compile(r"<(?:anexado|attached): (?P<arq>[^>]+)>", re.I)
MIDIA_OMITIDA = re.compile(
    r"^<?(?:M[ií]dia oculta|Media omitted|imagem ocultada|[aá]udio ocultado|v[ií]deo omitido|"
    r"documento omitido|figurinha omitida|image omitted|audio omitted|video omitted|"
    r"document omitted|sticker omitted)>?$",
    re.I,
)
APAGADA = re.compile(r"^(?:Mensagem apagada|Esta mensagem foi apagada|Voc[êe] apagou esta mensagem|"
                     r"This message was deleted|You deleted this message)\.?$", re.I)
EDITADA = re.compile(r"\s*<(?:Mensagem editada|This message was edited)>\s*$", re.I)


@dataclass
class Mensagem:
    conversa: str
    data_hora: datetime
    autor: str
    linhas: list[str] = field(default_factory=list)


def _normalizar(linha: str) -> str:
    return linha.translate(INVISIVEIS).translate(ESPACOS).rstrip("\r\n")


def _data_hora(g: dict[str, str | None]) -> datetime:
    ano = int(g["a"])
    if ano < 100:
        ano += 2000
    hora = int(g["h"])
    ampm = (g.get("ampm") or "").lower().replace(".", "").replace(" ", "")
    if ampm == "pm" and hora < 12:
        hora += 12
    elif ampm == "am" and hora == 12:
        hora = 0
    return datetime(ano, int(g["m"]), int(g["d"]), hora, int(g["min"]), int(g["s"] or 0), tzinfo=FUSO)


def analisar(texto: str, conversa: str) -> list[Mensagem]:
    """Converte o conteúdo de um _chat.txt em mensagens (linhas de continuação são anexadas)."""
    mensagens: list[Mensagem] = []
    atual: Mensagem | None = None
    for bruta in texto.splitlines():
        linha = _normalizar(bruta)
        cab = IOS.match(linha) or ANDROID.match(linha)
        if cab:
            g = cab.groupdict()
            resto = g["resto"]
            autor, sep, conteudo = resto.partition(": ")
            if not sep:
                # Mensagem de sistema (sem autor): descartada, assim como suas continuações.
                atual = None
                continue
            if APAGADA.match(conteudo.strip()):
                atual = None
                continue
            atual = Mensagem(conversa, _data_hora(g), autor.strip(), [conteudo])
            mensagens.append(atual)
        elif atual is not None:
            atual.linhas.append(linha)
    return mensagens


def _midia(texto: str) -> tuple[str | None, str | None, bool]:
    """Separa o marcador de mídia do texto. Devolve (texto, arquivo de mídia, mídia omitida)."""
    linhas = texto.split("\n")
    arquivo = None
    omitida = False
    restantes: list[str] = []
    for linha in linhas:
        limpa = linha.strip()
        m_ios = MIDIA_IOS.search(limpa)
        m_and = MIDIA_ANDROID.match(limpa)
        if arquivo is None and m_ios:
            arquivo = m_ios.group("arq").strip()
            resto = MIDIA_IOS.sub("", limpa).strip()
            if resto:
                restantes.append(resto)
        elif arquivo is None and m_and:
            arquivo = m_and.group("arq").strip()
        elif MIDIA_OMITIDA.match(limpa):
            omitida = True
        else:
            restantes.append(linha)
    final = EDITADA.sub("", "\n".join(restantes)).strip()
    return (final or None, arquivo, omitida)


def para_registros(mensagens: list[Mensagem], pasta_midia: Path | None = None) -> list[dict]:
    """Gera os registros JSON, com ref estável (hash do conteúdo e da ordem entre iguais)."""
    vistos: dict[str, int] = {}
    registros = []
    for msg in mensagens:
        bruto = "\n".join(msg.linhas)
        texto, midia, omitida = _midia(bruto)
        iso = msg.data_hora.isoformat()
        base = f"{msg.conversa}|{iso}|{msg.autor}|{bruto}"
        n = vistos.get(base, 0)
        vistos[base] = n + 1
        ref = "whatsapp:" + hashlib.sha1(f"{base}|{n}".encode("utf-8")).hexdigest()[:20]
        caminho = None
        if midia and pasta_midia is not None:
            candidato = pasta_midia / midia
            if candidato.is_file():
                try:
                    caminho = candidato.resolve().relative_to(RAIZ).as_posix()
                except ValueError:
                    caminho = candidato.resolve().as_posix()
        registros.append(
            {
                "ref": ref,
                "conversa": msg.conversa,
                "data_hora": iso,
                "autor": msg.autor,
                "texto": texto,
                "midia": midia,
                "midia_caminho": caminho,
                "midia_omitida": omitida,
            }
        )
    return registros


def _ler_txt(caminho: Path) -> str:
    return caminho.read_text(encoding="utf-8-sig", errors="replace")


def _txt_do_zip(zf: zipfile.ZipFile) -> str:
    nomes = [n for n in zf.namelist() if n.lower().endswith(".txt") and not n.endswith("/")]
    if not nomes:
        raise SystemExit(f"Nenhum .txt de conversa dentro de {zf.filename}")
    nomes.sort(key=lambda n: (Path(n).name != "_chat.txt", len(n)))
    return zf.read(nomes[0]).decode("utf-8-sig", errors="replace")


def processar_entrada(entrada: Path, pasta_midia: Path) -> list[dict]:
    """Aceita um .zip exportado, um _chat.txt ou uma pasta com o .txt e as mídias."""
    if entrada.is_dir():
        txts = sorted(entrada.glob("*.txt"), key=lambda p: (p.name != "_chat.txt", p.name))
        if not txts:
            raise SystemExit(f"Nenhum .txt de conversa em {entrada}")
        return para_registros(analisar(_ler_txt(txts[0]), entrada.name), entrada)
    if entrada.suffix.lower() == ".zip":
        destino = pasta_midia / entrada.stem
        with zipfile.ZipFile(entrada) as zf:
            destino.mkdir(parents=True, exist_ok=True)
            zf.extractall(destino)  # zipfile descarta caminhos absolutos e ".."
            texto = _txt_do_zip(zf)
        return para_registros(analisar(texto, entrada.name), destino)
    return para_registros(analisar(_ler_txt(entrada), entrada.name), entrada.parent)


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("entradas", nargs="+", type=Path, help="zip exportado, _chat.txt ou pasta")
    p.add_argument("--saida", type=Path, default=RAIZ / "importacao/trabalho/mensagens.jsonl")
    p.add_argument("--midia", type=Path, default=RAIZ / "importacao/trabalho/whatsapp",
                   help="onde extrair as mídias dos zips")
    args = p.parse_args(argv)

    registros: list[dict] = []
    for entrada in args.entradas:
        if not entrada.exists():
            raise SystemExit(f"Não encontrado: {entrada}")
        lidos = processar_entrada(entrada, args.midia)
        print(f"{entrada}: {len(lidos)} mensagens", file=sys.stderr)
        registros.extend(lidos)

    registros.sort(key=lambda r: r["data_hora"])
    args.saida.parent.mkdir(parents=True, exist_ok=True)
    with args.saida.open("w", encoding="utf-8") as f:
        for r in registros:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    com_midia = sum(1 for r in registros if r["midia"])
    print(f"{len(registros)} mensagens ({com_midia} com mídia) -> {args.saida}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
