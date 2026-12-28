import json
from http.server import BaseHTTPRequestHandler
from typing import Any, cast

from folletos import FolletoError, analizar_pdf_base64

MAX_REQUEST_BYTES = 4_200_000


class handler(BaseHTTPRequestHandler):
    def _send_json(self, payload: dict[str, Any], status: int = 200) -> None:
        contenido = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(contenido)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(contenido)

    def do_POST(self) -> None:
        try:
            longitud = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            return self._send_json({"error": "Tamaño de solicitud inválido."}, 400)
        if longitud <= 0:
            return self._send_json({"error": "El archivo PDF está vacío."}, 400)
        if longitud > MAX_REQUEST_BYTES:
            return self._send_json({"error": "El PDF supera el máximo permitido de 3 MB."}, 413)
        try:
            datos: Any = json.loads(self.rfile.read(longitud))
        except (json.JSONDecodeError, UnicodeDecodeError):
            return self._send_json({"error": "La solicitud no contiene JSON válido."}, 400)
        if not isinstance(datos, dict):
            return self._send_json({"error": "La solicitud debe ser un objeto JSON."}, 400)
        datos = cast(dict[str, Any], datos)
        nombre = datos.get("nombre", "")
        if not isinstance(nombre, str):
            nombre = ""
        try:
            resultado = analizar_pdf_base64(datos.get("pdf"), nombre)
        except FolletoError as error:
            return self._send_json({"error": str(error)}, 422)
        return self._send_json(resultado)

    def do_GET(self) -> None:
        self._send_json({"error": "Usa POST para enviar un folleto PDF."}, 405)
