import os
import re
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

    def test_loaded_views_have_the_ids_expected_by_the_loader(self):
        loader_path = os.path.join(DIR, "assets", "loader.js")
        with open(loader_path, encoding="utf-8") as loader_file:
            loader = loader_file.read()

        for archivo, view_id in re.findall(r"\['([^']+)', '([^']+)'\]", loader):
            view_path = os.path.join(DIR, "views", f"{archivo}.html")
            with self.subTest(view=archivo):
                with open(view_path, encoding="utf-8") as view_file:
                    self.assertIn(f'id="{view_id}"', view_file.read())


if __name__ == "__main__":
    unittest.main()
