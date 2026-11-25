# Daedalus Template — Generation Spec

Read this file completely before writing any code. It defines the only files you may
touch, the token contract you must honour, and the components that actually exist.

**Baseline:** Vite 5 + React 18 + TypeScript + Tailwind CSS 3 + shadcn/ui primitives +
React Router 6. Single-page client-rendered app. No SSR, no backend, no database.

---

## 1. FILE MAP

```
daedalus-template/
├── index.html                  EDITABLE  — document title + meta tags only
├── package.json                FROZEN    — dependency changes require approval (§5)
├── vite.config.ts              FROZEN    — Vite + `@` → ./src alias
├── tailwind.config.ts          FROZEN    — maps CSS vars to utility classes
├── tsconfig.json               FROZEN
├── tsconfig.app.json           FROZEN
├── tsconfig.node.json          FROZEN
├── eslint.config.js            FROZEN
├── postcss.config.js           FROZEN
├── components.json             FROZEN    — shadcn CLI config (do not run the CLI)
├── .gitignore                  FROZEN
├── src/
│   ├── main.tsx                FROZEN    — React root mounts <App />
│   ├── App.tsx                 EDITABLE  — add routes here
│   ├── index.css               EDITABLE  — token values ONLY (§3), plus new
│   │                                        custom properties and @font imports
│   ├── components/
│   │   ├── ui/                 FROZEN    — 9 primitives, never modify (§4)
│   │   └── *.tsx               CREATE    — your own feature components go here
│   ├── pages/
│   │   ├── Index.tsx           EDITABLE  — the home page
│   │   └── NotFound.tsx        FROZEN    — 404 route target
│   ├── hooks/
│   │   └── use-toast.ts        FROZEN
│   ├── lib/
│   │   └── utils.ts            FROZEN    — `cn()` class merger
│   └── vite-env.d.ts           FROZEN
```

**Where new code goes:**

| You are building | Put it in |
| --- | --- |
| A page reachable at a URL | `src/pages/<Name>.tsx`, then add a `<Route>` in `src/App.tsx` |
| A reusable UI block (header, hero, product card) | `src/components/<Name>.tsx` |
| Shared logic, formatters, helpers | `src/lib/<name>.ts` |
| A reusable React hook | `src/hooks/use<Name>.ts` |
| Static assets | `public/` — reference as `/filename.ext` |

Every page component must `export default`. Every non-page component should use a
named export. Import other modules with the `@/` alias (`@/components/Hero`), which maps
to `src/`.

---

## 2. BUILD AND VALIDATION

```bash
npm install
npm run dev      # dev server on http://localhost:8080
npm run build    # must exit 0
npm run lint     # must exit 0
```

A generation task is complete only when `npm run build` succeeds with no unresolved
imports. Do not add a test runner; there is none in this template.

---

## 3. THE TOKEN CONTRACT

All visual differentiation in this template comes from CSS custom properties in
`src/index.css`. The nine files in `src/components/ui/` contain **zero colour values** —
they only reference token names via Tailwind utility classes (`bg-primary`,
`text-muted-foreground`, `rounded-md`). Change a token value and every component that
uses it restyles automatically.

### 3.1 Format rules — follow exactly

1. Colour tokens are **bare HSL triplets, no `hsl()` wrapper, no commas, no units on H and S/L percentages are required**:
   `--primary: 240 10% 8%` ✅  `--primary: hsl(240 10% 8%)` ❌  `--primary: #121216` ❌
2. `--radius` is the only non-colour token. It is a CSS length: `0.5rem`, `0.25rem`, `0px`, `1rem`.
3. Every token below must exist in `:root`. Missing tokens produce invisible elements.
4. The `.dark` block must define the same 20 tokens, in any values.
5. Keep the `@layer base` block that applies `border-border` to `*` and
   `bg-background text-foreground` to `body`. Removing it breaks the whole theme.

### 3.2 The twenty tokens

| Token | What it controls | Format | Constraint |
| --- | --- | --- | --- |
| `--background` | Page canvas. Drives `body`. | HSL triplet | — |
| `--foreground` | Default body text and headings. | HSL triplet | Must contrast with `--background` |
| `--card` | Surface colour of `Card`. | HSL triplet | Usually `--background` or one step lighter |
| `--card-foreground` | Text inside `Card`. | HSL triplet | Usually equals `--foreground` |
| `--popover` | Floating surfaces (tooltip, dropdown, toast). | HSL triplet | Mirrors `--card` |
| `--popover-foreground` | Text inside popovers. | HSL triplet | Usually equals `--foreground` |
| `--primary` | **The brand colour.** Default `Button`, active tabs, links, focus accents. | HSL triplet | The single highest-impact token |
| `--primary-foreground` | Text/icons on top of `--primary`. | HSL triplet | Must contrast with `--primary` |
| `--secondary` | Second-tier button/surface fill. | HSL triplet | Muted version of primary or a neutral |
| `--secondary-foreground` | Text on `--secondary`. | HSL triplet | Must contrast with `--secondary` |
| `--muted` | Quiet background fills (badges, empty states). | HSL triplet | Low-contrast against `--background` |
| `--muted-foreground` | Secondary/caption text. | HSL triplet | Lower contrast than `--foreground` |
| `--accent` | Hover/active wash for ghost and outline elements. | HSL triplet | Often equals `--secondary` or a tinted neutral |
| `--accent-foreground` | Text on `--accent`. | HSL triplet | Must contrast with `--accent` |
| `--destructive` | Error/danger fills. | HSL triplet | Conventionally red; rarely changes |
| `--destructive-foreground` | Text on `--destructive`. | HSL triplet | Must contrast with `--destructive` |
| `--border` | All 1px outlines, card and divider edges. | HSL triplet | Subtle offset from `--background` |
| `--input` | Border of `Input` and form fields. | HSL triplet | Almost always equals `--border` |
| `--ring` | Focus ring on keyboard focus. | HSL triplet | Set equal to `--primary` for a branded focus state |
| `--radius` | Corner rounding for `rounded-md`/`lg`/`sm`. | CSS length | `0px` = brutalist, `1rem` = soft/pill |

`tailwind.config.ts` exposes braces with `DEFAULT` + `foreground` as one object, so
`--primary` + `--primary-foreground` give you `bg-primary` and `text-primary-foreground`.
The same pairing exists for `secondary`, `destructive`, `muted`, `accent`, `popover`
and `card`.

### 3.3 How to change the visual outcome

| Goal | Do this |
| --- | --- |
| **Dark theme** | Set `--background` to a very low L (`0 0% 3%`), `--foreground` to a very high L (`40 30% 95%`), and make `--card` / `--popover` ~3-6% lighter than `--background`. |
| **Light theme** | `--background: 0 0% 100%`, `--foreground` below 15% L, `--card: 0 0% 100%`, `--muted` around `210 40% 96%`. |
| **Brand colour** | Set `--primary`, `--ring` and (optionally) `--accent` to the same triplet. Choose `--primary-foreground` as near-white for dark brands, near-black for light brands. |
| **Sharp / brutalist** | `--radius: 0px`. Every corner in the app becomes square. |
| **Soft / friendly** | `--radius: 0.75rem` or higher. |
| **Saturated / bold** | High S on `--primary` (85-95%) with mid L (50-60%), and push `--background` toward `0 0% 3%`. |
| **Muted, editorial** | Low S on `--primary` (20-40%), high L (90-95%), near-black `--background`. |
| **Dark-mode toggle** | Add `class="dark"` to `<html>`. Wrap the app in `next-themes`' `ThemeProvider` (`attribute="class"`) so `sonner.tsx` picks up the `theme` value; without the provider, Sonner falls back to `system`. |

### 3.4 Reference looks

These are real, working palettes taken from validated source projects. Copy one
wholesale as a starting point, then adjust.

**Look A — Neutral Light (the template default)**

```
--background: 0 0% 100%;        --foreground: 222.2 84% 4.9%;
--card: 0 0% 100%;              --card-foreground: 222.2 84% 4.9%;
--popover: 0 0% 100%;           --popover-foreground: 222.2 84% 4.9%;
--primary: 222.2 47.4% 11.2%;   --primary-foreground: 210 40% 98%;
--secondary: 210 40% 96.1%;     --secondary-foreground: 222.2 47.4% 11.2%;
--muted: 210 40% 96.1%;         --muted-foreground: 215.4 16.3% 46.9%;
--accent: 210 40% 96.1%;        --accent-foreground: 222.2 47.4% 11.2%;
--destructive: 0 84.2% 60.2%;   --destructive-foreground: 210 40% 98%;
--border: 214.3 31.8% 91.4%;    --input: 214.3 31.8% 91.4%;
--ring: 222.2 84% 4.9%;         --radius: 0.5rem;
```

**Look B — Editorial Noir (dark, cream/gold, sharp corners)**

```
--background: 0 0% 3%;          --foreground: 40 30% 95%;
--card: 0 0% 6%;                --card-foreground: 40 30% 95%;
--popover: 0 0% 5%;             --popover-foreground: 40 30% 95%;
--primary: 40 30% 92%;          --primary-foreground: 0 0% 3%;
--secondary: 0 0% 12%;          --secondary-foreground: 40 30% 92%;
--muted: 0 0% 15%;              --muted-foreground: 0 0% 60%;
--accent: 38 50% 55%;           --accent-foreground: 0 0% 3%;
--destructive: 0 84% 60%;       --destructive-foreground: 0 0% 98%;
--border: 0 0% 18%;             --input: 0 0% 15%;
--ring: 40 30% 92%;             --radius: 0px;
```

**Look C — Signal Red (dark, high-contrast, rounded)**

```
--background: 0 0% 3%;          --foreground: 0 0% 95%;
--card: 0 0% 6%;                --card-foreground: 0 0% 95%;
--popover: 0 0% 6%;             --popover-foreground: 0 0% 95%;
--primary: 0 85% 55%;           --primary-foreground: 0 0% 100%;
--secondary: 0 0% 10%;          --secondary-foreground: 0 0% 95%;
--muted: 0 0% 12%;              --muted-foreground: 0 0% 55%;
--accent: 0 0% 15%;             --accent-foreground: 0 0% 95%;
--destructive: 0 84.2% 60.2%;   --destructive-foreground: 0 0% 100%;
--border: 0 0% 14%;             --input: 0 0% 14%;
--ring: 0 85% 55%;              --radius: 0.5rem;
```

### 3.5 Optional extra tokens

You may append project-specific custom properties after the twenty required ones. Put
effects here rather than hardcoding values inside components:

```
--font-display: 'Playfair Display', serif;
--font-body: 'Inter', sans-serif;
--gradient-hero: linear-gradient(180deg, hsl(0 0% 3%), transparent);
--shadow-glow: 0 0 60px -12px hsl(0 85% 55% / 0.3);
--section-padding: clamp(4rem, 10vw, 8rem);
```

Text gradients and backgrounds built from these are fine in `index.css`. If you want a
gradient available as a Tailwind class, note that `tailwind.config.ts` is frozen — use
an inline `style` or an arbitrary value (`bg-[image:var(--gradient-hero)]`) instead.

---

## 4. AVAILABLE COMPONENTS

These nine primitives exist. **Do not import anything else from `@/components/ui/*`** —
`accordion`, `dialog`, `select`, `form`, `chart`, `sidebar`, `table`, `dropdown-menu`
and the other ~37 shadcn components are deliberately absent. If a task appears to need
one, build the equivalent yourself from `src/components/` using plain elements, or
request a template extension.

| File | Exports | Description |
| --- | --- | --- |
| `ui/button.tsx` | `Button`, `buttonVariants` | Action control. `variant`: `default` (uses `--primary`), `destructive`, `outline`, `secondary`, `ghost`, `link`. `size`: `default`, `sm`, `lg`, `icon`. Pass `asChild` to render as a link. |
| `ui/input.tsx` | `Input` | Single-line text field. Style via `className`; `--input` supplies its border. |
| `ui/card.tsx` | `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter` | Bordered surface container built on `--card`. Compose the six parts in order. |
| `ui/badge.tsx` | `Badge`, `badgeVariants` | Small status pill. `variant`: `default`, `secondary`, `destructive`, `outline`. |
| `ui/tabs.tsx` | `Tabs`, `TabsList`, `TabsTrigger`, `TabsContent` | Radix tab group. Give each trigger a `value` matching its `TabsContent`. |
| `ui/tooltip.tsx` | `Tooltip`, `TooltipTrigger`, `TooltipContent`, `TooltipProvider` | Hover/focus hint. `TooltipProvider` is already mounted in `App.tsx`; do not mount a second one. |
| `ui/toast.tsx` | `Toast*` primitives, `ToastProvider`, `ToastViewport` | Low-level Radix toast parts. Prefer `useToast()` instead of using these directly. |
| `ui/toaster.tsx` | `Toaster` | Renders the `use-toast` queue. Already mounted in `App.tsx`; do not add another. |
| `ui/sonner.tsx` | `Toaster`, `toast` | Sonner toaster. Already mounted in `App.tsx`; do not add another. |

Support modules:

| File | Exports | Description |
| --- | --- | --- |
| `lib/utils.ts` | `cn(...classes)` | Merges Tailwind class strings; use it for every conditional `className`. |
| `hooks/use-toast.ts` | `useToast()`, `toast()` | Imperative toast API. `toast({ title, description, variant })` for a one-off; `const { toast } = useToast()` inside a component. |

Two toast systems ship in this template (Radix `Toaster` and Sonner). **Pick one per
project** and stick to it; both are mounted so either works out of the box.

**Not all nine are wired into the skeleton.** `App.tsx` uses only `toaster`, `sonner` and
`tooltip` (plus `toast` + `use-toast` transitively). The other five — `badge`, `button`,
`card`, `input`, `tabs` — are shipped but unreferenced, exactly like an unused part of a
component library. That is intentional: import them as you need them. Do not delete them,
and do not feel obliged to use them.

---

## 5. GENERATION RULES

### 5.1 You MAY

- Create new files under `src/pages/`, `src/components/` (not `ui/`), `src/hooks/`, `src/lib/`, and `public/`.
- Add `<Route>` entries in `src/App.tsx`.
- Rewrite the contents of `src/pages/Index.tsx` and any page you create.
- Edit token **values** inside the `:root` and `.dark` blocks of `src/index.css`.
- Append new custom properties to `src/index.css` (§3.5) and `@import` web fonts at the top of it.
- Change `<title>` and `<meta>` tags in `index.html`.
- Use `lucide-react` for icons. For motion, use CSS transitions plus the `tailwindcss-animate` utilities (`animate-in`, `fade-in`, `slide-in-from-*`); define any custom `@keyframes` in `src/index.css`.
- Compose Tailwind utility classes freely, including arbitrary values (`bg-[#0a0a0a]`).

### 5.2 You MUST NOT

- Modify, rename, move or delete **any** file in `src/components/ui/`. These are frozen primitives.
- Delete or rename any of the twenty required tokens, or remove the `.dark` block.
- Change `tailwind.config.ts`, `vite.config.ts`, `tsconfig*.json`, `eslint.config.js`, `postcss.config.js`, `components.json`, `.gitignore`, `src/main.tsx`, `src/lib/utils.ts`, `src/hooks/use-toast.ts`, `src/pages/NotFound.tsx` or `src/vite-env.d.ts`.
- Write colour values as `hsl(...)`, hex, `rgb()`, `oklch()` or named colours in token definitions. Bare HSL triplets only.
- Hardcode a hex colour inside a component when an existing token covers the meaning. If no token fits, add a new token in `index.css` and reference it.
- Import from `@/components/ui/<anything>` other than the nine files in §4.
- Add or remove npm dependencies, or change `package.json` in any way, without approval.
- Mount a second `Toaster`, `Sonner` or `TooltipProvider`.
- Introduce SSR, a backend, a database client, an auth provider, or a state-management library. This template is a client-only static SPA.

### 5.3 Approved dependency extensions

`package.json` is frozen. If a task genuinely cannot be completed with what is installed,
emit a request listing the exact package names and the reason. Anything already present
in the source projects' dependency sets is pre-approved on request; the following were
verified dead in every source project and must **not** be requested without a specific
justification: `zod`, `@hookform/resolvers`, `date-fns`, `react-hook-form`,
`@tanstack/react-query`, `@clerk/clerk-react`, `recharts`, `cmdk`, `vaul`,
`embla-carousel-react`, `react-day-picker`, `react-resizable-panels`, `input-otp`,
`react-syntax-highlighter`, `locomotive-scroll`, `gsap`, `lenis`.

### 5.4 Self-check before finishing

1. `npm run build` exits 0.
2. `npm run lint` exits 0.
3. Every file you created is imported by something reachable from `src/main.tsx`. Do not leave orphan files.
4. No file under `src/components/ui/` has been edited.
5. Every `@/components/ui/...` import names one of the nine files in §4.
6. `index.css` still contains all twenty required tokens in `:root`, all as bare HSL triplets except `--radius`.
7. You did not add a dependency.
