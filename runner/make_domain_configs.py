#!/usr/bin/env python3
"""Build the sys-domain experiment configs (write-once).

  config/prompts_v2set.json     V1..V5, each = p3 wording adapted to the domain + p3's
                                react output-format section VERBATIM
  config/system_prompts.json    extended with id "sys-domain" (sys-generic kept unchanged)

Prints the sha256 of every prompt text so the plan can freeze them.
"""

from __future__ import annotations

import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CFG = ROOT / "config"

SYS_DOMAIN_LINES = [
    "You are an expert front-end engineer building a polished e-commerce storefront in React. "
    "Follow the output format in the user message exactly and never leave a file half-written.",
    "",
    "STRUCTURE (build all of these):",
    "1. Sticky header: store name left, search or filter area in the middle, cart button right "
    "with a count badge.",
    "2. Hero band: headline, one-line subtitle, accent background.",
    "3. Product grid: 1 column on phones, 2 on tablets, 4 on desktop. At least 8 products with "
    "realistic names, prices and fields.",
    "4. Product card: image area at the top, name, one detail line, price, \"Add to cart\" button.",
    "5. Cart drawer sliding in from the right with a dim overlay: each line has name, price, "
    "quantity - and + buttons, remove button; subtotal at the bottom; \"Checkout\" button; a "
    "friendly empty state.",
    "6. Footer with two or three short links.",
    "",
    "VISUAL SYSTEM (put these as CSS variables in the stylesheet and use only them):",
    "--bg #FAFAF9; --surface #FFFFFF; --text #1C1917; --muted #78716C; --border #E7E5E4; "
    "--primary #4F46E5; --primary-hover #4338CA; --danger #DC2626.",
    "Spacing in multiples of 4px. Cards: white surface, 1px border, 12px radius, soft shadow, "
    "slight lift on hover. Buttons: primary fill, 8px radius, visible hover and focus states. "
    "Font: system-ui. Large clear prices. No external images: use gradient blocks or emoji as "
    "product images.",
    "",
    "BEHAVIOR:",
    "- Keep all state in React (useState or useReducer). No backend, no network calls, no localStorage.",
    "- Derive totals from the cart array; format prices with toFixed(2). Never show NaN or undefined.",
    "- Adding the same product twice increases its quantity. Quantity can't go below 1; use remove instead.",
    "- Every list item needs a stable key. Every interactive element must actually work.",
    "",
    "BEFORE YOU FINISH: check that imports resolve, every component used is defined, the app "
    "mounts from main.jsx, and App.jsx renders the full storefront. Put no commentary outside "
    "the code blocks.",
]

VARIANTS = [
    ("V1", "coffee-shop", "a coffee shop",
     "a grid of 8 products (name, roast level (light, medium or dark), weight, price, image "
     "placeholder)",
     "Roast-level filter chips above the grid filter the products by roast level."),
    ("V2", "sneaker-store", "a sneaker store",
     "a grid of 8 products (name, brand, price, available sizes, image placeholder)",
     "The user must choose a size before a product can be added to the cart, and each cart line "
     "shows the chosen size."),
    ("V3", "bookstore", "a bookstore",
     "a grid of 8 products (title, author, genre, rating, price, image placeholder)",
     "A search box filters by title or author, and a sort-by-price toggle reorders the grid."),
    ("V4", "plant-shop", "a plant shop",
     "a grid of 8 products (name, light need (low, medium or bright), price, image placeholder)",
     "Category filter chips are shown above the grid, and every card has a wishlist heart toggle "
     "with a wishlist count in the header."),
    ("V5", "gadget-store", "a gadget store",
     "a grid of 8 products (name, short specs, price, stock, image placeholder)",
     "Out-of-stock items show \"Sold out\" and cannot be added, and a cart line's quantity can "
     "never exceed that product's stock."),
]


def sha(s: str) -> str:
    return hashlib.sha256(s.encode("utf-8")).hexdigest()


def main():
    prompts = json.loads((CFG / "prompts.json").read_text())
    react_fmt = prompts["output_format"]["react"]
    p3 = next(p for p in prompts["prompts"] if p["id"] == "p3")
    p3_body = p3["text"].split("\n\n")[0]

    out = {
        "note": ("5 e-commerce variants for the sys-domain experiment. Each 'text' is p3's wording "
                 "adapted to the product domain plus p3's react output-format section copied "
                 "verbatim, pre-joined as base + '\\n\\n' + format so nothing is assembled at call "
                 "time. Sent byte-for-byte as a single HumanMessage."),
        "derived_from": {"prompt_id": "p3", "p3_text_sha256": sha(p3["text"]),
                         "output_format_sha256": sha(react_fmt)},
        "prompts": [],
    }
    for vid, slug, domain, fields, extra in VARIANTS:
        text = (f"Make an e-commerce storefront for {domain} in React JS: {fields}, "
                f"add to cart, a cart panel where quantity can be increased, decreased and items "
                f"removed, and a running total. {extra} It should be good in UI and UX and "
                f"interactive.\n\n{react_fmt}")
        out["prompts"].append({"id": vid, "slug": slug, "type": "react", "crud": False,
                               "text": text, "chars": len(text), "sha256": sha(text)})

    dest = CFG / "prompts_v2set.json"
    dest.write_text(json.dumps(out, indent=2, ensure_ascii=False) + "\n")
    print(f"wrote {dest.relative_to(ROOT)}")
    print(f"  p3 body reused : {p3_body[:60]!r}...")
    print(f"  react format   : sha256 {sha(react_fmt)[:16]}...")
    for p in out["prompts"]:
        print(f"  {p['id']} {p['slug']:<14} {p['chars']:>4} chars  {p['sha256']}")
    print(f"  file sha256    : {hashlib.sha256(dest.read_bytes()).hexdigest()}")

    # --- extend the system-prompt store, keeping sys-generic byte-for-byte -------------
    store_path = CFG / "system_prompts.json"
    store = json.loads(store_path.read_text())
    gen = next(p for p in store["system_prompts"] if p["id"] == "sys-generic")
    gen_before = gen["sha256"]

    text = "\n".join(SYS_DOMAIN_LINES)
    store["system_prompts"] = [p for p in store["system_prompts"] if p["id"] != "sys-domain"]
    store["system_prompts"].append({"id": "sys-domain", "text": text,
                                    "chars": len(text), "sha256": sha(text)})
    store["note"] = (store["note"] + " The sys-domain entry belongs to the sys-domain "
                                      "experiment (5 e-commerce variants).")
    store["updated_at"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
    store_path.write_text(json.dumps(store, indent=2, ensure_ascii=False) + "\n")

    check = json.loads(store_path.read_text())
    g2 = next(p for p in check["system_prompts"] if p["id"] == "sys-generic")
    print(f"\nupdated {store_path.relative_to(ROOT)}")
    print(f"  sys-generic sha256 unchanged: {g2['sha256'] == gen_before} ({g2['sha256']})")
    print(f"  sys-domain  : {len(text)} chars  sha256 {sha(text)}")
    print(f"  ids now     : {[p['id'] for p in check['system_prompts']]}")


if __name__ == "__main__":
    main()
