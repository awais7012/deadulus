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
  const MOUNT_KEYS = ["capability", "component", "symbol", "adapter", "adapterImport", "content", "contentType", "contentFile", "page", "route", "inventory"];
  for (const [id, entry] of Object.entries(parsed.components ?? {})) {
    if (!ROLES.includes(entry.role)) problems.push(`${id}: unknown role ${entry.role}`);
    if (typeof entry.fillsViewport !== "boolean") problems.push(`${id}: fillsViewport must be boolean`);
    if (entry.mount) {
      for (const key of MOUNT_KEYS) {
        if (typeof entry.mount[key] !== "string" || !entry.mount[key]) problems.push(`${id}: mount.${key} must be a non-empty string`);
      }
      if (entry.mount.capability && !Array.isArray(parsed.mountRoles)) problems.push("mountRoles must list the roles that may carry a mount recipe");
      if (entry.mount.role && !ROLES.includes(entry.mount.role)) problems.push(`${id}: mount.role must be one of the declared roles`);
    }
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

/**
 * Section mounts declared by registry metadata. A component may carry a `mount` recipe; it is mounted
 * only when the plan actually asks for its capability, so no component id is special-cased in code.
 * @param {Array<{ type: string, status: string, chosen: { id: string, score?: number } | null }>} retrieval
 * @param {RoleRegistry} roles
 * @param {{ capabilities?: Array<{ type: string }> }} plan
 */
export function resolveMounts(retrieval, roles, plan) {
  const requested = new Set((plan?.capabilities ?? []).map((capability) => capability.type));
  const mounts = [];
  for (const entry of retrieval) {
    if (entry.status !== "supported" || !entry.chosen) continue;
    const mount = roles.components[entry.chosen.id]?.mount;
    if (!mount) continue;
    if (!requested.has(mount.capability)) continue;
    mounts.push({ id: entry.chosen.id, capability: entry.type, score: entry.chosen.score ?? null, ...mount });
  }
  return mounts;
}
