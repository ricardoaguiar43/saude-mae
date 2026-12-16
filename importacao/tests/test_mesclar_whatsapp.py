"""Testes da mesclagem de um export novo do WhatsApp com o mensagens.jsonl (dados fictícios)."""

import json
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import extrair_whatsapp as ew  # noqa: E402
import mesclar_whatsapp as mw  # noqa: E402

CONVERSA = "Conversa do WhatsApp com Grupo Exemplo.zip"

ANTIGO = """\
04/12/2026 10:00 - Ana: IMG-20261204-WA0001.jpg (arquivo anexado)
05/12/2026 20:55 - Ana: Consulta amanhã
05/12/2026 21:09 - Bruno: ok
05/12/2026 21:09 - Bruno: ok
"""

NOVO = ANTIGO + """\
06/12/2026 08:00 - Ana: bom dia
06/12/2026 08:05 - Bruno: IMG-20261206-WA0001.jpg (arquivo anexado)
receita nova
06/12/2026 09:00 - Ana: <Mídia oculta>
07/12/2026 15:00 - Ana: senha do portal 1234
07/12/2026 16:00 - Bruno: tarde
"""


def existentes():
    return ew.para_registros(ew.analisar(ANTIGO, CONVERSA))


class TesteDatas(unittest.TestCase):
    def test_momento(self):
        self.assertEqual(mw.ler_momento("2026-12-02", False), "2026-12-02T00:00")
        self.assertEqual(mw.ler_momento("2026-12-02", True), "2026-12-02T23:59")
        self.assertEqual(mw.ler_momento("2026-12-02T9:30", False), "2026-12-02T09:30")

    def test_ignorar(self):
        self.assertEqual(mw.ler_ignorar("2026-12-05"), ("2026-12-05T00:00", "2026-12-05T23:59"))
        self.assertEqual(mw.ler_ignorar("2026-12-05T14:00/18:00"), ("2026-12-05T14:00", "2026-12-05T18:00"))
        self.assertEqual(mw.ler_ignorar("2026-12-05T14:00/2026-12-06T08:00"), ("2026-12-05T14:00", "2026-12-06T08:00"))


class TesteSeparar(unittest.TestCase):
    def test_refs_iguais_as_do_primeiro_export(self):
        regs = ew.para_registros(ew.analisar(NOVO, CONVERSA))
        self.assertEqual([r["ref"] for r in regs[:4]], [r["ref"] for r in existentes()])

    def test_sobreposicao_e_novas(self):
        regs, _ = mw.filtrar(ew.para_registros(ew.analisar(NOVO, CONVERSA)), "2026-12-05T00:00", None, [])
        novas, rep, div = mw.separar(regs, existentes())
        self.assertEqual((len(novas), len(rep), len(div)), (5, 3, 0))
        self.assertEqual(novas[0]["texto"], "bom dia")

    def test_mensagem_editada_e_divergente(self):
        editado = NOVO.replace("Consulta amanhã", "Consulta amanhã às 10h")
        regs, _ = mw.filtrar(ew.para_registros(ew.analisar(editado, CONVERSA)), "2026-12-05T00:00", None, [])
        _, _, div = mw.separar(regs, existentes())
        self.assertEqual([r["texto"] for r in div], ["Consulta amanhã às 10h"])

    def test_filtrar_ate_e_ignorar(self):
        regs = ew.para_registros(ew.analisar(NOVO, CONVERSA))
        dentro, puladas = mw.filtrar(regs, "2026-12-06T00:00", "2026-12-07T15:30", [("2026-12-06T08:01", "2026-12-06T08:59")])
        self.assertEqual([r["texto"] for r in dentro], ["bom dia", None, "senha do portal 1234"])
        self.assertEqual(puladas, 1)


class TesteMain(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        self.jsonl = self.tmp / "mensagens.jsonl"
        self.jsonl.write_text("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in existentes()), encoding="utf-8")
        self.zip = self.tmp / "export.zip"
        with zipfile.ZipFile(self.zip, "w") as zf:
            zf.writestr("Conversa do WhatsApp com Grupo Exemplo.txt", NOVO)
            zf.writestr("IMG-20261204-WA0001.jpg", b"antiga")
            zf.writestr("IMG-20261206-WA0001.jpg", b"jpg")
        self._trabalho, self._config = mw.TRABALHO, mw.CONFIG
        mw.TRABALHO = self.tmp
        mw.CONFIG = self.tmp / "config.json"
        self.original = self.tmp / "original.zip"
        mw.CONFIG.write_text(
            json.dumps({"conversa_principal": CONVERSA, "export_original": str(self.original)}), encoding="utf-8"
        )

    def tearDown(self):
        mw.TRABALHO, mw.CONFIG = self._trabalho, self._config

    def rodar(self, *extra):
        cod = mw.main([str(self.zip), "--mensagens", str(self.jsonl), "--midia", str(self.tmp / "midia"), *extra])
        return cod, [json.loads(l) for l in self.jsonl.read_text(encoding="utf-8").splitlines()]

    def test_simular_nao_grava_nem_extrai(self):
        cod, regs = self.rodar("--simular")
        self.assertEqual((cod, len(regs)), (0, 4))
        self.assertFalse((self.tmp / "midia").exists())

    def test_extrai_so_as_midias_novas(self):
        self.rodar()
        pasta = self.tmp / "midia" / "Conversa do WhatsApp com Grupo Exemplo"
        self.assertEqual(sorted(p.name for p in pasta.iterdir()), ["IMG-20261206-WA0001.jpg"])

    def test_apagar_export_guarda_so_o_trecho_novo(self):
        cod, _ = self.rodar("--apagar-export")
        self.assertEqual(cod, 0)
        self.assertFalse(self.zip.exists())
        trecho = (self.tmp / "export - desde 2026-12-05.txt").read_text(encoding="utf-8")
        self.assertTrue(trecho.startswith("05/12/2026 20:55 - Ana: Consulta amanhã"))
        self.assertIn("07/12/2026 16:00 - Bruno: tarde", trecho)
        self.assertNotIn("04/12/2026", trecho)

    def test_export_original_nunca_e_apagado(self):
        self.zip.rename(self.original)
        self.zip = self.original
        cod, _ = self.rodar("--apagar-export")
        self.assertEqual(cod, 0)
        self.assertTrue(self.original.exists())

    def test_grava_novas_com_midia_e_relatorio(self):
        cod, regs = self.rodar()
        self.assertEqual((cod, len(regs)), (0, 9))
        img = [r for r in regs if r["midia"] == "IMG-20261206-WA0001.jpg"][0]
        self.assertTrue(img["midia_caminho"].endswith("Conversa do WhatsApp com Grupo Exemplo/IMG-20261206-WA0001.jpg"))
        md = next((self.tmp / "novidades-whatsapp").glob("novidades-*.md")).read_text(encoding="utf-8")
        self.assertIn("SUSPEITA: senha", md)
        self.assertIn("mídia oculta", md)
        cod, regs = self.rodar()  # de novo: nada novo
        self.assertEqual((cod, len(regs)), (0, 9))

    def test_divergencia_nao_grava(self):
        with zipfile.ZipFile(self.zip, "w") as zf:
            zf.writestr("chat.txt", NOVO.replace("Bruno: ok", "Bruno Silva: ok"))
        cod, regs = self.rodar()
        self.assertEqual((cod, len(regs)), (2, 4))

    def test_outra_conversa_exige_selecao(self):
        with self.assertRaises(SystemExit):
            self.rodar("--conversa", "Outro grupo.zip", "--desde", "2026-12-06")
        cod, regs = self.rodar("--conversa", "Outro grupo.zip", "--desde", "2026-12-06", "--selecionar", "1,5")
        self.assertEqual(cod, 0)
        self.assertEqual([r["texto"] for r in regs[4:]], ["bom dia", "tarde"])
        self.assertTrue(all(r["conversa"] == "Outro grupo.zip" for r in regs[4:]))


if __name__ == "__main__":
    unittest.main()
