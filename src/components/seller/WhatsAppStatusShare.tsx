import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Loader2, Share2 } from "lucide-react";
import { toast } from "sonner";
import { chunk, makeStatusCard, StatusCardProduct } from "@/lib/statusCards";
import { isAvailableToday } from "@/lib/menuDays";

type P = StatusCardProduct & { is_active?: boolean; stock?: number; menu_days?: number[] | null };

export default function WhatsAppStatusShare({ products, shopName }: { products: P[]; shopName: string }) {
  const eligible = useMemo(
    () => products.filter((p) => p.is_active !== false && (p.stock ?? 1) > 0 && isAvailableToday(p.menu_days)),
    [products],
  );
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);
  const [batches, setBatches] = useState<File[][]>([]);
  const [next, setNext] = useState(0);

  const onOpen = (o: boolean) => {
    setOpen(o);
    if (o) { setSelected(new Set(eligible.map((p) => p.id))); setBatches([]); setNext(0); }
  };

  const shareBatch = async (files: File[], idx: number, total: number) => {
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (nav.share && nav.canShare?.({ files })) {
      try {
        await nav.share({ files, title: shopName });
        setNext(idx + 1);
        if (idx + 1 < total) toast.success(`Batch ${idx + 1} shared. Tap "Share batch ${idx + 2}" next.`);
      } catch (e: any) {
        if (e?.name !== "AbortError") toast.error("Sharing failed. Please try again.");
      }
    } else {
      files.forEach((f) => {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(f); a.download = f.name; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      });
      setNext(idx + 1);
      toast.info("Pictures downloaded. Send them to your phone and post them to WhatsApp Status from the gallery.");
    }
  };

  const prepare = async () => {
    const list = eligible.filter((p) => selected.has(p.id));
    if (!list.length) return toast.error("Pick at least one product.");
    const files: File[] = [];
    for (let i = 0; i < list.length; i++) {
      setBusy(`Preparing ${i + 1} of ${list.length}…`);
      files.push(await makeStatusCard(list[i], shopName));
    }
    setBusy(null);
    const b = chunk(files);
    setBatches(b); setNext(0);
    await shareBatch(b[0], 0, b.length);
  };

  const toggle = (id: string) =>
    setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });

  return (
    <Dialog open={open} onOpenChange={onOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2"><Share2 className="h-4 w-4" />Share to WhatsApp Status</Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Share to WhatsApp Status</DialogTitle>
          <DialogDescription>
            We'll make a picture for each product with its price and link. Pick WhatsApp, then "My status", then Send — all post at once.
          </DialogDescription>
        </DialogHeader>
        {eligible.length === 0 ? (
          <p className="text-sm text-muted-foreground">No products available to share today.</p>
        ) : (
          <>
            <div className="flex justify-between text-sm">
              <span>{selected.size} of {eligible.length} selected</span>
              <button className="text-primary underline" onClick={() =>
                setSelected(selected.size === eligible.length ? new Set() : new Set(eligible.map((p) => p.id)))}>
                {selected.size === eligible.length ? "Clear all" : "Select all"}
              </button>
            </div>
            <div className="max-h-64 overflow-y-auto space-y-2 border rounded-md p-2">
              {eligible.map((p) => (
                <label key={p.id} className="flex items-center gap-3 text-sm cursor-pointer">
                  <Checkbox checked={selected.has(p.id)} onCheckedChange={() => toggle(p.id)} />
                  <span className="flex-1 truncate">{p.name}</span>
                  <span className="text-muted-foreground">₵{Number(p.price).toFixed(2)}</span>
                </label>
              ))}
            </div>
            {batches.length > 1 && next > 0 && next < batches.length ? (
              <Button onClick={() => shareBatch(batches[next], next, batches.length)}>
                Share batch {next + 1} of {batches.length}
              </Button>
            ) : (
              <Button onClick={prepare} disabled={!!busy || selected.size === 0} className="gap-2">
                {busy ? <><Loader2 className="h-4 w-4 animate-spin" />{busy}</> : <>Share {selected.size} to Status</>}
              </Button>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
