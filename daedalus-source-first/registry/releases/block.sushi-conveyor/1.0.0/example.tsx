import { SushiConveyorMenu, type ConveyorDish } from "@/components/blocks/sushi-conveyor/sushi-conveyor-menu";

const dishes: ConveyorDish[] = [
  {
    id: "salmon-nigiri",
    name: "Salmon nigiri",
    price: "$4.20",
    tier: 2,
    description: "Two slices of fresh salmon over seasoned rice, with pickled ginger.",
    details: ["2 pieces", "Fish", "Chef's pick"],
    image: "/sushi-plate.svg",
  },
  {
    id: "dragon-roll",
    name: "Dragon roll",
    price: "$8.50",
    tier: 5,
    description: "Shrimp tempura roll draped in avocado, finished with eel sauce.",
    details: ["4 pieces", "Shellfish", "Wheat"],
    image: "/sushi-plate.svg",
  },
  {
    id: "edamame",
    name: "Salted edamame",
    price: "$3.20",
    tier: 1,
    description: "A small bowl of steamed soybean pods with flaky sea salt.",
    details: ["1 bowl", "Soy", "Vegan"],
    image: "/sushi-plate.svg",
  },
];

export const Example = () => (
  <SushiConveyorMenu
    items={dishes}
    eyebrow="Kaiten · Lunch belt"
    heading="A sushi belt that keeps turning, right on the page."
    caption="Hover to stop the belt, flick to spin it, pick a plate to order."
    autoplay
    onAdd={() => undefined}
  />
);
