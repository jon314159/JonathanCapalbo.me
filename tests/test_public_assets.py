from pathlib import Path
import unittest
from xml.etree import ElementTree
from zipfile import ZipFile


ROOT = Path(__file__).resolve().parents[1]


class PublicAssetTests(unittest.TestCase):
    def test_image_extensions_match_file_headers(self):
        signatures = {".jpg": b"\xff\xd8\xff", ".png": b"\x89PNG\r\n\x1a\n"}
        for path in (ROOT / "assets/images").iterdir():
            if path.suffix.lower() in signatures:
                with self.subTest(image=path.name), path.open("rb") as image:
                    signature = signatures[path.suffix.lower()]
                    self.assertEqual(image.read(len(signature)), signature)

    def test_activity_workbooks_use_project_theme_names(self):
        for name in ("Fictional_Sales_Activity_Tracker.xlsx", "July_Formula_Demo.xlsx"):
            with self.subTest(workbook=name), ZipFile(ROOT / "downloads" / name) as book:
                theme = ElementTree.fromstring(book.read("xl/theme/theme1.xml"))
                self.assertEqual(theme.get("name"), "Sales Activity")
                for scheme in ("clrScheme", "fmtScheme"):
                    node = theme.find(f".//{{*}}{scheme}")
                    self.assertIsNotNone(node)
                    self.assertEqual(node.get("name"), "Sales Activity")
