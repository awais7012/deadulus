import { MODEL_ABOUT, MODEL_BRAND } from "@/lib/shop/fixture";

export function ShopAboutPage() {
  return (
    <section className="mx-auto w-full max-w-3xl px-6 py-10">
      <h1 className="text-2xl font-semibold">About {MODEL_BRAND}</h1>
      <p className="pt-4 text-sm leading-6">{MODEL_ABOUT}</p>
    </section>
  );
}
