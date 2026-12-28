import base64
import binascii
import io
import re
from pathlib import Path
from typing import Any

from pypdf import PdfReader

MAX_PDF_BYTES = 3 * 1024 * 1024


class FolletoError(ValueError):
    pass


def _riesgo_nivel(valor: Any) -> str | None:
    if valor is None:
        return None
    try:
        nivel = int(valor)
    except (TypeError, ValueError):
        nivel = None
    if nivel is not None:
        if 1 <= nivel <= 2:
            return "Bajo"
        if 3 <= nivel <= 5:
            return "Medio"
        if 6 <= nivel <= 7:
            return "Alto"
    texto = str(valor).strip().lower()
    if "bajo" in texto:
        return "Bajo"
    if "medio" in texto or "moderad" in texto:
        return "Medio"
    if "alto" in texto:
        return "Alto"
    return None


def _separar_serie(nombre: str, texto: str) -> tuple[str, str]:
    limpio = re.sub(r"\s+", " ", nombre).strip()
    if "|" in limpio:
        base, serie = limpio.split("|", 1)
        return base.strip(), serie.strip()
    serie_match = re.search(r"(?i)\bserie\s*:?\s*([A-Z0-9][A-Z0-9 ._-]{0,24})", texto)
    serie = serie_match.group(1).strip(" ._-") if serie_match else ""
    if serie:
        limpio = re.sub(r"(?i)\s*[-|]?\s*serie\s*:?\s*" + re.escape(serie), "", limpio).strip(" -|")
    return limpio, serie


def _porcentaje_etiquetado(lineas: list[str], etiqueta: str, anual: bool = False) -> float | None:
    numero = re.compile(r"(-?\d+(?:[.,]\d+)?)\s*%")
    periodo_anual = re.compile(r"(?i)\b(?:anual(?:izada)?|12\s*meses|1\s*año|últimos?\s+12\s*meses)\b")
    periodo_corto = re.compile(r"(?i)\b(?:diari[oa]|semanal|mensual|1\s*día|1\s*mes)\b")
    for linea in lineas:
        if not re.search(etiqueta, linea, re.IGNORECASE):
            continue
        if anual and not periodo_anual.search(linea):
            continue
        if not anual and periodo_corto.search(linea):
            continue
        coincidencia = numero.search(linea)
        if coincidencia:
            return float(coincidencia.group(1).replace(",", "."))
    return None


def leer_folleto(texto: str, nombre_archivo: str = "") -> dict[str, Any]:
    lineas = [re.sub(r"\s+", " ", linea).strip() for linea in texto.splitlines()]
    lineas = [linea for linea in lineas if linea]
    nombre_match = next(
        (
            re.search(r"(?i)\bfondo\s+mutuo\b[^\r\n]{0,100}", linea)
            for linea in lineas
            if re.search(r"(?i)\bfondo\s+mutuo\b", linea)
            and not re.search(r"(?i)\b(?:orientado|objetivo|instrumentos|política|politica)\b", linea)
        ),
        None,
    )
    nombre = nombre_match.group(0).strip() if nombre_match else ""
    advertencias: list[str] = []
    if not nombre:
        advertencias.append("No se reconoció el nombre del fondo; se usó el nombre del archivo.")
        nombre = Path(nombre_archivo).stem.strip() or "Fondo importado"

    riesgo_match = re.search(r"(?i)(?:riesgo|srri)[^\d]{0,20}([1-7])\b", texto)
    riesgo = int(riesgo_match.group(1)) if riesgo_match else None
    riesgo_texto = re.search(r"(?i)(?:riesgo|perfil)\D{0,16}(bajo|medio|moderado|alto)\b", texto)
    riesgo_nivel = _riesgo_nivel(riesgo if riesgo is not None else riesgo_texto.group(1) if riesgo_texto else None)

    rentabilidad = _porcentaje_etiquetado(
        lineas, r"\b(?:rentabilidad|retorno|rendimiento)\b", anual=True
    )
    volatilidad = _porcentaje_etiquetado(lineas, r"\bvolatilidad\b")

    base, serie = _separar_serie(nombre, texto)
    faltantes: list[str] = []
    if rentabilidad is None:
        faltantes.append("rentabilidad anual")
    if volatilidad is None:
        faltantes.append("volatilidad anual")

    return {
        "nombre": nombre,
        "base": base,
        "serie": serie,
        "riesgo": riesgo,
        "riesgo_nivel": riesgo_nivel,
        "rentabilidad": rentabilidad,
        "volatilidad": volatilidad,
        "recomendado": 1825 if re.search(r"(?i)cinco\s+a[ñn]os|5\s+a[ñn]os", texto) else 0,
        "faltantes": faltantes,
        "advertencias": advertencias,
    }


def analizar_pdf_base64(pdf_base64: Any, nombre_archivo: str = "") -> dict[str, Any]:
    if not isinstance(pdf_base64, str) or not pdf_base64:
        raise FolletoError("No se recibió el archivo PDF.")
    try:
        contenido = base64.b64decode(pdf_base64, validate=True)
    except (binascii.Error, ValueError) as error:
        raise FolletoError("El archivo PDF está dañado o tiene un formato inválido.") from error
    if b"%PDF-" not in contenido[:1024]:
        raise FolletoError("El archivo no parece ser un PDF válido.")
    if len(contenido) > MAX_PDF_BYTES:
        raise FolletoError("El PDF supera el máximo permitido de 3 MB.")
    try:
        lector = PdfReader(io.BytesIO(contenido), strict=False)
        if lector.is_encrypted:
            raise FolletoError("El PDF está protegido con contraseña; quítala y vuelve a intentarlo.")
        texto = "\n".join((pagina.extract_text() or "") for pagina in lector.pages[:6]).strip()
    except FolletoError:
        raise
    except Exception as error:
        raise FolletoError("No se pudo leer el PDF. Comprueba que el archivo no esté dañado.") from error
    resultado = leer_folleto(texto, nombre_archivo)
    if not texto:
        resultado["advertencias"].append(
            "El PDF está escaneado y no tiene texto seleccionable; completa los datos manualmente."
        )
    return resultado
