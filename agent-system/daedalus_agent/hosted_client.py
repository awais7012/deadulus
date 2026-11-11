"""OpenAI-compatible hosted backend (OpenRouter) — Stage 12.

Why a separate module: the local path (`ollama_client`) keeps its pinned-version guard and its
exact request shape. Nothing here touches it.

Security rules enforced here and asserted by tests:
  * the API key is read ONLY from the environment variable ``OPENROUTER_API_KEY``;
  * it is never logged, never put in an exception message, never written to disk;
  * no header is ever dumped — a run's ``calls/*-request.json`` is written by ModelRunner and
    holds the JSON body only (model/options/messages), so there is no Authorization anywhere.

Reasoning: OpenRouter returns ``message.content`` and, separately, ``message.reasoning`` plus
``usage.completion_tokens_details.reasoning_tokens``. **Only ``content`` is returned as the
answer** — reasoning text is counted and dropped, never parsed as code. A low ``max_tokens``
can be spent entirely on hidden reasoning and yield empty content with
``finish_reason="length"``, which is exactly why ``max_tokens`` is floored at 16,000 and that
finish reason is recorded as ``truncated``.
"""

from __future__ import annotations

import os
import time
from dataclasses import dataclass

import requests

from .ollama_client import ChatResponse

KEY_ENV = "OPENROUTER_API_KEY"
OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"
DEFAULT_MODEL = "deepseek/deepseek-v4.1-flash"
DEFAULT_MAX_TOKENS = 16000          # floor: a 12-token probe spent everything on reasoning
DEFAULT_CONDITION = "hosted-deepseek-v4.1-flash"

TRANSPORT_EXCEPTIONS = (
    requests.exceptions.ConnectionError,
    requests.exceptions.Timeout,
    requests.exceptions.ChunkedEncodingError,
)


class HostedError(RuntimeError):
    pass


class HostedUnreachable(HostedError):
    pass


class HostedAuthError(HostedError):
    """No key in the environment. The run must stop before the first call."""


class HostedAccessDenied(HostedError):
    """401/402/403 from the provider: a bad key, no credit, or the KEY's own spend limit.

    Not retryable and not a per-run failure — the batch must stop, because every further cell
    would fail the same way. (Observed on a key whose account limit was reached: "Key limit
    exceeded (total limit) ... does not reset".)
    """


class HostedBudgetExhausted(HostedError):
    """The --max-usd cap is spent. The batch stops gracefully (pause, not a crash)."""


def api_key() -> str:
    """The key, from the environment only. Never printed, never persisted."""
    k = (os.environ.get(KEY_ENV) or "").strip()
    if not k:
        raise HostedAuthError(
            f"{KEY_ENV} is not set in the environment. Refusing to make a hosted call. "
            f"Export the key in the shell that launches the batch (never in a file).")
    return k


def mask(key: str) -> str:
    """A safe stand-in for logs: length and the first 3 characters of the prefix."""
    return f"<{KEY_ENV}:len={len(key)}>"


@dataclass
class CostLedger:
    """Running USD total against a hard cap, fed by the provider's reported cost."""
    cap_usd: float | None = None
    spent_usd: float = 0.0
    calls: int = 0
    calls_without_cost: int = 0

    def add(self, usd) -> None:
        self.calls += 1
        if usd is None:
            self.calls_without_cost += 1
            return
        self.spent_usd += float(usd)

    def exhausted(self) -> bool:
        return self.cap_usd is not None and self.spent_usd >= float(self.cap_usd)

    def summary(self) -> dict:
        return {"cap_usd": self.cap_usd, "spent_usd": round(self.spent_usd, 6),
                "calls": self.calls, "calls_without_reported_cost": self.calls_without_cost}


def parse_hosted(body: dict, wall_seconds: float = 0.0) -> ChatResponse:
    """Turn an OpenAI-compatible chat completion body into a ChatResponse.

    `content` is the final message content ONLY. Reasoning is measured, never returned.
    """
    choice = (body.get("choices") or [{}])[0] or {}
    msg = choice.get("message") or {}
    usage = body.get("usage") or {}
    details = usage.get("completion_tokens_details") or {}
    finish = choice.get("finish_reason")
    hosted = {
        "provider": body.get("provider"),
        "model": body.get("model"),
        "finish_reason": finish,
        "truncated": finish == "length",
        "reasoning_tokens": details.get("reasoning_tokens"),
        "reasoning_chars": len(msg.get("reasoning") or ""),
        "cost_usd": usage.get("cost"),
        "prompt_tokens": usage.get("prompt_tokens"),
        "completion_tokens": usage.get("completion_tokens"),
    }
    return ChatResponse(
        content=msg.get("content") or "",
        model=body.get("model") or "",
        prompt_eval_count=usage.get("prompt_tokens"),
        eval_count=usage.get("completion_tokens"),
        done_reason=finish,
        raw=body,
        wall_seconds=wall_seconds,
        hosted=hosted,
    )


class HostedClient:
    """Minimal OpenRouter client with the same `chat()` contract as OllamaClient."""

    name = "openrouter"

    def __init__(self, model: str = DEFAULT_MODEL, *, url: str = OPENROUTER_URL,
                 timeout: float = 1800.0, transport_retries: int = 2,
                 max_tokens: int = DEFAULT_MAX_TOKENS, ledger: CostLedger | None = None,
                 tracer=None, condition: str | None = None, referer: str | None = None,
                 title: str | None = None, reasoning_effort: str | None = "none"):
        self.model = model
        self.url = url
        self.timeout = timeout
        self.transport_retries = int(transport_retries)
        self.max_tokens = int(max_tokens)
        # The endpoint's default effort is "high": a real call spent 14,756 of a 16,000-token
        # budget on hidden reasoning and returned 1.2k tokens of code, cut mid-file. "low" still
        # truncated (10,185 reasoning tokens). "none" returns the whole answer (0 reasoning,
        # finish_reason=stop) — see addendum 6's pre-run correction. None = do not send it.
        self.reasoning_effort = reasoning_effort
        self.ledger = ledger
        self.tracer = tracer
        self.condition = condition
        self.referer = referer
        self.title = title
        self.provider = None            # provider of the PREVIOUS call (change detection)
        self.first_provider = None      # provider of the first call
        self.providers: set[str] = set()
        self._key = api_key()           # fail fast, before any work is done

    # -- request shaping ---------------------------------------------------- #
    def _headers(self) -> dict:
        # Built per call and never logged, dumped or included in an exception.
        h = {"Authorization": f"Bearer {self._key}", "Content-Type": "application/json"}
        if self.referer:
            h["HTTP-Referer"] = self.referer
        if self.title:
            h["X-Title"] = self.title
        return h

    def _body(self, messages, model, options, fmt) -> dict:
        opts = dict(options or {})
        num_predict = int(opts.get("num_predict") or 0)
        body = {
            "model": model,
            "messages": messages,
            "temperature": float(opts.get("temperature", 0.2)),
            # floored so hidden reasoning cannot truncate the code
            "max_tokens": max(self.max_tokens, num_predict),
            "usage": {"include": True},
        }
        seed = opts.get("seed")
        if isinstance(seed, int):
            body["seed"] = seed          # best effort: the provider may ignore it
        if self.reasoning_effort:
            body["reasoning"] = {"effort": self.reasoning_effort}
        if isinstance(fmt, dict):
            body["response_format"] = {"type": "json_schema",
                                       "json_schema": {"name": "plan", "schema": fmt,
                                                       "strict": False}}
        return body

    # -- provider bookkeeping ---------------------------------------------- #
    def _note_provider(self, hosted: dict) -> None:
        """Log the first provider, and warn whenever the serving provider CHANGES.

        The comparison is against the previous call, not the first one: a change back is also a
        change, and either way the calls are not comparable across providers.
        """
        p = hosted.get("provider")
        if not p:
            return
        self.providers.add(p)
        if self.first_provider is None:
            self.first_provider = p
            if self.tracer is not None:
                self.tracer.event("note", agent="controller", context_id="ctx-main",
                                  message="hosted_provider_first", provider=p,
                                  model=hosted.get("model"), condition=self.condition)
        elif p != self.provider and self.tracer is not None:
            self.tracer.event("note", agent="controller", context_id="ctx-main",
                              message="provider_changed", previous=self.provider, current=p,
                              model=hosted.get("model"),
                              warning="the serving provider changed mid-run; results may not be "
                                      "comparable across calls")
        self.provider = p

    # -- chat --------------------------------------------------------------- #
    def chat(self, messages: list[dict], *, model: str | None = None, options: dict | None = None,
             fmt: dict | str | None = None, retries: int | None = None) -> ChatResponse:
        if self.ledger is not None and self.ledger.exhausted():
            raise HostedBudgetExhausted(
                f"--max-usd cap reached (spent ${self.ledger.spent_usd:.6f} of "
                f"${self.ledger.cap_usd}); stopping before the next call")
        target = model or self.model
        body = self._body(messages, target, options, fmt)
        attempts = self.transport_retries if retries is None else retries
        for attempt in range(attempts + 1):
            t0 = time.monotonic()
            try:
                r = requests.post(self.url, json=body, headers=self._headers(),
                                  timeout=self.timeout)
            except TRANSPORT_EXCEPTIONS as exc:
                if attempt >= attempts:
                    raise HostedUnreachable(
                        f"openrouter transport error after {attempts + 1} tries: "
                        f"{type(exc).__name__}") from exc
                time.sleep(min(2 ** attempt, 5))          # max 2 retries, with backoff
                continue
            wall = time.monotonic() - t0
            if r.status_code >= 400:
                text = (r.text or "")[:400]
                if r.status_code in (401, 402, 403):
                    raise HostedAccessDenied(f"openrouter HTTP {r.status_code}: {text}")
                # EXPLICIT, logged fallbacks — one optional parameter at a time, only when the
                # provider says that parameter is the problem. Never silent.
                dropped = None
                for key in ("response_format", "reasoning"):
                    if key in body and key in text:
                        dropped = key
                        break
                if r.status_code == 400 and dropped:
                    body = {k: v for k, v in body.items() if k != dropped}
                    if self.tracer is not None:
                        self.tracer.event("note", agent="controller", context_id="ctx-main",
                                          message=f"{dropped}_unsupported",
                                          provider=self.provider, detail=text[:200])
                    continue
                # 4xx is never retried silently: it is the server answering.
                raise HostedError(f"openrouter HTTP {r.status_code}: {text}")
            resp = parse_hosted(r.json(), wall)
            if self.ledger is not None:
                self.ledger.add(resp.hosted.get("cost_usd"))
            self._note_provider(resp.hosted)
            return resp
        raise HostedUnreachable("openrouter: exhausted retries")

    # -- compatibility with the batch runner -------------------------------- #
    def version(self) -> str:
        """No server version out here; the model string is the closest thing."""
        return f"openrouter:{self.model}"
