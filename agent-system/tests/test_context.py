from daedalus_agent.context import ContextManager, estimate_tokens


def _cm(num_ctx=100000, num_predict=10):
    return ContextManager(num_ctx=num_ctx, num_predict=num_predict, reserve=0,
                          chars_per_token=4, tracer=None)


def test_estimate_tokens():
    assert estimate_tokens("") == 0
    assert estimate_tokens("abcd") == 1
    assert estimate_tokens("a" * 400) == 100


def test_build_under_budget_no_trims():
    cm = _cm()
    cm.set_sticky("stage_prompt", "code prompt")
    cm.set_sticky("plan", "the plan")
    cm.add("user", "task text", tag="task")
    cm.add("user", "TOOL RESULTS\n[1] write_file src/a.js -> OK", tag="tool_results")
    b = cm.build()
    assert not b.overflow and b.trims == []
    assert b.messages[0]["role"] == "system"
    assert b.est_total == sum(p["est_tokens"] for p in b.parts)


def test_trim_rule1_shortens_tool_results_first():
    cm = _cm(num_ctx=400)
    cm.set_sticky("plan", "plan")
    cm.add("user", "task", tag="task")
    for i in range(6):
        cm.add("user", "TOOL RESULTS\n" + "A" * 300, tag="tool_results")
    b = cm.build()
    rules = [t["rule"] for t in b.trims]
    assert rules, "expected at least one trim"
    assert rules[0] == "shorten_tool_results"


def test_trim_order_is_1_2_3():
    cm = _cm(num_ctx=200)
    cm.set_sticky("plan", "keep this plan")
    cm.add("user", "task", tag="task")
    cm.add("user", "TOOL RESULTS\n" + "A" * 400, tag="tool_results")
    cm.add("user", "FILE BODY " + "B" * 400, tag="file_read",
           meta={"path": "src/a.js", "sha8": "deadbeef"})
    for i in range(6):
        cm.add("assistant", "turn " + "C" * 400, tag="turn")
    b = cm.build()
    rules = [t["rule"] for t in b.trims]
    idx = {r: i for i, r in enumerate(rules)}
    if "replace_file_contents" in idx and "shorten_tool_results" in idx:
        assert idx["shorten_tool_results"] < idx["replace_file_contents"]
    if "drop_oldest_turns" in idx and "replace_file_contents" in idx:
        assert idx["replace_file_contents"] < idx["drop_oldest_turns"]


def test_file_read_is_replaced_with_path_and_sha():
    cm = _cm(num_ctx=200)
    cm.add("user", "task", tag="task")
    cm.add("user", "FILE BODY " + "B" * 1000, tag="file_read",
           meta={"path": "src/a.js", "sha8": "deadbeef"})
    b = cm.build()
    assert any("replace_file_contents" == t["rule"] for t in b.trims)
    assert any("deadbeef" in m["content"] for m in b.messages)


def test_overflow_when_nothing_trimmable():
    cm = _cm(num_ctx=50)
    cm.set_sticky("stage_prompt", "X" * 5000)
    b = cm.build()
    assert b.overflow
