import csv
import sqlite3
import unittest
from contextlib import closing
from pathlib import Path


DOWNLOADS = Path(__file__).resolve().parents[1] / "downloads"


class VisitCloseTests(unittest.TestCase):
    def test_example_repeats_the_fee_only_in_the_faulty_join(self):
        sql = (DOWNLOADS / "Visit_Close.sql").read_text(encoding="utf-8")
        with closing(sqlite3.connect(":memory:")) as db:
            self.assertEqual(db.execute(sql).fetchall(), [("V1002", 70000, 25000)])

    def test_recorded_decisions_and_corrections(self):
        with (DOWNLOADS / "Visit_Close_Checks.csv").open(encoding="utf-8", newline="") as file:
            rows = list(csv.DictReader(file))
        self.assertEqual([r["case"] for r in rows], [f"AC{i:02}" for i in range(1, 16)])
        for r in rows:
            self.assertEqual(r["result"], "PASS")
            for column in ("decision", "reason", "release_cents"):
                self.assertEqual(r[column], r["actual_" + column], r["case"])
        initial = {r["visit_id"]: r for r in rows if r["snapshot"] == "initial"}
        self.assertEqual(initial["V1002"]["release_cents"], "25000")
        self.assertEqual(initial["V1010"]["reason"], "OVERPOSTED")
        revised = {r["visit_id"]: r for r in rows if r["snapshot"] == "recheck"}
        self.assertEqual(set(revised), {"V1004", "V1006"})
        for visit, cents in [("V1004", "62500"), ("V1006", "48500")]:
            self.assertEqual(initial[visit]["decision"], "HOLD")
            self.assertEqual(revised[visit]["decision"], "RELEASE")
            self.assertEqual(revised[visit]["release_cents"], cents)
