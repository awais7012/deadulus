# Daedalus kit: how to build the app (read this, then write the files)

The project already contains src/kit.jsx (components and hooks) and src/kit.css (styles, themes).
Do NOT write or change them. Write only src/App.jsx and src/data.js. src/index.css is optional.

RULES
- Import only from 'react', './kit.jsx' and './data'. No other packages, no router, no fetch.
- Wrap everything in <Page theme="...">. Themes: calm-indigo, warm-coffee, forest-green, slate-mono, sunset-coral, ocean-teal.
- Data (products, tasks, courses, projects) goes in src/data.js as exported arrays with ids.
- Pictures: use <Art emoji="..." hue={0-360} /> (a gradient with an emoji as text). Never image files.
- Every name you use must be imported or declared. State goes in useState or in the hooks below.
- Keep the answer to two or three files: App.jsx, data.js, and index.css only if you need extra styles.

COMPONENTS (all from './kit.jsx')
Page({theme, dark})                 root wrapper with a friendly error screen
Header({brand, links, right})       links: [{label, href}] or [{label, onClick, active}]; has a phone menu button
CartButton({count, onClick})        renders "Cart (3)"
Hero({title, subtitle, actions, art})
Section({id, title, subtitle})      Container, Footer({children})
Grid({min})   Stack({gap})   Row({gap, between})      gap 1-6; Grid wraps cards automatically
Card({hover, flush})   Badge({tone})   Notice({tone})   Empty({message})   Stat({label, value})   Avatar({name})
Art({emoji, hue, ratio, label})
Button({variant, size, onClick})    variant: primary | ghost | danger; size: md | sm
Input({label, value, onChange})   Textarea({label})   Select({label, options, value, onChange})
Tabs({items, value, onChange})      filters such as ['All','Active','Done']
InlineEdit({value, onSave})         text with Edit / Save / Cancel
Modal({open, title, onClose})   Table({head, rows})
ProductCard({product, onAdd})       product: {id, name, price, emoji, description?, tag?}
CartPanel({cart, onCheckout})       lines, quantity controls, Remove buttons, total
QuantityControl({value, onChange})

HOOKS AND HELPERS
const cart = useCart()              cart.add(product, variant?) cart.setQty(key, n) cart.remove(key) cart.clear() cart.lines cart.count cart.total
const tasks = useCollection(list)   tasks.items tasks.add({..}) tasks.update(id, {..}) tasks.remove(id) tasks.toggle(id, 'done')
const shown = useFilter(items, query, ['name'])      case-insensitive search
const [open, toggle, setOpen] = useToggle(false)
money(n)                            "$12.00"

PATTERNS
Shop:      useCart + ProductCard + CartButton in Header + CartPanel inside a Modal.
Tasks:     useCollection + Input + Button + Tabs filter + InlineEdit + Delete button + "N left" counter.
Courses:   useCollection for the list, useState for enrolled ids, seats go down on enroll and up on unenroll.
Portfolio: Hero + Grid of Cards (Art, title, Badge tags) + skills as Badges + contact form with a thank-you Notice.
Landing:   Hero + feature Cards + pricing Cards + email form with validation.
A worked example may follow this sheet.
