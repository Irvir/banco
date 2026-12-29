import json
import math
import urllib.request
from datetime import date
from http.server import BaseHTTPRequestHandler
from typing import Any, cast

FUENTES_UF = (
    "https://mindicador.cl/api",
    "https://mindicador.cl/api/uf",
)
MAX_RESPUESTA_BYTES = 1_000_000


class UFNoDisponible(Exception):
    pass


def _normalizar_indicador(item: object) -> dict[str, float | str]:
    if not isinstance(item, dict):
        raise ValueError("Formato de indicador inválido")
    indicador = cast(dict[str, object], item)
    valor_original = indicador.get("valor")
    fecha_original = indicador.get("fecha")
    if isinstance(valor_original, bool) or not isinstance(valor_original, (int, float, str)):
        raise ValueError("Valor de indicador inválido")
    if not isinstance(fecha_original, str):
        raise ValueError("Fecha de indicador inválida")
    valor = float(valor_original)
    fecha = fecha_original[:10]
    date.fromisoformat(fecha)
    if not math.isfinite(valor) or valor <= 0:
        raise ValueError("Valor de indicador inválido")
    return {"valor": valor, "fecha": fecha}


def consultar_uf() -> dict[str, float | str]:
    headers = {
        "User-Agent": "Mozilla/5.0 (compatible; BancoEstadoMonitor/1.0)",
        "Accept": "application/json",
    }
    ultimo_error: Exception | None = None

    for url in FUENTES_UF:
        req = urllib.request.Request(url, headers=headers)
        try:
            with urllib.request.urlopen(req, timeout=8) as resp:
                contenido = resp.read(MAX_RESPUESTA_BYTES + 1)
            if len(contenido) > MAX_RESPUESTA_BYTES:
                raise ValueError("Respuesta de indicador demasiado grande")
            data: object = json.loads(contenido)
            if not isinstance(data, dict):
                raise ValueError("Formato de respuesta inválido")
            indicadores = cast(dict[str, object], data)
            if url.endswith("/api"):
                uf = _normalizar_indicador(indicadores.get("uf"))
                utm = _normalizar_indicador(indicadores.get("utm"))
                uf["utm"] = utm["valor"]
                return uf
            serie = indicadores.get("serie")
            if isinstance(serie, list) and serie:
                return _normalizar_indicador(cast(list[object], serie)[0])
            raise ValueError("La respuesta de UF no contiene una serie")
        except (OSError, OverflowError, ValueError, TypeError, KeyError) as err:
            ultimo_error = err
            print(f"[api/uf] Error consultando {url}: {type(err).__name__}: {err}", flush=True)

    raise UFNoDisponible("Indicador temporalmente no disponible") from ultimo_error


class handler(BaseHTTPRequestHandler):
    def _send_json(self, payload: dict[str, Any], status: int = 200, cache_control: str = "public, max-age=300, s-maxage=300") -> None:
        contenido = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(contenido)))
        self.send_header("Cache-Control", cache_control)
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(contenido)

    def do_GET(self) -> None:
        try:
            return self._send_json(consultar_uf())
        except UFNoDisponible as err:
            return self._send_json({"error": str(err)}, 502, "no-store")
