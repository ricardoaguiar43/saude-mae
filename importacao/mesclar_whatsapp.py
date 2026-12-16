"""Acrescenta ao mensagens.jsonl só as novidades de um export de conversa do WhatsApp (feito pelo celular).

Uso:
    python importacao/mesclar_whatsapp.py <export.zip | _chat.txt | pasta> [--simular]
        [--desde 2026-12-02[T14:00]] [--ate 2026-12-10[T23:59]] [--ignorar 2026-12-05T14:00/2026-12-05T18:00 ...]
        [--conversa "<nome>"] [--selecionar 3,5-9] [--forcar]
        [--mensagens importacao/trabalho/mensagens.jsonl] [--midia importacao/trabalho/whatsapp] [--apagar-export]

- O export traz a conversa inteira; daqui só saem as mensagens a partir de --desde (padrão: o dia da última mensagem
  dessa conversa no jsonl). Esse dia é relido de propósito: é a sobreposição que confere o export com o jsonl.
- As refs usam a mesma fórmula do extrair_whatsapp.py e o nome canônico da conversa (padrão: "conversa_principal" de
  importacao/trabalho/config-whatsapp.json, fora do git), então uma mensagem já importada tem a mesma ref.
- Repetidas (mesma ref, ou mesmo minuto + autor + texto) saem. Mensagens até a última já conhecida que não estejam no
  jsonl são "divergentes": nada é gravado (--forcar grava assim mesmo, com o acordo do usuário).
- --ignorar pula trechos (repetível; um dia inteiro: --ignorar 2026-12-05). Os trechos ficam anotados no relatório.
- Conversa que não é a principal (outro grupo): só entram as escolhidas com --selecionar (números da lista da simulação).
- Sem --simular: backup do jsonl, extrai do zip só as mídias das novas (para --midia/<conversa>/), acrescenta as novas e
  grava importacao/trabalho/novidades-whatsapp/novidades-<data>.md, com as mídias, as que não vieram no export e as
  suspeitas de dado sensível. A simulação não extrai nada.
- --apagar-export: depois de gravar, salva ao lado do zip só o trecho novo da conversa ("<zip> - desde <dia>.txt") e
  apaga o zip. O export original ("export_original" no config) nunca é apagado.
"""

from __future__ import annotations

import argparse
import json
import re
import shutil
import sys
import zipfile
from collections import Counter
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import extrair_whatsapp as ew  # noqa: E402

RAIZ = ew.RAIZ
FUSO = ew.FUSO
TRABALHO = RAIZ / "importacao/trabalho"
CONFIG = TRABALHO / "config-whatsapp.json"

SENSIVEL = {
    "cpf": re.compile(r"[cC][pP][fF]:?\s*\d|\b\d{3}\.\d{3}\.\d{3}-\d{2}\b"),
    "rg": re.compile(r"\bRG:?\s*\d"),
    "senha": re.compile(r"[sS]enha"),
    "token/código": re.compile(r"[tT]oken|c[óo]digo\s*(de\s*)?(acesso|desbloqueio|verifica)", re.I),
    "cartão": re.compile(r"\b(?:\d{4}[ .-]?){3}\d{4}\b"),
}


def conversa_principal() -> str | None:
    if CONFIG.exists():
        return json.loads(CONFIG.read_text(encoding="utf-8")).get("conversa_principal")
    return None


def ler_momento(v: str, fim_do_dia: bool) -> str:
    """"AAAA-MM-DD[THH:MM]" → "AAAA-MM-DDTHH:MM"."""
    m = re.fullmatch(r"(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{1,2}):(\d{2}))?", v.strip())
    if not m:
        raise SystemExit(f"Data fora do formato AAAA-MM-DD[THH:MM]: {v}")
    hora = f"{int(m[4]):02d}:{m[5]}" if m[4] is not None else ("23:59" if fim_do_dia else "00:00")
    return f"{m[1]}-{m[2]}-{m[3]}T{hora}"


def ler_ignorar(v: str) -> tuple[str, str]:
    """"2026-12-05" (dia inteiro), "2026-12-05T14:00/2026-12-05T18:00" ou "2026-12-05T14:00/18:00"."""
    a, _, b = v.partition("/")
    if not b:
        return ler_momento(a, False), ler_momento(a, True)
    if re.fullmatch(r"\d{1,2}:\d{2}", b):
        b = f"{a[:10]}T{b}"
    return ler_momento(a, False), ler_momento(b, True)


def ler_export(entrada: Path, conversa: str) -> tuple[list[dict], str]:
    """Registros do export (refs sob o nome canônico da conversa) e o texto da conversa. Não extrai nada do zip."""
    if entrada.is_dir():
        txts = sorted(entrada.glob("*.txt"), key=lambda p: (p.name != "_chat.txt", p.name))
        if not txts:
            raise SystemExit(f"Nenhum .txt de conversa em {entrada}")
        texto = ew._ler_txt(txts[0])
        return ew.para_registros(ew.analisar(texto, conversa), entrada), texto
    if entrada.suffix.lower() == ".zip":
        with zipfile.ZipFile(entrada) as zf:
            texto = ew._txt_do_zip(zf)
        return ew.para_registros(ew.analisar(texto, conversa), None), texto
    texto = ew._ler_txt(entrada)
    return ew.para_registros(ew.analisar(texto, conversa), entrada.parent), texto


def extrair_midias(zip_: Path, novas: list[dict], destino: Path) -> list[str]:
    """Extrai do zip só as mídias das mensagens novas. Devolve as que não estavam no zip."""
    faltaram = []
    with zipfile.ZipFile(zip_) as zf:
        por_nome = {Path(n).name: n for n in zf.namelist() if not n.endswith("/")}
        for r in novas:
            if not r.get("midia"):
                continue
            membro = por_nome.get(r["midia"])
            if not membro:
                faltaram.append(r["midia"])
                continue
            destino.mkdir(parents=True, exist_ok=True)
            alvo = destino / Path(membro).name
            with zf.open(membro) as origem, alvo.open("wb") as f:
                shutil.copyfileobj(origem, f)
            try:
                r["midia_caminho"] = alvo.resolve().relative_to(RAIZ).as_posix()
            except ValueError:
                r["midia_caminho"] = alvo.resolve().as_posix()
    return faltaram


def trecho_novo(texto: str, desde: str) -> str:
    """As linhas do export a partir da primeira mensagem em `desde` ou depois (o "_chat.txt" só do que é novo)."""
    linhas = texto.splitlines()
    for i, bruta in enumerate(linhas):
        cab = ew.IOS.match(ew._normalizar(bruta)) or ew.ANDROID.match(ew._normalizar(bruta))
        if cab and ew._data_hora(cab.groupdict()).isoformat()[:16] >= desde:
            return "\n".join(linhas[i:]) + "\n"
    return ""


def normalizar(texto: str | None) -> str:
    if not texto:
        return ""
    t = texto.translate(ew.INVISIVEIS).replace(" ", " ").replace("\xa0", " ")
    return re.sub(r"\s+", " ", t).strip()


def chave_registro(r: dict) -> tuple[str, str, str]:
    """(minuto, autor, texto) — mídia sem legenda vira "<midia>"."""
    tem_midia = bool(r.get("midia") or r.get("midia_omitida"))
    return (r["data_hora"][:16], r["autor"], normalizar(r.get("texto")) or ("<midia>" if tem_midia else ""))


def separar(registros: list[dict], existentes: list[dict]) -> tuple[list[dict], list[dict], list[dict]]:
    """Devolve (novas, repetidas, divergentes). Divergente = até a última conhecida da conversa e ausente do jsonl."""
    if not registros:
        return [], [], []
    conversa = registros[0]["conversa"]
    ultima = max((r["data_hora"] for r in existentes if r["conversa"] == conversa), default="")
    refs = {r["ref"] for r in existentes}
    contagem = Counter(chave_registro(r) for r in existentes)
    novas, repetidas, divergentes = [], [], []
    for r in registros:
        k = chave_registro(r)
        if r["ref"] in refs or contagem[k] > 0:
            if contagem[k] > 0:
                contagem[k] -= 1
            repetidas.append(r)
        elif ultima and r["data_hora"] <= ultima:
            divergentes.append(r)
        else:
            novas.append(r)
    return novas, repetidas, divergentes


def filtrar(registros: list[dict], desde: str, ate: str | None, ignorados: list[tuple[str, str]]):
    """(no intervalo, quantas ficaram de fora por --ignorar). Compara pelo horário local "AAAA-MM-DDTHH:MM"."""
    dentro, puladas = [], 0
    for r in registros:
        dh = r["data_hora"][:16]
        if dh < desde or (ate and dh > ate):
            continue
        if any(a <= dh <= b for a, b in ignorados):
            puladas += 1
            continue
        dentro.append(r)
    return dentro, puladas


def selecionar(novas: list[dict], expr: str) -> list[dict]:
    numeros: set[int] = set()
    for parte in expr.split(","):
        parte = parte.strip()
        if not parte:
            continue
        ini, _, fim = parte.partition("-")
        numeros.update(range(int(ini), int(fim or ini) + 1))
    fora = [n for n in numeros if not 1 <= n <= len(novas)]
    if fora:
        raise SystemExit(f"Números fora da lista (1–{len(novas)}): {sorted(fora)}")
    return [r for i, r in enumerate(novas, 1) if i in numeros]


def suspeitas(r: dict) -> list[str]:
    return [nome for nome, rx in SENSIVEL.items() if r.get("texto") and rx.search(r["texto"])]


def descricao_midia(r: dict) -> str:
    if r.get("midia"):
        if r.get("midia_caminho"):
            return f" [mídia: {r['midia_caminho']}]"
        if r.get("_no_zip"):
            return f" [mídia: {r['midia']} (no zip; extraída ao gravar)]"
        return f" [mídia: {r['midia']} (arquivo não veio no export)]"
    if r.get("midia_omitida"):
        return " [mídia oculta: não veio no export]"
    return ""


def linha_curta(i: int, r: dict) -> str:
    quando = datetime.fromisoformat(r["data_hora"]).strftime("%d/%m %H:%M")
    alerta = " ⚠ " + ", ".join(suspeitas(r)) if suspeitas(r) else ""
    return f"{i:4d}. {quando} {r['autor']}: {normalizar(r.get('texto'))[:100]}{descricao_midia(r)}{alerta}"


def relatorio_md(entrada: Path, desde: str, ate: str | None, ignorados, novas: list[dict]) -> str:
    linhas = [
        f"# Novidades do WhatsApp — {novas[0]['conversa'] if novas else entrada.name}",
        "",
        f"- Export: {entrada}",
        f"- Intervalo: {desde.replace('T', ' ')} até {ate.replace('T', ' ') if ate else 'o fim do export'}",
        "- Trechos ignorados a pedido: "
        + ("; ".join(f"{a.replace('T', ' ')} a {b.replace('T', ' ')}" for a, b in ignorados) if ignorados else "nenhum"),
        f"- Mensagens novas: {len(novas)} ({sum(1 for r in novas if r.get('midia') or r.get('midia_omitida'))} com mídia)",
    ]
    faltam = [r for r in novas if (r.get("midia") and not r.get("midia_caminho")) or r.get("midia_omitida")]
    if faltam:
        linhas.append(f"- Mídias que não vieram no export: {len(faltam)} (pedir ao usuário ou baixar no celular)")
    sus = [r for r in novas if suspeitas(r)]
    if sus:
        linhas.append(f"- Suspeitas de dado sensível: {len(sus)} (conferir; se for, a ref vai para mensagens-excluidas.txt)")
    linhas += ["", "## Mensagens"]
    dia = None
    for r in novas:
        dt = datetime.fromisoformat(r["data_hora"])
        if dt.date() != dia:
            dia = dt.date()
            linhas += ["", f"### {dt.strftime('%d/%m/%Y')}", ""]
        corpo = (r.get("texto") or "").replace("\n", "\n  ")
        alerta = f" ⚠ SUSPEITA: {', '.join(suspeitas(r))}" if suspeitas(r) else ""
        linhas.append(f"- {dt.strftime('%H:%M')} **{r['autor']}**: {corpo}{descricao_midia(r)}{alerta} `{r['ref']}`")
    return "\n".join(linhas) + "\n"


def ler_jsonl(caminho: Path) -> list[dict]:
    if not caminho.exists():
        return []
    return [json.loads(l) for l in caminho.read_text(encoding="utf-8").splitlines() if l.strip()]


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("entrada", type=Path, help="zip exportado, _chat.txt ou pasta")
    p.add_argument("--desde")
    p.add_argument("--ate")
    p.add_argument("--ignorar", action="append", default=[])
    p.add_argument("--conversa", help="nome canônico da conversa (padrão: conversa_principal do config)")
    p.add_argument("--mensagens", type=Path, default=TRABALHO / "mensagens.jsonl")
    p.add_argument("--midia", type=Path, default=TRABALHO / "whatsapp", help="onde extrair as mídias das novas")
    p.add_argument("--apagar-export", action="store_true",
                   help="depois de gravar, guarda só o trecho novo (.txt) e apaga o zip (nunca o export original)")
    p.add_argument("--simular", action="store_true")
    p.add_argument("--selecionar")
    p.add_argument("--forcar", action="store_true", help="grava mesmo com divergência na sobreposição")
    a = p.parse_args(argv)
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    if not a.entrada.exists():
        raise SystemExit(f"Não encontrado: {a.entrada}")

    principal = conversa_principal()
    conversa = a.conversa or principal
    if not conversa:
        raise SystemExit(f"Diga a conversa com --conversa (ou defina conversa_principal em {CONFIG}).")
    eh_principal = conversa == principal

    existentes = ler_jsonl(a.mensagens)
    ultima = max((r["data_hora"] for r in existentes if r["conversa"] == conversa), default=None)
    if a.desde:
        desde = ler_momento(a.desde, False)
    elif ultima:
        desde = f"{ultima[:10]}T00:00"  # o dia da última, inteiro: sobreposição conferida
    else:
        raise SystemExit("Conversa sem mensagens no jsonl: diga a partir de quando com --desde.")
    ate = ler_momento(a.ate, True) if a.ate else None
    ignorados = [ler_ignorar(v) for v in a.ignorar]

    registros, texto_export = ler_export(a.entrada, conversa)
    dentro, puladas = filtrar(registros, desde, ate, ignorados)
    if a.entrada.suffix.lower() == ".zip":
        with zipfile.ZipFile(a.entrada) as zf:
            no_zip = {Path(n).name for n in zf.namelist()}
        for r in dentro:
            r["_no_zip"] = bool(r.get("midia")) and r["midia"] in no_zip
    novas, repetidas, divergentes = separar(dentro, existentes)

    print(f"Export: {len(registros)} mensagens ({a.entrada.name}); conversa: {conversa}")
    print(f"Última já no jsonl: {ultima.replace('T', ' ')[:16] if ultima else '—'}")
    fim = ate.replace("T", " ") if ate else "o fim do export"
    print(f"Intervalo: {desde.replace('T', ' ')} até {fim} → {len(dentro)} mensagens ({puladas} ignoradas a pedido)")
    print(f"Já no jsonl (sobreposição): {len(repetidas)} | novas: {len(novas)} | divergentes: {len(divergentes)}")
    if registros and registros[-1]["data_hora"] < (ultima or ""):
        print("aviso: o export termina antes da última mensagem já importada (export antigo?).")
    for r in divergentes:
        print("DIVERGENTE " + linha_curta(0, r).strip())
    if divergentes and not a.forcar:
        print("\nHá mensagens na sobreposição que não batem com o jsonl. Nada foi gravado.")
        print("Conferir (mensagem editada? nome do contato mudou?) e repetir com --forcar só se forem mesmo novas.")
        return 2
    if a.forcar:
        novas = sorted(novas + divergentes, key=lambda r: r["data_hora"])

    print()
    for i, r in enumerate(novas, 1):
        print(linha_curta(i, r))
    if a.selecionar:
        novas = selecionar(novas, a.selecionar)
        print(f"\nSelecionadas: {len(novas)}")
    elif not eh_principal and not a.simular:
        raise SystemExit("Conversa fora da principal: diga quais entram com --selecionar.")

    if a.simular:
        print("\nSimulação: nada foi gravado.")
        return 0
    if not novas:
        print("\nNada novo para acrescentar.")
        return 0

    carimbo = datetime.now(FUSO).strftime("%Y%m%d-%H%M%S")
    eh_zip = a.entrada.suffix.lower() == ".zip"
    if eh_zip:
        faltaram = extrair_midias(a.entrada, novas, a.midia / Path(conversa).stem)
        print(f"Mídias extraídas: {sum(1 for r in novas if r.get('midia_caminho'))}"
              + (f" | não estavam no zip: {len(faltaram)}" if faltaram else ""))
    if a.mensagens.exists():
        backup = a.mensagens.with_name(f"{a.mensagens.stem}.bak-{carimbo}{a.mensagens.suffix}")
        shutil.copy2(a.mensagens, backup)
        print(f"\nBackup: {backup}")
    todos = sorted(existentes + [{k: v for k, v in r.items() if not k.startswith("_")} for r in novas],
                   key=lambda r: r["data_hora"])
    with a.mensagens.open("w", encoding="utf-8") as f:
        for r in todos:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    md = TRABALHO / f"novidades-whatsapp/novidades-{carimbo}.md"
    md.parent.mkdir(parents=True, exist_ok=True)
    md.write_text(relatorio_md(a.entrada, desde, ate, ignorados, novas), encoding="utf-8")
    print(f"{len(novas)} mensagens acrescentadas a {a.mensagens}")
    print(f"Relatório: {md}")
    if a.apagar_export:
        apagar_export(a.entrada, texto_export, desde)
    return 0


def apagar_export(entrada: Path, texto: str, desde: str) -> None:
    """Guarda ao lado do zip só o trecho novo da conversa e apaga o zip. O export original nunca é apagado."""
    if entrada.suffix.lower() != ".zip":
        print("aviso: --apagar-export só vale para zip; nada apagado.")
        return
    original = json.loads(CONFIG.read_text(encoding="utf-8")).get("export_original") if CONFIG.exists() else None
    if not original:
        print(f"aviso: sem \"export_original\" em {CONFIG}; por segurança, o zip não foi apagado.")
        return
    if entrada.resolve() == (RAIZ / original).resolve():
        print("O export original fica (é a base da importação); nada apagado.")
        return
    trecho = entrada.with_name(f"{entrada.stem} - desde {desde[:10]}.txt")
    trecho.write_text(trecho_novo(texto, desde), encoding="utf-8")
    entrada.unlink()
    print(f"Trecho novo da conversa: {trecho}")
    print(f"Export apagado: {entrada}")


if __name__ == "__main__":
    sys.exit(main())
