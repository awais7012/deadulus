import type { ComponentProps } from "react";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

function ItemGroup({ className, ...props }: ComponentProps<"div">) {
  return <div role="list" className={cn("flex flex-col gap-2", className)} {...props} />;
}

function Item({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      role="listitem"
      className={cn(
        "flex items-start gap-3 rounded-lg border bg-card p-3 text-card-foreground",
        className,
      )}
      {...props}
    />
  );
}

function ItemMedia({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground [&>svg]:size-4",
        className,
      )}
      {...props}
    />
  );
}

function ItemContent({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("flex flex-1 flex-col gap-0.5", className)} {...props} />;
}

function ItemTitle({ className, ...props }: ComponentProps<"p">) {
  return <p className={cn("text-sm font-medium leading-tight", className)} {...props} />;
}

function ItemDescription({ className, ...props }: ComponentProps<"p">) {
  return <p className={cn("text-sm text-muted-foreground", className)} {...props} />;
}

function ItemActions({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("ml-auto flex items-center gap-1", className)} {...props} />;
}

function ItemHeader({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("flex items-center justify-between gap-2 px-1", className)} {...props} />;
}

function ItemFooter({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("flex items-center justify-between gap-2 px-1", className)} {...props} />;
}

function ItemSeparator({ className, ...props }: ComponentProps<typeof Separator>) {
  return <Separator className={cn(className)} {...props} />;
}

export {
  ItemGroup,
  Item,
  ItemMedia,
  ItemContent,
  ItemTitle,
  ItemDescription,
  ItemActions,
  ItemHeader,
  ItemFooter,
  ItemSeparator,
};
