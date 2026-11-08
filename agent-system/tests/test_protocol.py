from daedalus_agent import protocol
from daedalus_agent.protocol import parse, render_action, Action


def test_strict_write_file():
    text = "ACTION: write_file\nPATH: src/App.jsx\n<<<BODY\nexport default function App(){}\nBODY>>>"
    r = parse(text)
    assert r.ok and len(r.actions) == 1
    a = r.actions[0]
    assert a.type == "write_file" and a.path == "src/App.jsx"
    assert a.body == "export default function App(){}"


def test_multiple_actions_in_order():
    text = (
        "ACTION: list_files\n"
        "ACTION: read_file\nPATH: src/App.jsx\nSTART: 1\nEND: 5\n"
        "ACTION: finish\nSUMMARY: done\n")
    r = parse(text)
    assert r.ok
    assert [a.type for a in r.actions] == ["list_files", "read_file", "finish"]
    assert r.actions[1].start == 1 and r.actions[1].end == 5
    assert r.actions[2].summary == "done"


def test_edit_file_block():
    text = ("ACTION: edit_file\nPATH: src/a.js\n"
            "<<<OLD\nconst x = 1\nOLD>>>\n"
            "<<<NEW\nconst x = 2\nNEW>>>")
    r = parse(text)
    assert r.ok and r.actions[0].old == "const x = 1" and r.actions[0].new == "const x = 2"


def test_get_playbook():
    r = parse("ACTION: get_playbook\nNAME: design-responsive")
    assert r.ok and r.actions[0].name == "design-responsive"


def test_stray_text_is_ignored_and_measured():
    text = "Sure, here you go!\n\nACTION: check\nthanks!"
    r = parse(text)
    assert r.ok and r.actions[0].type == "check"
    assert r.stray_text_chars > 0


def test_tolerant_code_fence_wrapper():
    text = ("```\nACTION: list_files\nACTION: check\n```")
    r = parse(text)
    assert r.ok and len(r.actions) == 2


def test_tolerant_lowercase_action():
    text = "action: list_files\naction: check"
    r = parse(text)
    assert r.ok and len(r.actions) == 2 and r.tolerant_pass_used


def test_missing_path_is_a_parse_error():
    r = parse("ACTION: write_file\n<<<BODY\nx\nBODY>>>")
    assert not r.ok and any("PATH" in e for e in r.errors)


def test_unterminated_body():
    r = parse("ACTION: write_file\nPATH: src/a.js\n<<<BODY\nexport default")
    assert not r.ok and r.unterminated
    assert any("unterminated" in e for e in r.errors)


def test_unknown_action():
    r = parse("ACTION: run_shell\nPATH: /etc/passwd")
    assert not r.ok and any("unknown action" in e for e in r.errors)


def test_too_many_actions():
    text = "\n".join("ACTION: list_files" for _ in range(7))
    r = parse(text)
    assert not r.ok and any("too many actions" in e for e in r.errors)


def test_no_actions_at_all():
    r = parse("I will now write the app for you.")
    assert not r.ok and r.actions == []


def test_render_roundtrip():
    a = Action(type="write_file", path="src/x.js", body="const a=1")
    r = parse(render_action(a))
    assert r.ok and r.actions[0].body == "const a=1"


def test_format_help_mentions_problem():
    msg = protocol.format_help(["write_file: missing PATH"])
    assert "ACTION: write_file" in msg and "missing PATH" in msg
