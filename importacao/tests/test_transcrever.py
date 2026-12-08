"""Testes do transcritor com um modelo falso (o faster-whisper não é necessário aqui)."""

import json
import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import transcrever as tr  # noqa: E402


def seg(inicio, fim, texto, logprob=-0.1, sem_fala=0.0):
    return SimpleNamespace(start=inicio, end=fim, text=texto, avg_logprob=logprob, no_speech_prob=sem_fala)


class ModeloFalso:
    def __init__(self, segmentos):
        self.segmentos = segmentos
        self.chamadas = 0

    def transcribe(self, audio, **kwargs):
        self.chamadas += 1
        assert kwargs["language"] == "pt"
        return iter(self.segmentos), SimpleNamespace(language="pt", duration=12.3)


class TesteTranscrever(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.tmp = Path(self._tmp.name)
        (self.tmp / "audios").mkdir()
        (self.tmp / "audios/consulta.opus").write_bytes(b"audio-1")
        (self.tmp / "audios/nota.txt").write_text("não é áudio")
        (self.tmp / "audios/sub").mkdir()
        (self.tmp / "audios/sub/consulta.opus").write_bytes(b"audio-2")

    def tearDown(self):
        self._tmp.cleanup()

    def test_lista_so_audios_e_nomes_sem_colisao(self):
        audios = tr.listar_audios([self.tmp / "audios"])
        self.assertEqual([a.name for a in audios], ["consulta.opus", "consulta.opus"])
        nomes = {tr.nome_saida(a, tr.sha256(a)) for a in audios}
        self.assertEqual(len(nomes), 2)
        (self.tmp / "audios/video.mp4").write_bytes(b"video")
        self.assertEqual(len(tr.listar_audios([self.tmp / "audios"], {".mp4"})), 1)

    def test_transcreve_e_retoma_sem_refazer(self):
        modelo = ModeloFalso([seg(0, 4, " Tomar losartana "), seg(4, 8, "de manhã.")])
        carregamentos = []

        def carregar():
            carregamentos.append(1)
            return modelo

        audios = tr.listar_audios([self.tmp / "audios"])
        saida = self.tmp / "transcricoes"
        self.assertEqual(tr.processar(audios, saida, "tiny", carregar), (2, 0))
        arquivos = sorted(saida.glob("*.json"))
        self.assertEqual(len(arquivos), 2)
        dados = json.loads(arquivos[0].read_text(encoding="utf-8"))
        self.assertEqual(dados["texto"], "Tomar losartana de manhã.")
        self.assertAlmostEqual(dados["confianca_media"], 0.905, places=3)
        self.assertFalse(dados["baixa_confianca"])
        self.assertEqual(len(dados["segmentos"]), 2)

        # segunda execução: nada a fazer, e o modelo nem é carregado
        self.assertEqual(tr.processar(audios, saida, "tiny", carregar), (0, 2))
        self.assertEqual(len(carregamentos), 1)

        # outro modelo: transcreve de novo
        self.assertEqual(tr.processar(audios, saida, "medium", carregar), (2, 0))

    def test_audio_inaudivel_fica_com_baixa_confianca(self):
        modelo = ModeloFalso([seg(0, 5, "...", logprob=-1.5, sem_fala=0.8)])
        audio = self.tmp / "audios/consulta.opus"
        r = tr.transcrever(modelo, audio, "tiny")
        self.assertTrue(r["baixa_confianca"])
        vazio = tr.transcrever(ModeloFalso([]), audio, "tiny")
        self.assertEqual(vazio["texto"], "")
        self.assertIsNone(vazio["confianca_media"])
        self.assertTrue(vazio["baixa_confianca"])


if __name__ == "__main__":
    unittest.main()
