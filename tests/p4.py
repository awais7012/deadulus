"""Feature checks for P4 (React personal portfolio).

Written from the prompt text ONLY, before any P4 model output existed.

Section presence is matched on visible text and headings rather than structure,
so it works whether the model used <section>, <div>, or anything else.
"""

import re

from harness import (MESSAGE_HINT_RE, PRICE_RE, Ctx, FAIL, INCONCLUSIVE, PASS, bad,
                     find_clickable, find_textbox, first_visible, inconclusive, ok,
                     settle, visible_messages)

SEND_LABELS = (r"send", r"submit", r"contact", r"message", r"get in touch")


def _heading_visible(ctx: Ctx, pattern: str):
    page = ctx.page
    for tag in ("h1", "h2", "h3", "h4", "h5", "h6"):
        loc = page.locator(tag)
        try:
            n = loc.count()
        except Exception:
            continue
        for i in range(n):
            el = loc.nth(i)
            try:
                if el.is_visible() and re.search(pattern, el.inner_text() or "", re.IGNORECASE):
                    return el
            except Exception:
                continue
    return None


def check_hero(ctx: Ctx):
    h1 = first_visible(ctx.page.locator("h1"))
    if h1 is None:
        return bad("no visible <h1> / hero headline found")
    try:
        box = h1.bounding_box()
    except Exception:
        box = None
    if box and box.get("y", 9999) > 700:
        return bad(f"the only h1 sits far down the page (y={box.get('y')}) - no hero at the top")
    return ok("a hero headline is visible near the top of the page")


def check_about(ctx: Ctx):
    if _heading_visible(ctx, r"about") or re.search(r"\babout\b", ctx.text(), re.IGNORECASE):
        return ok("an About section is present")
    return bad("no About section found")


def check_projects(ctx: Ctx):
    page = ctx.page
    region = None
    loc = page.locator("body *")
    try:
        n = min(loc.count(), 4000)
    except Exception:
        n = 0
    for i in range(n):
        el = loc.nth(i)
        try:
            if not el.is_visible():
                continue
            t = " ".join((el.inner_text() or "").split())
        except Exception:
            continue
        if re.search(r"\bprojects?\b", t, re.IGNORECASE) and 10 < len(t) < 1200:
            if region is None or len(t) < region[1]:
                region = (el, len(t), t)
    if region is None:
        return bad("no Projects section found")
    el = region[0]
    titles = []
    for tag in ("h2", "h3", "h4", "h5", "h6", "strong", "b", "a", "article", "li"):
        sub = el.locator(tag)
        try:
            m = sub.count()
        except Exception:
            continue
        for i in range(m):
            s = sub.nth(i)
            try:
                txt = " ".join((s.inner_text() or "").split())
            except Exception:
                continue
            if not txt or re.fullmatch(r"projects?", txt, re.IGNORECASE):
                continue
            if len(txt) < 3 or len(txt) > 80:
                continue
            titles.append((tag, txt.lower()))
    unique = []
    for tag, txt in titles:
        if txt not in [u for _, u in unique]:
            unique.append((tag, txt))
    if not unique:
        return inconclusive("projects", "projects section found but no project entries could be counted")
    if len(unique) == 3:
        return ok("exactly 3 project entries found")
    return bad(f"{len(unique)} project-like entries found (expected exactly 3)")


def check_skills(ctx: Ctx):
    if _heading_visible(ctx, r"skills?") or re.search(r"\bskills?\b", ctx.text(), re.IGNORECASE):
        return ok("a Skills section is present")
    return bad("no Skills section found")


def _email_field(ctx: Ctx):
    return find_textbox(ctx, r"email", r"e-mail")


def check_contact_form(ctx: Ctx):
    form = first_visible(ctx.page.locator("form"))
    email = _email_field(ctx)
    submit = find_clickable(ctx, *SEND_LABELS)
    if form is None and email is None:
        return bad("no contact form or email field found")
    if submit is None:
        return bad("contact form found but no send/submit control")
    return ok("a contact form with an email field and a submit control is present")


def _submit(ctx: Ctx):
    btn = find_clickable(ctx, *SEND_LABELS)
    if btn is None:
        return False
    try:
        btn.click()
    except Exception:
        return False
    settle(ctx, 500)
    return True


def _rejection_visible(ctx: Ctx) -> str:
    msgs = visible_messages(ctx)
    m = MESSAGE_HINT_RE.search(msgs)
    if m:
        return msgs[max(0, m.start() - 40):m.start() + 60].strip()
    try:
        invalids = ctx.page.locator("[aria-invalid=true], :invalid")
        if invalids.count() > 0:
            return "browser/ARIA invalid state present"
    except Exception:
        pass
    return ""


def _success_visible(ctx: Ctx) -> str:
    msgs = visible_messages(ctx)
    if re.search(r"(success|thank|sent|received|submitted|accepted|get back|will contact)",
                 msgs, re.IGNORECASE):
        return "success-style message present"
    return ""


def check_empty_submit_rejected(ctx: Ctx):
    email = _email_field(ctx)
    if email is None or find_clickable(ctx, *SEND_LABELS) is None:
        return inconclusive("empty-submit", "no contact form to submit")
    if not _submit(ctx):
        return inconclusive("empty-submit", "submit control could not be clicked")
    if _success_visible(ctx):
        return bad("empty submit was ACCEPTED (a success message appeared)")
    msg = _rejection_visible(ctx)
    if msg:
        return ok(f"empty submit rejected: {msg!r}")
    return bad("empty submit produced no visible rejection message")


def check_invalid_email_rejected(ctx: Ctx):
    email = _email_field(ctx)
    if email is None or find_clickable(ctx, *SEND_LABELS) is None:
        return inconclusive("invalid-email", "no contact form to submit")
    try:
        email.fill("not-an-email")
    except Exception as exc:
        return bad(f"could not type into the email field: {exc}")
    if not _submit(ctx):
        return inconclusive("invalid-email", "submit control could not be clicked")
    if _success_visible(ctx):
        return bad("an invalid email address was ACCEPTED")
    msg = _rejection_visible(ctx)
    if msg:
        return ok(f"invalid email rejected: {msg!r}")
    return bad("invalid email produced no visible rejection message")


def check_valid_submit_accepted(ctx: Ctx):
    email = _email_field(ctx)
    if email is None or find_clickable(ctx, *SEND_LABELS) is None:
        return inconclusive("valid-submit", "no contact form to submit")
    try:
        # Fill the email field LAST so a mis-located name/message field can never
        # overwrite the address we are actually testing.
        name = find_textbox(ctx, r"name")
        if name is not None:
            name.fill("ZZQ Tester")
        msg = find_textbox(ctx, r"message|comment|body|details")
        if msg is not None:
            msg.fill("Automated feature test message.")
        email = _email_field(ctx) or email
        email.fill("zzq.tester42@example.com")
    except Exception:
        pass
    if not _submit(ctx):
        return inconclusive("valid-submit", "submit control could not be clicked")
    if _success_visible(ctx):
        return ok("valid submit produced a success/accepted state")
    if _rejection_visible(ctx):
        return bad("a valid submission was REJECTED")
    return bad("valid submit produced no visible success state")


def check_no_horizontal_scroll_390(ctx: Ctx):
    try:
        ctx.page.set_viewport_size({"width": 390, "height": 844})
        settle(ctx, 400)
        over = ctx.page.evaluate(
            "() => document.documentElement.scrollWidth - window.innerWidth")
    except Exception as exc:
        return inconclusive("responsive-390", f"could not measure at 390px: {exc}")
    if over is not None and over > 2:
        return bad(f"horizontal overflow of {over}px at 390px width")
    return ok("no horizontal scroll at 390px")


CHECKS = [
    ("hero section present", check_hero),
    ("about section present", check_about),
    ("exactly 3 projects", check_projects),
    ("skills section present", check_skills),
    ("contact form present", check_contact_form),
    ("empty submit rejected", check_empty_submit_rejected),
    ("invalid email rejected", check_invalid_email_rejected),
    ("valid submit accepted", check_valid_submit_accepted),
    ("no horizontal scroll at 390px", check_no_horizontal_scroll_390),
]
