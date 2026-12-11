from html.parser import HTMLParser
from pathlib import Path
import unittest
from urllib.parse import urljoin

from pypdf import PdfReader


ROOT = Path(__file__).resolve().parents[1]


class PrintedUpdate(HTMLParser):
    def __init__(self):
        super().__init__()
        self.in_print = False
        self.text = []
        self.links = []

    def handle_starttag(self, tag, attrs):
        if tag == "main":
            self.in_print = True
        elif tag == "footer":
            self.in_print = False  # The print stylesheet omits the navigation links.
        elif self.in_print and tag == "a":
            self.links.append(urljoin("https://jonathancapalbo.me/", dict(attrs)["href"]))

    def handle_data(self, data):
        if self.in_print:
            self.text.append(data)


class StatusUpdateTests(unittest.TestCase):
    def test_pdf_matches_printed_update(self):
        source = PrintedUpdate()
        source.feed((ROOT / "arcade-status-update.html").read_text(encoding="utf-8"))
        pdf = PdfReader(ROOT / "downloads/Arcade_Project_Status_Update.pdf")
        self.assertEqual(len(pdf.pages), 1)
        page = pdf.pages[0]
        self.assertEqual("".join(page.extract_text().split()), "".join("".join(source.text).split()))
        links = [ref.get_object()["/A"]["/URI"] for ref in page["/Annots"]]
        self.assertCountEqual(links, source.links)
