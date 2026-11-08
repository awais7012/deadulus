import shutil
from pathlib import Path

import pytest

from daedalus_agent import checks
from daedalus_agent import config as cfg

FIXTURES = Path(__file__).parent / "fixtures"


def _dist(tmp_path, fixture):
    d = tmp_path / ("dist_" + fixture)
    d.mkdir(parents=True, exist_ok=True)
    shutil.copy(FIXTURES / fixture, d / "index.html")
    return d


def test_good_fixture_passes_core_and_ecom(tmp_path):
    res = checks.run_smoke(_dist(tmp_path, "good.html"), site_type="ecommerce")
    assert res["checks"]["S1"] == "PASS"
    assert res["checks"]["S5"] == "PASS"
    assert res["checks"]["S2"] == "PASS"
    assert res["checks"]["S3"] == "PASS"
    assert res["checks"]["E-a"] == "PASS"
    assert res["checks"]["E-b"] == "PASS"
    assert res["checks"]["E-c"] == "PASS"
    assert res["score"] == res["applicable"]


def test_overflow_fixture_fails_s3(tmp_path):
    res = checks.run_smoke(_dist(tmp_path, "overflow.html"), site_type="landing",
                           check_ids=["S3"])
    assert res["checks"]["S3"] == "FAIL"


def test_nan_fixture_fails_s5(tmp_path):
    res = checks.run_smoke(_dist(tmp_path, "nan.html"), site_type="landing",
                           check_ids=["S5"])
    assert res["checks"]["S5"] == "FAIL"


def test_ecommerce_no_numbers_is_not_found_not_pass(tmp_path):
    d = tmp_path / "dist_nonums"
    d.mkdir(parents=True)
    (d / "index.html").write_text(
        "<!doctype html><html><body><button>Add to cart</button>"
        "<button>Remove</button><section></section><section></section>"
        "<section></section></body></html>")
    res = checks.run_smoke(d, site_type="ecommerce", check_ids=["E-a"])
    assert res["checks"]["E-a"] == "NOT_FOUND"
    # NOT_FOUND never counts as a pass
    assert res["score"] == 0


def test_smoke_file_is_hashable():
    assert cfg.SMOKE_V2_PATH.exists()
    h = cfg.sha256_file(cfg.SMOKE_V2_PATH)
    assert len(h) == 64
