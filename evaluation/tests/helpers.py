"""Shared helpers for the React-stage automated feature tests.

Contract
--------
Every feature check returns a Result with status PASS, FAIL or NOT_FOUND.

  FAIL      the control was found and used, but the expected effect did not happen.
  NOT_FOUND the test could not locate the control at all.

NOT_FOUND is never counted as FAIL, and every NOT_FOUND goes to the operator's
spot-check.

Rules honoured here
-------------------
* fresh browser context per feature, localStorage cleared (done by the runner)
* dialog handler accepts prompt() with the new text and accepts confirm()
* controls located by role, accessible name, placeholder, aria-label and visible
  text regex, with several fallbacks; the locator that matched is recorded
* step timeout 5 s
* no model-specific logic anywhere
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field

PASS = "PASS"
FAIL = "FAIL"
NOT_FOUND = "NOT_FOUND"

STEP_TIMEOUT_MS = 5000
PRICE_RE = re.compile(r"(?:[$€£]\s?\d[\d,]*(?:\.\d{1,2})?)|(?:\b\d[\d,]*\.\d{2}\b)")
SUCCESS_RE = re.compile(
    r"(success|thank|sent|received|submitted|accepted|get back|will contact|message sent)",
    re.IGNORECASE)
ERROR_HINT_RE = re.compile(
    r"(invalid|required|please|error|must|cannot|can't|enter a valid|provide|missing)",
    re.IGNORECASE)


@dataclass
class Ctx:
    page: object
    base_url: str
    prompt_reply: str | None = None
    dialogs: list = field(default_factory=list)
    errors: list = field(default_factory=list)

    def text(self) -> str:
        try:
            return " ".join(self.page.inner_text("body").split())
        except Exception:
            return ""

    def has(self, pattern: str) -> bool:
        return re.search(pattern, self.text(), re.IGNORECASE) is not None

    def settle(self, ms: int = 250):
        try:
            self.page.wait_for_timeout(ms)
        except Exception:
            pass


@dataclass
class Result:
    name: str
    status: str
    detail: str
    locator: str = ""

    def as_dict(self) -> dict:
        return {"feature": self.name, "status": self.status,
                "detail": self.detail, "locator": self.locator}


def ok(name, detail="", locator=""):
    return Result(name, PASS, detail, locator)


def bad(name, detail, locator=""):
    return Result(name, FAIL, detail, locator)


def missing(name, detail, locator=""):
    return Result(name, NOT_FOUND, detail, locator)


# --------------------------------------------------------------------------- #
# browser-side handlers
# --------------------------------------------------------------------------- #
def install_handlers(ctx: Ctx):
    def _on_dialog(dialog):
        try:
            ctx.dialogs.append(f"{dialog.type}: {dialog.message}")
        except Exception:
            ctx.dialogs.append("")
        try:
            if dialog.type == "prompt" and ctx.prompt_reply is not None:
                dialog.accept(ctx.prompt_reply)
            else:
                dialog.accept()          # accept confirm()/alert()
        except Exception:
            pass

    def _on_error(err):
        ctx.errors.append(str(err))

    ctx.page.on("dialog", _on_dialog)
    ctx.page.on("pageerror", _on_error)


# --------------------------------------------------------------------------- #
# tolerant locators -- each returns (element, description-of-locator) or (None, why)
# --------------------------------------------------------------------------- #
def _visible(loc):
    try:
        n = loc.count()
    except Exception:
        return None
    for i in range(n):
        el = loc.nth(i)
        try:
            if el.is_visible():
                return el
        except Exception:
            continue
    return None


def _label(el) -> str:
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


def find_clickable(ctx: Ctx, patterns, role: str | None = None):
    """Visible button/link whose label matches one of `patterns`."""
    page = ctx.page
    roles = [role] if role else ["button", "link"]
    for pat in patterns:
        rx = re.compile(pat, re.IGNORECASE)
        for r in roles:
            el = _visible(page.get_by_role(r, name=rx))
            if el is not None:
                return el, f"get_by_role({r!r}, name=/{pat}/i)"
    # fallbacks: scan real clickables and match their label
    sels = ("button", "[role=button]", "input[type=submit]", "a[href]", "[onclick]")
    for sel in sels:
        loc = page.locator(sel)
        try:
            n = min(loc.count(), 80)
        except Exception:
            continue
        for i in range(n):
            el = loc.nth(i)
            label = _label(el)
            if not label:
                continue
            if any(re.search(p, label, re.IGNORECASE) for p in patterns):
                try:
                    if el.is_visible():
                        return el, f"css {sel} label~/{patterns[0]}/i -> {label[:28]!r}"
                except Exception:
                    continue
    return None, f"no clickable matched {patterns}"


def find_textbox(ctx: Ctx, patterns=()):
    """Visible text input/textarea, preferring placeholder/label matches."""
    page = ctx.page
    for pat in patterns:
        rx = re.compile(pat, re.IGNORECASE)
        for getter, desc in (
            (lambda: page.get_by_placeholder(rx), f"get_by_placeholder(/{pat}/i)"),
            (lambda: page.get_by_label(rx), f"get_by_label(/{pat}/i)"),
            (lambda: page.get_by_role("textbox", name=rx), f"get_by_role(textbox,/{pat}/i)"),
            (lambda: page.locator(f'[aria-label*="{pat}" i]'), f'[aria-label*="{pat}" i]'),
        ):
            try:
                el = _visible(getter())
            except Exception:
                el = None
            if el is not None:
                return el, desc
    el = _visible(page.get_by_role("textbox"))
    if el is not None:
        return el, "get_by_role(textbox) [first visible]"
    for sel in ("input[type=text]", "input[type=email]", "input:not([type])", "textarea"):
        el = _visible(page.locator(sel))
        if el is not None:
            return el, f"css {sel} [first visible]"
    return None, f"no textbox matched {patterns}"


def field_holding(ctx: Ctx, text: str):
    """Visible input/textarea whose current value contains `text` (edit fields)."""
    try:
        found = ctx.page.evaluate(
            """(t) => {
                const els = [...document.querySelectorAll('input, textarea')];
                const el = els.find(e => ((e.value || '') + (e.textContent || '')).includes(t)
                                         && e.offsetParent !== null);
                document.querySelectorAll('[data-zzq]').forEach(x => x.removeAttribute('data-zzq'));
                if (!el) return false;
                el.setAttribute('data-zzq', '1');
                return true;
            }""", text)
    except Exception:
        return None, "evaluate failed"
    if not found:
        return None, f"no visible field holding {text!r}"
    el = _visible(ctx.page.locator('[data-zzq="1"]'))
    return el, f'visible field whose value contains {text!r}'


def horiz_overflow(ctx: Ctx) -> int | None:
    try:
        return ctx.page.evaluate(
            "() => document.documentElement.scrollWidth - window.innerWidth")
    except Exception:
        return None


def visible_messages(ctx: Ctx) -> str:
    return ctx.text() + " || " + " || ".join(ctx.dialogs)
