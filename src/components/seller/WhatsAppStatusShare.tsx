import { cur } from "@/lib/money";
import { useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Download, Loader2, Share2 } from "lucide-react";
import { toast } from "sonner";
import { chunk, makeStatusCard, shareStatusFiles, StatusCardProduct } from "@/lib/statusCards";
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
  const [sharing, setSharing] = useState(false);
  const preparation = useRef(0);

  const onOpen = (o: boolean) => {
    if (sharing) return;
    preparation.current += 1;
    setOpen(o);
    setBusy(null);
    if (o) { setSelected(new Set(eligible.map((p) => p.id))); setBatches([]); setNext(0); }
  };

  const shareBatch = async (files: File[], idx: number, total: number) => {
    if (sharing) return;
    setSharing(true);
    try {
        // No preparation or other awaited work before opening the share sheet.
        await shareStatusFiles(files);
        setNext(idx + 1);
        if (idx + 1 < total) toast.success(`Batch ${idx + 1} shared. Tap "Share batch ${idx + 2}" next.`);
    } catch (error: unknown) {
      const name = error instanceof Error ? error.name : "";
      if (name === "AbortError") return;
      if (name === "NotAllowedError") {
        toast.error("Your browser blocked picture sharing. Open this shop in Chrome or Safari, or download the pictures instead.");
      } else if (name === "NotSupportedError" || name === "TypeError") {
        toast.error("This browser cannot share these pictures. Download them instead and select them in WhatsApp Status.");
      } else {
        toast.error("The pictures could not be shared. Try the share button again, or download them instead.");
      }
    } finally {
      setSharing(false);
    }
  };

  const downloadBatch = (files: File[]) => {
      files.forEach((f) => {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(f); a.download = f.name; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      });
      toast.info("Pictures downloaded. Select them from your gallery in WhatsApp Status.");
  };

  const prepare = async () => {
    const list = eligible.filter((p) => selected.has(p.id));
    if (!list.length) { toast.error("Pick at least one product."); return; }
    const run = ++preparation.current;
    try {
      const files: File[] = [];
      for (let i = 0; i < list.length; i++) {
        if (preparation.current !== run) return;
        setBusy(`Preparing ${i + 1} of ${list.length}…`);
        files.push(await makeStatusCard(list[i]!, shopName));
      }
      if (preparation.current !== run) return;
      setBatches(chunk(files)); setNext(0);
    } catch {
      if (preparation.current === run) toast.error("Could not prepare the product pictures. Please try preparing them again.");
    } finally {
      if (preparation.current === run) setBusy(null);
    }
  };

  const toggle = (id: string) => {
    setBatches([]); setNext(0);
    setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  };
  const currentBatch = batches[Math.min(next, batches.length - 1)];

  return (
    <Dialog open={open} onOpenChange={onOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2"><Share2 className="h-4 w-4" />Share to WhatsApp Status</Button>
      </DialogTrigger>
      <DialogContent className="max-w-md max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Share to WhatsApp Status</DialogTitle>
          <DialogDescription>
            {shopName} · {eligible.length} available products
          </DialogDescription>
        </DialogHeader>
        {eligible.length === 0 ? (
          <p className="text-sm text-muted-foreground">No products available to share today.</p>
        ) : (
          <>
            <div className="flex justify-between text-sm">
              <span>{selected.size} of {eligible.length} selected</span>
              <Button variant="link" className="h-auto p-0" disabled={!!busy || sharing} onClick={() => {
                setBatches([]); setNext(0);
                setSelected(selected.size === eligible.length ? new Set() : new Set(eligible.map((p) => p.id)));
              }}>
                {selected.size === eligible.length ? "Clear all" : "Select all"}
              </Button>
            </div>
            <div className="max-h-64 overflow-y-auto space-y-2 border rounded-md p-2">
              {eligible.map((p) => (
                <label key={p.id} className="flex items-center gap-3 text-sm cursor-pointer">
                  <Checkbox disabled={!!busy || sharing} checked={selected.has(p.id)} onCheckedChange={() => toggle(p.id)} />
                  <span className="flex-1 truncate">{p.name}</span>
                  <span className="text-muted-foreground">{cur()}{Number(p.price).toFixed(2)}</span>
                </label>
              ))}
            </div>
            {currentBatch ? (
              <div className="space-y-2">
                <Button className="w-full gap-2" disabled={sharing} onClick={() => shareBatch(currentBatch, Math.min(next, batches.length - 1), batches.length)}>
                  {sharing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Share2 className="h-4 w-4" />}
                  {sharing ? "Sharing…" : next >= batches.length ? "Share again" : batches.length > 1 ? `Share batch ${next + 1} of ${batches.length}` : `Share ${currentBatch.length} to Status`}
                </Button>
                <Button variant="outline" className="w-full gap-2" disabled={sharing} onClick={() => downloadBatch(currentBatch)}>
                  <Download className="h-4 w-4" />Download pictures
                </Button>
              </div>
            ) : (
              <Button onClick={prepare} disabled={!!busy || selected.size === 0} className="gap-2">
                {busy ? <><Loader2 className="h-4 w-4 animate-spin" />{busy}</> : <>Prepare {selected.size} pictures</>}
              </Button>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
