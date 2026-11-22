// Typed visual-composition contract loader, validator and readiness evaluator.
// A component declares what it needs to *look* right; retrieval/planning must respect it, and the
// visual acceptance gate reports the consequences instead of treating a functional pass as visual.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const STATES = ["ready", "degraded", "incompatible"];

export function loadVisualContracts(root) {
  const file = join(root, "registry", "visual-composition.json");
  if (!existsSync(file)) throw new Error("missing registry/visual-composition.json");
  const parsed = JSON.parse(readFileSync(file, "utf8"));
  const problems = [];
  for (const [id, contract] of Object.entries(parsed.components ?? {})) {
    if (typeof contract.role !== "string") problems.push(`${id}: role required`);
    if (!contract.layout || typeof contract.layout.fillsViewport !== "boolean") problems.push(`${id}: layout.fillsViewport required`);
    if (!Array.isArray(contract.requiredAssets)) problems.push(`${id}: requiredAssets must be an array`);
    for (const asset of contract.requiredAssets ?? []) {
      if (typeof asset.slot !== "string" || typeof asset.kind !== "string" || typeof asset.degradedIfMissing !== "boolean") {
        problems.push(`${id}: every requiredAssets entry needs slot, kind, degradedIfMissing`);
      }
    }
    if (!contract.typography || typeof contract.typography.minTextPx !== "number") problems.push(`${id}: typography.minTextPx required`);
    if (!contract.colour || !Array.isArray(contract.colour.tokens)) problems.push(`${id}: colour.tokens required`);
    if (!contract.customization || !Array.isArray(contract.customization.forbidden)) problems.push(`${id}: customization.forbidden required`);
    if (!contract.responsive || typeof contract.responsive.stackBelowPx !== "number") problems.push(`${id}: responsive.stackBelowPx required`);
    if (!Array.isArray(contract.interactions)) problems.push(`${id}: interactions must be an array`);
    if (!contract.domainAssumptions || typeof contract.domainAssumptions.requestPattern !== "string") problems.push(`${id}: domainAssumptions.requestPattern required`);
    if (!contract.composition) problems.push(`${id}: composition required`);
  }
  if (problems.length) throw new Error(`visual composition invalid: ${problems.join("; ")}`);
  return parsed;
}

/**
 * May this component be composed for this request, and is it visually complete?
 * @param {object} contract
 * @param {{ request?: string, assets?: "photo"|"bundled-neutral"|"none" }} context
 */
export function visualReadiness(contract, context = {}) {
  const reasons = [];
  const request = context.request ?? "";
  let state = "ready";
  if (request && !new RegExp(contract.domainAssumptions.requestPattern, "i").test(request)) {
    return {
      state: "incompatible",
      reasons: [`request does not match this component's domain (${contract.domainAssumptions.categories.join(", ")})`],
    };
  }
  const assets = context.assets ?? "none";
  const needsPhotography = (contract.requiredAssets ?? []).some((asset) => asset.kind === "product-photography" && asset.degradedIfMissing);
  if (needsPhotography && assets !== "photo") {
    state = "degraded";
    reasons.push(assets === "bundled-neutral"
      ? "required product photography is missing; a bundled neutral asset is shown instead (degraded visual fidelity)"
      : "required product photography is missing and no asset is available at all");
  }
  return { state, reasons };
}

/** Composition rules: a parent must not constrain or restyle a full-bleed component. */
export function compositionProblems(contract, parentClasses = []) {
  const problems = [];
  const joined = parentClasses.join(" ");
  for (const rule of contract.constraints?.mustNotBeWrappedIn ?? []) {
    const head = rule.replace("\\*", "*").replace("*", "");
    if (head && joined.includes(head)) problems.push(`mounted inside a parent that breaks the contract (${rule})`);
  }
  return problems;
}
