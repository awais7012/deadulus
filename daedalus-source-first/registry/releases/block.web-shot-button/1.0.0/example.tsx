import { ArrowRight } from "lucide-react";
import { WebShotButton } from "@/components/blocks/web-shot-button/web-shot-button";

export const Example = () => (
  <div className="grid min-h-[220px] place-items-center p-8">
    <WebShotButton onClick={() => undefined}>
      Explore components
      <ArrowRight />
    </WebShotButton>
  </div>
);
