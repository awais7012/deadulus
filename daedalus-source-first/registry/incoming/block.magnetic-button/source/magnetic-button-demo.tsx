import { MagneticButton } from "@/components/ui/magnetic-button";
import { Send } from "lucide-react";

export default function MagneticButtonDemo() {
  const handleClick = () => {
    console.log("clicked");
  };

  return (
    <div className="grid place-items-center py-10">
      <MagneticButton onClick={handleClick}>
        <span className="inline-flex items-center gap-2">
          Follow @mannupaaji
          <Send className="size-4" />
        </span>
      </MagneticButton>
    </div>
  );
}
