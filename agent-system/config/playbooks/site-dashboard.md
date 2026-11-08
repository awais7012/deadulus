---
name: site-dashboard
version: v1
tokens_estimate: 160
---

Site type: dashboard or data app (single page).
Layout: sidebar navigation on the left (collapses to a top bar below 768 px) and a main area with a top bar.
Main area, in order: 3 or 4 KPI cards (label, value, small change indicator); one chart drawn with inline SVG from an array in src/data.js (a bar or line chart, no chart libraries); a data table with at least 8 rows, column sorting on click, and a search box that filters rows; status badges with colour and text.
Rules: generate all data in src/data.js; format numbers with toLocaleString; show an empty state when the search finds nothing; the chart must have labels on its axes.
