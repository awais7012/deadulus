"""Context building and trimming (build spec section 5.3).

num_ctx is only 12288, so every model call is assembled from named parts with a
token estimate (chars/4 before the call; the real prompt_eval_count is compared
afterwards to log the estimate error). The reserve is num_predict + 500.

Trim order (each trim logged as an event):
  1. shorten old tool results to one line
  2. replace old file contents the model read with path + sha8 (it can read again)
  3. drop the oldest turns, always keeping the plan and the last check report
If still over budget the stage fails with failure stage `context_overflow`.
No LLM-written summaries are used anywhere.
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field

STICKY_KEEP = {"plan", "check_report"}


def playbooks_block(names) -> str:
    """ONE 'PLAYBOOKS' block from the chosen playbook bodies (Stage 7, section 1.5)."""
    from . import config as cfg

    chunks = ["PLAYBOOKS"]
    for n in names:
        try:
            body = cfg.playbook_body(n).strip()
        except KeyError:
            continue
        if body:
            chunks.append(f"### {n}\n{body}")
    return "\n\n".join(chunks)


def estimate_tokens(text: str, chars_per_token: int = 4) -> int:
    if not text:
        return 0
    return math.ceil(len(text) / chars_per_token)


@dataclass
class Message:
    role: str
    content: str
    tag: str = "turn"
    meta: dict = field(default_factory=dict)


@dataclass
class BuiltContext:
    messages: list[dict]
    parts: list[dict]
    est_total: int
    budget: int
    trims: list[dict] = field(default_factory=list)
    overflow: bool = False


class ContextManager:
    def __init__(self, *, num_ctx: int, num_predict: int, reserve: int = 500,
                 chars_per_token: int = 4, tracer=None, context_id: str = "ctx-main",
                 stage: str | None = None, agent: str = "controller"):
        self.num_ctx = num_ctx
        self.num_predict = num_predict
        self.reserve = reserve
        self.chars_per_token = chars_per_token
        self.tracer = tracer
        self.context_id = context_id
        self.stage = stage
        self.agent = agent
        self.sticky: dict[str, str] = {}
        self.messages: list[Message] = []

    # -- construction ------------------------------------------------------ #
    def set_sticky(self, name: str, text: str) -> None:
        self.sticky[name] = text or ""

    def add(self, role: str, content: str, tag: str = "turn", meta: dict | None = None) -> Message:
        m = Message(role=role, content=content, tag=tag, meta=meta or {})
        self.messages.append(m)
        return m

    @property
    def budget(self) -> int:
        return self.num_ctx - self.num_predict - self.reserve

    # -- assembly ---------------------------------------------------------- #
    def _system_text(self) -> str:
        order = ["stage_prompt", "protocol", "brief", "plan", "playbooks", "palette", "file_list"]
        chunks = []
        for name in order:
            if name in self.sticky and self.sticky[name]:
                chunks.append(self.sticky[name])
        for name, text in self.sticky.items():
            if name not in order and text:
                chunks.append(text)
        return "\n\n".join(chunks)

    def _assemble(self, messages: list[Message], sticky: dict) -> tuple[list[dict], list[dict]]:
        parts: list[dict] = []
        system = "\n\n".join(v for k, v in sticky.items() if v)
        out: list[dict] = []
        if system:
            out.append({"role": "system", "content": system})
            parts.append({"name": "system", "est_tokens": estimate_tokens(system, self.chars_per_token)})
        for m in messages:
            out.append({"role": m.role, "content": m.content})
            parts.append({"name": m.tag, "est_tokens": estimate_tokens(m.content, self.chars_per_token)})
        return out, parts

    def build(self) -> BuiltContext:
        messages = [Message(m.role, m.content, m.tag, dict(m.meta)) for m in self.messages]
        sticky = dict(self.sticky)
        trims: list[dict] = []

        def total() -> int:
            msgs, _ = self._assemble(messages, sticky)
            return sum(estimate_tokens(x["content"], self.chars_per_token) for x in msgs)

        # Rule 1: shorten old tool results to one line.
        if total() > self.budget:
            freed = 0
            for i, m in enumerate(messages):
                if m.tag == "tool_results" and i < len(messages) - 2:
                    first = m.content.splitlines()[0] if m.content else ""
                    before = estimate_tokens(m.content, self.chars_per_token)
                    m.content = first
                    freed += before - estimate_tokens(first, self.chars_per_token)
            if freed:
                trims.append({"rule": "shorten_tool_results", "freed_tokens": freed,
                              "detail": "old tool results reduced to one line"})

        # Rule 2: replace old read file contents with path + sha8.
        if total() > self.budget:
            freed = 0
            for m in messages:
                if m.tag == "file_read" and m.meta.get("sha8"):
                    before = estimate_tokens(m.content, self.chars_per_token)
                    m.content = (f"[{m.meta.get('path','file')} {m.meta['sha8']} -- "
                                 f"read_file it again if you need the contents]")
                    freed += before - estimate_tokens(m.content, self.chars_per_token)
            if freed:
                trims.append({"rule": "replace_file_contents", "freed_tokens": freed,
                              "detail": "read file bodies replaced by path+sha8"})

        # Rule 3: drop the oldest turns, keeping the plan and last check report.
        if total() > self.budget:
            dropped = 0
            i = 0
            while total() > self.budget and i < len(messages) - 2:
                m = messages[i]
                if m.tag in STICKY_KEEP or m.tag == "task":
                    i += 1
                    continue
                before = estimate_tokens(m.content, self.chars_per_token)
                messages.pop(i)
                dropped += before
                # do not advance i: the next message shifts into this slot
            if dropped:
                trims.append({"rule": "drop_oldest_turns", "freed_tokens": dropped,
                              "detail": "oldest droppable turns removed (plan and last check kept)"})

        out_msgs, parts = self._assemble(messages, sticky)
        est_total = sum(estimate_tokens(x["content"], self.chars_per_token) for x in out_msgs)
        overflow = est_total > self.budget

        if self.tracer is not None:
            self.tracer.event("context_build", agent=self.agent, context_id=self.context_id,
                              stage=self.stage, parts=parts, est_tokens_total=est_total,
                              budget=self.budget)
            for t in trims:
                self.tracer.event("context_trim", agent=self.agent, context_id=self.context_id,
                                  stage=self.stage, rule=t["rule"], freed_tokens=t["freed_tokens"],
                                  detail=t["detail"])
            if overflow:
                self.tracer.event("note", agent=self.agent, context_id=self.context_id,
                                  stage=self.stage, message="context_overflow",
                                  est_total=est_total, budget=self.budget)

        return BuiltContext(messages=out_msgs, parts=parts, est_total=est_total,
                            budget=self.budget, trims=trims, overflow=overflow)

    def file_read_meta(self, path: str, sha8: str) -> None:
        """Record the last read file so rule 2 can summarise it if needed."""
        for m in reversed(self.messages):
            if m.tag == "tool_results":
                m.meta.setdefault("reads", []).append({"path": path, "sha8": sha8})
                return
