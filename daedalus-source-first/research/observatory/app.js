(() => {
const M = window.MANIFEST;
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const img = (p) => (p ? "/" + p : null);
const sitesOf = (id) => M.sites.filter((s) => s.stageId === id || String(s.stageId).startsWith(id + "-"));
const stageById = (id) => M.stages.find((s) => s.id === id);

function sectionOf(st) {
  const id = st.id;
  if (id.startsWith("AS-K") || id.includes("KB")) return "KNOWLEDGE EXPERIMENTS";
  if (id.startsWith("AS-T") || /^AS-T\+/.test(id)) return "TEMPLATE EXPERIMENTS";
  if (id.startsWith("AS-")) return "EARLY ARCHITECTURES";
  if (st.family === "results-gated" || st.family === "results-sys" || st.family === "results-sys-domain") return "PROMPT BASELINES";
  if (st.family === "gate" || st.family === "d-series") return "D-SERIES";
  if (st.family === "m-series" || st.family === "intake") return "COMPONENT / SOURCE-FIRST";
  if (["corpus", "corpus-site", "cross-domain", "pipeline"].includes(st.family)) return "FULL PAGE EXPERIMENTS";
  return "RESEARCH EVIDENCE";
}
const SECTION_ORDER = ["OVERVIEW", "PROMPT BASELINES", "EARLY ARCHITECTURES", "KNOWLEDGE EXPERIMENTS", "TEMPLATE EXPERIMENTS", "D-SERIES", "COMPONENT / SOURCE-FIRST", "FULL PAGE EXPERIMENTS", "RESEARCH EVIDENCE"];
const STATUS_TONE = (s = "") => /fail|negative/i.test(s) ? "bad" : /verified|pass|functional/i.test(s) ? "good" : /indexed|historical/i.test(s) ? "" : "warn";

function attribution(st) {
  const a = st.attribution || {};
  const rows = [
    ["User-supplied source/design", a.user], ["External open-source", a.external],
    ["Codex/Command Code adaptation", a.codex], ["Qwen-generated new source", /generated/i.test(a.qwen || "") ? a.qwen : null],
    ["Qwen-modified existing source", /replacement|modif|text/i.test(a.qwen || "") ? a.qwen : null],
    ["Deterministic assembly", a.deterministic],
  ].filter(([, v]) => v && v !== "—");
  return `<div class="chips">${rows.map(([k, v]) => `<span class="chip attr">${esc(k)}: ${esc(v)}</span>`).join("")}</div>`;
}
function siteCard(site) {
  const sh = (site.screenshots || [])[0];
  const pv = site.preview || {};
  const open = pv.status === "served" ? `<a class="btn primary" href="${esc(pv.url)}" target="_blank" rel="noopener noreferrer">Open Website ↗</a>` : `<span class="btn off" title="${esc(pv.reason || "unavailable")}">Preview unavailable</span>`;
  const shot = sh ? `<a class="btn" href="${esc(img(sh))}" target="_blank" rel="noopener noreferrer">View Screenshot</a>` : `<span class="btn off">No screenshot preserved</span>`;
  return `<article class="card">
    <h3>${esc(site.title)}</h3>
    <div class="chips">
      <span class="chip">${esc(site.model || "model n/a")}</span>
      <span class="chip">${esc(site.attempt || "—")}</span>
      <span class="chip ${pv.status === "served" ? "good" : "bad"}">${pv.status === "served" ? "preview live" : "preview unavailable"}</span>
      <span class="chip">${esc(site.confidence || "")}</span>
    </div>
    <div class="kv small"><b>Task</b><span>${esc(site.task || "—")}</span><b>Project</b><span><code>${esc(site.projectPath)}</code></span></div>
    <div class="shots">${sh ? `<figure><a href="${esc(img(sh))}" target="_blank"><img loading="lazy" src="${esc(img(sh))}" alt="${esc(site.title)} screenshot"></a><figcaption>${esc(sh.split("/").pop())}</figcaption></figure>` : `<figure><div class="btn off" style="height:120px;justify-content:center">no screenshot</div></figure>`}</div>
    <div class="actions">${open}${shot}<a class="btn" href="#/stage/${esc(site.stageId)}">Experiment page</a>${site.trace ? `<a class="btn" href="/${esc(site.trace)}" target="_blank" rel="noopener noreferrer">Model trace</a>` : `<span class="btn off">No trace preserved</span>`}</div>
    <p class="mut small" style="margin:8px 0 0">${esc(site.provenance || "")}</p>
  </article>`;
}
function flow(st) {
  const fam = st.family;
  const nodes = [
    ["User Request", true], ["Planner / Manager", /pipeline|m-series|agent-system|corpus-site|cross-domain/.test(fam)],
    ["Retrieval", /pipeline|corpus|cross-domain|m-series/.test(fam)], ["Component Selection", /pipeline|m-series|intake/.test(fam)],
    ["Coder", /agent-system|m-series|corpus-site|pipeline/.test(fam)], ["Builder", /agent-system|m-series|corpus-site|pipeline/.test(fam)],
    ["Tester", /agent-system|m-series|corpus-site|pipeline/.test(fam)], ["Debugger", /agent-system/.test(fam)],
    ["Final Result", true],
  ];
  return `<div class="flow">${nodes.map(([n, ok], i) => `${i ? '<span class="arw">→</span>' : ""}<span class="node ${ok ? "" : "absent"}" title="${ok ? "present" : "absent in this experiment"}">${n}${ok ? "" : " (absent)"}</span>`).join("")}</div>`;
}
function stagePage(id) {
  const st = stageById(id);
  if (!st) return `<p>Unknown stage.</p>`;
  const ss = sitesOf(id);
  const shots = st.screenshots || [];
  return `<h2 class="page">${esc(st.title)}</h2>
  <p class="sub">${esc(st.objective)}</p>
  <div class="chips">
    <span class="chip">${esc(st.family)}</span>
    <span class="chip ${STATUS_TONE(st.status)}">${esc(st.status)}</span>
    ${st.model ? `<span class="chip">${esc(st.model)}</span>` : ""}
    ${st.trials ? `<span class="chip">${st.trials} trial dirs</span>` : ""}
    ${st.with_builds != null ? `<span class="chip">${st.with_builds} with builds</span>` : ""}
    <span class="chip">HEAD ${esc(M.meta.head)}</span>
  </div>
  <div class="card" style="margin-top:12px"><h3>What changed</h3><p class="small">${esc(st.objective)}</p>${attribution(st)}</div>
  <div class="card" style="margin-top:12px"><h3>Measured results</h3>
    <p class="mut small">No machine-readable metric table was recovered for this stage in the scan; the brief's historical figures are not restated here as verified numbers.</p>
    ${st.trials != null ? `<table class="metrics"><tr><th>Trials / dirs</th><th>With builds</th><th>Sites recovered</th></tr><tr><td>${st.trials}</td><td>${st.with_builds ?? "—"}</td><td>${ss.length}</td></tr></table>` : ""}
  </div>
  <div class="card" style="margin-top:12px"><h3>Execution path</h3>${flow(st)}<p class="mut small">Stages marked “absent” were not implemented in this experiment; they are not implied.</p></div>
  <div class="card" style="margin-top:12px"><h3>Evidence</h3><div class="chips">${(st.evidence || []).map((e) => `<span class="chip">${esc(e)}</span>`).join("")}</div></div>
  ${shots.length ? `<div class="card" style="margin-top:12px"><h3>Recorded screenshots</h3><div class="shots">${shots.map((p) => `<figure><a href="${esc(img(p))}" target="_blank"><img loading="lazy" src="${esc(img(p))}" alt=""></a><figcaption>${esc(p.split("/").pop())}</figcaption></figure>`).join("")}</div></div>` : ""}
  <h3 style="margin:18px 0 8px">Generated websites (${ss.length})</h3>
  <div class="cols">${ss.length ? ss.map(siteCard).join("") : `<div class="card"><p class="mut">No generated website for this stage. ${st.status.includes("fail") ? "The experiment stopped before a site was produced; its evidence is preserved above." : ""}</p></div>`}</div>`;
}
function overview() {
  const bySec = {}; M.stages.forEach((s) => (bySec[sectionOf(s)] = (bySec[sectionOf(s)] || 0) + 1));
  return `<h2 class="page">Research Overview</h2><p class="sub">${esc(M.meta.title)} · branch <code>${esc(M.meta.branch)}</code> · HEAD <code>${esc(M.meta.head)}</code></p>
  <div class="cols">
    <div class="card"><h3>${M.stages.length} experiment stages</h3><p class="mut small">${SECTION_ORDER.slice(1).map((k) => `${esc(k)}: ${bySec[k] || 0}`).join(" · ")}</p></div>
    <div class="card"><h3>${M.sites.length} recovered websites</h3><p class="mut small">${M.coverage.previewsVerified} previews served from preserved builds · ${M.coverage.unavailable} unavailable</p></div>
    <div class="card"><h3>${M.coverage.screenshotsFound} screenshots</h3><p class="mut small">Indexed from evidence directories; originals are never modified.</p></div>
    <div class="card"><h3>Corpus</h3><p class="mut small">${M.meta.corpus.repos} public repos · ${M.meta.corpus.files.toLocaleString()} indexed file records · ${M.meta.corpus.groups} multi-file groups · ${M.meta.corpus.frozenPrimitives} frozen primitives</p></div>
  </div>
  <div class="note">Indexing is not verification. Only components with a promoted release and browser evidence are marked verified; retrieval candidates are source-evidenced only.</div>
  <div class="card" style="margin-top:12px"><h3>Quick links</h3><div class="actions">
    <a class="btn primary" href="#/sites">Website gallery</a><a class="btn" href="#/timeline">Timeline</a>
    <a class="btn" href="#/compare">Compare experiments</a><a class="btn" href="#/coverage">Coverage</a><a class="btn" href="#/present">Supervisor mode</a>
  </div></div>`;
}
function timeline() {
  const order = M.stages.slice().sort((a, b) => SECTION_ORDER.indexOf(sectionOf(a)) - SECTION_ORDER.indexOf(sectionOf(b)));
  return `<h2 class="page">Timeline</h2><p class="sub">Grouped in research order. Dates are omitted where no dated record was recovered.</p><div class="timeline">${order.map((s) => `<div class="ev"><b><a href="#/stage/${esc(s.id)}">${esc(s.title)}</a> <span class="badge ${STATUS_TONE(s.status)}">${esc(s.status)}</span></b><span class="mut small">${esc(sectionOf(s))} · ${esc(s.objective)}</span></div>`).join("")}</div>`;
}
let SITE_FILTER = { q: "", sec: "", status: "", prov: "", only: "" };
function sitesPage() {
  const opts = SECTION_ORDER.slice(1).map((k) => `<option value="${esc(k)}">${esc(k)}</option>`).join("");
  return `<h2 class="page">All Generated Websites (${M.sites.length})</h2>
  <div class="filters">
    <input id="q" type="search" placeholder="Search websites, tasks, models…" value="${esc(SITE_FILTER.q)}">
    <select id="f-sec"><option value="">All sections</option>${opts}</select>
    <select id="f-status"><option value="">Any preview</option><option value="live">Preview live</option><option value="down">Preview unavailable</option></select>
    <select id="f-only"><option value="">All outputs</option><option value="site">Full websites</option><option value="component">Components</option></select>
  </div>
  <div id="site-grid" class="cols"></div>`;
}
function renderSites() {
  const q = SITE_FILTER.q.toLowerCase();
  const rows = M.sites.filter((s) => {
    const st = stageById(s.stageId) || {};
    const sec = sectionOf(st);
    if (SITE_FILTER.sec && sec !== SITE_FILTER.sec) return false;
    if (SITE_FILTER.status === "live" && (s.preview || {}).status !== "served") return false;
    if (SITE_FILTER.status === "down" && (s.preview || {}).status === "served") return false;
    if (SITE_FILTER.only === "component" && !/component|intake/i.test(st.family || "")) return false;
    if (SITE_FILTER.only === "site" && /intake|component/i.test(st.family || "")) return false;
    return !q || `${s.title} ${s.task} ${s.model} ${s.projectPath}`.toLowerCase().includes(q);
  });
  const grid = $("#site-grid"); if (!grid) return;
  grid.innerHTML = rows.length ? rows.map(siteCard).join("") : `<div class="card"><p class="mut">No outputs match these filters.</p></div>`;
}
function comparePage() {
  const opts = M.stages.map((s) => `<option value="${esc(s.id)}">${esc(s.title)}</option>`).join("");
  return `<h2 class="page">Compare experiments</h2>
  <div class="filters"><select id="cmp-a">${opts}</select><select id="cmp-b">${opts}</select></div>
  <div id="cmp-out"></div>`;
}
function renderCompare() {
  const a = stageById($("#cmp-a").value); const b = stageById($("#cmp-b").value);
  const sa = (a.screenshots || [])[0]; const sb = (b.screenshots || [])[0];
  const samePanel = a.family === b.family;
  $("#cmp-out").innerHTML = `<div class="two">
    ${[a, b].map((st, i) => `<div class="card"><h3>${esc(st.title)}</h3><div class="chips"><span class="chip">${esc(sectionOf(st))}</span><span class="chip ${STATUS_TONE(st.status)}">${esc(st.status)}</span>${st.model ? `<span class="chip">${esc(st.model)}</span>` : ""}</div>
      ${(st.screenshots || [])[0] ? `<div class="shots"><figure><a href="${esc(img((st.screenshots || [])[0]))}" target="_blank"><img src="${esc(img((st.screenshots || [])[0]))}" alt=""></a></figure></div>` : `<p class="mut small">No screenshot preserved.</p>`}
      <p class="small">${esc(st.objective)}</p>${attribution(st)}</div>`).join("")}
    </div>
    <div class="${samePanel ? "note" : "warnbox"}">${samePanel ? "Same benchmark family: the two stages share a harness, so their metrics may be comparable — check trial counts before claiming an improvement." : "Different benchmark families/harnesses: metrics are not directly comparable. Any difference below is descriptive, not a controlled effect."}</div>`;
}
function coveragePage() {
  const c = M.coverage;
  const missing = M.stages.filter((s) => !sitesOf(s.id).length);
  return `<h2 class="page">Coverage &amp; missing evidence</h2>
  <div class="cols">
    <div class="card"><h3>${c.stagesFound}</h3><p class="mut small">experiment stages recovered</p></div>
    <div class="card"><h3>${c.sitesFound}</h3><p class="mut small">generated websites / outputs indexed</p></div>
    <div class="card"><h3>${c.previewsVerified}</h3><p class="mut small">previews served from preserved builds</p></div>
    <div class="card"><h3>${c.unavailable}</h3><p class="mut small">unavailable previews</p></div>
  </div>
  <div class="card" style="margin-top:12px"><h3>Notes</h3><ul class="small mut">${c.notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul></div>
  <div class="card" style="margin-top:12px"><h3>Stages with no generated website (${missing.length})</h3><p class="small mut">${missing.map((s) => esc(s.title)).join(" · ")}</p></div>
  <div class="card" style="margin-top:12px"><h3>Reference implementations (not Daedalus output)</h3>${M.reference.map((r) => `<p class="small"><b>${esc(r.title)}</b><br><span class="mut">${esc(r.note)}</span><br><code>${esc(r.path)}</code></p>`).join("")}</div>`;
}
function present() {
  const pick = ["results-sys", "results-sys-domain", "AS-A1", "AS-A2", "AS-K1", "AS-K2", "AS-T", "GATE-d1e", "D4", "M1", "M2", "INT-intake-v7-glassy-live", "INT-intake-sneaker-1.1.0-fixture", "TAILARK", "ASTRA", "EMBER"];
  const list = pick.map(stageById).filter(Boolean);
  return `<h2 class="page">Supervisor mode</h2><p class="sub">A guided walk through the research. Use the sidebar to jump to any stage.</p>` +
    list.map((st, i) => `<div class="slide"><p class="q">${i + 1} / ${list.length}</p><h2>${esc(st.title)}</h2>
      <div class="qa"><b>What was the problem?</b><span>${esc(st.objective)}</span>
      <b>What did we change?</b><span>${esc(st.family)} intervention with its own harness.</span>
      <b>What did Qwen actually do?</b><span>${esc((st.attribution || {}).qwen || "nothing in this stage")}</span>
      <b>What was reused?</b><span>${esc((st.attribution || {}).external || "—")}</span>
      <b>Status</b><span>${esc(st.status)}</span></div>
      ${(st.screenshots || [])[0] ? `<div class="shots"><figure><img loading="lazy" src="${esc(img((st.screenshots || [])[0]))}" alt=""></figure></div>` : ""}
      <div class="actions"><a class="btn" href="#/stage/${esc(st.id)}">Open experiment page</a>${(sitesOf(st.id)[0] || {}).preview ? `<a class="btn primary" href="${esc(sitesOf(st.id)[0].preview.url)}" target="_blank" rel="noopener noreferrer">Open website ↗</a>` : ""}</div></div>`).join("");
}
function shell(route) {
  const navItems = [
    ["OVERVIEW", [["#/", "Research overview"], ["#/timeline", "Timeline"], ["#/compare", "Experiment comparisons"]]],
    ...SECTION_ORDER.slice(1).map((sec) => [sec, M.stages.filter((s) => sectionOf(s) === sec).map((s) => [`#/stage/${s.id}`, s.title])]),
    ["EVIDENCE", [["#/sites", "All generated websites"], ["#/coverage", "Coverage & gaps"], ["#/present", "Supervisor mode"]]],
  ];
  const nav = navItems.filter(([, items]) => items.length).map(([sec, items]) => `<div class="sec"><b>${esc(sec)}</b>${items.map(([h, t]) => `<a href="${h}" class="${route === h.slice(1) || (route.startsWith("stage/") && h.endsWith(route.split("/")[1]) && h.startsWith("#/stage/")) ? "on" : ""}">${esc(t)}</a>`).join("")}</div>`).join("");
  return `<div class="layout"><aside id="side"><div class="brand"><span class="dot"></span><div><h1>Daedalus</h1><small>Research Observatory</small></div></div>
  <div class="side-meta">branch <code>${esc(M.meta.branch)}</code><br>HEAD <code>${esc(M.meta.head)}</code><br>${M.stages.length} stages · ${M.sites.length} outputs</div>
  <nav>${nav}</nav></aside>
  <main><button class="toggle" id="nav-toggle">☰ Sections</button><div id="view"></div></main></div>`;
}
function route() {
  const h = location.hash.replace(/^#\/?/, "") || "";
  const [head, arg] = h.split("/");
  let view;
  if (head === "" || head === "overview") view = overview();
  else if (head === "timeline") view = timeline();
  else if (head === "stage") view = stagePage(arg);
  else if (head === "sites") view = sitesPage();
  else if (head === "compare") view = comparePage();
  else if (head === "coverage") view = coveragePage();
  else if (head === "present") view = present();
  else view = overview();
  $("#app").innerHTML = shell(h);
  $("#view").innerHTML = view;
  $("#nav-toggle")?.addEventListener("click", () => $("#side").classList.toggle("open"));
  if (head === "sites") { renderSites(); ["#q", "#f-sec", "#f-status", "#f-only"].forEach((sel) => $(sel)?.addEventListener("input", (e) => { const k = { "#q": "q", "#f-sec": "sec", "#f-status": "status", "#f-only": "only" }[sel]; SITE_FILTER[k] = e.target.value; renderSites(); })); }
  if (head === "compare") { const ids = M.stages.map((s) => s.id); $("#cmp-a").value = ids[Math.max(0, ids.indexOf("AS-A1"))] || ids[0]; $("#cmp-b").value = ids[Math.max(0, ids.indexOf("AS-A2"))] || ids[1] || ids[0]; renderCompare(); ["#cmp-a", "#cmp-b"].forEach((s) => $(s).addEventListener("change", renderCompare)); }
  window.scrollTo(0, 0);
}
document.addEventListener("error", (e) => { if (e.target && e.target.tagName === "IMG") e.target.closest("figure")?.style.setProperty("display","none"); }, true);
window.addEventListener("hashchange", route); route();
})();
