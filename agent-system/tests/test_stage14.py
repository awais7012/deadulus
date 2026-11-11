"""Stage 14: the tolerant extractor (post-hoc, offline) — parsing and guards.

No model calls, no network: the extractor is pure text -> files.
"""

import sys

import pytest

from daedalus_agent import config as cfg

sys.path.insert(0, str(cfg.EVALUATION_AGENT_DIR))
from tolerant_extract import LABEL_RE, extract_tolerant, split_files  # noqa: E402

BARE = """// filepath: src/data.js
export const products = [{ id: 1, name: 'Espresso' }];

// filepath: src/App.jsx
import { products } from './data';
export default function App() { return <ul>{products.map(p => <li key={p.id}>{p.name}</li>)}</ul>; }
"""


def test_bare_code_after_a_label_is_extracted(tmp_path):
    r = extract_tolerant(BARE, tmp_path)
    assert r.ok and r.files == ["src/data.js", "src/App.jsx"]
    assert (tmp_path / "src/data.js").read_text().startswith("export const products")
    app = (tmp_path / "src/App.jsx").read_text()
    assert "export default function App" in app and "src/data.js" not in app.splitlines()[0]


def test_file_boundaries_are_the_next_label(tmp_path):
    files, _, _ = split_files(BARE)
    assert [p for p, _ in files] == ["src/data.js", "src/App.jsx"]
    assert "import { products }" in dict(files)["src/App.jsx"]
    assert "import" not in dict(files)["src/data.js"]


def test_fenced_answers_still_work_superset(tmp_path):
    fenced = ("```css\n/* filepath: src/index.css */\nbody { margin: 0; }\n```\n"
              "```jsx\n// filepath: src/App.jsx\nexport default function App(){ return null }\n```")
    r = extract_tolerant(fenced, tmp_path)
    assert r.ok and sorted(r.files) == ["src/App.jsx", "src/index.css"]
    assert "```" not in (tmp_path / "src/index.css").read_text()


@pytest.mark.parametrize("label", [
    "// filepath: src/a.js", "/* filepath: src/a.js */", "# filepath: src/a.js",
    "<!-- filepath: src/a.js -->", "filepath: src/a.js", "   //   filepath:   src/a.js   ",
    "// filepath: `src/a.js`", '// filepath: "src/a.js"',
])
def test_label_variants(tmp_path, label):
    r = extract_tolerant(f"{label}\nexport const x = 1;\n", tmp_path)
    assert r.ok and r.files == ["src/a.js"], label
    assert (tmp_path / "src/a.js").read_text().strip() == "export const x = 1;"


def test_leaked_tool_markup_is_dropped_and_counted(tmp_path):
    text = ("// filepath: src/App.jsx\nexport default function App(){ return null }\n"
            "</｜DSML｜ parameter>\n</｜DSML｜ invoke>\n"
            "// filepath: src/index.css\nbody { margin: 0; }\n</｜DSML｜ calls>\n")
    r = extract_tolerant(text, tmp_path)
    assert r.ok and r.dropped_markup_lines == 3
    assert "DSML" not in (tmp_path / "src/App.jsx").read_text()
    assert "DSML" not in (tmp_path / "src/index.css").read_text()
    assert (tmp_path / "src/index.css").read_text().strip() == "body { margin: 0; }"


def test_prose_before_the_first_label_is_ignored(tmp_path):
    r = extract_tolerant("Here is the app you asked for.\n\n// filepath: src/a.js\nconst a = 1;\n",
                         tmp_path)
    assert r.ok
    assert "asked for" not in (tmp_path / "src/a.js").read_text()


def test_no_label_is_an_error_not_a_guess(tmp_path):
    r = extract_tolerant("export default function App(){ return null }", tmp_path)
    assert not r.ok and "no `// filepath:` label" in r.error
    assert not any(tmp_path.rglob("*"))


@pytest.mark.parametrize("bad", ["../escape.js", "/etc/passwd", "package.json",
                                 "vite.config.js", "src/../x.js"])
def test_unsafe_paths_are_refused(tmp_path, bad):
    r = extract_tolerant(f"// filepath: {bad}\nconst x = 1;\n", tmp_path)
    assert not r.ok and bad in r.rejected_paths
    assert not (tmp_path.parent / "escape.js").exists()


def test_index_html_is_allowed(tmp_path):
    r = extract_tolerant("// filepath: index.html\n<!doctype html><div id='root'></div>\n", tmp_path)
    assert r.ok and r.files == ["index.html"]


def test_empty_bodies_are_skipped(tmp_path):
    text = "// filepath: src/a.js\n\n// filepath: src/b.js\nconst b = 2;\n"
    r = extract_tolerant(text, tmp_path)
    assert r.ok and r.files == ["src/b.js"]


def test_label_regex_does_not_match_prose_mentions():
    """A sentence that merely mentions a filepath is not a label line."""
    assert not LABEL_RE.search("If App.jsx imports ./data, a data.js block must exist.")
    assert LABEL_RE.search("// filepath: src/data.js")


def test_the_frozen_extractor_rejects_what_the_tolerant_one_accepts(tmp_path):
    """The whole point: bare-code answers are unextractable for the frozen path."""
    from daedalus_agent.checks import extract_text

    frozen_out = tmp_path / "frozen"
    frozen_out.mkdir()
    assert not extract_text(BARE, frozen_out, "react").ok

    tolerant_out = tmp_path / "tolerant"
    tolerant_out.mkdir()
    assert extract_tolerant(BARE, tolerant_out).ok
