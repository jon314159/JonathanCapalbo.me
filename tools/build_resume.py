"""Build the public portfolio resumes from the same verified background."""

import argparse
from html import escape, unescape
import json
from pathlib import Path
from shutil import copyfile
from tempfile import TemporaryDirectory

from pypdf import PdfReader
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.pdfdoc import PDFString
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas
from reportlab.platypus import Flowable, KeepTogether, Paragraph, SimpleDocTemplate, Spacer

ROOT = Path(__file__).resolve().parents[1]
DATA = json.loads(Path(__file__).with_name("resume_content.json").read_text(encoding="utf-8"))
pdfmetrics.registerFont(TTFont("ResumeVera", str(ROOT / "assets/fonts/Vera.ttf")))
pdfmetrics.registerFont(TTFont("ResumeVera-Bold", str(ROOT / "assets/fonts/VeraBd.ttf")))
pdfmetrics.registerFontFamily("ResumeVera", normal="ResumeVera", bold="ResumeVera-Bold")
INK = "#0B1F33"
ACCENT = "#2147BE"
BODY = ParagraphStyle("Body", fontName="ResumeVera", fontSize=10, leading=11.95, spaceAfter=1.5)
NAME = ParagraphStyle("Name", parent=BODY, fontName="ResumeVera-Bold", fontSize=20, leading=23, alignment=TA_CENTER, textColor=colors.HexColor(INK))
HEADLINE = ParagraphStyle("Headline", parent=BODY, fontName="ResumeVera-Bold", fontSize=10.5, leading=13, alignment=TA_CENTER, textColor=colors.HexColor(ACCENT))
CONTACT = ParagraphStyle("Contact", parent=BODY, fontSize=10, leading=12, alignment=TA_CENTER)
TITLE = ParagraphStyle("Title", parent=BODY, fontName="ResumeVera-Bold", textColor=colors.HexColor(INK), spaceAfter=1.4)
POSITION = ParagraphStyle("Position", parent=TITLE, fontSize=10.2, leading=13, spaceAfter=0)
META = ParagraphStyle("Meta", parent=BODY, fontSize=9.5, leading=11, textColor=colors.HexColor("#4D5968"), spaceAfter=2.8)
BULLET = ParagraphStyle("Bullet", parent=BODY, leftIndent=7.4, firstLineIndent=-7.4, spaceAfter=4.375)
DESCRIPTION = ParagraphStyle("Description", parent=BULLET, spaceAfter=2)


def link(label, url):
    return f'<link href="{url}" color="{ACCENT}"><u>{label}</u></link>'


class Heading(Flowable):
    def __init__(self, title):
        super().__init__()
        self.title = title
        self.height = 14
        self.spaceBefore = 7
        self.spaceAfter = 2
        self.keepWithNext = True

    def wrap(self, width, height):
        self.width = width
        return width, self.height

    def draw(self):
        canvas = self.canv
        canvas.setFillColor(colors.HexColor(INK))
        canvas.setFont(TITLE.fontName, 10.4)
        canvas.drawString(0, 2.5, self.title)
        canvas.setStrokeColor(colors.HexColor("#9AA8B5"))
        canvas.setLineWidth(.65)
        canvas.line(pdfmetrics.stringWidth(self.title, TITLE.fontName, 10.4) + 9, 6.2, self.width, 6.2)


class Role(Flowable):
    def __init__(self, role):
        super().__init__()
        self.position = unescape(f'{role["title"]} | {role["company"]}')
        self.period = unescape(f'{role["dates"]} | {role["location"]}')
        self.spaceAfter = META.spaceAfter

    def wrap(self, width, height):
        self.width = width
        position_width = pdfmetrics.stringWidth(self.position, POSITION.fontName, POSITION.fontSize)
        period_width = pdfmetrics.stringWidth(self.period, META.fontName, META.fontSize)
        self.stack = position_width + period_width + 14 > width
        if self.stack:
            self.lines = [Paragraph(escape(self.position), POSITION), Paragraph(escape(self.period), META)]
            self.height = sum(line.wrap(width, height)[1] for line in self.lines)
        else:
            self.height = POSITION.leading
        return width, self.height

    def draw(self):
        if self.stack:
            y = self.height
            for line in self.lines:
                y -= line.height
                line.drawOn(self.canv, 0, y)
            return
        self.canv.setFillColor(POSITION.textColor)
        self.canv.setFont(POSITION.fontName, POSITION.fontSize)
        self.canv.drawString(0, 2.5, self.position)
        self.canv.setFillColor(META.textColor)
        self.canv.setFont(META.fontName, META.fontSize)
        self.canv.drawRightString(self.width, 2.5, self.period)


def keep_end(value):
    tail = value.rsplit(" ", 3)
    if len(tail) < 4 or any("<" in word or ">" in word for word in tail[1:]):
        return value
    return tail[0] + " " + "\u00a0".join(tail[1:])


def bullet_text(value, phrases):
    matches = [phrase for phrase in phrases if phrase in value]
    if len(matches) > 1:
        raise ValueError(f"Multiple emphasis phrases in one bullet: {matches}")
    if matches:
        phrase = matches[0]
        value = value.replace(phrase, f'<font color="{INK}"><b>{phrase}</b></font>')
    return f'<font color="{ACCENT}"><b>-</b></font> ' + keep_end(value)


def resume_canvas(*args, **kwargs):
    kwargs["initialFontName"] = "ResumeVera"
    return Canvas(*args, **kwargs)


def validate_resume(path, expected_links):
    with path.open("rb") as pdf:
        pages = PdfReader(pdf).pages
        if len(pages) != 1:
            raise ValueError(f"{path.name} must have one page, found {len(pages)}")
        links = {
            annotation.get_object()["/A"]["/URI"]
            for annotation in pages[0].get("/Annots", [])
            if annotation.get_object()["/Subtype"] == "/Link"
        }
    if links != expected_links:
        raise ValueError(f"{path.name} has missing or unexpected links: {sorted(links ^ expected_links)}")


def render(variant, output):
    def variant_text(value):
        return value[variant] if isinstance(value, dict) else value

    selected = DATA["variants"][variant]
    experience_first = selected.get("layout") == "experience-first"
    contact = DATA["contact"]
    story = [Paragraph(DATA["name"], NAME), Paragraph(selected["headline"], HEADLINE)]
    story.append(Paragraph(f'{contact["location"]} | {contact["preference"]} | ' + link(contact["email"], "mailto:" + contact["email"]), CONTACT))
    portfolio_label = "jonathancapalbo.me" if experience_first else "Portfolio"
    linkedin_label = "linkedin.com/in/jonathan-capalbo-2a00b9140" if experience_first else "LinkedIn"
    portfolio_url = contact["portfolio"] + "#" + selected["portfolio_fragment"]
    story.append(Paragraph(link(portfolio_label, portfolio_url) + " | " + link(linkedin_label, contact["linkedin"]), CONTACT))
    story.append(Heading("SUMMARY"))
    story.append(Paragraph(selected["summary"], BODY))
    skills = [Heading("SKILLS")] + [Paragraph(keep_end(item), BODY) for item in selected["skills"]]
    if not experience_first:
        story.extend(skills)
    story.append(Heading("PROFESSIONAL EXPERIENCE" if experience_first else "EXPERIENCE"))
    phrases = selected["emphasis"]
    entries = []
    for number, role in enumerate(selected.get("experience", DATA["experience"])):
        if number:
            story.append(Spacer(1, 3))
        block = [Role(role)]
        bullets = role["bullets"]
        if isinstance(bullets, dict):
            bullets = bullets[selected.get("experience_variant", variant)]
        bullet_order = selected.get("experience_bullet_order", {}).get(role["company"], range(len(bullets)))
        for index in bullet_order:
            value = variant_text(bullets[index])
            entries.append(value)
            block.append(Paragraph(bullet_text(value, phrases), BULLET))
        story.append(KeepTogether(block))
    for phrase in phrases:
        if not phrase.strip() or phrases.count(phrase) != 1 or sum(entry.count(phrase) for entry in entries) != 1:
            raise ValueError(f"{variant} needs one unique bullet match for {phrase!r}")
    story.append(Heading("SELECTED PROJECTS"))
    if "project_details" in selected:
        projects = selected["project_details"]
    else:
        projects = [DATA["projects"][key] for key in selected["project_order"]]
    for number, item in enumerate(projects):
        if number:
            story.append(Spacer(1, 3.5))
        text = variant_text(item["description"])
        description = Paragraph(bullet_text(text, []), DESCRIPTION) if experience_first else Paragraph(keep_end(text), BODY)
        title = link(item["name"], item["url"]) if item.get("url") else item["name"]
        story.append(KeepTogether([Paragraph(title, TITLE), description]))
    if experience_first:
        story.extend(skills)
    story.append(Heading("EDUCATION"))
    for line in DATA["education"]:
        story.append(Paragraph(keep_end(line), BODY))
    if selected.get("coursework"):
        story.append(Paragraph("<b>Relevant coursework:</b> " + selected["coursework"], BODY))
    story.append(Paragraph(keep_end(DATA["training"]), BODY))

    def page_metadata(canvas, _document):
        canvas._doc.Catalog.Lang = PDFString("en-US")

    vertical_margin = 30 if experience_first else 25
    document = SimpleDocTemplate(str(output), pagesize=letter, leftMargin=36, rightMargin=36, topMargin=vertical_margin, bottomMargin=vertical_margin, title=f'Jonathan Capalbo - {unescape(selected["headline"])}', author=DATA["name"], creator="ReportLab")
    document.build(story, onFirstPage=page_metadata, onLaterPages=page_metadata, canvasmaker=resume_canvas)
    expected_links = {"mailto:" + contact["email"], portfolio_url, contact["linkedin"]}
    expected_links.update(item["url"] for item in projects if item.get("url"))
    validate_resume(output, expected_links)


def build(variant="all"):
    variants = DATA["variants"] if variant == "all" else [variant]
    # Keep the last good downloads until every requested variant has passed validation.
    with TemporaryDirectory(dir=ROOT) as staging:
        pending = []
        for key in variants:
            selected = DATA["variants"][key]
            pdf = Path(staging) / f"{key}.pdf"
            render(key, pdf)
            pending.append((pdf, ROOT / selected["output"]))
            if selected.get("alias"):
                alias = Path(staging) / f"{key}-alias.pdf"
                copyfile(pdf, alias)
                pending.append((alias, ROOT / selected["alias"]))
        for source, destination in pending:
            destination.parent.mkdir(parents=True, exist_ok=True)
            source.replace(destination)
            print(f"Built {destination}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--variant", choices=["all", *DATA["variants"]], default="all")
    args = parser.parse_args()
    build(args.variant)
