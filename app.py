import json, os, io, re, base64, shutil, subprocess, threading, webbrowser, urllib.request
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler

DIR = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(DIR, "datos.json")
MODEL = os.environ.get("MODELO", "qwen2.5:3b")
OLLAMA = "http://127.0.0.1:11434"


def ollama(prompt, keep_alive=0, **extra):
    body = {"model": MODEL, "prompt": prompt, "stream": False, "keep_alive": keep_alive, **extra}
    req = urllib.request.Request(
        OLLAMA + "/api/generate",
        json.dumps(body).encode("utf-8"),
        {"Content-Type": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=180) as resp:
        return json.load(resp)["response"]


def arrancar_ia():
    exe = shutil.which("ollama")
    if not exe:
        return print("IA apagada: no encuentro Ollama.")

    def viva():
        try:
            with urllib.request.urlopen(OLLAMA, timeout=1):
                return True
        except Exception:
            return False

    if not viva():
        subprocess.Popen([exe, "serve"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(30):
            if viva():
                break
            threading.Event().wait(1)
    try:
        if subprocess.run([exe, "pull", MODEL]).returncode:
            return print("No se pudo descargar el modelo.")
        ollama("", keep_alive=0)
        print("IA lista (se descarga de VRAM al terminar cada consulta).")
    except Exception as e:
        print("IA no disponible:", e)


def _riesgo_nivel(valor):
    if valor is None:
        return None
    try:
        n = int(valor)
        if 1 <= n <= 2:
            return "Bajo"
        if 3 <= n <= 5:
            return "Medio"
        if 6 <= n <= 7:
            return "Alto"
    except Exception:
        pass
    s = str(valor).strip().lower()
    if "bajo" in s:
        return "Bajo"
    if "medio" in s or "moderad" in s:
        return "Medio"
    if "alto" in s:
        return "Alto"
    return None


def _separar_serie(nombre):
    raw = re.sub(r"\s+", " ", (nombre or "").strip())
    if "|" not in raw:
        return raw, ""
    base, serie = raw.split("|", 1)
    return base.strip(), serie.strip()


def leer_folleto(t):
    v = [float(x.replace(",", ".")) for x in re.findall(r"(?m)^\s*(-?\d+,\d+)%\s*$", t)]
    n = re.search(r"(?:FONDO MUTUO|Fondo Mutuo)[^\n]+", t)
    riesgo_m = re.search(r"(?i)(?:riesgo|srri)[^\d]{0,16}([1-7])", t)
    riesgo_num = int(riesgo_m.group(1)) if riesgo_m else None
    riesgo_lbl = _riesgo_nivel(riesgo_num)
    if len(v) < 12 or not n:
        return None
    nombre_full = re.sub(r"\s+", " ", n[0].strip())
    base, serie = _separar_serie(nombre_full)
    if v[9] > v[11]:
        return {
            "nombre": nombre_full,
            "base": base,
            "serie": serie,
            "riesgo": riesgo_num,
            "riesgo_nivel": riesgo_lbl,
            "rentabilidad": round((v[9] + v[11]) / 2, 2),
            "volatilidad": round((v[9] - v[11]) / 4, 2),
            "recomendado": 1825 if re.search(r"(?i)cinco\s+a[ñn]os", t) else 0,
        }
    return None


class H(BaseHTTPRequestHandler):
    def send(self, obj, code=200, tipo="application/json"):
        try:
            b = obj if isinstance(obj, bytes) else json.dumps(obj, ensure_ascii=False).encode("utf-8")
            self.send_response(code)
            self.send_header("Content-Type", tipo + "; charset=utf-8")
            self.send_header("Content-Length", str(len(b)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(b)
        except ConnectionError:
            pass  # el navegador ya cerró la conexión

    def local(self):
        return self.headers.get("Host", "").split(":")[0] in ("127.0.0.1", "localhost")

    def do_GET(self):
        if not self.local():
            return self.send({"error": "Acceso denegado"}, 403)
        path = self.path.split("?", 1)[0]
        if path == "/":
            index_path = os.path.join(DIR, "index.html")
            if not os.path.exists(index_path):
                return self.send({"error": "Falta index.html"}, 404)
            with open(index_path, "rb") as f:
                return self.send(f.read(), tipo="text/html")
        if path == "/datos":
            if not os.path.exists(DATA):
                return self.send({})
            try:
                with open(DATA, encoding="utf-8") as f:
                    return self.send(json.load(f))
            except Exception as e:
                return self.send({"error": f"datos.json inválido: {e}"}, 500)
        if path == "/uf":
            def pedir(ruta):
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

    def do_POST(self):
        ctype = self.headers.get("Content-Type", "").lower()
        if not self.local() or not ctype.startswith("application/json"):
            return self.send({"error": "Solicitud inválida"}, 403)
        try:
            length = int(self.headers.get("Content-Length", "0"))
            raw = self.rfile.read(length) if length > 0 else b"{}"
            d = json.loads(raw.decode("utf-8"))
        except Exception as e:
            return self.send({"error": f"JSON inválido: {e}"}, 400)

        path = self.path.split("?", 1)[0]
        try:
            if path == "/datos":
                tmp = DATA + ".tmp"
                with open(tmp, "w", encoding="utf-8") as f:
                    json.dump(d, f, ensure_ascii=False, indent=1)
                os.replace(tmp, DATA)
                return self.send({"ok": True})
            if path == "/folleto":
                from pypdf import PdfReader
                pdf = PdfReader(io.BytesIO(base64.b64decode(d["pdf"])))
                texto = "\n".join(p.extract_text() or "" for p in pdf.pages[:4])[:9000]
                j = leer_folleto("\n".join(p.extract_text() or "" for p in pdf.pages[:1]))
                if j:
                    return self.send(j)
                r = ollama(
                    "Del folleto de fondo mutuo extrae JSON con: nombre, riesgo (1 a 7), rentabilidad (% ANUAL promedio en pesos), volatilidad (% anual). Si un dato no aparece usa null. No inventes.\n\n" + texto,
                    keep_alive=0,
                    format="json",
                    options={"temperature": 0, "num_ctx": 4096},
                )
                out = json.loads(r)
                base, serie = _separar_serie(out.get("nombre", ""))
                out.setdefault("base", base)
                out.setdefault("serie", serie)
                if "riesgo_nivel" not in out:
                    out["riesgo_nivel"] = _riesgo_nivel(out.get("riesgo"))
                return self.send(out)
            if path == "/consejo":
                r = ollama(
                    "Eres asesor prudente en Chile. En español, máximo 90 palabras, comenta riesgo, liquidez y si conviene. No calcules ni inventes cifras; usa solo estas:\n" + d.get("texto", ""),
                    keep_alive=0,
                    options={"temperature": 0.2, "num_predict": 180},
                )
                return self.send({"texto": r})
        except Exception as e:
            return self.send({"error": f"{type(e).__name__}: {e}"}, 500)
        self.send({"error": "No encontrado"}, 404)

    def log_message(self, *a):
        pass


if __name__ == "__main__":
    s = ThreadingHTTPServer(("127.0.0.1", 8765), H)
    threading.Thread(target=arrancar_ia, daemon=True).start()
    print("Abierto en http://127.0.0.1:8765 (Ctrl+C para salir)")
    webbrowser.open("http://127.0.0.1:8765")
    s.serve_forever()