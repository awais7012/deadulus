#!/usr/bin/env python3
"""Write ONE self-contained HTML timeline for a run (no CDN, no external assets).

  python tools_cli/trace_to_html.py <run_dir> [out.html]

Collapsible timeline, filters by agent / context / event type, and links to the
call artifacts (request/response). Written into the run dir by default so the
relative artifact links resolve.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from daedalus_agent.trace import read_events, summarize_events  # noqa: E402

_TEMPLATE = """<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<title>trace __RUN_ID__</title>
<style>
 body{font:13px/1.5 -apple-system,BlinkMacSystemFont,Segoe UI,Roboto,monospace;
      margin:0;background:#0f172a;color:#e2e8f0}
 header{padding:12px 16px;background:#1e293b;position:sticky;top:0;z-index:5;
        border-bottom:1px solid #334155}
 h1{font-size:15px;margin:0 0 6px}
 .meta{color:#94a3b8;font-size:12px}
 .controls{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}
 select,input{background:#0f172a;color:#e2e8f0;border:1px solid #334155;border-radius:5px;
              padding:3px 6px;font:inherit}
 .ev{border-bottom:1px solid #1e293b;padding:4px 16px}
 .ev:hover{background:#16233d}
 .row{display:flex;gap:10px;align-items:baseline;cursor:pointer}
 .seq{color:#64748b;min-width:46px}
 .t{color:#64748b;min-width:76px;text-align:right}
 .agent{min-width:86px;font-weight:600}
 .ctx{min-width:88px;color:#38bdf8}
 .stage{min-width:70px;color:#f59e0b}
 .type{min-width:150px}
 .detail{color:#cbd5e1;flex:1}
 .body{margin:6px 0 10px 132px;background:#111c33;border:1px solid #334155;border-radius:6px;
       padding:8px;white-space:pre-wrap;word-break:break-word;font-size:12px}
 a{color:#7dd3fc}
 .pill{border-radius:10px;padding:1px 7px;font-size:11px;background:#334155}
 .bad{background:#7f1d1d}
</style></head>
<body>
<header>
 <h1>Daedalus run <span id="rid"></span></h1>
 <div class="meta" id="meta"></div>
 <div class="controls">
  <select id="f-agent"><option value="">agent: any</option></select>
  <select id="f-ctx"><option value="">context: any</option></select>
  <select id="f-type"><option value="">event: any</option></select>
  <input id="f-text" placeholder="text filter" size="18">
  <label><input type="checkbox" id="f-bad"> only refused / failed</label>
 </div>
</header>
<div id="timeline"></div>
<script>
const EVENTS = __EVENTS__;
const SUMMARY = __SUMMARY__;
const AGENTS=[...new Set(EVENTS.map(e=>e.agent))];
const CTXS=[...new Set(EVENTS.map(e=>e.context_id))];
const TYPES=[...new Set(EVENTS.map(e=>e.type))];
const fill=(sel,vals)=>{for(const v of vals){const o=document.createElement('option');o.value=v;o.textContent=v;sel.appendChild(o);}};
fill(document.getElementById('f-agent'),AGENTS);
fill(document.getElementById('f-ctx'),CTXS);
fill(document.getElementById('f-type'),TYPES);
document.getElementById('rid').textContent=SUMMARY.run_id||'';
document.getElementById('meta').textContent=
  `status=${SUMMARY.status} failure_stage=${SUMMARY.failure_stage} arm=${SUMMARY.arm} `+
  `task=${SUMMARY.task_id} trial=${SUMMARY.trial} mechanics_only=${SUMMARY.mechanics_only} `+
  `events=${SUMMARY.n_events} checks=${SUMMARY.check_rounds} rollbacks=${SUMMARY.rollbacks}`;
function detail(e){
  if(e.type==='model_call_start')return `${e.call_id} ${e.stage} num_predict=${e.num_predict} msgs=${e.n_messages}`;
  if(e.type==='model_call_end')return `${e.call_id} in=${e.prompt_eval_count} out=${e.eval_count} done=${e.done_reason} ${e.total_ms}ms`;
  if(e.type==='tool_call')return `${e.name} ${e.args_summary||''}`;
  if(e.type==='tool_result')return `${e.name} ok=${e.ok} reason=${e.reason_code||''} ${e.output_summary||''}`;
  if(e.type==='guard_refusal')return `${e.tool} ${e.reason_code} ${e.detail||''}`;
  if(e.type==='check_result')return `build=${e.build_ok} gate=${e.gate_ok} errors=${e.n_errors} ${e.duration_ms}ms`;
  if(e.type==='stage_end')return `${e.stage} ${e.status} ${e.duration_ms}ms`;
  if(e.type==='snapshot')return `${e.snapshot_id} ${e.tree_hash.slice(0,10)}`;
  if(e.type==='rollback')return `-> ${e.to_snapshot} sig=${(e.error_signature||'').slice(0,40)}`;
  if(e.type==='handoff')return `${e.from_context}->${e.to_context} ${e.passed}`;
  if(e.type==='parse_result')return `ok=${e.ok} actions=${e.n_actions} errors=${e.n_errors}`;
  if(e.type==='router_decision')return `${e.site_type} ${(e.playbooks||[]).join(',')}`;
  if(e.type==='run_end')return `${e.status} ${e.failure_stage||''}`;
  return '';
}
function artifactLinks(e){
  const a=[];
  if(e.request_file)a.push(`<a href="${e.request_file}">request</a>`);
  if(e.response_file)a.push(`<a href="${e.response_file}">response</a>`);
  return a.length?' ('+a.join(' · ')+')':'';
}
const tl=document.getElementById('timeline');
const rows=EVENTS.map(e=>{
  const div=document.createElement('div');
  div.className='ev';
  const bad=(e.type==='guard_refusal')||(e.type==='tool_result'&&e.ok===false)||
            (e.type==='format_retry')||(e.type==='truncated_turn');
  div.dataset.agent=e.agent;div.dataset.ctx=e.context_id;div.dataset.type=e.type;
  div.dataset.bad=bad?'1':'0';
  const d=detail(e);
  div.innerHTML=`<div class="row"><span class="seq">${e.seq}</span><span class="t">${e.t_ms}ms</span>`+
    `<span class="agent">${e.agent}</span><span class="ctx">${e.context_id}</span>`+
    `<span class="stage">${e.stage||'-'}</span><span class="type">${e.type}</span>`+
    `<span class="detail">${d}${artifactLinks(e)}</span></div>`+
    `<div class="body" style="display:none">${JSON.stringify(e,null,2).replace(/</g,'&lt;')}</div>`;
  div.querySelector('.row').addEventListener('click',()=>{
    const b=div.querySelector('.body'); b.style.display=b.style.display==='none'?'block':'none';
  });
  tl.appendChild(div);
  return div;
});
function apply(){
  const ag=document.getElementById('f-agent').value;
  const cx=document.getElementById('f-ctx').value;
  const ty=document.getElementById('f-type').value;
  const tx=document.getElementById('f-text').value.toLowerCase();
  const onlyBad=document.getElementById('f-bad').checked;
  for(const d of rows){
    let ok=true;
    if(ag&&d.dataset.agent!==ag)ok=false;
    if(cx&&d.dataset.ctx!==cx)ok=false;
    if(ty&&d.dataset.type!==ty)ok=false;
    if(onlyBad&&d.dataset.bad!=='1')ok=false;
    if(tx&&!d.textContent.toLowerCase().includes(tx))ok=false;
    d.style.display=ok?'':'none';
  }
}
for(const id of ['f-agent','f-ctx','f-type','f-text','f-bad'])
  document.getElementById(id).addEventListener('input',apply);
</script>
</body></html>
"""


def build_html(run_dir: Path) -> str:
    events = read_events(run_dir / "trace.jsonl")
    s = summarize_events(events)
    payload = {
        "run_id": events[0].get("run_id") if events else None,
        "arm": s.get("arm", events[0].get("arm") if events else None),
        "task_id": events[0].get("task_id") if events else None,
        "trial": events[0].get("trial") if events else None,
        "status": s["status"], "failure_stage": s["failure_stage"],
        "mechanics_only": s["mechanics_only"], "n_events": s["n_events"],
        "check_rounds": s["check_rounds"], "rollbacks": s["rollbacks"],
    }
    return (_TEMPLATE
            .replace("__RUN_ID__", str(payload["run_id"]))
            .replace("__EVENTS__", json.dumps(events).replace("</", "<\\/"))
            .replace("__SUMMARY__", json.dumps(payload).replace("</", "<\\/")))


def main(argv=None):
    argv = argv or sys.argv[1:]
    if not argv:
        print(__doc__)
        return 2
    run_dir = Path(argv[0])
    out = Path(argv[1]) if len(argv) > 1 else run_dir / "trace.html"
    out.write_text(build_html(run_dir))
    print(f"wrote {out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
