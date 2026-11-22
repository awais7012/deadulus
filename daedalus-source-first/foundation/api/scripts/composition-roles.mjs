// Composition-role contract (registry-driven). Distinguishes what a component *is* in a page:
//   application-shell — owns the full-page frame; satisfies page chrome by itself
//   page-section      — a complete region that needs a page around it
//   widget            — a component mounted inside a section
//   feature           — a workflow/feature capability (no layout of its own)
// Roles live in registry/composition-roles.json, never hardcoded in the pipeline.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

/** @typedef {"application-shell" | "page-section" | "widget" | "feature"} Role */
/** @typedef {{ role: Role, fillsViewport?: boolean, note?: string }} CompositionRole */
/** @typedef {{ version: number, components: Record<string, CompositionRole> }} RoleRegistry */

/** @type {Role[]} */
export const ROLES = ["application-shell", "page-section", "widget", "feature"];

/** @returns {RoleRegistry} */
export function loadCompositionRoles(root) {
  const file = join(root, "registry", "composition-roles.json");
  if (!existsSync(file)) throw new Error("missing registry/composition-roles.json");
  const parsed = JSON.parse(readFileSync(file, "utf8"));
  const problems = [];
  if (!Array.isArray(parsed.roles) || parsed.roles.join() !== ROLES.join()) problems.push("roles list mismatch");
  for (const [id, entry] of Object.entries(parsed.components ?? {})) {
    if (!ROLES.includes(entry.role)) problems.push(`${id}: unknown role ${entry.role}`);
    if (typeof entry.fillsViewport !== "boolean") problems.push(`${id}: fillsViewport must be boolean`);
  }
  // Every active release must declare a role: no silent defaults.
  const activeDir = join(root, "registry", "active");
  const active = existsSync(activeDir)
    ? readdirSync(activeDir).filter((name) => name.endsWith(".json")).map((name) => name.slice(0, -5))
    : [];
  for (const id of active) if (!parsed.components?.[id]) problems.push(`${id}: missing composition role`);
  if (problems.length) throw new Error(`composition roles invalid: ${problems.join("; ")}`);
  return parsed;
}

/**
 * Chrome a shell already provides. General rule: any selected application-shell satisfies page
 * chrome (navigation, hero, footer), so a full-screen dashboard is not asked to add them.
 */
export const CHROME = ["nav", "hero", "footer"];

/**
 * @param {Array<{ type: string, status: string, chosen: { id: string } | null }>} retrieval
 * @param {RoleRegistry} roles
 */
export function resolveChrome(retrieval, roles) {
  const shells = retrieval
    .filter((entry) => entry.status === "supported" && entry.chosen && roles.components[entry.chosen.id]?.role === "application-shell")
    .map((entry) => entry.chosen.id);
  if (!shells.length) return { shells: [], suppressed: [] };
  const suppressed = CHROME.filter((type) => {
    const requirement = retrieval.find((entry) => entry.type === type);
    return !requirement || requirement.status === "NO_MATCH";
  });
  return { shells, suppressed };
}
