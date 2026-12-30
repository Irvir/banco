import os
import unittest

from app import DIR, ruta_estatica_segura


class StaticRouteTests(unittest.TestCase):
    def test_serves_app_view_files_from_the_views_directory(self):
        self.assertEqual(
            ruta_estatica_segura("/views/apv.html"),
            os.path.join(DIR, "views", "apv.html"),
        )
        self.assertEqual(
            ruta_estatica_segura("/views/cuenta.html"),
            os.path.join(DIR, "views", "cuenta.html"),
        )
        self.assertEqual(
            ruta_estatica_segura("/views/ayuda.html"),
            os.path.join(DIR, "views", "ayuda.html"),
        )

    def test_rejects_traversal_and_non_web_files(self):
        rutas = (
            "/assets/../README.md",
            "/assets/%2e%2e%2fREADME.md",
            "/views/..%5c.env",
            "/assets/app.py",
        )
        for ruta in rutas:
            with self.subTest(ruta=ruta):
                self.assertIsNone(ruta_estatica_segura(ruta))


if __name__ == "__main__":
    unittest.main()
