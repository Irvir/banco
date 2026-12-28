import json
import urllib.request
from http.server import BaseHTTPRequestHandler


class handler(BaseHTTPRequestHandler):
    def do_GET(self) -> None:
        request = urllib.request.Request(
            "https://mindicador.cl/api/uf",
            headers={"User-Agent": "bancoestado-inversiones"},
        )
        try:
            with urllib.request.urlopen(request, timeout=8) as response:
                indicador = json.load(response)["serie"][0]
            resultado = {
                "valor": indicador["valor"],
                "fecha": indicador["fecha"][:10],
            }
            contenido = json.dumps(resultado).encode("utf-8")
            self.send_response(200)
        except (KeyError, IndexError, TimeoutError, ValueError, OSError) as error:
            contenido = json.dumps({"error": f"No se pudo consultar la UF: {error}"}).encode("utf-8")
            self.send_response(502)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(contenido)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(contenido)
