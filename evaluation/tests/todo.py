"""Todo feature checks -- T1..T4 (required) plus informational extras.

Used for both the P1 vanilla todo and the React todo. Requirements are taken from
the prompt wording only: create, read, update, delete, plus the UI/UX phrasing that
implies an interactive list.
"""

import re

from helpers import (Ctx, bad, field_holding, find_clickable, find_textbox, missing,
                     ok, visible_messages)

ADD_LABELS = (r"add", r"create", r"insert", r"plus", r"\+")
SAVE_LABELS = (r"save", r"update", r"ok\b", r"done", r"confirm", r"apply")
EDIT_LABELS = r"edit|update|rename|modify|pencil|\u270e"
DEL_LABELS = r"delete|remove|trash|discard|\u00d7|\u2715|\u2717"
TOGGLE_LABELS = r"complete|completed|done|check|toggle|mark"

M1 = "zzqone"
M2 = "zzqtwo"
M3 = "zzqthree"
M4 = "zzqedited"

_ROW_JS = """
([text, editPat, delPat, togPat]) => {
  const clean = s => (s || '').replace(/\\s+/g, ' ').trim();
  const all = [...document.querySelectorAll('body *')]
      .filter(e => e.offsetParent !== null && clean(e.innerText).includes(text));
  if (!all.length) return {found: false};
  all.sort((a, b) => clean(a.innerText).length - clean(b.innerText).length);
  let scope = all[0];
  for (let i = 0; i < 4 && scope.parentElement; i++) {
    scope = scope.parentElement;
    if (scope.querySelectorAll('button,[role=button],a[href],[onclick]').length) break;
  }
  const clickables = [...scope.querySelectorAll('button,[role=button],a[href],[onclick]')];
  const label = c => clean(c.innerText) + ' ' + clean(c.getAttribute('aria-label')) +
                     ' ' + clean(c.getAttribute('title'));
  const pick = rx => clickables.find(c => new RegExp(rx, 'i').test(label(c)));
  document.querySelectorAll('[data-zzq-edit],[data-zzq-del],[data-zzq-tog]')
      .forEach(x => { x.removeAttribute('data-zzq-edit');
                      x.removeAttribute('data-zzq-del');
                      x.removeAttribute('data-zzq-tog'); });
  const e = pick(editPat); if (e) e.setAttribute('data-zzq-edit', '1');
  const d = pick(delPat);  if (d) d.setAttribute('data-zzq-del', '1');
  const t = pick(togPat);  if (t) t.setAttribute('data-zzq-tog', '1');
  return {found: true, hasEdit: !!e, hasDelete: !!d, hasToggle: !!t,
          scope: clean(scope.innerText).slice(0, 100)};
}
"""


def _controls_for(ctx: Ctx, text: str):
    try:
        info = ctx.page.evaluate(_ROW_JS, [text, EDIT_LABELS, DEL_LABELS, TOGGLE_LABELS])
    except Exception as exc:
        return None, f"row lookup failed: {exc}"
    return info, ""


def _el(ctx: Ctx, attr: str):
    loc = ctx.page.locator(f'[{attr}="1"]')
    try:
        if loc.count():
            el = loc.first
            if el.is_visible():
                return el
    except Exception:
        pass
    return None


def add_item(ctx: Ctx, text: str) -> tuple[bool, str]:
    """Type `text` into the add field and submit it. Returns (ok, locator-or-reason)."""
    box, box_desc = find_textbox(ctx, (r"add", r"new", r"task", r"todo", r"what", r"item"))
    if box is None:
        return False, box_desc
    btn, btn_desc = find_clickable(ctx, ADD_LABELS)
    try:
        box.fill(text)
    except Exception as exc:
        return False, f"could not type into the add field: {exc}"
    if btn is not None:
        try:
            btn.click()
        except Exception:
            box.press("Enter")
        used = f"{box_desc} + {btn_desc}"
    else:
        box.press("Enter")
        used = f"{box_desc} + Enter"
    ctx.settle()
    return True, used


# --------------------------------------------------------------------------- #
# required
# --------------------------------------------------------------------------- #
def t1_create(ctx: Ctx):
    added, desc = add_item(ctx, M1)
    if not added:
        return missing("T1 create", f"could not find the add controls: {desc}")
    if M1 in ctx.text():
        return ok("T1 create", f"typed {M1!r} and it appeared", desc)
    return bad("T1 create", f"typed {M1!r} but it never appeared on the page", desc)


def t2_read(ctx: Ctx):
    used = ""
    for text in (M1, M2, M3):
        added, desc = add_item(ctx, text)
        if not added:
            return missing("T2 read", f"could not add {text!r}: {desc}")
        used = desc
    t = ctx.text()
    present = [m for m in (M1, M2, M3) if m in t]
    if len(present) == 3:
        return ok("T2 read", f"all 3 added items ({M1},{M2},{M3}) are visible together", used)
    return bad("T2 read", f"only {len(present)}/3 added items visible: {present}", used)


def t3_update(ctx: Ctx):
    for text in (M1, M2, M3):
        added, desc = add_item(ctx, text)
        if not added:
            return missing("T3 update", f"could not add {text!r}: {desc}")
    info, err = _controls_for(ctx, M2)
    if not info or not info.get("found"):
        return missing("T3 update", f"could not locate the row for {M2!r}: {err}")
    if not info.get("hasEdit"):
        return bad("T3 update", "the item's row has no edit/update control")
    edit = _el(ctx, "data-zzq-edit")
    if edit is None:
        return bad("T3 update", "edit control found in the row but not clickable")
    try:
        edit.click()
    except Exception as exc:
        return bad("T3 update", f"edit control not clickable: {exc}")
    ctx.settle(350)
    field, fdesc = field_holding(ctx, M2)
    ctx.prompt_reply = M4          # accept a prompt()-based edit with the new text
    if field is None and ctx.dialogs:
        ctx.settle(400)            # the prompt was answered by the dialog handler
    if field is not None:
        try:
            field.fill(M4)
            field.press("Enter")
        except Exception as exc:
            return bad("T3 update", f"could not edit the field: {exc}")
        ctx.settle(400)
    t = ctx.text()
    if M4 in t and M2 not in t:
        return ok("T3 update", f"{M2!r} replaced by {M4!r}", fdesc)
    if M4 not in t:
        save, sdesc = find_clickable(ctx, SAVE_LABELS)
        if save is not None:
            try:
                save.click()
                ctx.settle(400)
            except Exception:
                pass
            t = ctx.text()
            if M4 in t and M2 not in t:
                return ok("T3 update", f"{M2!r} replaced by {M4!r} after save", sdesc)
    if M4 in t:
        return ok("T3 update", f"new text {M4!r} visible (old text still shown elsewhere)", fdesc)
    return bad("T3 update", f"after editing, {M4!r} never became visible", fdesc)


def t4_delete(ctx: Ctx):
    for text in (M1, M2, M3):
        added, desc = add_item(ctx, text)
        if not added:
            return missing("T4 delete", f"could not add {text!r}: {desc}")
    info, err = _controls_for(ctx, M1)
    if not info or not info.get("found"):
        return missing("T4 delete", f"could not locate the row for {M1!r}: {err}")
    if not info.get("hasDelete"):
        return bad("T4 delete", "the item's row has no delete/remove control")
    dele = _el(ctx, "data-zzq-del")
    if dele is None:
        return bad("T4 delete", "delete control found in the row but not clickable")
    try:
        dele.click()
    except Exception as exc:
        return bad("T4 delete", f"delete control not clickable: {exc}")
    ctx.settle(450)
    t = ctx.text()
    if M1 in t:
        return bad("T4 delete", f"{M1!r} is still visible after clicking delete")
    if M2 in t and M3 in t:
        return ok("T4 delete", f"{M1!r} removed and the other 2 items remain")
    return bad("T4 delete",
               f"{M1!r} removed but the other items did not survive "
               f"(M2={M2 in t}, M3={M3 in t})")


# --------------------------------------------------------------------------- #
# informational -- recorded but never counted
# --------------------------------------------------------------------------- #
def x_toggle_complete(ctx: Ctx):
    added, desc = add_item(ctx, M1)
    if not added:
        return missing("X toggle complete", desc)
    info, _ = _controls_for(ctx, M1)
    if not info or not info.get("hasToggle"):
        return missing("X toggle complete", "no complete/done/checkbox control in the row")
    el = _el(ctx, "data-zzq-tog")
    before = ctx.text()
    if el is None:
        return missing("X toggle complete", "toggle control not clickable")
    try:
        el.click()
        ctx.settle(300)
    except Exception as exc:
        return bad("X toggle complete", f"toggle not clickable: {exc}")
    try:
        struck = ctx.page.evaluate(
            """() => [...document.querySelectorAll('*')].some(e => {
                 const s = getComputedStyle(e);
                 return (s.textDecorationLine || '').includes('line-through')
                        || /completed|done|checked/i.test(e.className || '');
               })""")
    except Exception:
        struck = False
    if struck or ctx.text() != before:
        return ok("X toggle complete", "clicking the toggle produced a visible state change")
    return bad("X toggle complete", "clicking the toggle changed nothing observable")


def x_survives_reload(ctx: Ctx):
    added, desc = add_item(ctx, M1)
    if not added:
        return missing("X survives reload", desc)
    if M1 not in ctx.text():
        return missing("X survives reload", "item was not added, cannot test reload")
    try:
        ctx.page.reload(wait_until="load")
        ctx.settle(400)
    except Exception as exc:
        return bad("X survives reload", f"reload failed: {exc}")
    if M1 in ctx.text():
        return ok("X survives reload", "the added item is still present after a reload")
    return bad("X survives reload", "the added item disappeared after a reload")


def x_empty_submit(ctx: Ctx):
    box, box_desc = find_textbox(ctx, (r"add", r"new", r"task", r"todo", r"item"))
    btn, btn_desc = find_clickable(ctx, ADD_LABELS)
    if box is None or btn is None:
        return missing("X empty submit", "no add controls to submit empty")
    before_errors = len(ctx.errors)
    txt_before = ctx.text()
    try:
        box.fill("")
        btn.click()
        ctx.settle(350)
    except Exception as exc:
        return bad("X empty submit", f"could not submit empty: {exc}")
    if len(ctx.errors) > before_errors:
        return bad("X empty submit", f"page error on empty submit: {ctx.errors[before_errors]}")
    if ctx.text() == txt_before:
        return ok("X empty submit", "empty submit left the list unchanged, no page error")
    return ok("X empty submit", "empty submit produced a visible response, no page error")


REQUIRED = [t1_create, t2_read, t3_update, t4_delete]
INFORMATIONAL = [x_toggle_complete, x_survives_reload, x_empty_submit]
