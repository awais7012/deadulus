import type { ProductPageContent } from "@/lib/product-page";

export const content: ProductPageContent = {
  brand: "Premium Footwear",
  eyebrow: "Limited Edition",
  heading: "Elevate Your Style",
  intro: "Experience the ultimate comfort and style with our premium sneakers. Designed for the discerning fashionista.",
  details: [
    { label: "Material", value: "100% Premium Leather" },
    { label: "Weight", value: "Lightweight and Durable" },
    { label: "Craftsmanship", value: "Handcrafted in Italy" }
  ],
  note: "Available in select sizes and colourways. Order now and get free shipping!"
};

export function ProductStory() {
  return (
    <section data-generated-story="true" className="mx-auto w-full max-w-3xl px-6 py-16">
      <p className="text-lg text-muted-foreground mb-4">
        Our premium sneakers are not just shoes; they are a statement of your style and taste. Each pair is meticulously crafted from the finest materials, ensuring durability and comfort. Experience the perfect blend of fashion and functionality with our premium footwear.
      </p>
      <p className="text-lg text-muted-foreground mb-4">
        Whether you're hitting the streets or attending a high-profile event, our premium sneakers are designed to make a lasting impression. With a focus on quality and craftsmanship, we ensure that every pair is a true work of art.
      </p>
      <p className="text-lg text-muted-foreground mb-4">
        Elevate your wardrobe with our premium sneakers. Order now and step into a world of luxury and style.
      </p>
    </section>
  );
}
