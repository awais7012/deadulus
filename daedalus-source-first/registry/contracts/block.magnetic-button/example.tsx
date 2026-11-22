import { MagneticButton } from "@/components/blocks/magnetic-button";
export function CallToAction({ open }: { open: () => void }) {
  return <MagneticButton maxDistance={24} strength={0.6} onClick={open}>Explore the collection</MagneticButton>;
}
