# Cross-domain capability test (planning + retrieval only)

**There is no planner in the codebase.** Requirement analysis and planning do not exist as executable
stages (see `docs/PIPELINE-FORENSICS.md` §A, stages 2–3): the request is a string constant, the page
shape is hard-coded, and the selection is a constant. So "planning" below is a **controller-authored
requirement taxonomy** (frozen in this document), and only the **retrieval** half is executed by the
system (`registry.mjs retrieve`, deterministic scoring over MySQL).

No website was generated. Raw results: `evidence/cross-domain/{restaurant,community,publishing}.json`.

## 1. Controller-authored requirement taxonomy (frozen for this test)

| domain | required frontend capabilities | required backend capabilities |
|---|---|---|
| restaurant / product showcase | hero + navigation sections, product grid/menu, item detail, CTA, footer, imagery | products/catalogue read API, optional orders |
| community (Reddit-like) | post feed, threaded comments, vote control, community header, composer | posts/comments/votes tables + write API, pagination, users |
| publishing / messaging | article list, editor/draft state, publish flow, message thread or conversation list | articles/drafts CRUD, users/roles, message persistence |

## 2. Retrieval results (actual tool output)

| domain | ranked results (id, score) |
|---|---|
| restaurant | sushi-conveyor 13.34 · dish-orbit-carousel 10.28 · product-detail 9.00 · product-catalogue 7.00 · web-shot-button 2.00 |
| community | **web-shot-button 8.91** · dish-orbit-carousel 0.36 · product-catalogue 0.27 · sushi-conveyor 0.27 · analytics-metrics 0.18 · chat-thread 0.09 |
| publishing | dish-orbit-carousel 0.36 · product-catalogue 0.27 · sushi-conveyor 0.27 · analytics-metrics 0.18 · web-shot-button 0.18 · chat-thread 0.09 |

## 3. Assessment

### Restaurant / product showcase — **served**
- Matches: sushi-conveyor (menu), product-detail (item), product-catalogue (grid), web-shot-button (CTA).
- Missing: hero/navigation/editorial/footer **sections** (the audit's missing layer).
- Composition: navigation section → hero → menu/showcase → detail → footer.

### Community — **not served**
- Ranked first: `web-shot-button` (8.91) — an animated glass CTA. A **false positive**: it is not a
  feed, a post, a comment or a vote control. `chat-thread` (the only conversation-capable component)
  ranks **last** at 0.09.
- Missing: post list, threaded comment tree, vote control, community header, composer.
- Rejected as unsuitable: web-shot-button (CTA, not a feed), sushi-conveyor/product-catalogue (retail,
  not discussion), dish-orbit-carousel (food showcase), analytics-metrics (not a feed).
- Backend missing: `posts`, `comments`, `votes` tables and write routes; pagination; users/roles exist
  only for admin auth.
- Verdict: the correct answer is "capability absent", not "compose from what exists". The current tool
  cannot say that, because it has no minimum score and no "no match" outcome.

### Publishing / messaging — **not served**
- Best score 0.36 (noise). The only conversation primitive (`chat-thread`) is a message thread, not a
  publisher; there is no editor, draft state, article list or publish pipeline.
- Missing frontend: rich-text editor, draft toolbar, article list/detail, conversation list.
- Missing backend: articles/drafts CRUD, media handling, realtime or polling delivery.
- Verdict: capability absent; nothing here should be presented as a publishing system.

## 4. Findings about the capability model

1. **Selection works only inside the registered domain.** `product-*`/`sushi`/`orbit` cover retail and
   food; there is no community or publishing capability at all.
2. **No threshold, no rejection.** Scores 0.09–0.36 (pure token noise) are returned as matches, and a
   CTA can outrank the only relevant primitive. The retrieval contract needs a minimum score plus an
   explicit `{ matched: false, reason }` outcome before it can drive planning safely.
3. **Domain assumptions are implicit.** `web-shot-button` scoring 8.91 for a community request shows
   `suitableFor` text matching ("button" ⇒ "call to action") without a structural capability model.
   The fix is capability typing (e.g. `feed`, `thread`, `editor`, `catalog`, `cta`) rather than
   free-text similarity — the same class of fix as `semantics.ts` at the data layer.
4. **Backend capabilities are not in the registry at all.** The registry indexes frontend blocks only;
   there is no graph of tables/routes, so a planner could not check "posts/comments/votes" even if the
   frontend existed.

These are the honest limits: the system can reason about unfamiliar domains **only up to the
capabilities actually registered**, and today it cannot express "I do not have this".
