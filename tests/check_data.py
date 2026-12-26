"""Check the published snapshots without opening the native workbooks."""

import csv
import hashlib
import io
import json
from collections import Counter
from pathlib import Path
from zipfile import ZipFile


if not __debug__:
    raise RuntimeError("Run the data checks with Python assertions enabled (omit -O and -OO).")

ROOT = Path(__file__).resolve().parents[1]
DOWNLOADS = ROOT / "downloads"


def check_activity():
    data = json.loads((ROOT / "assets/data/fictional-activities.json").read_text(encoding="utf-8"))
    source = DOWNLOADS / "Fictional_Activities.csv"
    assert data["sourceSha256"] == hashlib.sha256(source.read_bytes()).hexdigest()
    with source.open(encoding="utf-8-sig", newline="") as csv_file:
        rows = list(csv.DictReader(csv_file))
    for row in rows:
        row["Units"] = int(row["Units"])
        row["Points"] = float(row["Points"])
    assert len(rows) == len({r["Interaction ID"] for r in rows}) == 465
    assert rows == data["rows"], "Activity JSON differs from the source CSV"
    daily = Counter()
    for row in rows:
        if row["Outcome"] == "Completed":
            daily[row["Date"]] += row["Units"]
        else:
            assert row["Units"] == row["Points"] == 0
    assert len(daily) == 31 and sum(daily.values()) == 324
    assert sum(row["Points"] for row in rows) == 402.5
    for met, expected in [(False, (17, 242, 148, 154)), (True, (14, 223, 134, 170))]:
        group = [row for row in rows if (daily[row["Date"]] >= 11) == met]
        assert (len({row["Date"] for row in group}), len(group),
                sum(row["Outcome"] == "Completed" for row in group),
                sum(row["Units"] for row in group)) == expected


def check_inspections():
    evaluated = failed = 0
    by_type = Counter()
    visits = Counter()
    failures = Counter()
    locations = {"2023": set(), "2025": set()}
    comparable = {"2023": [], "2025": []}
    with ZipFile(DOWNLOADS / "Chicago_Food_Inspections.twbx") as archive:
        source, = (name for name in archive.namelist() if name.endswith(".csv"))
        with archive.open(source) as raw:
            for row in csv.DictReader(io.TextIOWrapper(raw, encoding="utf-8-sig")):
                if row["Results"] not in {"Fail", "Pass", "Pass w/ Conditions"}:
                    continue
                evaluated += 1
                failed += row["Results"] == "Fail"
                by_type[row["Inspection group"], row["Results"] == "Fail"] += 1
                if (row["Facility group"] == "Restaurant" and row["Risk group"] == "High risk"
                        and row["Inspection group"] == "Routine canvass"):
                    year = row["Inspection Date"][:4]
                    visits[year] += 1
                    failures[year] += row["Results"] == "Fail"
                    license_id, address = row["License #"], row["Address"]
                    if year in locations and license_id.strip() not in {"", "0"} and address.strip():
                        locations[year].add((license_id, address))
                        comparable[year].append(((license_id, address.rstrip()), row["Results"]))
    assert (evaluated, failed) == (103614, 23843)
    for group, count, failed_count in (
        ("Complaint", 10817, 4048),
        ("Short-form complaint", 2503, 358),
        ("Routine canvass", 51642, 12659),
        ("Re-inspection", 24188, 2797),
    ):
        assert by_type[group, True] == failed_count, group
        assert by_type[group, True] + by_type[group, False] == count, group
    assert (visits["2023"], failures["2023"]) == (4607, 1293)
    assert (visits["2025"], failures["2025"]) == (5310, 1246)
    assert (len(locations["2023"]), len(locations["2025"])) == (4562, 5027)
    assert len(locations["2023"] & locations["2025"]) == 913
    matched = set.intersection(*({key for key, _ in rows} for rows in comparable.values()))
    assert len(matched) == 3390
    for year, expected in [("2023", (3429, 885)), ("2025", (3591, 763))]:
        results = [result for key, result in comparable[year] if key in matched]
        assert (len(results), results.count("Fail")) == expected


if __name__ == "__main__":
    check_activity()
    check_inspections()
    print("July activity and Chicago inspection snapshots reconcile.")
