# Image provenance — e-commerce artifacts with real model code

Sources scanned: every file the model wrote under `src/` and `public/` (scaffold files whose bytes are unchanged are excluded), plus the built `dist/`. Presence in the saved RAW output is checked to prove the model authored the reference.

## The pristine scaffold already contains images

- `public/favicon.svg` (9522 bytes)
- `public/icons.svg` (5031 bytes)
- `src/assets/hero.png` (13057 bytes)
- `src/assets/react.svg` (4126 bytes)
- `src/assets/vite.svg` (8709 bytes)

So a local SVG/PNG showing up in an app is not necessarily model-authored; the per-artifact tables below separate the two.

## Per-artifact references

| model | trial | condition | reference | kind | authored by model? | loads? | note |
|---|---|---|---|---|---|---|---|
| openai-gpt-6-luna | 1 | paid:supplementary 32k | `https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;50` | external URL (fonts.googleapis.com) | yes | 200 | needs internet |
| openai-gpt-6-luna | 1 | paid:supplementary 32k | `♡` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 1 | paid:supplementary 32k | `👜` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 1 | paid:supplementary 32k | `🍵` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 1 | paid:supplementary 32k | `🧼` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 1 | paid:supplementary 32k | `✳` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 1 | paid:supplementary 32k | `🕯` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 1 | paid:supplementary 32k | `🌿` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 1 | paid:supplementary 32k | `🏺` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 1 | paid:supplementary 32k | `🖼` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 1 | paid:supplementary 32k | `☕` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 1 | paid:supplementary 32k | `🥣` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 1 | paid:supplementary 32k | `✓` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 1 | paid:matched 8192 | `<inline svg>` | inline SVG / marker | no (scaffold/derived) | n/a | works offline |
| openai-gpt-6-luna | 1 | paid:matched 8192 | `🪴` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 1 | paid:matched 8192 | `📔` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 1 | paid:matched 8192 | `👜` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 1 | paid:matched 8192 | `✨` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 1 | paid:matched 8192 | `♡` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 1 | paid:matched 8192 | `🎧` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 1 | paid:matched 8192 | `✳` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 1 | paid:matched 8192 | `💡` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 1 | paid:matched 8192 | `📻` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 1 | paid:matched 8192 | `☕` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 1 | paid:matched 8192 | `🌱` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 1 | paid:matched 8192 | `✦` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 1 | paid:matched 8192 | `🛍` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 1 | paid:matched 8192 | `🧴` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 2 | paid:matched 8192 | `🪴` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 2 | paid:matched 8192 | `👜` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 2 | paid:matched 8192 | `✨` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 2 | paid:matched 8192 | `📷` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 2 | paid:matched 8192 | `🔊` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 2 | paid:matched 8192 | `♧` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 2 | paid:matched 8192 | `🎧` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 2 | paid:matched 8192 | `✳` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 2 | paid:matched 8192 | `🪑` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 2 | paid:matched 8192 | `💡` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 2 | paid:matched 8192 | `☕` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 2 | paid:matched 8192 | `✦` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 2 | paid:matched 8192 | `🔎` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 2 | paid:matched 8192 | `✓` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 2 | paid:matched 8192 | `🛍` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 3 | paid:matched 8192 | `<inline svg>` | inline SVG / marker | no (scaffold/derived) | n/a | works offline |
| openai-gpt-6-luna | 3 | paid:matched 8192 | `🧶` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 3 | paid:matched 8192 | `👜` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 3 | paid:matched 8192 | `📔` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 3 | paid:matched 8192 | `🪴` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 3 | paid:matched 8192 | `♡` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 3 | paid:matched 8192 | `🕶` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 3 | paid:matched 8192 | `✳` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 3 | paid:matched 8192 | `🕯` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 3 | paid:matched 8192 | `💧` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 3 | paid:matched 8192 | `☕` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 3 | paid:matched 8192 | `🌷` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 3 | paid:matched 8192 | `✦` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 3 | paid:matched 8192 | `✓` | emoji | yes | n/a | renders with the OS font, no asset |
| openai-gpt-6-luna | 3 | paid:matched 8192 | `🛍` | emoji | yes | n/a | renders with the OS font, no asset |
| anthropic-claude-opus-5.5 | 1 | paid:supplementary 32k | `★` | emoji | yes | n/a | renders with the OS font, no asset |
| anthropic-claude-opus-5.5 | 1 | paid:supplementary 32k | `<inline svg>` | inline SVG / marker | no (scaffold/derived) | n/a | works offline |
| anthropic-claude-opus-5.5 | 1 | paid:supplementary 32k | `🪴` | emoji | yes | n/a | renders with the OS font, no asset |
| anthropic-claude-opus-5.5 | 1 | paid:supplementary 32k | `🔊` | emoji | yes | n/a | renders with the OS font, no asset |
| anthropic-claude-opus-5.5 | 1 | paid:supplementary 32k | `🎉` | emoji | yes | n/a | renders with the OS font, no asset |
| anthropic-claude-opus-5.5 | 1 | paid:supplementary 32k | `🎧` | emoji | yes | n/a | renders with the OS font, no asset |
| anthropic-claude-opus-5.5 | 1 | paid:supplementary 32k | `🏃` | emoji | yes | n/a | renders with the OS font, no asset |
| anthropic-claude-opus-5.5 | 1 | paid:supplementary 32k | `💡` | emoji | yes | n/a | renders with the OS font, no asset |
| anthropic-claude-opus-5.5 | 1 | paid:supplementary 32k | `🖱` | emoji | yes | n/a | renders with the OS font, no asset |
| anthropic-claude-opus-5.5 | 1 | paid:supplementary 32k | `✓` | emoji | yes | n/a | renders with the OS font, no asset |

## Counts by model and kind

| model | kind | count |
|---|---|---|
| anthropic-claude-opus-5.5 | emoji | 9 |
| anthropic-claude-opus-5.5 | inline svg | 1 |
| openai-gpt-6-luna | css url() | 1 |
| openai-gpt-6-luna | emoji | 55 |
| openai-gpt-6-luna | inline svg | 2 |

## External URLs actually requested

| url | HTTP status |
|---|---|
| `https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Playfair+Disp` | 200 |

**Without internet**, every external URL above fails and the page shows a broken image; inline SVG, emoji and local files still render. An invented URL is one that returns 4xx/5xx or does not resolve — see the status column.
