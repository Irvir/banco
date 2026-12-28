import json
import os
import urllib.request
from http.server import BaseHTTPRequestHandler

FUENTES_UF = (
    "https://mindicador.cl/api/uf",
    "https://mindicador.cl/api",
)
UF_RESPALDO_VALOR = float(os.environ.get("UF_FALLBACK_VALUE", "38500"))
UF_RESPALDO_FECHA = os.environ.get("UF_FALLBACK_FECHA", "2026-12-28")


def consultar_uf() -> tuple[dict, bool]:
    headers = {
        "User-Agent": "Mozilla/5.0 (compatible; BancoEstadoMonitor/1.0)",
        "Accept": "application/json",
    }
    ultimo_error = None

    for url in FUENTES_UF:
        req = urllib.request.Request(url, headers=headers)
        try:
            with urllib.request.urlopen(req, timeout=8) as resp:
                data = json.load(resp)
            if "serie" in data and data["serie"]:
                item = data["serie"][0]
                return {"valor": float(item["valor"]), "fecha": str(item["fecha"])[:10]}, False
            if "uf" in data and isinstance(data["uf"], dict):
                item = data["uf"]
                return {"valor": float(item["valor"]), "fecha": str(item["fecha"])[:10]}, False
        except Exception as err:
            ultimo_error = err
            print(f"[api/uf] Error consultando {url}: {type(err).__name__}: {err}", flush=True)

    print(f"[api/uf] Usando respaldo UF por fallo en origen: {ultimo_error}", flush=True)
    return {"valor": UF_RESPALDO_VALOR, "fecha": UF_RESPALDO_FECHA}, True


class handler(BaseHTTPRequestHandler):
    def do_GET(self) -> None:
        resultado, es_respaldo = consultar_uf()
        if es_respaldo:
            resultado["fallback"] = True

        contenido = json.dumps(resultado).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(contenido)))
        self.send_header("Cache-Control", "public, max-age=300, s-maxage=300")
        self.end_headers()
        self.wfile.write(contenido)