"""Shared harness for the Stage 3 feature tests.

Each prompt module (p1..p4) exposes:

    CHECKS = [(name, callable), ...]

A check is called with a Ctx and returns (status, detail) where status is one of
PASS / FAIL / INCONCLUSIVE.

INCONCLUSIVE means the UI the check needed could not be located at all, so the
check cannot honestly say the feature is missing. It is reported separately and
is never counted as a pass or as a fail.

Locators are deliberately tolerant: accessible roles, visible-text regexes,
placeholders, labels and aria attributes -- never class names or ids.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field

PASS = "PASS"
FAIL = "FAIL"
INCONCLUSIVE = "INCONCLUSIVE"

PRICE_RE = re.compile(r"(?:[$€£]\s?\d[\d,]*(?:\.\d{1,2})?)|(?:\b\d[\d,]*\.\d{2}\b)")
MESSAGE_HINT_RE = re.compile(
    r"(invalid|required|please|error|must|cannot|can't|enter|provide|missing|"
    r"success|thank|sent|received|submitted|accepted|ok\b)",
    re.IGNORECASE,
)


@dataclass
class Ctx:
    page: object
    base_url: str
    dialogs: list = field(default_factory=list)
    errors: list = field(default_factory=list)
    prompt_reply: str | None = None

    def text(self) -> str:
        try:
            return " ".join(self.page.inner_text("body").split())
        except Exception:
            return ""

    def has_text(self, pattern: str) -> bool:
        return re.search(pattern, self.text(), re.IGNORECASE) is not None


def first_visible(locator):
    try:
        n = locator.count()
    except Exception:
        return None
    for i in range(n):
        el = locator.nth(i)
        try:
            if el.is_visible():
                return el
        except Exception:
            continue
    return None


def _label_of(el) -> str:
    try:
        t = el.inner_text()
        if t and t.strip():
            return t.strip()
    except Exception:
        pass
    for attr in ("value", "aria-label", "title", "name", "placeholder"):
        try:
            v = el.get_attribute(attr)
            if v and v.strip():
                return v.strip()
        except Exception:
            continue
    return ""


def find_clickable(ctx: Ctx, *patterns):
    """A visible button/link/submit whose label matches any pattern."""
    page = ctx.page
    for pat in patterns:
        rx = re.compile(pat, re.IGNORECASE)
        for getter in (
            lambda: page.get_by_role("button", name=rx),
            lambda: page.get_by_role("link", name=rx),
        ):
            el = first_visible(getter())
            if el:
                return el
    # fallback: scan real clickables and match their text
    for sel in ("button", "[role=button]", "input[type=submit]", "a[href]", "[onclick]"):
        loc = page.locator(sel)
        try:
            n = min(loc.count(), 60)
        except Exception:
            continue
        for i in range(n):
            el = loc.nth(i)
            label = _label_of(el)
            if not label:
                continue
            if any(re.search(p, label, re.IGNORECASE) for p in patterns):
                try:
                    if el.is_visible():
                        return el
                except Exception:
                    continue
    return None


def find_textbox(ctx: Ctx, *patterns):
    """A visible text input/textarea matched by placeholder, label, aria, or none."""
    page = ctx.page
    for pat in patterns:
        rx = re.compile(pat, re.IGNORECASE)
        for getter in (
            lambda: page.get_by_placeholder(rx),
            lambda: page.get_by_label(rx),
            lambda: page.get_by_role("textbox", name=rx),
        ):
            el = first_visible(getter())
            if el:
                return el
    el = first_visible(page.get_by_role("textbox"))
    if el:
        return el
    for sel in ("input[type=text]", "input[type=email]", "input:not([type])", "textarea"):
        el = first_visible(page.locator(sel))
        if el:
            return el
    return None


def find_first_of(ctx: Ctx, *selectors):
    for sel in selectors:
        el = first_visible(ctx.page.locator(sel))
        if el:
            return el
    return None


def price_elements(ctx: Ctx):
    """Visible elements whose own text contains a price-like token."""
    page = ctx.page
    out = []
    loc = page.locator("body *")
    try:
        n = min(loc.count(), 4000)
    except Exception:
        return out
    for i in range(n):
        el = loc.nth(i)
        try:
            if not el.is_visible():
                continue
            txt = " ".join((el.inner_text() or "").split())
        except Exception:
            continue
        if txt and PRICE_RE.search(txt):
            out.append((el, txt))
    return out


def visible_messages(ctx: Ctx) -> str:
    """Page text plus any alert/dialog text captured during the run."""
    return ctx.text() + " || " + " || ".join(ctx.dialogs)


def has_horizontal_scroll(ctx: Ctx) -> bool:
    try:
        return bool(ctx.page.evaluate(
            "() => document.documentElement.scrollWidth > "
            "(window.innerWidth + 2)"))
    except Exception:
        return False


def install_dialog_recorder(ctx: Ctx):
    """Record dialogs. A window.prompt is ACCEPTED with ctx.prompt_reply when one
    is set (so a legitimate prompt-based edit is recognised as working); anything
    else is dismissed. Never lets a dialog hang the run."""
    def _on_dialog(dialog):
        try:
            ctx.dialogs.append(dialog.message or "")
        except Exception:
            ctx.dialogs.append("")
        try:
            if getattr(dialog, "type", "") == "prompt" and ctx.prompt_reply is not None:
                dialog.accept(ctx.prompt_reply)
            else:
                dialog.dismiss()
        except Exception:
            pass
    ctx.page.on("dialog", _on_dialog)


def install_error_recorder(ctx: Ctx):
    """Record page errors so a check can distinguish 'crashed' from 'missing'."""
    def _on_error(err):
        ctx.errors.append(str(err))
    ctx.page.on("pageerror", _on_error)


def settle(ctx: Ctx, ms: int = 250):
    try:
        ctx.page.wait_for_timeout(ms)
    except Exception:
        pass


def inconclusive(name: str, detail: str):
    return (INCONCLUSIVE, detail)


def ok(detail: str = ""):
    return (PASS, detail)


def bad(detail: str):
    return (FAIL, detail)
