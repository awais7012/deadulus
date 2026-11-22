import type { ComponentProps } from "react";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

function ButtonGroup({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      role="group"
      className={cn(
        "inline-flex items-center [&>*]:rounded-none [&>*:first-child]:rounded-l-md [&>*:last-child]:rounded-r-md [&>*:not(:first-child)]:border-l-0",
        className,
      )}
      {...props}
    />
  );
}

function ButtonGroupSeparator({ className, ...props }: ComponentProps<typeof Separator>) {
  return <Separator orientation="vertical" className={cn("mx-0 h-auto self-stretch", className)} {...props} />;
}

function ButtonGroupText({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      className={cn(
        "inline-flex h-9 items-center border border-input bg-muted px-3 text-sm text-muted-foreground",
        className,
      )}
      {...props}
    />
  );
}

export { ButtonGroup, ButtonGroupSeparator, ButtonGroupText };
