// Demonstrates the source-exposure defect and the fix, with NO inference.
// Old prompt: hand-written prose prop list (what M1/M2 actually used).
// New injection: the compiler-extracted contract (exact types, declarations, modules, deps, example)
// that registry.retrieve already returns and that component-contract.mjs already produces.
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { contractM2 } from "./scaffold-m1.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const ROOT = join(here, "..", "..", "..");
const OUT = join(ROOT, "evidence", "source-exposure");
mkdirSync(OUT, { recursive: true });

const REQUEST = "Build a premium, modern restaurant website with beautiful typography, responsive navigation, a visually impressive hero section, animated calls to action, an interactive food menu, detailed product information, and real products loaded from a database. The overall design should feel coherent, elegant and professionally finished on both desktop and mobile.";

/** The fix: inject the compiled contract for every selected component. */
export function contractInjection(slugs) {
  const sections = slugs.map((slug) => {
    // Intake releases live in registry/releases; the Gate-C blocks only have a compiler contract.
    const release = join(ROOT, "registry", "releases", `block.${slug}`, "1.0.0");
    const dir = existsSync(join(release, "contract.json")) ? release : join(ROOT, "registry", "contracts", `block.${slug}`);
    const contract = JSON.parse(readFileSync(join(dir, "contract.json"), "utf8"));
    const intake = existsSync(join(dir, "intake.json")) ? JSON.parse(readFileSync(join(dir, "intake.json"), "utf8")) : {};
    const example = readFileSync(join(dir, "example.tsx"), "utf8");
    const sig = contract.signatures[0];
    const props = sig.props.map((p) => `  ${p.name}${p.required ? "" : "?"}: ${p.type}`).join("\n");
    const declarations = Object.entries(contract.declarations)
      .map(([key, text]) => `// ${key}\n${text}`).join("\n\n");
    return [
      `=== COMPONENT ${contract.symbol} (${slug}) ===`,
      `import: import { ${contract.symbol} } from "${contract.importPath}";`,
      `dependencies: ${contract.dependencies.map((d) => `${d.package}@${d.version}`).join(", ")}`,
      `capabilities: ${(intake.capabilities ?? []).join(", ")}`,
      `suitable for: ${(intake.suitableFor ?? []).join("; ")}`,
      `limitations: ${(intake.limitations ?? []).join(" ")}`,
      `EXACT PROPS:\n${props}`,
      `EXACT TYPE DECLARATIONS:\n${declarations}`,
      `CANONICAL EXAMPLE:\n${example}`,
      "",
    ].join("\n");
  });
  return sections.join("\n");
}

const oldPrompt = contractM2(REQUEST);
const selected = ["sushi-conveyor", "product-detail", "magnetic-button"];
const injected = contractInjection(selected);
const newPrompt = `${oldPrompt}\n\n${injected}`;

const analysis = {
  selected_components: selected,
  old_prompt: {
    bytes: oldPrompt.length,
    exact_prop_types_included: true,        // prose types, hand-written
    compiler_extracted_props: false,
    exact_type_declarations: false,
    canonical_example_file: false,
    canonical_source: false,
    dependencies_and_versions: false,
    capabilities_and_limitations: false,
  },
  new_prompt: {
    bytes: newPrompt.length,
    compiler_extracted_props: true,
    exact_type_declarations: true,
    canonical_example_file: true,
    dependencies_and_versions: true,
    capabilities_and_limitations: true,
    canonical_source: false, // still not injected; measured next, not enabled
  },
  delta: {
    added_bytes: newPrompt.length - oldPrompt.length,
    note: "Same model, same request: only the component contract text changes. Not run as a generation experiment (the milestone forbids new generation).",
  },
  finding: "M1/M2 prompts hand-wrote prop shapes and never injected the compiler-extracted contract, the canonical example, dependencies, limitations or source, even though component-contract.mjs and registry.retrieve already provide them.",
};

writeFileSync(join(OUT, "old-prompt.txt"), oldPrompt);
writeFileSync(join(OUT, "new-prompt.txt"), newPrompt);
writeFileSync(join(OUT, "report.json"), JSON.stringify(analysis, null, 2) + "\n");
console.log(JSON.stringify({ old_bytes: analysis.old_prompt.bytes, new_bytes: analysis.new_prompt.bytes, added: analysis.delta.added_bytes }, null, 2));
