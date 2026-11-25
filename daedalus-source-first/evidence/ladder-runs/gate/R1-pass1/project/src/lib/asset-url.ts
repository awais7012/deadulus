/** Resolve a catalogue asset path against the page base so sub-path serving works. */
export function resolveAsset(src: string | null | undefined, base: string): string | null {
  if (!src) return null;
  if (/^[a-z]+:/i.test(src) || src.startsWith("//") || src.startsWith("data:")) return src;
  const prefix = base.endsWith("/") ? base.slice(0, -1) : base;
  if (!prefix || prefix === ".") return src.startsWith("/") ? src : `/${src}`;
  if (src.startsWith(prefix + "/")) return src;
  return prefix + (src.startsWith("/") ? src : `/${src}`);
}
