import json, mimetypes, os, webbrowser, urllib.parse, urllib.request
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from threading import BoundedSemaphore
from typing import Any, cast

from folletos import FolletoError, analizar_pdf_base64

DIR = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(DIR, "datos.json")
MAX_REQUEST_BYTES = 4_200_000
MAX_CLIENTS = 32


def ruta_estatica_segura(path: str) -> str | None:
    relativa = urllib.parse.unquote(path.lstrip("/")).replace("\\", "/")
    partes = relativa.split("/")
    if (
        len(partes) < 2
        or partes[0] not in ("assets", "views")
        or any(parte in ("", ".", "..") or "\0" in parte for parte in partes)
        or os.path.splitext(partes[-1])[1].lower() not in (".css", ".html", ".js")
    ):
        return None

    raiz = os.path.realpath(os.path.join(DIR, partes[0]))
    archivo = os.path.realpath(os.path.join(DIR, *partes))
    try:
        if os.path.commonpath((raiz, archivo)) != raiz:
            return None
    except ValueError:
        return None
    return archivo if os.path.isfile(archivo) else None


def load_local_environment() -> None:
    env_path = os.path.join(DIR, ".env")
    try:
        with open(env_path, encoding="utf-8") as env_file:
            for line in env_file:
                entry = line.strip()
                if not entry or entry.startswith("#") or "=" not in entry:
                    continue
                key, value = entry.split("=", 1)
                key = key.strip()
                if key in ("SUPABASE_URL", "SUPABASE_ANON_KEY") and key not in os.environ:
                    os.environ[key] = value.strip().strip("\"'")
    except FileNotFoundError:
        pass


load_local_environment()


class H(BaseHTTPRequestHandler):
    def setup(self) -> None:
        self.request.settimeout(10)
        super().setup()

    def send(self, obj: dict[str, Any] | bytes, code: int = 200, tipo: str = "application/json") -> None:
        try:
            b = obj if isinstance(obj, bytes) else json.dumps(obj, ensure_ascii=False).encode("utf-8")
            self.send_response(code)
            self.send_header("Content-Type", tipo + "; charset=utf-8")
            self.send_header("Content-Length", str(len(b)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Referrer-Policy", "no-referrer")
            self.send_header("X-Frame-Options", "DENY")
            self.send_header("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
            self.end_headers()
            self.wfile.write(b)
        except ConnectionError:
            pass  # el navegador ya cerró la conexión

    def local(self) -> bool:
        return self.headers.get("Host", "").split(":")[0] in ("127.0.0.1", "localhost")

    def do_GET(self) -> None:
        if not self.local():
            return self.send({"error": "Acceso denegado"}, 403)
        path = self.path.split("?", 1)[0]
        if path == "/":
            index_path = os.path.join(DIR, "index.html")
            if not os.path.exists(index_path):
                return self.send({"error": "Falta index.html"}, 404)
            with open(index_path, "rb") as f:
                return self.send(f.read(), tipo="text/html")
        if path.startswith(("/assets/", "/views/")):
            file_path = ruta_estatica_segura(path)
            if not file_path:
                return self.send({"error": "No encontrado"}, 404)
            content_type = mimetypes.guess_type(file_path)[0] or "application/octet-stream"
            with open(file_path, "rb") as f:
                return self.send(f.read(), tipo=content_type)
        if path == "/api/config":
            return self.send({
                "supabaseUrl": os.environ.get("SUPABASE_URL", ""),
                "supabaseAnonKey": os.environ.get("SUPABASE_ANON_KEY", ""),
            })
        if path == "/datos":
            if not os.path.exists(DATA):
                return self.send({})
            try:
                with open(DATA, encoding="utf-8") as f:
                    return self.send(json.load(f))
            except Exception as e:
                return self.send({"error": f"datos.json inválido: {e}"}, 500)
        if path in ("/uf", "/api/uf"):
            def pedir(ruta: str) -> dict[str, Any]:
                r = urllib.request.Request("https://mindicador.cl/api/" + ruta, headers={"User-Agent": "app"})
                with urllib.request.urlopen(r, timeout=8) as resp:
                    return json.load(resp)["serie"][0]
            try:
                s = pedir("uf")
                out = {"valor": s["valor"], "fecha": s["fecha"][:10]}
            except Exception as e:
                print("No pude obtener la UF:", e)
                return self.send({"error": str(e)}, 502)
            try:
                y, m, d = out["fecha"].split("-")
                antes = pedir(f"uf/{min(int(d), 28):02d}-{m}-{int(y)-1}")["valor"]
                out["inflacion"] = round((out["valor"] / antes - 1) * 100, 2)
                out["utm"] = pedir("utm")["valor"]
            except Exception:
                pass
            return self.send(out)
        self.send({"error": "No encontrado"}, 404)

    def do_POST(self) -> None:
        ctype = self.headers.get("Content-Type", "").lower()
        if not self.local() or not ctype.startswith("application/json"):
            return self.send({"error": "Solicitud inválida"}, 403)
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if length < 0 or length > MAX_REQUEST_BYTES:
                return self.send({"error": "La solicitud supera el tamaño permitido."}, 413)
            raw = self.rfile.read(length) if length > 0 else b"{}"
            datos: Any = json.loads(raw.decode("utf-8"))
        except Exception as e:
            return self.send({"error": f"JSON inválido: {e}"}, 400)
        if not isinstance(datos, dict):
            return self.send({"error": "La solicitud debe ser un objeto JSON."}, 400)
        d = cast(dict[str, Any], datos)

        path = self.path.split("?", 1)[0]
        try:
            if path == "/datos":
                tmp = DATA + ".tmp"
                with open(tmp, "w", encoding="utf-8") as f:
                    json.dump(d, f, ensure_ascii=False, indent=1)
                os.replace(tmp, DATA)
                return self.send({"ok": True})
            if path in ("/folleto", "/api/folleto"):
                return self.send(analizar_pdf_base64(d.get("pdf"), d.get("nombre", "")))
        except FolletoError as e:
            return self.send({"error": str(e)}, 422)
        except Exception as e:
            return self.send({"error": f"{type(e).__name__}: {e}"}, 500)
        self.send({"error": "No encontrado"}, 404)

    def log_message(self, format: str, *args: Any) -> None:
        pass


class BoundedThreadingHTTPServer(ThreadingHTTPServer):
    request_queue_size = MAX_CLIENTS

    def __init__(self, *args: Any, **kwargs: Any) -> None:
        super().__init__(*args, **kwargs)
        self._client_slots = BoundedSemaphore(MAX_CLIENTS)

    def process_request(self, request: Any, client_address: Any) -> None:
        if not self._client_slots.acquire(blocking=False):
            self.shutdown_request(request)
            return
        try:
            super().process_request(request, client_address)
        except Exception:
            self._client_slots.release()
            raise

    def process_request_thread(self, request: Any, client_address: Any) -> None:
        try:
            super().process_request_thread(request, client_address)
        finally:
            self._client_slots.release()


if __name__ == "__main__":
    s = BoundedThreadingHTTPServer(("127.0.0.1", 8765), H)
    print("Abierto en http://127.0.0.1:8765 (Ctrl+C para salir)")
    webbrowser.open("http://127.0.0.1:8765")
    s.serve_forever()