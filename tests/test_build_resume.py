from copy import deepcopy
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from pypdf import PdfReader

from tools import build_resume


class ResumeBuildTests(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        data = deepcopy(build_resume.DATA)
        changes = patch.multiple(build_resume, ROOT=self.root, DATA=data)
        changes.start()
        self.addCleanup(changes.stop)
        self.business = data["variants"]["business-analysis"]
        self.reporting = data["variants"]["reporting-operations"]
        self.output = self.root / self.business["output"]
        self.alias = self.root / self.business["alias"]
        self.other = self.root / self.reporting["output"]
        self.output.parent.mkdir(parents=True)
        for path in (self.output, self.alias, self.other):
            path.write_bytes(b"previous download")

    def test_current_variants_and_alias(self):
        build_resume.build()
        self.assertEqual(self.output.read_bytes(), self.alias.read_bytes())
        for path, fragment in ((self.output, "business-analyst"), (self.other, "reporting-analyst")):
            pdf = PdfReader(path)
            self.assertEqual(len(pdf.pages), 1)
            links = [ref.get_object()["/A"]["/URI"] for ref in pdf.pages[0]["/Annots"]]
            self.assertIn(f"https://jonathancapalbo.me/#{fragment}", links)
            self.assertEqual(len(links), 6)

    def test_project_details_without_an_order(self):
        self.business.pop("project_order")
        self.business["project_details"] = [build_resume.DATA["projects"]["arcade"]]
        build_resume.build("business-analysis")
        text = PdfReader(self.output).pages[0].extract_text()
        self.assertIn("Arcade Operations Ticketing Modernization", text)
        self.assertNotIn("NJIT Registrar ServiceNow Portal", text)
        self.assertEqual(self.other.read_bytes(), b"previous download")

    def test_second_variant_overflow_preserves_all_downloads(self):
        self.reporting["summary"] += " Additional content." * 80
        with self.assertRaisesRegex(ValueError, "one page"):
            build_resume.build()
        for path in (self.output, self.alias, self.other):
            self.assertEqual(path.read_bytes(), b"previous download")

    def test_missing_links_preserve_download_and_alias(self):
        with patch.object(build_resume, "link", side_effect=lambda label, url: label):
            with self.assertRaisesRegex(ValueError, "missing or unexpected links"):
                build_resume.build("business-analysis")
        self.assertEqual(self.output.read_bytes(), b"previous download")
        self.assertEqual(self.alias.read_bytes(), b"previous download")
