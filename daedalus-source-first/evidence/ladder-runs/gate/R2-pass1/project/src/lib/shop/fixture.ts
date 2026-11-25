// FIXTURE — 12 demonstration shirts. NOT model output and NOT live catalogue data.
// `id` is stable and separate from the display name; `assetId` points into the local library and was
// chosen by scripts/lib/asset-search.mjs (shirts category, no repeats). Sizes carry NO stock figure, so
// nothing in the UI may claim availability.
export interface FixtureProduct {
  id: string;
  name: string;
  category: string;
  price: number;
  copy: string;
  assetId: string;
  sizes: string[];
}

export const FIXTURE_PRODUCTS: FixtureProduct[] = [
  {
    "id": "shirt-01",
    "name": "Everyday Oxford",
    "category": "oxford",
    "price": 59,
    "copy": "Mid-weight cotton with a soft roll collar.",
    "assetId": "shirts-01",
    "sizes": [
      "S",
      "M",
      "L",
      "XL"
    ]
  },
  {
    "id": "shirt-02",
    "name": "Weekend Tee",
    "category": "tee",
    "price": 29,
    "copy": "Heavy jersey, straight cut.",
    "assetId": "shirts-02",
    "sizes": [
      "S",
      "M",
      "L",
      "XL"
    ]
  },
  {
    "id": "shirt-03",
    "name": "Highland Flannel",
    "category": "flannel",
    "price": 79,
    "copy": "Brushed cotton, warm without weight.",
    "assetId": "shirts-03",
    "sizes": [
      "S",
      "M",
      "L",
      "XL"
    ]
  },
  {
    "id": "shirt-04",
    "name": "Poplin Dress Shirt",
    "category": "poplin",
    "price": 69,
    "copy": "Crisp poplin with a clean placket.",
    "assetId": "shirts-04",
    "sizes": [
      "S",
      "M",
      "L",
      "XL"
    ]
  },
  {
    "id": "shirt-05",
    "name": "Chambray Work Shirt",
    "category": "chambray",
    "price": 65,
    "copy": "Washed chambray that softens with wear.",
    "assetId": "shirts-05",
    "sizes": [
      "S",
      "M",
      "L",
      "XL"
    ]
  },
  {
    "id": "shirt-06",
    "name": "Linen Camp Shirt",
    "category": "linen",
    "price": 55,
    "copy": "Breathable linen for hot days.",
    "assetId": "shirts-06",
    "sizes": [
      "S",
      "M",
      "L",
      "XL"
    ]
  },
  {
    "id": "shirt-07",
    "name": "Brushed Overshirt",
    "category": "overshirt",
    "price": 85,
    "copy": "A shirt-jacket hybrid in brushed twill.",
    "assetId": "shirts-07",
    "sizes": [
      "S",
      "M",
      "L",
      "XL"
    ]
  },
  {
    "id": "shirt-08",
    "name": "Heavy Henley",
    "category": "henley",
    "price": 45,
    "copy": "Ribbed cotton with a three-button placket.",
    "assetId": "shirts-08",
    "sizes": [
      "S",
      "M",
      "L",
      "XL"
    ]
  },
  {
    "id": "shirt-09",
    "name": "Camp Collar Shirt",
    "category": "camp",
    "price": 49,
    "copy": "An open collar that sits flat.",
    "assetId": "shirts-09",
    "sizes": [
      "S",
      "M",
      "L",
      "XL"
    ]
  },
  {
    "id": "shirt-10",
    "name": "Merino Knit Polo",
    "category": "knit",
    "price": 89,
    "copy": "Fine merino, knitted in one piece.",
    "assetId": "shirts-10",
    "sizes": [
      "S",
      "M",
      "L",
      "XL"
    ]
  },
  {
    "id": "shirt-11",
    "name": "Oxford Slim",
    "category": "oxford",
    "price": 62,
    "copy": "A slimmer cut of the classic oxford.",
    "assetId": "shirts-11",
    "sizes": [
      "S",
      "M",
      "L",
      "XL"
    ]
  },
  {
    "id": "shirt-12",
    "name": "Relaxed Flannel",
    "category": "flannel",
    "price": 75,
    "copy": "A relaxed flannel in a wider cut.",
    "assetId": "shirts-12",
    "sizes": [
      "S",
      "M",
      "L",
      "XL"
    ]
  }
];

export const FIXTURE_CATEGORIES = [...new Set(FIXTURE_PRODUCTS.map((p) => p.category))].sort();

export const fixtureImage = (product: FixtureProduct, ext = "webp"): string =>
  `/media/library/${product.assetId}.${ext}`;
