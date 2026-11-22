import type { ComponentProps } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

function InputGroup({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      role="group"
      className={cn(
        "flex w-full items-stretch rounded-md border border-input bg-background shadow-sm focus-within:ring-1 focus-within:ring-ring",
        "[&>input]:border-0 [&>input]:shadow-none [&>input]:focus-visible:ring-0",
        "[&>textarea]:border-0 [&>textarea]:shadow-none [&>textarea]:focus-visible:ring-0",
        className,
      )}
      {...props}
    />
  );
}

function InputGroupAddon({
  className,
  align = "inline-start",
  ...props
}: ComponentProps<"div"> & { align?: "inline-start" | "inline-end" }) {
  return (
    <div
      className={cn(
        "flex items-center px-3 text-sm text-muted-foreground",
        align === "inline-end" && "order-last",
        className,
      )}
      {...props}
    />
  );
}

function InputGroupInput({ className, ...props }: ComponentProps<typeof Input>) {
  return <Input className={cn("flex-1", className)} {...props} />;
}

function InputGroupTextarea({ className, ...props }: ComponentProps<typeof Textarea>) {
  return <Textarea className={cn("flex-1", className)} {...props} />;
}

export { InputGroup, InputGroupAddon, InputGroupInput, InputGroupTextarea };
