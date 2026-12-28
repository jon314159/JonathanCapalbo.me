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
            self.assertNotRegex(text, r"(?i)\b(academic|coursework|workplace|self-directed|at work|at Comcast|team project|portfolio reconstruction)\b")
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
            for term in ("Comcast", "team of 10", "Excel"):
                self.assertIn(term, summary)
            experience, projects = rest.split(" SELECTED PROJECTS ")
            qualification = "Role Qualification Analysis | Python, SQLite"
            qualification_url = "https://jonathancapalbo.me/qualification-analysis.html"
            featured = path in (self.output, self.profile, self.analyst)
            self.assertEqual(qualification in projects, featured)
            self.assertEqual(qualification_url in links, featured)
            if path == self.output:
                self.assertTrue(projects.startswith(qualification))
                self.assertIn("missing evidence from unmet criteria", projects)
                self.assertIn("12 shortlist entries for seven fictional candidates", projects)
                self.assertIn("already met the minimums", projects)
                self.assertIn("NJIT lab", summary)
                self.assertIn("during service setup", experience)
            if path in (self.output, self.project):
                self.assertIn("portal prototype", projects)
                self.assertIn("fictional arcade", projects)
            if path in (self.profile, self.analyst, self.other):
                self.assertIn("routine visits to high-risk restaurants", projects)
                self.assertIn("913 to 3,390", projects)
                self.assertIn("AI-assisted revision", projects)
            first = experience.split("Remote - ", 1)[1].split(" - ", 1)[0]
            expected = {
                self.output: "account",
                self.profile: "Power Automate",
                self.other: "Power Automate",
                self.analyst: "Excel",
                self.project: "CSG",
            }
            self.assertIn(expected[path], first)
            self.assertNotIn("risk register", experience)
            self.assertEqual("risk register" in projects.split(" SKILLS ")[0], path == self.project)
            if path == self.profile:
                self.assertIn("Comcast team of 10", summary)
                self.assertIn("four Tableau dashboards", summary)
                self.assertTrue(projects.startswith("Chicago Food Inspections"))
                self.assertIn("103,614 visits", projects)
                self.assertIn("fictional arcade", projects)
                self.assertIn("14 user acceptance test cases", projects)
                self.assertLess(projects.index(qualification), projects.index("Arcade Operations Ticketing Modernization"))
                self.assertIn("31 selected postings", projects)
                self.assertIn("17 of 20 fictional candidates at least one shortlisted job, up from 4", projects)
                self.assertIn("no change in qualification findings", projects)
                self.assertNotIn("scikit-learn", experience)
            if path == self.project:
                self.assertTrue(projects.startswith("Office Renovation"))
                self.assertIn("simulated office renovation", projects)
                self.assertIn("work breakdown structure", projects)
                self.assertIn("scope change", projects)
                self.assertIn("Microsoft Project", text)
                self.assertNotIn("Microsoft Project", experience)
            if path in (self.other, self.analyst):
                self.assertIn("103,614 evaluated", projects)
                self.assertIn("123,673", projects)
            if path == self.other:
                self.assertIn("Activity Reporting: Excel and Tableau", projects)
                self.assertIn("465 fictional records", projects)
            if path == self.analyst:
                self.assertIn("Bike-Sharing Demand Analysis", projects)
                self.assertIn("3,476 later", projects)
                self.assertIn("90.6% of high-demand hours", projects)
                self.assertIn("20 fictional profiles and 31 selected postings (620 pairs)", projects)
                self.assertIn("Including related titles raised shortlist entries from 6 to 36.", projects)
                self.assertIn("All 4,480 requirement findings stayed the same.", projects)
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
