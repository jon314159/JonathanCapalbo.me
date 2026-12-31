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
        self.profile = self.root / "resume.pdf"
        self.other = self.root / self.reporting["output"]
        self.analyst = self.root / data["variants"]["data-analyst"]["output"]
        self.project = self.root / "downloads/Jonathan_Capalbo_Project_Coordination_Resume.pdf"
        self.downloads = (self.output, self.profile, self.other, self.analyst, self.project)
        self.output.parent.mkdir(parents=True)
        for path in self.downloads:
            path.write_bytes(b"previous download")

    def test_business_rebuild_preserves_recruiter_profile(self):
        build_resume.build("business-analysis")
        self.assertEqual(self.profile.read_bytes(), b"previous download")
        self.assertIn("Comcast / Xfinity", PdfReader(self.output).pages[0].extract_text())

    def test_recruiter_profile_rebuild_preserves_named_downloads(self):
        build_resume.build("recruiter-profile")
        self.assertIn("Business Analysis & Reporting Automation", PdfReader(self.profile).pages[0].extract_text())
        for path in self.downloads:
            if path != self.profile:
                self.assertEqual(path.read_bytes(), b"previous download")

    def test_current_variants(self):
        build_resume.build()
        site = Path(__file__).resolve().parents[1]
        for path, fragment in (
            (self.output, "business-analyst"),
            (self.profile, "projects"),
            (self.other, "reporting-analyst"),
            (self.analyst, "reporting-analyst"),
            (self.project, "project-coordinator"),
        ):
            pdf = PdfReader(path)
            self.assertEqual(len(pdf.pages), 1)
            links = [ref.get_object()["/A"]["/URI"] for ref in pdf.pages[0]["/Annots"]]
            self.assertIn(f"https://jonathancapalbo.me/#{fragment}", links)
            self.assertEqual(len(links), {self.project: 5, self.analyst: 7}.get(path, 6))
            if path == self.project:
                for project in ("arcade-status-update", "servicenow-njit-registrar"):
                    self.assertIn(f"https://jonathancapalbo.me/{project}.html", links)
            public = PdfReader(site / path.relative_to(self.root))
            self.assertEqual(len(public.pages), 1)
            page = public.pages[0]
            self.assertEqual(links, [ref.get_object()["/A"]["/URI"] for ref in page["/Annots"]])
            self.assertFalse(any(url.startswith("tel:") for url in links))
            text = " ".join(page.extract_text().split())
            self.assertEqual(text, " ".join(pdf.pages[0].extract_text().split()))
            self.assertNotRegex(text, r"\d{3}[) .-]*\d{3}[ .-]*\d{4}")
            self.assertNotRegex(text, r"(?i)\b(academic|coursework|workplace|self-directed|at work|team project|portfolio reconstruction)\b")
            self.assertIn("Comcast / Xfinity", text)
            self.assertIn("sales and schedule adherence reports", text)
            self.assertIn("April 2022 - September 2026", text)
            self.assertIn("February 2021 - January 2022", text)
            self.assertIn("New Jersey Institute of Technology", text)
            self.assertIn("M.S. Business & Information Systems | Expected December 2027", text)
            self.assertIn("B.S. Business Administration | August 2024 | GPA: 3.97", text)
            self.assertIn("Summa Cum Laude", text.split("B.S. Business Administration")[1])
            self.assertNotRegex(text, r"(?i)\brank(?:ed|ing)?\b|\b1\s*(?:/|of)\s*99\b")
            self.assertNotRegex(text, r"\b[A-Z]{2,6}[ -]?\d{3}\b")
            self.assertEqual("Jupyter Notebook" in text, path == self.analyst)
            summary, rest = text.split(" SUMMARY ")[1].split(" PROFESSIONAL EXPERIENCE ")
            self.assertNotRegex(summary, r"(?i)\b(I|my|we|our|practiced)\b")
            self.assertIn("Comcast", summary)
            self.assertNotRegex(text, r"(?i)\babout\b")
            if path in (self.profile, self.project):
                self.assertIn("20+ PowerPoint presentations", text)
            self.assertNotRegex(summary, r"(?i)\b(?:business analyst|data analyst|project coordinator)\b")
            identity = ("Graduate student in business and information systems"
                        if path in (self.output, self.analyst) else "Business administration graduate")
            self.assertTrue(summary.startswith(identity), path)
            sentences = summary.split(". ")
            self.assertGreaterEqual(len(sentences), 2)
            self.assertLessEqual(len(sentences), 4)
            for sentence in sentences:
                self.assertNotIn(sentence.strip(".").casefold(), rest.casefold())
            if path == self.analyst:
                self.assertNotIn("90.6%", summary)
                self.assertNotIn("payments", summary)
                self.assertIn("Python", summary)
                self.assertIn("Tableau", summary)
                self.assertIn("inspections", summary)
            else:
                self.assertIn("team of 10", summary)
            self.assertIn("team of 10", text)
            self.assertIn("Excel", text)
            self.assertNotRegex(text, r"(?i)\b(?:AI|exercises?)\b|913 to 3,390|one copy still on loan")
            self.assertNotRegex(text, r"(?i)before sharing them with coworkers|dividing each rep|calculated mobile close rates|software tips|Outlook filters|with a reason for each referral|routed potential legal issues")
            experience, rest = rest.split(" SELECTED PROJECTS ")
            projects, skills = rest.split(" SKILLS ")
            self.assertNotIn("Microsoft Project", experience)
            self.assertNotIn("scikit-learn", experience)
            self.assertIn("OneNote", experience)
            self.assertIn("Power Automate", experience)
            qualification = "Role Qualification Analysis | Python, SQLite"
            qualification_url = "https://jonathancapalbo.me/qualification-analysis.html"
            featured = path in (self.output, self.profile, self.analyst)
            self.assertEqual(qualification in projects, featured)
            self.assertEqual(qualification_url in links, featured)
            if path in (self.profile, self.output, self.other):
                self.assertIn("built power automate flows", experience.lower())
            if path in (self.output, self.analyst):
                self.assertIn("Built a job matching tool", projects)
            if path in (self.profile, self.output):
                self.assertIn("fictional arcade", projects)
                self.assertIn("14 user acceptance tests", projects)
                self.assertIn("fictional profiles", projects)
                self.assertIn("simulated", projects)
                self.assertIn("sales metrics to", experience)
                self.assertIn("daily reports", experience)
            if path in (self.output, self.project):
                self.assertIn("portal prototype", projects)
                self.assertIn("NJIT lab", projects)
                self.assertIn("42", projects)
                self.assertIn("12 categories", projects)
                self.assertIn("ServiceNow", experience)
            if path in (self.profile, self.analyst, self.other):
                self.assertIn("four Tableau dashboards", projects)
                self.assertIn("metrics and charts", projects)
                self.assertIn("team\u2019s four Tableau dashboards", projects)
                self.assertIn("failure rates", projects)
                self.assertIn("Tableau", experience)
                self.assertIn("Excel formulas", experience)
            if path == self.output:
                self.assertTrue(projects.startswith("Arcade Operations Ticketing Modernization"))
                self.assertIn("unmet requirement", projects)
                self.assertIn("81 simulated replies", projects)
                self.assertIn("system requirements", summary)
                self.assertIn("prototype", summary)
                self.assertIn("case study", summary)
                self.assertIn("acceptance tests", summary)
                self.assertNotIn("guidance tool", summary)
                self.assertIn("guidance tool", experience)
                self.assertIn("supervisor", experience)
                self.assertLess(experience.index("Power Automate"), experience.index("guidance tool"))
                self.assertIn("retested fixes", experience.lower())
                self.assertIn("submit feedback", experience)
                self.assertIn("requirements traceability", skills)
            if path == self.profile:
                self.assertIn("automated daily reporting", summary)
                self.assertIn("coworkers", summary)
                self.assertIn("Built an Excel sales tracker and wrote VBA macros", summary)
                self.assertIn("without losing past results", summary)
                self.assertIn("original Tableau reports", experience)
                self.assertIn("Excel VBA macros", experience)
                self.assertIn("PowerPoint presentations", experience)
                self.assertTrue(projects.startswith("Chicago Food Inspections"))
                self.assertIn("filters for year and facility type", projects)
                self.assertIn("inspection counts", projects)
                self.assertIn("ZIP code", projects)
                self.assertIn("81 simulated answers", projects)
            if path == self.project:
                self.assertTrue(projects.startswith("NJIT Team Projects"))
                self.assertIn("timeline", projects)
                self.assertIn("two days ahead of a personal target", projects)
                self.assertIn("wrote the team\u2019s conclusions", projects)
                self.assertIn("Built a Power Automate workflow", experience)
                self.assertIn("submitted it on time", projects)
                self.assertIn("teammate", projects)
                self.assertIn("ServiceNow tickets", experience)
                self.assertIn("Microsoft Project", skills)
                self.assertIn("time zone", projects)
                self.assertIn("fictional arcade", projects)
                self.assertIn("NJIT team projects", summary)
                self.assertIn("deadlines", summary)
                self.assertIn("final submission", summary)
                self.assertNotIn("separate recording", summary)
            if path in (self.other, self.analyst):
                self.assertIn("by hand", projects)
                self.assertIn("six-table database with teammates", projects)
                self.assertIn("SQL view", projects)
            if path == self.other:
                self.assertIn("Activity Reporting: Excel and Tableau", projects)
                self.assertIn("465 fictional", projects)
                self.assertIn("subject line", experience)
                self.assertIn("Built an Excel sales tracker and wrote VBA macros", experience)
                self.assertIn("report delivery", summary)
                self.assertIn("monthly sales totals", summary)
                self.assertIn("verified the corrected totals", experience)
                self.assertIn("sales metrics to daily reports", experience)
                self.assertIn("inspection counts", projects)
            if path == self.analyst:
                self.assertIn("Bike-Sharing Demand Analysis", projects)
                self.assertIn("3,476 hours", projects)
                self.assertIn("90.6% of hours with more than 130 rentals", projects)
                self.assertIn("123,673", projects)
                self.assertIn("presented citywide trends", projects)
                self.assertIn("portfolio version", projects)
                self.assertIn("conditional unique index", projects)
                self.assertIn("All 20 checks passed", projects)
                self.assertIn("returns before checkout", projects)
                self.assertIn("20 fictional profiles", projects)
                self.assertIn("31 postings", projects)
                self.assertIn("from 6 to 36", projects)
                self.assertIn("4,480", projects)
                self.assertIn("payments across customer accounts", experience)
                for case in ("bike-sharing", "chicago-food-inspections", "sql-movie-rental"):
                    self.assertIn(f"https://jonathancapalbo.me/{case}.html", links)

    def test_project_details_without_an_order(self):
        self.business.pop("project_order")
        self.business["project_details"] = [build_resume.DATA["projects"]["arcade"]]
        build_resume.build("business-analysis")
        text = PdfReader(self.output).pages[0].extract_text()
        self.assertIn("Arcade Operations Ticketing Modernization", text)
        self.assertNotIn("ServiceNow Registrar Portal", text)
        self.assertEqual(self.other.read_bytes(), b"previous download")

    def test_second_variant_overflow_preserves_all_downloads(self):
        self.reporting["summary"] += " Additional content." * 80
        with self.assertRaisesRegex(ValueError, "one page"):
            build_resume.build()
        for path in self.downloads:
            self.assertEqual(path.read_bytes(), b"previous download")

    def test_missing_links_preserve_all_downloads(self):
        with patch.object(build_resume, "link", side_effect=lambda label, url: label):
            for variant in ("business-analysis", "recruiter-profile"):
                with self.subTest(variant=variant), self.assertRaisesRegex(ValueError, "missing or unexpected links"):
                    build_resume.build(variant)
        for path in self.downloads:
            self.assertEqual(path.read_bytes(), b"previous download")
