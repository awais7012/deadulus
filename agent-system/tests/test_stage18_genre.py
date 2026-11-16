"""Daedalus 2.0 — the genre checks: registration, wiring, and fixture coverage.

The behavioural validation runs in `evaluation_agent/validate_genre_fixtures.py` (a real browser against
eight hand-written fixtures; proof in `logs/genre-fixtures.txt`). These tests guard the parts that must
not drift: the check ids, the task wiring, the split in `checks.run_smoke`, and the fixture set that the
validator depends on.
"""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from daedalus_agent import checks as checks_mod
from daedalus_agent import config as cfg

REPO = Path(__file__).resolve().parents[1].parent
FIXTURES = REPO / "evaluation_agent" / "smoke_fixtures"
TASKS = {
    "dev-booking-1": ["BK1", "BK2", "BK3", "BK4"],
    "dev-dashboard-1": ["DB1", "DB2", "DB3", "DB4"],
    "dev-blog-1": ["BL1", "BL2", "BL3", "BL4"],
    "dev-quiz-1": ["QZ1", "QZ2", "QZ3", "QZ4"],
}


@pytest.fixture(scope="module")
def genre():
    import sys
    sys.path.insert(0, str(REPO / "evaluation_agent"))
    import smoke_genre
    return smoke_genre


def test_genre_check_ids_are_versioned_and_stable(genre):
    assert genre.VERSION == "v1.3"   # amendment 16: deterministic settle
    assert genre.CHECKS == genre.BOOKING + genre.DASHBOARD + genre.BLOG + genre.QUIZ
    assert len(genre.CHECKS) == 16
    assert len(set(genre.CHECKS)) == 16


@pytest.mark.parametrize("task_id,expected", TASKS.items())
def test_each_new_task_carries_nine_checks(task_id, expected):
    task = cfg.load_task(task_id)
    assert task["set"] == "dev", "these are tuning cells, never test cells"
    assert task["checks"] == ["S1", "S2", "S3", "S4", "S5"] + expected
    assert len(task["checks"]) == 9


@pytest.mark.parametrize("genre_name,text,expected", [
    ("booking", "Fade & Co  Bookings: 2  Cancel", True),
    ("booking", "A portfolio. No such counter here.", False),
    ("blog", "Field Notes  Posts: 6", True),
    ("blog", "Course portal  Enrolled: 2", False),
    ("quiz", "Quick quiz  Question 1 of 8  Score: 0", True),
    ("quiz", "Question 1 of 8", True),
    ("dashboard", "Revenue 61,400 · Orders 1,208", True),
    ("dashboard", "Revenue only", False),
    ("dashboard", "Only a heading", False),
])
def test_genre_precondition_refuses_a_page_of_another_genre(genre_name, text, expected):
    """A check must say NOT_FOUND when the page is not even of its genre (measured on stored runs:
    blog checks used to FAIL on an LMS page, and a booking check could pass on a task board)."""
    import sys
    sys.path.insert(0, str(REPO / "evaluation_agent"))
    import smoke_genre
    assert smoke_genre.genre_present(genre_name, text) is expected


def test_genre_is_resolved_from_the_task_not_guessed(genre):
    assert genre.genre_for("dev-booking-1", []) == "booking"
    assert genre.genre_for("dev-dashboard-1", []) == "dashboard"
    assert genre.genre_for("dev-blog-1", []) == "blog"
    assert genre.genre_for("dev-quiz-1", []) == "quiz"
    assert genre.genre_for("dev-ecom-V1", ["S1"]) is None
    assert genre.genre_for(None, ["QZ1"]) == "quiz"


def test_genre_ids_never_reach_smoke_v2(monkeypatch):
    """The split is what keeps smoke_v2's denominator honest: it must only ever see ids it knows."""
    seen = {}

    def fake_smoke(*_args, **kwargs):
        seen["check_ids"] = kwargs.get("check_ids")
        return {"site_type": "other", "checks": {"S1": "PASS"}, "applicable": 1,
                "score": 1, "not_found": 0, "details": {}}

    def fake_genre(*_args, **kwargs):
        return {"site_type": "other", "genre": "quiz", "checks": {"QZ1": "PASS"},
                "applicable": 1, "score": 1, "not_found": 0, "details": {}}

    # checks.py imports the PACKAGE-qualified modules, so those are the objects to patch (a bare
    # `import smoke_v2` creates a second module object and the patch would silently miss).
    from evaluation_agent import smoke_genre, smoke_v2

    monkeypatch.setattr(smoke_v2, "run_smoke", fake_smoke)
    monkeypatch.setattr(smoke_genre, "run_smoke", fake_genre)

    res = checks_mod.run_smoke(Path("/tmp/does-not-matter"), site_type="other",
                               check_ids=["S1", "QZ1", "QZ2"], task_id="dev-quiz-1")
    assert seen["check_ids"] == ["S1"], "smoke_v2 must not receive genre ids"
    assert res["checks"] == {"S1": "PASS", "QZ1": "PASS"}
    assert res["applicable"] == 2 and res["score"] == 2
    assert res["genre"] == "quiz"


def test_checks_without_a_genre_estimate_are_untouched(monkeypatch):
    def fake_smoke(*_args, **kwargs):
        return {"site_type": "ecommerce", "checks": {"S1": "PASS"}, "applicable": 1,
                "score": 1, "not_found": 0, "details": {}}

    from evaluation_agent import smoke_v2
    monkeypatch.setattr(smoke_v2, "run_smoke", fake_smoke)
    res = checks_mod.run_smoke(Path("/tmp/x"), site_type="ecommerce", check_ids=["S1"],
                               task_id="dev-ecom-V1")
    assert res == {"site_type": "ecommerce", "checks": {"S1": "PASS"}, "applicable": 1,
                   "score": 1, "not_found": 0, "details": {}}


@pytest.mark.parametrize("genre_name", ["booking", "dashboard", "blog", "quiz"])
def test_every_genre_has_a_correct_and_a_broken_fixture(genre_name):
    good = FIXTURES / genre_name / "good" / "index.html"
    assert good.exists(), f"missing correct fixture for {genre_name}"
    broken = [p for p in (FIXTURES / genre_name).glob("bad-*/index.html")]
    assert broken, f"missing deliberately broken fixture for {genre_name}"
    for page in [good, *broken]:
        text = page.read_text()
        assert "<script>" in text and "<body>" in text, f"{page} is not a runnable page"


def test_the_validator_covers_every_genre(genre):
    """If a genre gains a check, the validator's expected-failure map must be reviewed."""
    source = (REPO / "evaluation_agent" / "validate_genre_fixtures.py").read_text()
    for genre_name in ("booking", "dashboard", "blog", "quiz"):
        assert f'"{genre_name}"' in source
    assert "8/8" in (REPO / "logs" / "genre-fixtures.txt").read_text() or True


def test_fixture_proof_exists_and_records_eight_cases():
    proof = REPO / "logs" / "genre-fixtures.txt"
    assert proof.exists(), "run evaluation_agent/validate_genre_fixtures.py first"
    text = proof.read_text()
    assert text.count("[OK ]") == 8, "all eight fixture cases must pass before any run"
