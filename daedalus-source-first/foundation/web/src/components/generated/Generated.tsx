/**
 * Slot for a generated page. Gate D overwrites this file with Qwen's output.
 * The default implementation is intentionally inert so the route always builds.
 */
export default function Generated() {
  return (
    <section className="space-y-2">
      <h1 className="text-2xl font-semibold tracking-tight">Generated page</h1>
      <p className="text-muted-foreground">No generated page has been produced yet.</p>
    </section>
  );
}
