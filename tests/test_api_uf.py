import io
import json
import unittest
from unittest.mock import patch

from api.uf import FUENTES_UF, MAX_RESPUESTA_BYTES, UFNoDisponible, consultar_uf


class UFTests(unittest.TestCase):
    @staticmethod
    def response(payload):
        return io.BytesIO(json.dumps(payload).encode("utf-8"))

    def test_reads_uf_and_utm_from_mindicador_main_response(self):
        payload = {
            "uf": {"valor": 41662.42, "fecha": "2026-12-29T03:00:00.000Z"},
            "utm": {"valor": 70000, "fecha": "2026-12-29T03:00:00.000Z"},
        }
        with patch("api.uf.urllib.request.urlopen", return_value=self.response(payload)) as abrir:
            resultado = consultar_uf()

        self.assertEqual(resultado, {"valor": 41662.42, "fecha": "2026-12-29", "utm": 70000.0})
        abrir.assert_called_once()
        self.assertEqual(abrir.call_args.args[0].full_url, FUENTES_UF[0])

    def test_uses_uf_series_fallback_when_main_endpoint_fails(self):
        payload = {"serie": [{"valor": 41662.42, "fecha": "2026-12-29T03:00:00.000Z"}]}
        with patch(
            "api.uf.urllib.request.urlopen",
            side_effect=[OSError("sin conexión"), self.response(payload)],
        ):
            resultado = consultar_uf()

        self.assertEqual(resultado, {"valor": 41662.42, "fecha": "2026-12-29"})

    def test_rejects_invalid_indicator_data_without_fabricating_a_value(self):
        payload = {"uf": {"valor": 0, "fecha": "2026-12-29"}, "utm": {"valor": 70000, "fecha": "2026-12-29"}}
        with patch("api.uf.urllib.request.urlopen", side_effect=lambda *args, **kwargs: self.response(payload)):
            with self.assertRaises(UFNoDisponible):
                consultar_uf()

    def test_rejects_oversized_provider_responses(self):
        with patch(
            "api.uf.urllib.request.urlopen",
            side_effect=lambda *args, **kwargs: io.BytesIO(b"x" * (MAX_RESPUESTA_BYTES + 1)),
        ):
            with self.assertRaises(UFNoDisponible):
                consultar_uf()


if __name__ == "__main__":
    unittest.main()
