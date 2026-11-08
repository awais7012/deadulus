---
name: design-colour
version: v1
tokens_estimate: 404
---

Colour rules.
- Define the preset's variables in :root at the top of src/index.css and use only var(--name) everywhere else. Never type a hex code outside :root.
- Page background var(--bg); cards var(--surface); text var(--text); secondary text var(--muted); borders var(--border).
- var(--primary) is for the main button and a few key accents only. var(--accent) is used sparingly. var(--danger) is for errors and remove actions.
- Text on a primary button is white.

Presets (choose one by name):
```
calm-indigo: --bg: #F8FAFC; --surface: #FFFFFF; --text: #0F172A; --muted: #64748B; --border: #E2E8F0; --primary: #4F46E5; --primary-hover: #4338CA; --accent: #0EA5E9; --danger: #DC2626
warm-coffee: --bg: #FAF6F1; --surface: #FFFFFF; --text: #2B1D14; --muted: #7A6656; --border: #E8DCCB; --primary: #8B5A2B; --primary-hover: #734A22; --accent: #D97706; --danger: #B91C1C
forest-green: --bg: #F6F8F5; --surface: #FFFFFF; --text: #14231A; --muted: #5F7367; --border: #DCE5DD; --primary: #2F7D4F; --primary-hover: #25663F; --accent: #CA8A04; --danger: #B91C1C
slate-mono: --bg: #F5F5F4; --surface: #FFFFFF; --text: #1C1917; --muted: #78716C; --border: #E7E5E4; --primary: #292524; --primary-hover: #44403C; --accent: #57534E; --danger: #B91C1C
sunset-coral: --bg: #FFF8F5; --surface: #FFFFFF; --text: #2A1A18; --muted: #8A6E69; --border: #F1DDD6; --primary: #CF3338; --primary-hover: #B82B30; --accent: #F59E0B; --danger: #9F1239
ocean-teal: --bg: #F2F9FA; --surface: #FFFFFF; --text: #0B2530; --muted: #5B7480; --border: #D6E8EC; --primary: #0B7C8C; --primary-hover: #09697A; --accent: #F97316; --danger: #DC2626
```
