"""Portfolio feature checks -- S1..S5 and S7 required, S6 informational.

Sections are matched on heading text, section id or nav text, case-insensitively,
so the check does not depend on any particular markup.
"""

import re

from helpers import (Ctx, ERROR_HINT_RE, SUCCESS_RE, bad, find_clickable, find_textbox,
                     horiz_overflow, missing, ok, visible_messages)

SEND_LABELS = (r"send", r"submit", r"contact", r"message", r"get in touch")
SECTIONS = ("hero", "about", "projects", "skills", "contact")


def _has_section(ctx: Ctx, word: str) -> bool:
    page = ctx.page
    if re.search(rf"\b{word}\b", ctx.text(), re.IGNORECASE):
        return True
    for tag in ("h1", "h2", "h3", "nav", "section", "header", "footer"):
        try:
            loc = page.locator(tag)
            n = min(loc.count(), 60)
        except Exception:
            continue
        for i in range(n):
            el = loc.nth(i)
            try:
                if not el.is_visible():
                    continue
                bits = [el.inner_text() or "", el.get_attribute("id") or "",
                        el.get_attribute("class") or "", el.get_attribute("aria-label") or ""]
            except Exception:
                continue
            if any(re.search(rf"\b{word}\b", b, re.IGNORECASE) for b in bits):
                return True
    return False


def s1_sections(ctx: Ctx):
    found, absent = [], []
    for word in SECTIONS:
        (found if _has_section(ctx, word) else absent).append(word)
    if not absent:
        return ok("S1 sections", f"all of {SECTIONS} present", "heading/id/class/nav text search")
    return bad("S1 sections", f"missing section(s): {absent} (found: {found})")


_PROJECTS_JS = """
() => {
  const clean = s => (s || '').replace(/\\s+/g, ' ').trim();
  let region = null, regionLen = 1e9;
  for (const el of document.querySelectorAll('body *')) {
    if (el.offsetParent === null) continue;
    const t = clean(el.innerText);
    if (!/\\bprojects?\\b/i.test(t)) continue;
    if (t.length < 10 || t.length > 1500) continue;
    if (t.length < regionLen) { region = el; regionLen = t.length; }
  }
  if (!region) return {found: false};
  const tags = ['h2','h3','h4','h5','h6','article','li','strong','b'];
  const seen = new Set(); const titles = [];
  for (const tag of tags) {
    for (const el of region.querySelectorAll(tag)) {
      if (el.offsetParent === null) continue;
      const t = clean(el.innerText);
      if (!t || /^projects?$/i.test(t) || t.length < 3 || t.length > 90) continue;
      if (seen.has(t)) continue;
      seen.add(t); titles.push(t);
    }
  }
  return {found: true, count: titles.length, titles: titles.slice(0, 8),
          regionLen: regionLen};
}
"""


def s2_projects(ctx: Ctx):
    try:
        info = ctx.page.evaluate(_PROJECTS_JS) or {}
    except Exception as exc:
        return missing("S2 projects", f"could not inspect the DOM: {exc}")
    if not info.get("found"):
        return bad("S2 projects", "no Projects section could be identified")
    count = info.get("count") or 0
    if count == 0:
        return missing("S2 projects",
                       "Projects section found but no card-like entries could be counted")
    if count >= 3:
        return ok("S2 projects", f"{count} project cards found: {info.get('titles')}",
                  "headings/article/li within the Projects region")
    return bad("S2 projects", f"only {count} project card(s) found (need >= 3): {info.get('titles')}")


def _fields(ctx: Ctx):
    email, _ = find_textbox(ctx, (r"email", r"e-mail"))
    name, _ = find_textbox(ctx, (r"name",))
    msg, _ = find_textbox(ctx, (r"message", r"comment", r"body", r"details"))
    submit, sdesc = find_clickable(ctx, SEND_LABELS)
    return name, email, msg, submit, sdesc


def s3_form(ctx: Ctx):
    name, email, msg, submit, sdesc = _fields(ctx)
    missing_bits = []
    if name is None:
        missing_bits.append("name field")
    if email is None:
        missing_bits.append("email field")
    if msg is None:
        missing_bits.append("message field")
    if submit is None:
        missing_bits.append("submit control")
    if not missing_bits:
        return ok("S3 form", "name, email, message and submit all present", sdesc)
    return bad("S3 form", f"missing: {missing_bits}")


def _form_state(ctx: Ctx) -> tuple[bool, str]:
    """(blocked?, evidence). 'blocked' = native validity false or a visible error."""
    blocked, evidence = False, ""
    try:
        valid = ctx.page.evaluate(
            """() => {
                const f = document.querySelector('form');
                if (f && typeof f.checkValidity === 'function' && !f.checkValidity()) return false;
                if (document.querySelector('[aria-invalid="true"]')) return false;
                const bad = [...document.querySelectorAll('input,textarea')]
                    .some(e => e.validity && e.validity.valid === false);
                if (bad) return false;
                return true;
            }""")
        if valid is False:
            blocked = True
            evidence = "form reported invalid (checkValidity/aria-invalid/validity)"
    except Exception:
        pass
    msgs = visible_messages(ctx)
    m = ERROR_HINT_RE.search(msgs)
    if m:
        blocked = True
        evidence = evidence or f"visible error text near {msgs[max(0, m.start()-30):m.start()+50]!r}"
    return blocked, evidence


def _success(ctx: Ctx) -> str:
    msgs = visible_messages(ctx)
    m = SUCCESS_RE.search(msgs)
    return msgs[max(0, m.start() - 30):m.start() + 50] if m else ""


def s4_empty_submit(ctx: Ctx):
    name, email, msg, submit, sdesc = _fields(ctx)
    if submit is None:
        return missing("S4 empty submit", "no submit control found")
    try:
        submit.click()
        ctx.settle(450)
    except Exception as exc:
        return bad("S4 empty submit", f"submit control not clickable: {exc}")
    if _success(ctx):
        return bad("S4 empty submit", "empty submit was ACCEPTED (success message appeared)")
    blocked, evidence = _form_state(ctx)
    if blocked:
        return ok("S4 empty submit", f"empty submit blocked: {evidence}", sdesc)
    return bad("S4 empty submit", "empty submit produced no visible rejection", sdesc)


def s5_invalid_email(ctx: Ctx):
    name, email, msg, submit, sdesc = _fields(ctx)
    if email is None or submit is None:
        return missing("S5 invalid email", "no email field or submit control found")
    try:
        email.fill("abc")
        submit.click()
        ctx.settle(450)
    except Exception as exc:
        return bad("S5 invalid email", f"could not submit an invalid address: {exc}")
    if _success(ctx):
        return bad("S5 invalid email", "an invalid address 'abc' was ACCEPTED")
    blocked, evidence = _form_state(ctx)
    if blocked:
        return ok("S5 invalid email", f"invalid email blocked: {evidence}", sdesc)
    return bad("S5 invalid email", "invalid email produced no visible rejection", sdesc)


def s7_responsive(ctx: Ctx):
    try:
        ctx.page.set_viewport_size({"width": 390, "height": 844})
        ctx.settle(400)
    except Exception as exc:
        return missing("S7 responsive", f"could not resize the viewport: {exc}")
    over = horiz_overflow(ctx)
    if over is None:
        return missing("S7 responsive", "could not measure the document width")
    if over > 2:
        return bad("S7 responsive", f"horizontal overflow of {over}px at 390px width")
    return ok("S7 responsive", "no horizontal overflow at 390px width")


def s6_valid_submit(ctx: Ctx):
    name, email, msg, submit, sdesc = _fields(ctx)
    if email is None or submit is None:
        return missing("S6 valid submit", "no email field or submit control found")
    try:
        if name is not None:
            name.fill("ZZQ Tester")
        if msg is not None:
            msg.fill("Automated feature test message.")
        email = find_textbox(ctx, (r"email", r"e-mail"))[0] or email
        email.fill("zzq.tester42@example.com")
        submit.click()
        ctx.settle(600)
    except Exception as exc:
        return bad("S6 valid submit", f"could not submit a valid form: {exc}")
    s = _success(ctx)
    if s:
        return ok("S6 valid submit", f"success state shown: {s!r}", sdesc)
    return bad("S6 valid submit", "no success message after a valid submit", sdesc)


REQUIRED = [s1_sections, s2_projects, s3_form, s4_empty_submit, s5_invalid_email, s7_responsive]
INFORMATIONAL = [s6_valid_submit]
