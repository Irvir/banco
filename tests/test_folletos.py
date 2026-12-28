import base64
import io
import unittest

from pypdf import PdfWriter

from folletos import FolletoError, MAX_PDF_BYTES, analizar_pdf_base64, leer_folleto


class LeerFolletoTests(unittest.TestCase):
    def test_extracts_labelled_return_risk_and_series_deterministically(self):
        texto = """FONDO MUTUO BANCOESTADO SOLVENTE | SERIE C
Riesgo: 2
Rentabilidad anualizada: 5,46%
Volatilidad anual: 2,84%
"""
        resultado = leer_folleto(texto)
        self.assertEqual(resultado["nombre"], "FONDO MUTUO BANCOESTADO SOLVENTE | SERIE C")
        self.assertEqual(resultado["serie"], "SERIE C")
        self.assertEqual(resultado["riesgo_nivel"], "Bajo")
        self.assertEqual(resultado["rentabilidad"], 5.46)
        self.assertEqual(resultado["volatilidad"], 2.84)
        self.assertEqual(resultado["faltantes"], [])

    def test_returns_partial_data_instead_of_inventing_missing_metrics(self):
        resultado = leer_folleto("Fondo Mutuo Fondo Demo\nRiesgo: Alto", "demo.pdf")
        self.assertEqual(resultado["nombre"], "Fondo Mutuo Fondo Demo")
        self.assertEqual(resultado["riesgo_nivel"], "Alto")
        self.assertIsNone(resultado["rentabilidad"])
        self.assertIsNone(resultado["volatilidad"])
        self.assertEqual(resultado["faltantes"], ["rentabilidad anual", "volatilidad anual"])

    def test_does_not_guess_annual_values_from_unlabelled_percentages(self):
        resultado = leer_folleto("FONDO MUTUO DEMO\n5,46%\n2,84%")
        self.assertIsNone(resultado["rentabilidad"])
        self.assertIsNone(resultado["volatilidad"])

    def test_does_not_use_monthly_volatility_as_annual(self):
        resultado = leer_folleto(
            "FONDO MUTUO DEMO\nRentabilidad anual: 5,46%\nVolatilidad mensual: 2,84%"
        )
        self.assertEqual(resultado["rentabilidad"], 5.46)
        self.assertIsNone(resultado["volatilidad"])

    def test_uses_filename_when_the_fund_name_is_not_recognized(self):
        resultado = leer_folleto("Rentabilidad anual: 4,2%", "estado-cuenta.pdf")
        self.assertEqual(resultado["nombre"], "estado-cuenta")
        self.assertTrue(resultado["advertencias"])

    def test_imports_scanned_pdf_as_manual_entry(self):
        archivo = io.BytesIO()
        writer = PdfWriter()
        writer.add_blank_page(width=612, height=792)
        writer.write(archivo)
        contenido = base64.b64encode(archivo.getvalue()).decode("ascii")
        resultado = analizar_pdf_base64(contenido, "folleto-escaneado.pdf")
        self.assertEqual(resultado["nombre"], "folleto-escaneado")
        self.assertIn("rentabilidad anual", resultado["faltantes"])
        self.assertTrue(any("escaneado" in alerta for alerta in resultado["advertencias"]))

    def test_rejects_non_pdf_and_oversized_pdf(self):
        with self.assertRaisesRegex(FolletoError, "no parece ser un PDF"):
            analizar_pdf_base64("dGVzdA==")
        oversized = b"%PDF-" + b"0" * MAX_PDF_BYTES
        import base64

        with self.assertRaisesRegex(FolletoError, "3 MB"):
            analizar_pdf_base64(base64.b64encode(oversized).decode("ascii"))


if __name__ == "__main__":
    unittest.main()
