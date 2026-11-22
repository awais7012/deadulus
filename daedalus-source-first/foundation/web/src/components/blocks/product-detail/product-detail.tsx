import "./motion.css";
import { useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export interface DetailItem {
  id: string | number;
  title: string;
  description?: string;
  category?: string;
  image?: string;
  priceLabel: string;
}

export interface ProductDetailProps {
  item: DetailItem | null;
  onDismiss: () => void;
  action?: { label: string; onActivate: (item: DetailItem) => void };
}

function DetailImage({ src, title }: { src: string; title: string }) {
  const [failed, setFailed] = useState(false);
  return failed ? null : <img src={src} alt={title} onError={() => setFailed(true)}
    className="max-h-64 w-full rounded-md object-cover" />;
}

export function ProductDetail({ item, onDismiss, action }: ProductDetailProps) {
  const opener = useRef<HTMLElement | null>(null);
  return <Dialog open={item !== null} onOpenChange={open => { if (!open) onDismiss(); }}>
    {item && <DialogContent className="ds-product-detail max-h-[85dvh] w-[min(90vw,500px)] overflow-y-auto rounded-lg"
      onOpenAutoFocus={() => { opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null; }}
      onCloseAutoFocus={event => { if (opener.current?.isConnected) { event.preventDefault(); opener.current.focus(); } }}>
      <DialogHeader className="text-left">
        {item.category && <Badge variant="secondary" className="mb-2 w-fit">{item.category}</Badge>}
        <DialogTitle className="pr-6 text-2xl">{item.title}</DialogTitle>
        <DialogDescription>{item.description || item.priceLabel}</DialogDescription>
      </DialogHeader>
      {item.image && <DetailImage key={item.image} src={item.image} title={item.title} />}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
        <span className="text-xl font-semibold tabular-nums">{item.priceLabel}</span>
        {action && <Button onClick={() => action.onActivate(item)}>{action.label}</Button>}
      </div>
      <DialogFooter><DialogClose asChild><Button variant="secondary">Done</Button></DialogClose></DialogFooter>
    </DialogContent>}
  </Dialog>;
}
