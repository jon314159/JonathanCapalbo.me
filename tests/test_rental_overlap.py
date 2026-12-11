"""Exercise the downloadable SELECT in SQLite using sortable ISO dates."""

from pathlib import Path
import sqlite3
import unittest


DOWNLOADS = Path(__file__).resolve().parents[1] / "downloads"
AUDIT = (DOWNLOADS / "Movie_Rental_Overlap_Audit.sql").read_text(encoding="utf-8")


class RentalOverlapTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.addCleanup(self.db.close)
        self.db.execute("""
            CREATE TABLE rental_history (
                media_id INTEGER NOT NULL,
                customer_id INTEGER NOT NULL,
                rental_date TEXT NOT NULL,
                return_date TEXT,
                PRIMARY KEY (media_id, rental_date)
            )
        """)

    def overlaps(self, *rows):
        self.db.executemany("INSERT INTO rental_history VALUES (?, ?, ?, ?)", rows)
        self.db.execute("PRAGMA query_only = ON")
        return self.db.execute(AUDIT).fetchall()

    def test_original_sample_has_no_overlaps(self):
        self.assertEqual(self.overlaps(
            (92, 101, "2010-09-19", "2010-09-20"),
            (93, 102, "2010-10-01", "2010-10-05"),
            (94, 103, "2010-10-12", None),
            (95, 104, "2010-10-20", "2010-10-22"),
        ), [])

    def test_completed_rental_during_open_rental(self):
        self.assertEqual(self.overlaps(
            (94, 103, "2010-10-12", None),
            (94, 101, "2010-10-13", "2010-10-14"),
        ), [(94, "2010-10-12", None, "2010-10-13", "2010-10-14")])

    def test_nested_completed_rentals_include_nonadjacent_pairs_once(self):
        self.assertEqual(self.overlaps(
            (92, 102, "2010-10-13", "2010-10-14"),
            (92, 101, "2010-10-12", "2010-10-18"),
            (92, 103, "2010-10-15", "2010-10-16"),
        ), [
            (92, "2010-10-12", "2010-10-18", "2010-10-13", "2010-10-14"),
            (92, "2010-10-12", "2010-10-18", "2010-10-15", "2010-10-16"),
        ])

    def test_open_rental_starts_before_previous_return(self):
        self.assertEqual(self.overlaps(
            (92, 101, "2010-10-12", "2010-10-15"),
            (92, 102, "2010-10-14", None),
        ), [(92, "2010-10-12", "2010-10-15", "2010-10-14", None)])

    def test_exact_handoff_and_instant_return_do_not_overlap(self):
        self.assertEqual(self.overlaps(
            (92, 101, "2010-10-12 08:00:00", "2010-10-12 10:00:00"),
            (92, 102, "2010-10-12 09:00:00", "2010-10-12 09:00:00"),
            (92, 103, "2010-10-12 10:00:00", None),
        ), [])

    def test_two_open_rentals_in_original_schema(self):
        self.assertEqual(self.overlaps(
            (94, 103, "2010-10-12", None),
            (94, 101, "2010-10-13", None),
        ), [(94, "2010-10-12", None, "2010-10-13", None)])


if __name__ == "__main__":
    unittest.main()
