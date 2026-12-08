"""Testes do extrator de conversas do WhatsApp (dados fictícios)."""

import json
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import extrair_whatsapp as ew  # noqa: E402

ANDROID = """\
08/03/2025 09:58 - As mensagens e as chamadas são protegidas com a criptografia de ponta a ponta.
08/03/2025 10:00 - Ana: Consulta com a Dra. Exemplo hoje
ela pediu hemograma
08/03/2025 10:05 - Bruno: IMG-20250308-WA0003.jpg (arquivo anexado)
receita nova
08/03/2025 10:06 - Bruno: <Mídia oculta>
09/03/25 21:15 - Ana: ok: amanhã cedo
09/03/25 21:15 - Ana: ok: amanhã cedo
09/03/25 21:16 - Bruno: Mensagem apagada
09/03/25 21:17 - Bruno: Saturação 97 <Mensagem editada>
"""

IOS = (
    "‎[08/03/2025, 10:00:00] Ana: Consulta com a Dra. Exemplo\n"
    "[08/03/2025, 10:05:12] Bruno: ‎<anexado: 00000012-PHOTO-2025-03-08-10-05-12.jpg>\n"
    "[08/03/2025, 10:07:00] Bruno: ‎<anexado: 00000013-AUDIO-2025-03-08-10-07-00.opus>\n"
    "[10/11/2018, 23:30:00] Ana: horário de verão\n"
    "[08/03/2025, 22:15:00] Ana: ‎imagem ocultada\n"
)


class TesteAndroid(unittest.TestCase):
    def setUp(self):
        self.regs = ew.para_registros(ew.analisar(ANDROID, "familia.zip"))

    def test_descarta_sistema_e_junta_continuacao(self):
        self.assertEqual(len(self.regs), 6)
        self.assertEqual(self.regs[0]["autor"], "Ana")
        self.assertEqual(self.regs[0]["texto"], "Consulta com a Dra. Exemplo hoje\nela pediu hemograma")
        self.assertEqual(self.regs[0]["data_hora"], "2025-03-08T10:00:00-03:00")

    def test_midia_com_legenda(self):
        r = self.regs[1]
        self.assertEqual(r["midia"], "IMG-20250308-WA0003.jpg")
        self.assertEqual(r["texto"], "receita nova")
        self.assertFalse(r["midia_omitida"])

    def test_midia_omitida(self):
        r = self.regs[2]
        self.assertIsNone(r["texto"])
        self.assertIsNone(r["midia"])
        self.assertTrue(r["midia_omitida"])

    def test_ano_com_dois_digitos_e_dois_pontos_no_texto(self):
        r = self.regs[3]
        self.assertEqual(r["data_hora"], "2025-03-09T21:15:00-03:00")
        self.assertEqual(r["texto"], "ok: amanhã cedo")

    def test_apagada_descartada_e_editada_sem_sufixo(self):
        self.assertNotIn("Mensagem apagada", [r["texto"] for r in self.regs])
        self.assertEqual(self.regs[5]["texto"], "Saturação 97")

    def test_refs_estaveis_e_unicas_para_mensagens_iguais(self):
        refs = [r["ref"] for r in self.regs]
        self.assertEqual(len(set(refs)), len(refs))
        de_novo = ew.para_registros(ew.analisar(ANDROID, "familia.zip"))
        self.assertEqual(refs, [r["ref"] for r in de_novo])
        self.assertTrue(all(r.startswith("whatsapp:") for r in refs))


class TesteIOS(unittest.TestCase):
    def setUp(self):
        self.regs = ew.para_registros(ew.analisar(IOS, "familia-ios.zip"))

    def test_mensagens_e_midias(self):
        self.assertEqual(len(self.regs), 5)
        self.assertEqual(self.regs[0]["texto"], "Consulta com a Dra. Exemplo")
        self.assertEqual(self.regs[1]["midia"], "00000012-PHOTO-2025-03-08-10-05-12.jpg")
        self.assertIsNone(self.regs[1]["texto"])
        self.assertEqual(self.regs[2]["midia"], "00000013-AUDIO-2025-03-08-10-07-00.opus")

    def test_horario_de_verao_antigo(self):
        self.assertEqual(self.regs[3]["data_hora"], "2018-11-10T23:30:00-02:00")

    def test_midia_ocultada_ios(self):
        self.assertTrue(self.regs[4]["midia_omitida"])
        self.assertIsNone(self.regs[4]["texto"])


class TesteZip(unittest.TestCase):
    def test_zip_extrai_midia_e_grava_jsonl(self):
        with tempfile.TemporaryDirectory() as tmp:
            tmp = Path(tmp)
            zip_path = tmp / "Conversa.zip"
            with zipfile.ZipFile(zip_path, "w") as zf:
                zf.writestr("_chat.txt", ANDROID)
                zf.writestr("IMG-20250308-WA0003.jpg", b"\xff\xd8fake")
            saida = tmp / "mensagens.jsonl"
            ew.main([str(zip_path), "--saida", str(saida), "--midia", str(tmp / "midia")])
            linhas = [json.loads(l) for l in saida.read_text(encoding="utf-8").splitlines()]
            self.assertEqual(len(linhas), 6)
            com_midia = [l for l in linhas if l["midia"]]
            self.assertEqual(len(com_midia), 1)
            self.assertTrue(com_midia[0]["midia_caminho"].endswith("midia/Conversa/IMG-20250308-WA0003.jpg"))


if __name__ == "__main__":
    unittest.main()
