# Knowledge base — sample for review

Twelve entries, in full, for the advisor to review before any experiment uses them. The categories are
the two the plan prioritises first: **component usage** (the rules the template arm depends on) and
**React architecture**.

## What to check (and what to challenge)

1. **Is the claim right?** Each entry states one rule. If any statement is wrong or overstated, it should
   be corrected before a run — a wrong rule is worse than a missing one.
2. **Is the provenance honest?** `measured` = this project's own recorded runs (the evidence names the
   counts and the artefact); `verified` = canonical public documentation (the URL is listed, and it was
   used only for the claim it makes); `convention` = accepted practice, labelled as no stronger than that.
3. **Is it actionable?** The implementation steps should be followed by a junior developer without
   further explanation, and the verification steps should be checkable — ideally by a command this
   project already runs.
4. **Are the examples a contrast?** Each pair shows a wrong and a right version of the same idea. Flag
   any pair where the "right" version is not actually better, or where the code is not valid JSX/CSS.
5. **Would this rule help a 7B model?** A rule that requires judgement ("make it beautiful") is wasted
   context; a rule that names an artefact and a check ("one source array; the count is derived") is not.

The full corpus is 59 entries in `daedalus-knowledge/entries/*.jsonl`, validated by
`daedalus-knowledge/validate.py` (structure, taxonomy, provenance, duplicates). Nothing in this sample
has been reworded for presentation: it is generated from the entries the experiment would use.

---

# Category: component_usage  (6 entries)

## PB-CMP-001 — Import and compose the library; never rewrite it

`component_usage` / `ownership_zones` · **MEASURED** · severity `blocking` · framework `react` · applies to all

**Principle.** Use the provided components by importing them, and put anything new you need in the application's own folder rather than editing the library.

**Why.** The library is shared and hash-verified: a run that edits it invalidates itself, and any later change to the library would silently overwrite the edit. The measured evidence is direct - the kit arm produced 9 write attempts against library-owned files (each restored byte-for-byte), and the harness counts those tamper events.

**When it applies**
- You need a button, card, input, table, modal, badge or layout block
- A component's styling does not fit
- A prop you want does not exist
- You are tempted to copy a component file to tweak it

**Implementation**
1. Import from the library entry point and compose: import { Button, Card, Grid } from the component library.
2. If a layout is missing, build it in the application's own components folder from the primitives you already have.
3. If a prop is genuinely missing, do not add it - express the need in the app's own component instead.
4. Never write, move or delete a library file.

**Anti-patterns**
- Creating a second Button.jsx inside the app and importing it as if it were the library's
- Copy-pasting a component body to change one class name
- Editing the shared stylesheet to restyle a shared component
- Adding an undocumented prop and assuming it works

**Example — Compose in the app zone** (jsx)

```jsx
// src/MyButton.jsx - a copy of the library Button with one colour changed
```

```jsx
// src/components/generated/CheckoutBar.jsx
import { Button, Card, Stack } from '@/components/ui'
export default function CheckoutBar({ total, onPay }) {
  return <Card><Stack gap={3}><Button block onClick={onPay}>Pay {total}</Button></Stack></Card>
}
```

**Verification**
- No file under the library path is created, modified or deleted by the run.
- The harness's tamper counter stays at zero.
- App-specific components live in the app's own folder.

**Error signatures this repairs**
- `protected file modified`
- `kit tamper`

**Evidence.** Stage 16: 9 kit_tamper events across 21 T runs, where the answer wrote a library-owned file and the harness restored it byte-for-byte; the protection verifier in this project fails any modified protected file.

**Retrieval keywords.** component, library, protected, import, compose, tamper, copy, rewrite, shield

**Related.** PB-CMP-003, PB-CMP-005

---

## PB-CMP-002 — Use the documented props and variants, and nothing else

`component_usage` / `props_variants` · **MEASURED** · severity `medium` · framework `react` · applies to all

**Principle.** Style and vary a component through its documented props (variant, size, tone); an undocumented prop is ignored.

**Why.** The manifest is generated from the component source, so the documented props are exactly the ones the code reads. Passing an invented prop is worse than an error: it silently does nothing, and the page looks broken for a reason that is invisible in the code.

**When it applies**
- Choosing a button appearance or size
- Picking a badge tone for a status
- Laying out a grid or stack
- Any time you are unsure whether a prop exists

**Implementation**
1. Pick the variant that matches intent: primary for the one main action, secondary/outline/ghost for the rest.
2. Use size only to change scale, not to fix a layout - a wrapped row is a layout problem.
3. For status colour use the semantic tone (success/warning/destructive), not a hex value.
4. If the exact look you want is absent, compose a wrapper rather than passing an unknown prop.

**Anti-patterns**
- variant="outilne" (a typo silently falls back to the default)
- passing color="#ff0000" to a component that reads a variant
- Adding className to override a component's internal colour
- Using size="sm" to make something fit on a phone

**Example — Intent maps to a documented variant** (jsx)

```jsx
<Button variant="blue-lg" colour="#2563eb">Save</Button>
```

```jsx
<Button variant="primary" size="lg">Save</Button>
<Badge variant="success">Paid</Badge>
```

**Verification**
- Every prop passed to a library component appears in the manifest for that component.
- An unknown variant renders the default style rather than an unstyled element.
- No inline colour or pixel size is passed to a library component.

**Evidence.** The manifest is parsed from the component source by tools/generate_manifest.py, so it cannot document a prop the code does not read; the component tests assert that an unknown variant falls back to the default rather than rendering unstyled.

**Retrieval keywords.** props, variant, size, documented, manifest, button, badge, unknown prop, api

**Related.** PB-CMP-001, PB-CMP-004

---

## PB-CMP-003 — Put your own components in the application's folder

`component_usage` / `ownership_zones` · **MEASURED** · severity `medium` · framework `react` · applies to all

**Principle.** Anything specific to this site - a checkout bar, a quiz card, a booking calendar - belongs in the app's own components folder, built from the library primitives.

**Why.** This keeps the boundary honest: the library stays generic and shared, and the app stays free to change without touching anything that other pages depend on. It is also what makes a later library upgrade safe.

**When it applies**
- A component that only this site needs
- A composition of three or more library components
- A one-off visual treatment
- Anything you are tempted to add to the library

**Implementation**
1. Create one file per component in the app's own folder, named after the component.
2. Import library primitives; keep the site-specific logic and copy here.
3. Keep it presentational: pass data in, raise events out.
4. If a pattern repeats across two or three sites, that is the signal to promote it to the library deliberately - not to edit the library mid-run.

**Anti-patterns**
- Adding a site-specific component to the shared library
- Putting page data inside a reusable component
- A component that fetches or writes storage while also rendering
- Naming a file Component1.jsx

**Example — App component built from primitives** (jsx)

```jsx
// library/ui/QuizCard.jsx  (site-specific, added to the shared library)
```

```jsx
// src/components/generated/QuizCard.jsx
import { Card, Button, Stack, Badge } from '@/components/ui'
```

**Verification**
- Site-specific components live outside the library path.
- The library's protected hashes are unchanged after the run.
- App components receive data through props.

**Evidence.** The starter defines three zones (protected / controlled / model-owned) and verify_protection.py enforces the direction of imports; Stage 16's tamper events are the measured failure this prevents.

**Retrieval keywords.** component, generated, app folder, ownership, zone, compose, custom, primitive

**Related.** PB-CMP-001, PB-REACT-001

---

## PB-CMP-004 — Style with design tokens so every theme keeps working

`component_usage` / `styling_tokens` · **MEASURED** · severity `high` · framework `css` · applies to all

**Principle.** Use the token variables for colour, spacing, radius and shadow; never hard-code a colour or a pixel value in a component.

**Why.** Themes are token overrides. A hard-coded colour therefore breaks every theme except the one it was written against - and dark mode instantly shows it. Tokens also keep spacing consistent across components, which is most of what makes a generated page look deliberate rather than assembled.

**When it applies**
- Any custom CSS you write
- Inline styles for spacing or colour
- A new component in the app folder
- Adjusting a layout to fit a phone

**Implementation**
1. Use var(--space-N) for spacing, var(--radius) for corners, var(--text)/var(--surface)/var(--border) for colour.
2. For a semantic state use the tone tokens (success, warning, destructive) rather than a literal hue.
3. Keep custom CSS in the app's own stylesheet, not in the library's.
4. If a token is missing, reuse the closest existing one - do not introduce a new palette.

**Anti-patterns**
- background: #fff in a component that should follow the theme
- padding: 13px instead of a spacing step
- A second accent colour invented for one badge
- Dark text on a dark surface because the colour was literal

**Example — Tokens survive theming** (css)

```css
.quiz-card { background: #ffffff; padding: 13px; border-radius: 6px; color: #111; }
```

```css
.quiz-card { background: var(--surface); padding: var(--space-5);
  border-radius: var(--radius); color: var(--text); }
```

**Verification**
- Switch the theme and confirm every surface, border and text colour follows.
- grep the app's stylesheet for hex colours: only token definitions should contain them.
- Dark mode is legible with no muddy contrast.

**Evidence.** The starter's three theme presets are token overrides only, and its own CSS contains no component-level literals; the demo checker renders every demo under its intended preset at three viewports.

**Retrieval keywords.** token, theme, colour, css variable, spacing, dark mode, style, hard-code

**Related.** PB-UI-003, PB-CMP-002

---

## PB-CMP-005 — Use a handful of components well, not all of them

`component_usage` / `selective_exposure` · **MEASURED** · severity `high` · framework `react` · applies to all

**Principle.** Build the page from the few primitives the task actually needs; do not try to demonstrate the whole library.

**Why.** This is the central measured lesson of the template work. Showing a model a large library and a worked example produced 60% verbatim copying, a good score on familiar genres and a collapse on an unseen one (0.2667) - the model leaned on the example instead of composing. Narrow, task-relevant exposure is the correction: fewer components, no worked example, and the usage sheet kept small.

**When it applies**
- Starting any page or feature
- Choosing between two similar components
- Tempted to add an accordion, a chart and a modal to a simple page
- Deciding how much of the library to show

**Implementation**
1. Pick the components the layout needs and stop: a page usually needs a container, a section, a grid, a card and one or two controls.
2. Prefer one component used consistently to five components used once.
3. If a component is not in the selected set, compose what you need from the ones that are.
4. Do not add a component to satisfy a requirement the task did not state.

**Anti-patterns**
- Adding a chart, an accordion and a carousel to a landing page with no such requirement
- Using four different card-like components on one page
- Importing thirty components when eight are used
- Copying a provided example wholesale instead of adapting it

**Example — Few components, consistently used** (jsx)

```jsx
import { ChartContainer, Accordion, DataTable, Tabs, Modal, Tooltip, ProductGallery, StatCard, Progress, Avatar } from '@/components/ui'
```

```jsx
import { Container, Section, Grid, Card, Button, Badge } from '@/components/ui'
// six primitives, used consistently, for a landing page
```

**Verification**
- Every imported component is used at least once.
- The page has no component that the task did not ask for.
- The rendered result uses one consistent visual language rather than a sampler.

**Evidence.** Stage 16: T (kit + one worked example) scored 0.7167 with 0.60 example similarity and 0.2667 on the held-out genre, while its ablation without an example scored 0.1232 - the example did the work and generalised badly. This entry and D2_TEMPLATE_LITE's 15-component cap are the correction.

**Retrieval keywords.** component, selection, few, exposure, example, reuse, consistency, library size

**Related.** PB-CMP-001, PB-CMP-006, PB-UI-001

---

## PB-CMP-006 — Reuse the shared hooks instead of re-implementing state logic

`component_usage` / `composition` · **VERIFIED (cited)** · severity `medium` · framework `react` · applies to all, ecommerce, dashboard, tasks

**Principle.** For carts, collections, filters, async work and disclosure state, use the provided hooks rather than writing that logic again.

**Why.** Re-implementing a cart or a filter loop is where the measured state bugs come from: a second counter that drifts, a mutation React cannot see, a promise with no error path. The shared hooks are small, already defensive, and are covered by unit tests.

**When it applies**
- A cart, list or filter in the app
- Any async work with loading and error states
- Toggling a modal, drawer or menu
- Reading a media query or persisting a preference

**Implementation**
1. Import the hook and use the value and actions it returns; keep the returned state in your component.
2. Do not copy a hook's body into the component - that loses its tests and its guards.
3. If a hook is close but not exact, wrap it in the app folder rather than editing it.
4. Keep async work inside the hook that owns the error state so failures become visible.

**Anti-patterns**
- Re-implementing add/remove/quantity inline for the third time
- An async call with no error state
- Duplicating the media-query listener in two components
- Editing a shared hook to add one site-specific field

**Example — Use the provided hook** (jsx)

```jsx
function Cart() {
  const [lines, setLines] = useState([])
  function add(p) { /* ...20 lines of bespoke logic... */ }
```

```jsx
import { useCart } from '@/components/shared/hooks.jsx'

function Cart() {
  const { lines, add, remove, setQuantity, count, subtotal } = useCart()
```

**Verification**
- Cart and collection behaviour matches the library's tested implementation.
- Async failures surface as visible state rather than unhandled rejections.
- No shared hook file is modified.

**Evidence.** The starter's shared hooks are unit-tested (11 passing tests for the pure helpers) and its component behaviour is asserted in a real browser; the measured cost of re-implementing is the 21 cart-related check failures in the error catalog.

**Sources**
- https://react.dev/learn

**Retrieval keywords.** hook, reuse, usecart, usecollection, useasync, state logic, duplicate, shared

**Related.** PB-CMP-005, PB-APP-005

---

# Category: react_architecture  (6 entries)

## PB-REACT-001 — Compose small components instead of configuring one large one

`react_architecture` / `composition` · **VERIFIED (cited)** · severity `medium` · framework `react` · applies to all

**Principle.** Build a screen from a handful of small components with narrow props, rather than one component with many flags.

**Why.** Every added boolean makes the component's states multiply, and a model that writes one large component tends to get its internal state tangled. Composition keeps each piece readable and testable, and it is what makes the protected library useful: you assemble pages from Card, Grid, Button rather than re-implementing them.

**When it applies**
- A component is growing past a screenful of props
- You are adding a boolean that changes layout
- The same markup block appears twice with different data
- A section has a header, a body and a list

**Implementation**
1. Split by responsibility, not by size: a card is one component, a grid of cards is another.
2. Pass data as props and keep behavior in the parent that owns the data.
3. Prefer composition (children, or a render prop for one slot) over a boolean that swaps layout.
4. If a prop exists only to change what is rendered, it is probably a second component.

**Anti-patterns**
- <ProductCard compact borderless showBadge badgeText onBadgeClick /> where each flag rewrites the internals
- A 300-line component with five useState calls that all describe the same thing
- Copy-pasting a markup block instead of extracting it
- A single App.jsx that contains every section of the site

**Example — Two components beat four flags** (jsx)

```jsx
<Card variant="list" dense showHeader headerTitle="Recent" headerActions={<Button/>} scrollable />
```

```jsx
<Card title="Recent" actions={<Button />}>
  <Stack gap={3}>{items.map(i => <Row key={i.id} item={i} />)}</Stack>
</Card>
```

**Verification**
- Count the boolean props on each component: more than two suggests a split.
- Each component's props describe data, not presentation modes.
- The page reads as a list of sections, each one importable on its own.

**Evidence.** React documentation on composition and thinking in React; the measured A2 diagnosis records that multi-file coordination, not component size, was the failure - so the guidance here is to split by responsibility and keep it shallow.

**Sources**
- https://react.dev/learn

**Retrieval keywords.** component, composition, props, split, boolean, small components, children, reuse

**Related.** PB-REACT-008, PB-DBG-011

---

## PB-REACT-002 — Put state as close to where it is used as possible

`react_architecture` / `state_ownership` · **VERIFIED (cited)** · severity `high` · framework `react` · applies to all

**Principle.** Own each piece of state in the lowest component that needs it, and lift it only when two components must agree.

**Why.** State held too high re-renders unrelated parts of the page and forces every update through a long prop chain; state held too low duplicates. The rule that works is: one owner, chosen by who needs to read or write it.

**When it applies**
- Two sibling components must reflect the same value (cart count, selected tab)
- A modal's open state
- A search box's text
- Anything currently passed through three or more components

**Implementation**
1. For a form field used by one component, keep the value in that component.
2. For a value two siblings share, own it in their nearest common parent and pass it down with a setter.
3. For a value many distant components read, use one small context or a shared hook - not a global store.
4. Never keep two copies of the same truth in two components and try to keep them in step.

**Anti-patterns**
- A cart array in App, a count in the header and a total in the footer, each updated separately
- Lifting every input's value to the page root
- Passing a setter through four intermediate components
- Storing the same list in two components that render it twice

**Example — Lift only as far as the shared reader** (jsx)

```jsx
// App owns the query, every child re-renders on each keystroke
function App() { const [q, setQ] = useState(''); return <Layout q={q} setQ={setQ} /> }
```

```jsx
function Catalogue({ products }) {
  const [q, setQ] = useState('')            // owned where it is used
  const visible = products.filter(p => matchesQuery(p, q))
  return <><SearchInput value={q} onChange={e => setQ(e.target.value)} /><ProductGrid products={visible} /></>
}
```

**Verification**
- Trace each state value to one declaration and confirm nothing else stores it.
- Type in the search box: only the catalogue subtree re-renders.
- No setter is passed more than two levels deep.

**Evidence.** React documentation on state placement ("state is isolated to the component instance that owns it").

**Sources**
- https://react.dev/learn

**Retrieval keywords.** state, ownership, lift, prop drilling, rerender, usestate, context, parent

**Related.** PB-REACT-003, PB-APP-001

---

## PB-REACT-003 — Derive what you can compute; store only what you cannot

`react_architecture` / `data_flow` · **VERIFIED (cited)** · severity `high` · framework `react` · applies to all

**Principle.** If a value can be computed from state you already hold, compute it during render instead of storing it.

**Why.** A stored duplicate is a bug waiting for a code path that forgets to update it: a cart total that disagrees with its lines, a filtered count that ignores the newest item, a 'done' counter that drifts. Computing during render is always consistent because there is only one source.

**When it applies**
- Totals, counts, averages, percentages
- Filtered, sorted or paged views of a list
- 'Has this been answered', 'is anything selected'
- Anything you would otherwise update in an effect

**Implementation**
1. Declare the derived value as a plain const in the component body, computed from state and props.
2. Wrap a genuinely expensive computation in useMemo, keyed on exactly its inputs.
3. Never mirror a prop into state; read the prop.
4. Filter and sort the source array for display rather than maintaining a second array.

**Anti-patterns**
- const [count, setCount] = useState(0) next to const [items, setItems] = useState([])
- An effect that recomputes a total whenever items change
- A filtered array kept in state and updated on every keystroke
- Copying props into state in a useEffect

**Example — Compute, don't mirror** (jsx)

```jsx
const [items, setItems] = useState(seed)
const [total, setTotal] = useState(0)
useEffect(() => { setTotal(items.reduce((n,i) => n + i.price * i.quantity, 0)) }, [items])
```

```jsx
const [items, setItems] = useState(seed)
const total = items.reduce((n, i) => n + (i.price ?? 0) * (i.quantity ?? 1), 0)   // always correct
```

**Verification**
- Every displayed number can be traced to a computation over one stored array.
- Delete the effect that maintained a total and confirm the UI behaves identically.
- A filtered view shows the new item immediately after it is added, with no extra state update.

**Evidence.** React documentation on avoiding redundant state; this project measured the consequence in the cart checks (E-a/E-b, 14 occurrences) where a displayed counter did not follow the mutated list.

**Sources**
- https://react.dev/learn

**Retrieval keywords.** derived state, compute, total, count, duplicate state, usememo, filter, recompute

**Related.** PB-REACT-002, PB-DBG-009

---

## PB-REACT-006 — Give every list item a stable key that identifies the item

`react_architecture` / `lists` · **VERIFIED (cited)** · severity `medium` · framework `react` · applies to all

**Principle.** Use a stable id from the data as the key; use the array index only for lists that never reorder, insert or delete.

**Why.** React matches children by key. With index keys, deleting the first row makes every remaining row inherit its neighbour's identity, so input values, animations and internal state jump to the wrong item. This is invisible until a user deletes something, which makes it expensive to diagnose.

**When it applies**
- Rendering any array with map
- Lists with add, remove or sort
- Tables and grids where rows are selectable
- Filtered views

**Implementation**
1. Give every record an id when it is created (nextId, crypto.randomUUID, or a database id) and use it as the key.
2. If the data has no id, derive one deterministically when the record is created, not during render.
3. Keep the index available for display (row numbers) but not for identity.
4. Never use Math.random() as a key: it changes every render and remounts the list.

**Anti-patterns**
- key={i} on a list users can delete from
- key={Math.random()}
- key={item.name} when names can repeat
- Omitting key entirely (React falls back to the index and warns)

**Example — Identity comes from the data** (jsx)

```jsx
{items.map((item, i) => <Row key={i} item={item} />)}
```

```jsx
{items.map(item => <Row key={item.id} item={item} />)}
// and when creating: setItems(list => [...list, { id: nextId('row'), ...draft }])
```

**Verification**
- Delete the first row of a list with inputs: the remaining values stay with their rows.
- No React key warning in the console.
- Every rendered collection has a key derived from a stable field.

**Evidence.** React documentation on rendering lists (keys must be stable and unique among siblings).

**Sources**
- https://react.dev/learn

**Retrieval keywords.** key, list, map, index, identity, reorder, delete, warning

**Related.** PB-APP-002, PB-REACT-001

---

## PB-REACT-007 — Share logic with a custom hook, not state by copy

`react_architecture` / `hooks` · **VERIFIED (cited)** · severity `medium` · framework `react` · applies to all

**Principle.** A custom hook extracts logic and returns fresh state per caller; it never shares a single value between components.

**Why.** Generating the same logic twice invites divergence, but a hook that memoises its state at module scope accidentally shares it across every caller, which silently couples unrelated screens. A hook is a function that calls other hooks - each call site gets its own state.

**When it applies**
- The same effect or handler appears in two components
- A form's validation logic
- Filtering, sorting or paging behaviour
- Anything that combines state with a DOM API (media queries, storage)

**Implementation**
1. Name it useSomething and call hooks inside it, unconditionally.
2. Return exactly what the callers need: a value and the actions, not internals.
3. Keep each hook caller's state independent; share data through props or context if it genuinely must be shared.
4. Guard browser APIs inside the hook so it is safe when the API is unavailable.

**Anti-patterns**
- A module-level variable holding 'shared' hook state
- A hook that returns a setter bound to another component's state
- Copy-pasting an effect into three components
- A hook that calls no hooks (it is just a function - keep it in lib) 

**Example — Per-caller state, shared logic** (jsx)

```jsx
let items = []                       // module scope: every caller sees the same array
export function useItems() { return items }
```

```jsx
export function useCollection(seed = []) {
  const [items, setItems] = useState(seed)      // each caller gets its own
  const add = useCallback(item => setItems(l => [...l, item]), [])
  const remove = useCallback(id => setItems(l => l.filter(i => i.id !== id)), [])
  return { items, add, remove }
}
```

**Verification**
- Two components using the hook do not affect each other.
- The hook's state resets when its component unmounts and remounts.
- No module-scope mutable variable holds component state.

**Evidence.** React documentation on reusing logic with custom hooks (each call gets isolated state).

**Sources**
- https://react.dev/learn

**Retrieval keywords.** hook, custom hook, usecallback, share, logic, usestate, module scope

**Related.** PB-REACT-002, PB-APP-006

---

## PB-REACT-008 — Keep the file structure shallow and each file to one job

`react_architecture` / `file_organisation` · **MEASURED** · severity `medium` · framework `react` · applies to all

**Principle.** Prefer a few flat files with obvious names over a deep folder tree, and give each file one responsibility.

**Why.** Every extra directory level is another chance to get a relative path wrong - the measured corpus contains six distinct unresolved-import targets and a run that shipped only its entry file. A shallow structure also means a reader can see the whole app at once.

**When it applies**
- Deciding whether to create a components folder
- Naming a new file
- A file passing 200 lines
- Adding a subfolder inside a subfolder

**Implementation**
1. Aim for src/App.jsx, src/data.js and a handful of components in the same directory.
2. Name the file after the one thing it exports (ProductCard.jsx exports ProductCard).
3. Keep data in its own module so components stay presentational.
4. Only introduce a subfolder when there are genuinely many files of one kind.

**Anti-patterns**
- src/components/features/shop/cards/ProductCard/index.jsx for a single component
- Importing a file that was never written
- A file that exports three unrelated helpers and two components
- Mixing data, styles and behaviour in one large file

**Example — Shallow, obvious, complete** (jsx)

```jsx
src/components/features/catalog/ProductGrid/ProductGrid.jsx
// imported as '../../components/features/catalog/ProductGrid/ProductGrid'
```

```jsx
src/ProductGrid.jsx
// imported as './ProductGrid.jsx'
```

**Verification**
- No import path contains more than one '../'.
- Every file name matches its default export.
- The build's transformed-module count is close to the number of files you wrote.

**Evidence.** error-catalog.md junior-mistake #5 (8 occurrences of importing a component that was never emitted) and the six unresolved relative-import targets: both are symptoms of a deep or undelivered file plan.

**Retrieval keywords.** file, structure, folder, organisation, path, import, shallow, naming

**Related.** PB-DBG-002, PB-DBG-011

---
