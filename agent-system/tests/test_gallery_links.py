"""Stage 10 gallery fix: an "open app" link must point at a per-app server that really renders.

Regression guard for the white screen: a Vite build references `/assets/...` absolutely, so an
app must be served with its own `final/dist` as the root. Serving the whole tree under one root
and linking `/app/<arm>/<task>/t<trial>/` returns 404 for the assets and renders an empty page.
"""

import re
import sys

import pytest

from daedalus_agent import config as cfg

TOOLS = cfg.AGENT_DIR / "tools_cli"
if str(TOOLS) not in sys.path:
    sys.path.insert(0, str(TOOLS))
import app_server  # noqa: E402

GALLERY = cfg.AGENT_DIR / "gallery" / "index.html"


def _built():
    """(index, run) for every completed run that has a built app."""
    runs = app_server.completed_runs()
    return [(i, r) for i, r in enumerate(runs) if (r["dist"] / "index.html").exists()], runs


def test_ports_are_unique_and_contiguous():
    _, runs = _built()
    if not runs:
        pytest.skip("no completed sweep runs in the tree")
    ports = [app_server.port_for(i) for i in range(len(runs))]
    assert ports == list(range(app_server.APP_PORT_BASE, app_server.APP_PORT_BASE + len(runs)))
    assert len(set(ports)) == len(ports)
    assert app_server.app_url(0).endswith("/") and "8100" in app_server.app_url(0)


def test_gallery_links_point_at_the_app_ports():
    built, runs = _built()
    if not runs or not GALLERY.exists():
        pytest.skip("no gallery or no runs")
    html = GALLERY.read_text()
    # Stage 12: the gallery may also carry the labelled hosted condition, after the local cards
    hosted = [r for root, label in app_server.hosted_conditions()
              for r in app_server.completed_runs(root, condition=label)]
    expected = len(runs) + len(hosted)
    links = re.findall(r'<a href="(http://127\.0\.0\.1:\d+/)"', html)
    assert len(links) == expected, f"{len(links)} app links for {expected} cards"
    for i, link in enumerate(links):
        assert link == app_server.app_url(i)
    # the broken single-root scheme must not come back
    assert "/app/" not in html and 'href="/app' not in html
    # and only the runs that actually built get a link (the rest show no screenshot)
    assert len(built) >= 1
    if hosted:
        assert html.count('class="cond"') == len(hosted), "every hosted card is labelled"
        for _root, label in app_server.hosted_conditions():
            assert f'<span class="cond">{label}</span>' in html, f"{label} cards are labelled"


def test_gallery_shots_exist_for_every_built_app():
    built, runs = _built()
    if not runs:
        pytest.skip("no runs")
    shots = cfg.AGENT_DIR / "gallery" / "shots"
    if not shots.exists():
        pytest.skip("no shots directory")
    missing = [f"{r['arm']}-{r['task']}-t{r['trial']}.png" for _, r in built
               if not (shots / f"{r['arm']}-{r['task']}-t{r['trial']}.png").exists()]
    assert not missing, f"no screenshot through the served URL for {missing}"


def test_served_app_renders_in_a_browser():
    """The actual regression: through the served URL the app must not be blank and log no errors."""
    pytest.importorskip("playwright.sync_api")
    built, _ = _built()
    if not built:
        pytest.skip("no built app in the tree")
    index, run = built[0]
    port = app_server.port_for(index)
    try:
        httpd = app_server.start_app_server(run["dist"], port)
    except OSError as exc:
        pytest.skip(f"port {port} already in use ({exc})")
    try:
        from playwright.sync_api import sync_playwright
        with sync_playwright() as p:
            try:
                browser = p.chromium.launch()
            except Exception as exc:                      # pragma: no cover
                pytest.skip(f"chromium unavailable: {exc}")
            try:
                page = browser.new_page(viewport={"width": 1280, "height": 800})
                errors, bad = [], []
                page.on("console", lambda m: errors.append(m.text[:160])
                        if m.type == "error" else None)
                page.on("response", lambda resp: bad.append((resp.status, resp.url))
                        if resp.status >= 400 else None)
                page.goto(app_server.app_url(index), wait_until="load", timeout=20000)
                page.wait_for_timeout(300)
                root_len = page.evaluate(
                    "() => { const r = document.getElementById('root');"
                    " return r ? r.innerHTML.length : -1; }")
                assert not bad, f"HTTP >= 400 through the served URL: {bad}"
                assert not errors, f"console errors through the served URL: {errors}"
                assert root_len > 0, "the served app rendered an empty #root (white screen)"
            finally:
                browser.close()
    finally:
        httpd.shutdown()
        httpd.server_close()
