// Explicit, validated response contract for the catalogue API. The single source of truth
// used by the typed API client, the data hook and the catalogue block (no `any`, no assertions).

export class AdapterError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AdapterError";
  }
}

declare module "@/lib/contracts/products" {
  interface Product { sizes?: ProductSize[] }
}

export interface ProductSize {
  label: string;
  price?: number;
  rating?: number;
  reviews?: number;
  stock?: number;
  soldOut?: boolean;
}

export interface Product {
  id: number | string;
  name: string;
  description?: string;
  category?: string;
  price: number;
  currency?: string;
  imageUrl?: string | null;
}

function asRecord(value: unknown, where: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new AdapterError(`${where} is not an object`);
  }
  return value as Record<string, unknown>;
}

export function parseProducts(value: unknown): Product[] {
  if (!Array.isArray(value)) throw new AdapterError("Expected an array of products");
  return value.map((row, index) => {
    const record = asRecord(row, `Product ${index}`);
    if (typeof record.id !== "number" && typeof record.id !== "string") {
      throw new AdapterError(`Product ${index} has no valid id`);
    }
    if (typeof record.name !== "string" || record.name.length === 0) {
      throw new AdapterError(`Product ${index} has no name`);
    }
    const price = typeof record.price === "number" ? record.price : Number(record.price);
    if (!Number.isFinite(price)) throw new AdapterError(`Product ${index} has an invalid price`);
    return {
      id: record.id,
      name: record.name,
      description: typeof record.description === "string" ? record.description : undefined,
      category: typeof record.category === "string" ? record.category : undefined,
      price,
      ...(Array.isArray(record.sizes)
        ? {
            sizes: (record.sizes as unknown[])
              .filter((v): v is Record<string, unknown> => !!v && typeof v === "object"
                && typeof (v as Record<string, unknown>).label === "string"
                && String((v as Record<string, unknown>).label).trim() !== "")
              .map((v) => ({
                label: String(v.label),
                ...(typeof v.price === "number" ? { price: v.price } : {}),
                ...(typeof v.rating === "number" ? { rating: v.rating } : {}),
                ...(typeof v.reviews === "number" ? { reviews: v.reviews } : {}),
                ...(typeof v.stock === "number" ? { stock: v.stock } : {}),
                ...(typeof v.soldOut === "boolean" ? { soldOut: v.soldOut } : {}),
              })),
          }
        : {}),
      currency: typeof record.currency === "string" ? record.currency : undefined,
      imageUrl: typeof record.image_url === "string" && record.image_url ? record.image_url : null,
    };
  });
}
