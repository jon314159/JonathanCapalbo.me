"""Check the generated GitHub Pages notes and their local destinations."""

from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit


if not __debug__:
    raise RuntimeError("Run the Pages checks with Python assertions enabled (omit -O and -OO).")

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = "https://jonathancapalbo.me"
CASES = {
    "arcade-operations-ticketing-modernization": "/arcade-ticketing-modernization.html",
    "sales-activity-tracker": "/sales-activity-tracker.html",
    "servicenow-njit-registrar": "/servicenow-njit-registrar.html",
}


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.tags = set()
        self.ids = set()
        self.urls = []
        self.robots = set()
        self.project_links = []
        self.resume_links = []
        self.feed(path.read_text(encoding="utf-8"))
        self.close()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        self.tags.add(tag)
        if "id" in attrs:
            self.ids.add(attrs["id"])
        if tag == "meta" and attrs.get("name") == "robots":
            self.robots.update(v.strip() for v in attrs["content"].split(","))
        if tag == "a" and "project-link" in attrs.get("class", "").split():
            self.project_links.append(attrs["href"])
        if tag == "a" and "nav-resume" in attrs.get("class", "").split():
            self.resume_links.append((attrs["href"], attrs.get("download")))
        for key in ("href", "src"):
            if key in attrs:
                self.urls.append(attrs[key])


def check_pages(build):
    notes = {p.stem for p in (ROOT / "case-studies").glob("*.md")}
    assert notes == set(CASES), f"Missing or untested project notes: {notes ^ set(CASES)}"
    for slug, case in CASES.items():
        route = f"/case-studies/{slug}/"
        page = Page(build / route.lstrip("/") / "index.html")
        assert {"nav", "main", "h2", "footer"} <= page.tags, f"Incomplete notes at {route}"
        assert page.robots == {"noindex", "follow"}, f"{route} has incorrect robots metadata"
        assert page.project_links == [case], f"{route} must link directly to {case}"
        assert page.resume_links == [("/resume.pdf", "Jonathan_Capalbo_Resume.pdf")], route
        assert {"/#projects", "/#experience", "/#contact", "/#resumes"} <= set(page.urls), route
        for link in page.urls:
            url = urlsplit(urljoin(ORIGIN + route, link))
            if url.hostname != urlsplit(ORIGIN).hostname:
                continue
            name = unquote(url.path).lstrip("/")
            if url.path.endswith("/"):
                name += "index.html"
            destination = build / name
            assert destination.is_file(), f"{route} links to missing {name} via {link}"
            if url.fragment:
                assert unquote(url.fragment) in Page(destination).ids, f"{route} has broken link {link}"
            if name == "resume.pdf" or name.startswith("downloads/"):
                assert destination.read_bytes() == (ROOT / name).read_bytes(), f"Changed bytes in {name}"
    print(f"Verified {len(CASES)} generated notes, case study links, fragments and downloads.")


if __name__ == "__main__":
    check_pages(ROOT / "_site")
