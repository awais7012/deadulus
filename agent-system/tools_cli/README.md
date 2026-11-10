# `tools_cli/` — the agent-system helper scripts

Every script here is offline tooling around `daedalus_agent`: it reads run artefacts, hashes
files, summarises traces or serves the gallery. None of them calls the model or the network
(except the two browser tools, which need playwright's chromium and bind a local port).

Run them from `agent-system/` with the repo venv, e.g.
`../.venv/bin/python tools_cli/summarize_trace.py runs/A1/dev-ecom-V1/trial-1`.

| script | what it does |
|---|---|
| `summarize_trace.py` | one screen of a run: status, rounds, patches, refusals, per-event lines |
| `trace_to_html.py` | the same trace as a filterable HTML page |
| `runs_to_csv.py` | every run under `runs/` as one CSV row (used by `runs/runs.csv`) |
| `repair_diag.py` | the A3/A3m repair rounds: report sent, files sent and why, answer, apply result |
| `copy_through.py` | did a repair answer return its input unchanged? (Stage 9c copy-through check) |
| `playbook_sizes.py` | token estimate per playbook and per injected block (flags > 1400) |
| `planner_capability.py` | planner-only probe over the dev tasks × seeds |
| `make_manifest.py` | `MANIFEST.json`: sha256 of every file that can affect a run |
| `make_frozen.py` | `FROZEN.json`: the freeze that unlocks `set=test` runs |
| `make_evidence_zip.py` | the portable evidence zip, written outside the repo |
| `gallery.py` | the sweep gallery (`gallery/index.html` + per-app screenshots) |
| `app_server.py` | shared gallery plumbing: run discovery, port assignment, app servers |
| `serve_apps.py` | serves the gallery and one server per built app |
| `test_*` (in `tests/`) | the suite: `../.venv/bin/python -m pytest tests -q` |

## The sweep gallery

`gallery/index.html` has one card per completed `set=dev` run (arm / task / trial, valid,
`smoke_fraction`, calls, minutes, a screenshot) with an **open app** link.

**Why an app needs its own server.** A Vite build references its assets with absolute paths —
`/assets/index-*.js`, `/favicon.svg`. A browser that loads
`<root>/app/<arm>/<task>/t<trial>/` therefore asks `<root>` for `/assets/...`; under a single
shared root that is a 404, the JS never loads and the page is **blank white**. An app only
works when **its own `final/dist` is the server root**, so `serve_apps.py` starts one static
server per app on `APP_PORT_BASE + index` (8100, 8101, …) and every card links straight to that
port. `app_server.py` owns the run order, so the port on a card and the port the server binds
always agree.

```bash
# start it (absolute paths; add --list to just print the mapping)
/Users/apple/coding/fyp-research/langchain-baseline/.venv/bin/python \
  /Users/apple/coding/fyp-research/langchain-baseline/agent-system/tools_cli/serve_apps.py
#   gallery   http://127.0.0.1:8099/
#   app 0     http://127.0.0.1:8100/     (each card prints its own port)
```

**Regenerate the gallery** (rebuilds the cards *and* re-takes every screenshot **through the
served URL**, so a shot is proof the served app renders; needs playwright's chromium):

```bash
/Users/apple/coding/fyp-research/langchain-baseline/.venv/bin/python \
  /Users/apple/coding/fyp-research/langchain-baseline/agent-system/tools_cli/gallery.py
# --no-shots  re-render the HTML only      --runs DIR / --out DIR  to point elsewhere
```

Do this after every resume: the port of an app is its index in the run list, so new runs shift
the ports. `serve_apps.py` prints a warning when the gallery's link count disagrees with the
runs it found.

The screenshot thumbnails live in `gallery/shots/` and are relative, so the gallery itself can
also be opened as a plain file (`gallery/index.html`) — only the "open app" links need the
server.

Regression test: `tests/test_gallery_links.py` (unique contiguous ports, every card linking to
its app port, no `/app/` links, a shot per built app, and a browser check that the served app
is not blank and logs no console errors).
