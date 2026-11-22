import { DishOrbitCarousel, type Dish } from "@/components/blocks/dish-orbit-carousel/dish-orbit-carousel";

const dishes: Dish[] = [
  {
    title: "Char grill",
    subtitle: "Ribeye",
    image: "/sushi-plate.svg",
    rating: 4.9,
    chef: "Chef Mara Lind",
    kitchen: "Ember Counter",
    description: "Dry-aged for 28 days, seared over charcoal and rested in brown butter.",
    likes: 96,
    ingredients: ["Ribeye", "Fries", "Broccoli"],
    accent: "#f6a37c",
  },
  {
    title: "Garden",
    subtitle: "Salmon",
    image: "/sushi-plate.svg",
    rating: 4.3,
    chef: "Chef Teo Ashe",
    kitchen: "The Greenhouse Table",
    description: "Citrus-cured salmon over rocket, frisée and avocado, with a dill dressing.",
    likes: 71,
    ingredients: ["Cured salmon", "Avocado", "Rocket"],
    accent: "#f2a6c6",
  },
  {
    title: "Black lentil",
    subtitle: "Sea bass",
    image: "/sushi-plate.svg",
    rating: 4.6,
    chef: "Chef Ilse Noor",
    kitchen: "Saltwater Kitchen",
    description: "Crisp-skin sea bass on beluga lentils with a jammy egg.",
    likes: 88,
    ingredients: ["Sea bass", "Beluga lentils", "Soft egg"],
    accent: "#bcd98e",
  },
];

export const Example = () => (
  <DishOrbitCarousel dishes={dishes} height="100svh" onOrder={() => undefined} />
);
