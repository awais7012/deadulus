"""HTTP client for Ollama.

Talks to /api/chat with stream=false so the full timing block (prompt_eval_count,
eval_count, eval_duration, load_duration, done_reason) is available for the trace.
Retries ONLY transport errors (connection reset, timeout, chunked encoding); an
HTTP error response is never retried because it is the server answering.

A `ChatClient` protocol keeps the arms testable: the FakeModel in the tests
implements the same `chat()` signature and returns the same ChatResponse shape.
"""

from __future__ import annotations

import time
from dataclasses import dataclass, field

import requests

TRANSPORT_EXCEPTIONS = (
    requests.exceptions.ConnectionError,
    requests.exceptions.Timeout,
    requests.exceptions.ChunkedEncodingError,
)


class OllamaError(RuntimeError):
    pass


class OllamaUnreachable(OllamaError):
    pass


class VersionDriftError(OllamaError):
    """Raised when the server version differs from the pinned one; the run must stop."""


@dataclass
class ChatResponse:
    content: str
    model: str = ""
    prompt_eval_count: int | None = None
    eval_count: int | None = None
    eval_duration_ns: int | None = None
    load_duration_ns: int | None = None
    total_duration_ns: int | None = None
    done_reason: str | None = None
    raw: dict = field(default_factory=dict)
    wall_seconds: float = 0.0
    # Stage 12: populated only by the hosted (OpenAI-compatible) backend — provider, returned
    # model string, reasoning tokens, cost USD and finish reason. None on the local path.
    hosted: dict | None = None

    @property
    def eval_duration_ms(self) -> int | None:
        return None if self.eval_duration_ns is None else round(self.eval_duration_ns / 1e6)

    @property
    def load_duration_ms(self) -> int | None:
        return None if self.load_duration_ns is None else round(self.load_duration_ns / 1e6)

    @property
    def total_duration_ms(self) -> int | None:
        return None if self.total_duration_ns is None else round(self.total_duration_ns / 1e6)


def parse_chat_response(payload: dict, wall_seconds: float = 0.0) -> ChatResponse:
    """Turn a raw /api/chat JSON body into a ChatResponse."""
    msg = payload.get("message") or {}
    content = msg.get("content", "")
    return ChatResponse(
        content=content if isinstance(content, str) else str(content),
        model=payload.get("model", ""),
        prompt_eval_count=payload.get("prompt_eval_count"),
        eval_count=payload.get("eval_count"),
        eval_duration_ns=payload.get("eval_duration"),
        load_duration_ns=payload.get("load_duration"),
        total_duration_ns=payload.get("total_duration"),
        done_reason=payload.get("done_reason"),
        raw=payload,
        wall_seconds=wall_seconds,
    )


class OllamaClient:
    """A minimal, explicit Ollama HTTP client."""

    def __init__(self, base_url: str = "http://localhost:11434",
                 timeout: float = 1800, transport_retries: int = 2):
        self.base_url = base_url.rstrip("/")
        self.timeout = timeout
        self.transport_retries = transport_retries

    # -- version ----------------------------------------------------------- #
    def version(self) -> str:
        try:
            r = requests.get(f"{self.base_url}/api/version", timeout=10)
            r.raise_for_status()
        except requests.exceptions.RequestException as exc:
            raise OllamaUnreachable(f"Ollama not reachable at {self.base_url}: {exc}") from exc
        return json_get(r, "version")

    def check_version(self, pin: str) -> str:
        v = self.version()
        if v != pin:
            raise VersionDriftError(
                f"Ollama version drift: server reports {v!r} but the run is pinned to {pin!r}. "
                f"STOPPING: refusing to run under a different Ollama build."
            )
        return v

    # -- chat -------------------------------------------------------------- #
    def chat(self, messages: list[dict], *, model: str, options: dict | None = None,
             fmt: dict | str | None = None, retries: int | None = None) -> ChatResponse:
        body: dict = {"model": model, "messages": messages, "stream": False}
        if options:
            body["options"] = options
        if fmt is not None:
            body["format"] = fmt
        attempts = self.transport_retries if retries is None else retries
        last_exc: Exception | None = None
        for attempt in range(attempts + 1):
            t0 = time.monotonic()
            try:
                r = requests.post(f"{self.base_url}/api/chat", json=body, timeout=self.timeout)
                wall = time.monotonic() - t0
                if r.status_code >= 400:
                    raise OllamaError(
                        f"Ollama HTTP {r.status_code}: {r.text[:500]}")
                return parse_chat_response(r.json(), wall)
            except TRANSPORT_EXCEPTIONS as exc:
                last_exc = exc
                if attempt >= attempts:
                    raise OllamaUnreachable(
                        f"Ollama transport error after {attempts + 1} tries: "
                        f"{type(exc).__name__}: {exc}") from exc
                time.sleep(min(2 ** attempt, 5))
        raise OllamaUnreachable(str(last_exc))


def json_get(r: requests.Response, key: str):
    try:
        return r.json().get(key)
    except ValueError as exc:
        raise OllamaError(f"non-JSON response from Ollama: {r.text[:200]}") from exc


def unload_model(model: str, base_url: str = "http://localhost:11434") -> tuple[bool, str]:
    """Unload a model from memory. Prefers the `ollama stop` CLI as the spec asks."""
    import shutil
    import subprocess

    exe = shutil.which("ollama")
    if exe:
        try:
            r = subprocess.run([exe, "stop", model], capture_output=True, text=True, timeout=60)
            return r.returncode == 0, (r.stdout + r.stderr).strip()
        except Exception as exc:  # fall through to HTTP
            cli_err = f"{type(exc).__name__}: {exc}"
    else:
        cli_err = "ollama CLI not found on PATH"
    # HTTP fallback: keep_alive 0 on /api/generate unloads the model.
    try:
        requests.post(f"{base_url}/api/generate", json={"model": model, "keep_alive": 0}, timeout=60)
        return True, f"unloaded via /api/generate keep_alive=0 (CLI: {cli_err})"
    except requests.exceptions.RequestException as exc:
        return False, f"CLI: {cli_err}; HTTP: {type(exc).__name__}: {exc}"
