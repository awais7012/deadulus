"""Feature checks for P1 (vanilla todo) and P2 (React todo).

Written from the prompt text ONLY, before any P2-P4 model output existed.

Convention for INCONCLUSIVE vs FAIL (documented in the qualitative log):
  * setup fails -- the test cannot even find the input needed to add an item --
    -> INCONCLUSIVE, because nothing about the feature under test was observable.
  * setup succeeds but the control for the feature under test is genuinely absent
    -> FAIL, because the feature is not there to find.
"""

import re

from harness import (Ctx, FAIL, INCONCLUSIVE, PASS, bad, find_clickable,
                     find_textbox, inconclusive, ok, settle)

MARK = "zzqitem42"
MARK2 = "zzqitem43"
MARK3 = "zzqitem44"

ADD_LABELS = (r"add", r"create", r"insert", r"plus", r"\+")
EDIT_LABELS = (r"edit", r"update", r"rename", r"modify", r"pencil", r"\u270e")
SAVE_LABELS = (r"save", r"update", r"confirm", r"done", r"ok\b", r"submit", r"apply")
DELETE_LABELS = (r"delete", r"remove", r"trash", r"discard", r"\u00d7", r"\u2715", r"\u2717")


def _add_controls(ctx: Ctx):
    box = find_textbox(ctx, r"add|new|task|todo|what|item|enter")
    submit = find_clickable(ctx, *ADD_LABELS)
    return box, submit


def _add(ctx: Ctx, text: str):
    box, submit = _add_controls(ctx)
    if box is None:
        return False, None, "no text input found for adding an item"
    box.fill(text)
    if submit is not None:
        try:
            submit.click()
        except Exception:
            box.press("Enter")
    else:
        box.press("Enter")
    settle(ctx)
    return True, box, ""


def check_create(ctx: Ctx):
    added, _, err = _add(ctx, MARK)
    if not added:
        return inconclusive("create", err)
    settle(ctx)
    if MARK in ctx.text():
        return ok(f"typed '{MARK}' and it appeared on the page")
    return bad(f"typed '{MARK}' but it never appeared on the page")


def check_read(ctx: Ctx):
    for text in (MARK, MARK2):
        added, _, err = _add(ctx, text)
        if not added:
            return inconclusive("read", err)
    t = ctx.text()
    if MARK in t and MARK2 in t:
        return ok("both added items visible at once (state is readable)")
    missing = [m for m in (MARK, MARK2) if m not in t]
    return bad(f"added {MARK} and {MARK2} but {missing} not visible")


def _field_with_value(ctx: Ctx, text: str):
    """The visible input/textarea that currently holds `text`.

    After an edit is triggered, the edit field is usually pre-filled with the
    item's text. Targeting it by its current value avoids mistaking the main
    'add' input (which is also a visible textbox) for the edit field.
    """
    try:
        found = ctx.page.evaluate(
            """(t) => {
                const els = [...document.querySelectorAll('input, textarea')];
                const el = els.find(e => ((e.value || '') + (e.textContent || '')).includes(t)
                                         && e.offsetParent !== null);
                document.querySelectorAll('[data-zzq-edit]')
                        .forEach(x => x.removeAttribute('data-zzq-edit'));
                if (!el) return false;
                el.setAttribute('data-zzq-edit', '1');
                return true;
            }""", text)
    except Exception:
        return None
    if not found:
        return None
    from harness import first_visible
    return first_visible(ctx.page.locator('[data-zzq-edit="1"]'))


def check_update(ctx: Ctx):
    added, _, err = _add(ctx, MARK)
    if not added:
        return inconclusive("update", err)
    if MARK not in ctx.text():
        return inconclusive("update", "could not add an item to edit")
    edit = find_clickable(ctx, *EDIT_LABELS)
    if edit is None:
        return bad("no edit/update/rename control found on the added item")
    # A window.prompt-based edit is a legitimate implementation: accept any prompt
    # with the new text so it is not silently dismissed.
    ctx.prompt_reply = MARK3
    try:
        edit.click()
    except Exception as exc:
        return bad(f"edit control not clickable: {exc}")
    settle(ctx, 450)
    if MARK3 in ctx.text():
        return ok("edited text is visible after the edit (dialog-based edit accepted)")
    box = _field_with_value(ctx, MARK) or find_textbox(ctx)
    if box is None:
        return bad("clicked edit but no text field appeared and no edit dialog was accepted")
    box.fill(MARK3)
    save = find_clickable(ctx, *SAVE_LABELS)
    if save is not None:
        save.click()
    else:
        box.press("Enter")
    settle(ctx, 450)
    if MARK3 in ctx.text():
        return ok("edited text is visible after the edit")
    return bad("edited text never became visible")


def check_delete(ctx: Ctx):
    added, _, err = _add(ctx, MARK)
    if not added:
        return inconclusive("delete", err)
    if MARK not in ctx.text():
        return inconclusive("delete", "could not add an item to delete")
    dele = find_clickable(ctx, *DELETE_LABELS)
    if dele is None:
        return bad("no delete/remove control found")
    try:
        dele.click()
    except Exception as exc:
        return bad(f"delete control not clickable: {exc}")
    settle(ctx, 450)
    if MARK not in ctx.text():
        return ok("item removed from view")
    return bad("item still visible after clicking delete")


def check_empty_add(ctx: Ctx):
    box, submit = _add_controls(ctx)
    if box is None or submit is None:
        return inconclusive("empty-add", "no add control found to submit empty")
    before = len(ctx.errors)
    try:
        box.fill("")
        submit.click()
    except Exception as exc:
        return bad(f"could not submit the empty form: {exc}")
    settle(ctx, 400)
    if len(ctx.errors) > before:
        return bad(f"page error on empty submit: {ctx.errors[before]}")
    if find_textbox(ctx) is None:
        return bad("input disappeared after empty submit (app appears to have crashed)")
    return ok("empty submit handled without a page error")


CHECKS = [
    ("create: add a new todo", check_create),
    ("read: added items visible", check_read),
    ("update: edit a todo's text", check_update),
    ("delete: remove a todo", check_delete),
    ("empty add: no crash", check_empty_add),
]
