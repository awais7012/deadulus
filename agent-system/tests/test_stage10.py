"""Stage 10: the reduced sweep — interleaved cell order, B/D scoping, the 54-run matrix."""

import pytest

from daedalus_agent import arms as arms_mod
from daedalus_agent import config as cfg
from daedalus_agent.cli import _plan_cells

SWEEP_ARMS = ["B", "D", "A1", "A2"]
SWEEP_TASKS = ["dev-ecom-V1", "dev-ecom-V2", "dev-ecom-V3", "dev-portfolio-1", "dev-landing-1"]


def test_plan_cells_interleaves_by_task_and_trial():
    tasks = [{"id": "t1"}, {"id": "t2"}]
    cells = list(_plan_cells(["A1", "A2"], tasks, [1, 2]))
    assert cells == [
        ("A1", tasks[0], 1), ("A2", tasks[0], 1),
        ("A1", tasks[0], 2), ("A2", tasks[0], 2),
        ("A1", tasks[1], 1), ("A2", tasks[1], 1),
        ("A1", tasks[1], 2), ("A2", tasks[1], 2),
    ]


def test_a_pause_prefix_leaves_balanced_task_trial_blocks():
    """Any prefix of the schedule that ends a block holds every arm at the same (task, trial)."""
    tasks = [{"id": "t1"}, {"id": "t2"}]
    cells = list(_plan_cells(["A1", "A2"], tasks, [1, 2]))
    for end in range(2, len(cells) + 1, 2):           # block boundaries
        block = cells[:end]
        per_key = {}
        for arm, task, tr in block:
            per_key.setdefault((task["id"], tr), set()).add(arm)
        for key, arms in per_key.items():
            assert arms == {"A1", "A2"}, f"{key} holds only {arms}"


def test_sweep_matrix_is_54_runs_over_the_five_tasks():
    tasks = [cfg.load_task(t) for t in SWEEP_TASKS]
    cells = list(_plan_cells(SWEEP_ARMS, tasks, [1, 2, 3]))
    assert len(cells) == 60                       # 4 arms x 5 tasks x 3 trials
    refused = [c for c in cells if c[0] in arms_mod.ECOMMERCE_ONLY_ARMS
               and c[1]["site_type"] != "ecommerce"]
    runs = [c for c in cells if c not in refused]
    assert len(runs) == 54
    assert len(refused) == 6 and {c[0] for c in refused} == {"D"}
    assert sum(1 for c in cells if c[0] == "B") == 15
    assert sum(1 for c in cells if c[0] == "D" and c[1]["site_type"] == "ecommerce") == 9
    assert sum(1 for c in cells if c[0] == "A1") == 15
    assert sum(1 for c in cells if c[0] == "A2") == 15


def test_only_d_is_ecommerce_only():
    assert arms_mod.ECOMMERCE_ONLY_ARMS == ["D"]


def test_arm_b_runs_on_a_non_ecommerce_task(fake_env, run_opts):
    opts, model = run_opts(task_id="dev-landing-1", arm="B", responses=[
        "```jsx\n// filepath: src/App.jsx\nexport default function App(){ return <main/> }\n```"])
    rec = arms_mod.run_arm(opts)
    assert rec["site_type"] == "landing"
    assert rec["system_prompt_id"] is None and rec["system_prompt_sha256"] is None


def test_arm_d_still_refuses_a_non_ecommerce_task(fake_env, run_opts):
    opts, model = run_opts(task_id="dev-portfolio-1", arm="D", responses=[])
    with pytest.raises(arms_mod.RefuseToRun):
        arms_mod.run_arm(opts)


def test_arm_d_runs_on_ecommerce_with_the_sys_domain_prompt(fake_env, run_opts):
    opts, model = run_opts(task_id="dev-ecom-V2", arm="D", responses=[
        "```jsx\n// filepath: src/App.jsx\nexport default function App(){ return <main/> }\n```"])
    rec = arms_mod.run_arm(opts)
    stored = cfg.load_system_prompt("sys-domain")
    assert rec["system_prompt_id"] == "sys-domain"
    assert rec["system_prompt_sha256"] == stored["sha256"]


def test_run_set_label_is_recorded_for_the_sweep(fake_env, run_opts):
    opts, model = run_opts(task_id="dev-ecom-V1", arm="A1", responses=[
        "```jsx\n// filepath: src/App.jsx\nexport default function App(){ return <main/> }\n```"])
    opts.run_set = "dev"
    rec = arms_mod.run_arm(opts)
    assert rec["set"] == "dev"


# --------------------------------------------------------------------------- #
# A4 best-of-3 selection rule (evaluation_agent/a4_best_of_3.py)
# --------------------------------------------------------------------------- #
def _a4_module():
    import importlib.util
    path = cfg.REPO_ROOT / "evaluation_agent" / "a4_best_of_3.py"
    spec = importlib.util.spec_from_file_location("a4_best_of_3_under_test", path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def _run(arm, task, trial, valid=True, frac=0.0, errors=0):
    return {"arm": arm, "task_id": task, "trial": trial, "valid": valid,
            "smoke_fraction": frac, "check_errors": errors}


def test_a4_picks_highest_valid_then_highest_fraction():
    m = _a4_module()
    rows = [_run("A1", "t", 1, frac=0.5), _run("A1", "t", 2, valid=False, frac=0.9),
            _run("A1", "t", 3, frac=0.75)]
    per_task, per_arm = m.compute_a4(rows)
    assert per_task[0]["selected_trial"] == 3 and per_task[0]["a4_fraction"] == 0.75
    assert per_task[0]["mean_fraction"] == round((0.5 + 0.0 + 0.75) / 3, 4)
    assert per_task[0]["difference"] == round(0.75 - (0.5 + 0.0 + 0.75) / 3, 4)


def test_a4_breaks_ties_by_fewest_errors_then_lowest_trial():
    m = _a4_module()
    rows = [_run("A1", "t", 2, frac=1.0, errors=1), _run("A1", "t", 1, frac=1.0, errors=1),
            _run("A1", "t", 3, frac=1.0, errors=0)]
    assert m.compute_a4(rows)[0][0]["selected_trial"] == 3      # fewest errors
    rows2 = [_run("A1", "t", 3, frac=1.0), _run("A1", "t", 1, frac=1.0)]
    assert m.compute_a4(rows2)[0][0]["selected_trial"] == 1     # then lowest trial


def test_a4_never_prefers_an_invalid_run():
    m = _a4_module()
    rows = [_run("A1", "t", 1, valid=False, frac=1.0), _run("A1", "t", 2, valid=True, frac=0.1)]
    assert m.compute_a4(rows)[0][0]["selected_trial"] == 2


def test_a4_upper_bound_is_never_below_the_mean():
    m = _a4_module()
    rows = [_run("B", "t", 1, frac=0.2), _run("B", "t", 2, frac=0.9), _run("B", "t", 3, frac=0.4)]
    per_task, per_arm = m.compute_a4(rows)
    assert per_task[0]["a4_fraction"] >= per_task[0]["mean_fraction"]
    assert per_arm[0]["a4_fraction"] >= per_arm[0]["mean_fraction"]
