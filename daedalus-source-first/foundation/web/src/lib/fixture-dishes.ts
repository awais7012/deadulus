// CONTROLLER-AUTHORED FIXTURE DATA (not model output, not MySQL).
// The integration fixture in src/pages/Fixture.tsx needs domain-compatible food records to prove the
// component path can preserve design; the project's MySQL catalogue is a pottery studio, so the
// semantic gate rejects it for food-bound components (see src/lib/semantics.ts and the gate panel in
// the fixture). Provenance: authored for this fixture; images are the repository's neutral local
// plate asset (/sushi-plate.svg), which is controller-authored too.
import type { ConveyorDish } from "@/components/blocks/sushi-conveyor/sushi-conveyor-menu";
import type { Dish } from "@/components/blocks/dish-orbit-carousel/dish-orbit-carousel";
import type { DetailItem } from "@/components/blocks/product-detail/product-detail";

export interface FixtureDish {
  id: string;
  title: string;
  subtitle: string;
  price: number;
  tier: 1 | 2 | 3 | 4 | 5;
  description: string;
  details: string[];
  ingredients: string[];
  rating: number;
  chef: string;
  kitchen: string;
  likes: number;
  accent: string;
  image: string;
}

const PLATE = "/sushi-plate.svg";

export const FIXTURE_DISHES: FixtureDish[] = [
  {
    id: "salmon-nigiri", title: "Char grill", subtitle: "Salmon nigiri", price: 4.2, tier: 2,
    description: "Two slices of cured salmon over seasoned rice, brushed with nikiri and finished with pickled ginger.",
    details: ["2 pieces", "Fish", "Chef's pick"], ingredients: ["Salmon", "Rice", "Ginger"],
    rating: 4.8, chef: "Mara Lind", kitchen: "Ember Counter", likes: 96, accent: "#f6a37c", image: PLATE,
  },
  {
    id: "dragon-roll", title: "Dragon", subtitle: "Roll", price: 8.5, tier: 5,
    description: "Shrimp tempura roll draped in avocado, finished with eel sauce and toasted sesame.",
    details: ["4 pieces", "Shellfish", "Wheat"], ingredients: ["Shrimp", "Avocado", "Eel sauce"],
    rating: 4.6, chef: "Teo Ashe", kitchen: "The Greenhouse Table", likes: 88, accent: "#bcd98e", image: PLATE,
  },
  {
    id: "tuna-nigiri", title: "Lean red", subtitle: "Tuna nigiri", price: 6.8, tier: 4,
    description: "Lean red tuna over warm rice on a black lacquer plate.",
    details: ["2 pieces", "Fish"], ingredients: ["Tuna", "Rice", "Wasabi"],
    rating: 4.7, chef: "Ilse Noor", kitchen: "Saltwater Kitchen", likes: 71, accent: "#f2a6c6", image: PLATE,
  },
  {
    id: "edamame", title: "Sea salt", subtitle: "Edamame", price: 3.2, tier: 1,
    description: "Steamed soybean pods with flaky sea salt.",
    details: ["1 bowl", "Soy", "Vegan"], ingredients: ["Edamame", "Sea salt"],
    rating: 4.3, chef: "Rafa Okoye", kitchen: "Pergola Cafe", likes: 64, accent: "#f5d26a", image: PLATE,
  },
  {
    id: "mochi", title: "Matcha", subtitle: "Mochi", price: 5.4, tier: 3,
    description: "Matcha and strawberry mochi ice cream, one of each.",
    details: ["2 pieces", "Milk", "Dessert"], ingredients: ["Mochi", "Matcha", "Strawberry"],
    rating: 4.5, chef: "June Park", kitchen: "Morning Room", likes: 120, accent: "#9fcbe8", image: PLATE,
  },
];

export const FIXTURE_CONVEYOR: ConveyorDish[] = FIXTURE_DISHES.map((dish) => ({
  id: dish.id,
  name: `${dish.subtitle}`,
  description: dish.description,
  price: `$${dish.price.toFixed(2)}`,
  tier: dish.tier,
  image: dish.image,
  details: dish.details,
}));

export const FIXTURE_ORBIT: Dish[] = FIXTURE_DISHES.map((dish) => ({
  title: dish.title,
  subtitle: dish.subtitle,
  label: dish.subtitle,
  image: dish.image,
  alt: dish.description,
  eyebrow: `#${dish.tier} Most loved dish`,
  rating: dish.rating,
  chef: dish.chef,
  kitchen: dish.kitchen,
  description: dish.description,
  likes: dish.likes,
  ingredients: dish.ingredients,
  accent: dish.accent,
}));

export function fixtureDetail(id: string): DetailItem | null {
  const dish = FIXTURE_DISHES.find((row) => row.id === id);
  if (!dish) return null;
  return {
    id: dish.id,
    title: dish.subtitle,
    description: dish.description,
    category: dish.details.join(" · "),
    image: dish.image,
    priceLabel: `$${dish.price.toFixed(2)}`,
  };
}
