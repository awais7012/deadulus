"""Build a standalone React website from a brief, with a provenance receipt beside it."""
import argparse
import datetime
import hashlib
import html
import json
import re
import shutil
import subprocess
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "foundation/web"
COFFEE = ROOT.parents[1] / "cozy-coffee-corner/src"


def write(path, data):
    path.write_text(data, encoding="utf-8")


def coffee_project(src, prompt):
    original = (COFFEE / "routes/index.tsx").read_text()
    style = COFFEE / "styles.css"
    imports = original[original.index("import heroMug"):original.index("export const Route")]
    products = original[original.index("const beans ="):original.index("const marquee")]
    hero = original.split("{/* Hero */}", 1)[1].split("{/* Marquee */}", 1)[0].strip()
    hero = hero.replace('href="#menu"', 'href="#catalogue"').replace('<Link', '<a').replace('</Link>', '</a>').replace('to="/about"', 'href="#story"')
    grid = original.split("{/* Beans */}", 1)[1].split("{/* Story teaser */}", 1)[0].strip()
    grid = grid.replace("beans.map", "items.map").replace("reveal ", "").replace("Roasted in tiny drums, shipped the same week.", "Choose a roast and explore its tasting notes.")
    steam = (COFFEE / "components/site/SiteLayout.tsx").read_text().split("export function Steam", 1)[1]
    write(src / "source.tsx", imports.replace("@/assets/", "./assets/") + "export " + products +
          "\nfunction Steam" + steam + "\nexport function Hero(){ return (" + hero + "); }\n" +
          "export function Collection({items}: {items: typeof beans}) { return (" + grid + "); }\n")
    files = [style, COFFEE / "routes/index.tsx", COFFEE / "components/site/SiteLayout.tsx"]
    (src / "assets").mkdir()
    for name in re.findall(r'@/assets/([^"]+)', imports):
        asset = COFFEE / "assets" / name
        shutil.copyfile(asset, src / "assets" / name)
        files.append(asset)
    shutil.copyfile(style, src / "styles.css")
    shutil.copyfile(ROOT / "controller/composer/storefront/Storefront.tsx", src / "App.tsx")
    named = re.search(r"""(?:called|named)\s+["']?([\w &’-]+?)(?=["'.,;]|\s+with\b|$)""", prompt, re.I)
    brand = named.group(1).strip()[:60] if named else "Ember & Oak"
    write(src / "brand.ts", "export const brand = " + json.dumps(brand) + ";")
    return brand, {str(p.relative_to(COFFEE)): hashlib.sha256(p.read_bytes()).hexdigest() for p in files}


def call_model(task, model):
    body = json.dumps({"model": model, "prompt": task, "stream": False,
                       "options": {"temperature": 0, "seed": 1, "num_ctx": 6144, "num_predict": 3000}}).encode()
    req = urllib.request.Request("http://127.0.0.1:11434/api/generate", data=body, headers={"Content-Type":"application/json"})
    with urllib.request.urlopen(req, timeout=360) as response:
        return json.load(response)


def build(prompt, model, force_model):
    output = ROOT / "generated-projects" / datetime.datetime.now().strftime("brief-%Y%m%d-%H%M%S-%f")
    src = output / "src"
    src.mkdir(parents=True)
    (output / "node_modules").symlink_to(WEB / "node_modules", target_is_directory=True)
    shutil.copyfile(WEB / "tsconfig.json", output / "tsconfig.json")
    write(src / "vite-env.d.ts", '/// <reference types="vite/client" />')
    write(output / "package.json", '{"type":"module","private":true}')
    write(src / "main.tsx", 'import {createRoot} from "react-dom/client"; import App from "./App"; import "./styles.css"; createRoot(document.getElementById("root")!).render(<App/>);')
    write(output / "vite.config.ts", """import {defineConfig} from "vite";
import react from "@vitejs/plugin-react"; import tailwind from "@tailwindcss/vite";
export default defineConfig({base:"./",plugins:[react(),tailwind()],build:{assetsInlineLimit:10000000,rollupOptions:{output:{inlineDynamicImports:true}}}});
""")
    coffee = bool(re.search(r"\b(coffee|roastery|espresso)\b", prompt, re.I)) and not force_model
    trace = {"prompt":prompt,"mode":"source-template" if coffee else "model-tsx","modelCalls":0}
    print("Project:", output, flush=True)
    try:
        if coffee:
            title, trace["sourceHashes"] = coffee_project(src, prompt)
            trace["assembly"] = "Supplied coffee hero, product data, cards and pictures. Codex-authored navigation and roast filters."
        else:
            title = "Website preview"
            shutil.copyfile(WEB / "src/styles.css", src / "styles.css")
            if (WEB / "src/themes").exists():
                shutil.copytree(WEB / "src/themes", src / "themes")
            task = ("Write a complete attractive responsive React TSX page for this brief. Output only TSX, default export App. "
                    "Only import React hooks from react. Use Tailwind classes. Implement navigation and requested interactions. "
                    "Do not invent testimonials, performance metrics, customer counts, or external services.\n" + prompt)
            write(output / "model-prompt.txt", task)
            response = call_model(task, model)
            write(output / "model-response.json", json.dumps(response))
            trace.update(modelCalls=1, model=model)
            code = re.sub(r"^\s*```\w*\s*\n|\n```\s*$", "", response["response"])
            write(src / "App.tsx", code)
        write(output / "index.html", '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+html.escape(title)+'</title></head><body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body></html>')
        for command in (["tsc","--noEmit"], ["vite","build"]):
            run = subprocess.run([str(WEB / "node_modules/.bin" / command[0]), *command[1:]], cwd=output, capture_output=True, text=True)
            write(output / (command[0]+".log"), run.stdout + run.stderr)
            if run.returncode:
                raise RuntimeError(f"{command[0]} failed. See {output}/{command[0]}.log")
        dist = output / "dist"
        page = (dist / "index.html").read_text()
        page = re.sub(r'<script\b[^>]*src="([^"]+)"[^>]*></script>', lambda m: '<script type="module">'+(dist / m[1]).read_text().replace('</script','<\\/script')+'</script>', page)
        page = re.sub(r'<link\b[^>]*href="([^"]+\.css)"[^>]*>', lambda m: '<style>'+(dist / m[1]).read_text()+'</style>', page)
        write(output / "website.html", page)
        trace["build"] = "passed"
        print(output / "website.html")
        return output / "website.html"
    except Exception as error:
        trace["error"] = str(error)
        raise
    finally:
        write(output / "receipt.json", json.dumps(trace, indent=2))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("prompt", nargs="?")
    parser.add_argument("--model", default="qwen2.5-coder:7b")
    parser.add_argument("--use-model", action="store_true", help="Generate TSX through Ollama even for the coffee brief")
    parser.add_argument("--open", action="store_true", help="Open the finished HTML in your default browser")
    args = parser.parse_args()
    try:
        website = build(args.prompt or input("Describe your website: "), args.model, args.use_model)
        if args.open:
            import webbrowser
            webbrowser.open(website.as_uri())
    except (OSError, RuntimeError) as error:
        parser.exit(1, str(error) + "\n")
