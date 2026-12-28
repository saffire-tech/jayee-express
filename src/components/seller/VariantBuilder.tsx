import { curLabel } from "@/lib/money";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { X } from "lucide-react";
import ImageUpload from "./ImageUpload";
import BarcodeField from "@/components/pos/BarcodeField";
import { buildCombos, rowsToSave, uniq, type ComboRow } from "@/lib/variantCombos";
import type { ProductVariantInput } from "./ProductForm";

const QUICK_SIZES = [["S", "M", "L", "XL"], ["38", "39", "40", "41", "42", "43", "44", "45"]];

function TagInput({ label, placeholder, values, onChange, quick }: { label: string; placeholder: string; values: string[]; onChange: (v: string[]) => void; quick?: string[][] }) {
  const [text, setText] = useState("");
  const add = (raw: string) => { onChange(uniq([...values, ...raw.split(",")])); setText(""); };
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <div className="flex gap-2">
        <Input placeholder={placeholder} value={text} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (text.trim()) add(text); } }} />
        <Button type="button" variant="outline" disabled={!text.trim()} onClick={() => add(text)}>Add</Button>
      </div>
      {quick && (
        <div className="flex flex-wrap gap-1">
          {quick.map((group) => (
            <Button key={group.join()} type="button" size="sm" variant="ghost" className="h-7 text-xs" onClick={() => onChange(uniq([...values, ...group]))}>
              + {group[0]}–{group[group.length - 1]}
            </Button>
          ))}
        </div>
      )}
      {values.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {values.map((v) => (
            <span key={v} className="inline-flex items-center gap-1 rounded-full bg-primary/10 text-primary px-2.5 py-1 text-xs font-medium">
              {v}
              <button type="button" aria-label={`Remove ${v}`} onClick={() => onChange(values.filter((x) => x !== v))}><X className="h-3 w-3" /></button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

const VariantBuilder = ({ value, onChange }: { value: ProductVariantInput[]; onChange: (v: ProductVariantInput[]) => void }) => {
  const [useColor, setUseColor] = useState(false);
  const [useSize, setUseSize] = useState(false);
  const [colors, setColors] = useState<string[]>([]);
  const [sizes, setSizes] = useState<string[]>([]);
  const [rows, setRows] = useState<ComboRow[]>([]);
  const [sameStock, setSameStock] = useState("1");
  const [samePrice, setSamePrice] = useState("");
  const [noteOpen, setNoteOpen] = useState<number | null>(null);
  const seeded = useRef(false);

  // Load saved options once when editing a product.
  useEffect(() => {
    if (seeded.current || value.length === 0) return;
    seeded.current = true;
    const c = uniq(value.map((v) => v.color)); const s = uniq(value.map((v) => v.size));
    setUseColor(c.length > 0); setUseSize(s.length > 0); setColors(c); setSizes(s);
    setRows(value.map((v) => ({ ...v, enabled: true })));
  }, [value]);

  const activeColors = useColor ? colors : [];
  const activeSizes = useSize ? sizes : [];
  useEffect(() => {
    setRows((prev) => buildCombos(activeColors, activeSizes, prev, Number(sameStock) || 0));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeColors.join("|"), activeSizes.join("|")]);

  useEffect(() => { seeded.current = seeded.current || rows.length > 0; onChange(rowsToSave(rows)); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [rows]);

  const update = (i: number, patch: Partial<ComboRow>) => setRows((r) => r.map((row, j) => (j === i ? { ...row, ...patch } : row)));
  const colorImage = (c: string) => rows.find((r) => r.color === c && r.imageUrl)?.imageUrl ?? null;
  const setColorImage = (c: string, url: string | null) => setRows((r) => r.map((row) => (row.color === c ? { ...row, imageUrl: url } : row)));

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <p className="text-sm font-medium">1. What changes on this product?</p>
        <div className="flex gap-2">
          <Button type="button" size="sm" variant={useColor ? "default" : "outline"} onClick={() => setUseColor(!useColor)}>Colour</Button>
          <Button type="button" size="sm" variant={useSize ? "default" : "outline"} onClick={() => setUseSize(!useSize)}>Size</Button>
        </div>
        {!useColor && !useSize && <p className="text-xs text-muted-foreground">Skip this if your product has only one option.</p>}
      </div>

      {(useColor || useSize) && (
        <div className="space-y-4">
          <p className="text-sm font-medium">2. Type the choices</p>
          {useColor && <TagInput label="Colours" placeholder="e.g. Black, White" values={colors} onChange={setColors} />}
          {useColor && colors.length > 0 && (
            <div className="space-y-2">
              <Label>Picture for each colour (optional)</Label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {colors.map((c) => (
                  <div key={c} className="space-y-1">
                    <p className="text-xs font-medium">{c}</p>
                    <ImageUpload currentImageUrl={colorImage(c) || undefined} onImageUploaded={(u) => setColorImage(c, u)} onImageRemoved={() => setColorImage(c, null)} />
                  </div>
                ))}
              </div>
            </div>
          )}
          {useSize && <TagInput label="Sizes" placeholder="e.g. 40, 41, 42" values={sizes} onChange={setSizes} quick={QUICK_SIZES} />}
        </div>
      )}

      {rows.length > 0 && (
        <div className="space-y-3">
          <p className="text-sm font-medium">3. Check stock and price ({rows.filter((r) => r.enabled).length} options)</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="flex gap-2">
              <Input type="number" min="0" aria-label="Same stock for all" placeholder="Stock" className="h-11 text-base" value={sameStock} onChange={(e) => setSameStock(e.target.value)} />
              <Button type="button" variant="outline" className="h-11 shrink-0" onClick={() => setRows((r) => r.map((row) => ({ ...row, stock: Number(sameStock) || 0 })))}>Stock for all</Button>
            </div>
            <div className="flex gap-2">
              <Input type="number" min="0" step="0.01" aria-label="Same price for all" placeholder={`Price ${curLabel()}`} className="h-11 text-base" value={samePrice} onChange={(e) => setSamePrice(e.target.value)} />
              <Button type="button" variant="outline" className="h-11 shrink-0" onClick={() => setRows((r) => r.map((row) => ({ ...row, price: samePrice ? parseFloat(samePrice) : null })))}>Price for all</Button>
            </div>
          </div>
          <div className="divide-y rounded-md border">
            {rows.map((r, i) => {
              const name = [r.color, r.size, r.material].filter(Boolean).join(" · ") || "Option";
              return (
                <div key={i} className={`p-3 space-y-2 ${r.enabled ? "" : "opacity-50"}`}>
                  <div className="flex items-center gap-2">
                    <Switch checked={r.enabled} onCheckedChange={(on) => update(i, { enabled: on })} aria-label={`Sell ${name}`} />
                    {r.imageUrl && <img src={r.imageUrl} alt="" className="h-8 w-8 rounded object-cover" />}
                    <span className="flex-1 text-sm font-medium truncate">{name}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="text-xs font-medium text-muted-foreground">Stock</span>
                      <Input type="number" inputMode="numeric" min="0" aria-label={`Stock for ${name}`} className="h-11 text-base" value={r.stock} disabled={!r.enabled} onChange={(e) => update(i, { stock: Number(e.target.value) || 0 })} />
                    </label>
                    <label className="space-y-1">
                      <span className="text-xs font-medium text-muted-foreground">Price ({curLabel()})</span>
                      <Input type="number" inputMode="decimal" min="0" step="0.01" aria-label={`Price for ${name}`} placeholder="Same as main" className="h-11 text-base" value={r.price ?? ""} disabled={!r.enabled}
                        onChange={(e) => update(i, { price: e.target.value ? parseFloat(e.target.value) : null })} />
                    </label>
                  </div>
                  <BarcodeField label={`Barcode for ${name}`} value={r.barcode} disabled={!r.enabled} onChange={barcode => update(i, { barcode })} />
                  {noteOpen === i || r.description ? (
                    <Input placeholder="Note (optional)" className="h-8 text-xs" value={r.description ?? ""} onChange={(e) => update(i, { description: e.target.value || null })} />
                  ) : (
                    <button type="button" className="text-xs text-muted-foreground hover:underline" onClick={() => setNoteOpen(i)}>+ Add note</button>
                  )}
                </div>
              );
            })}
          </div>
          <p className="text-xs text-muted-foreground">Leave price empty to use the main product price. Switch off options you don't sell.</p>
        </div>
      )}
    </div>
  );
};

export default VariantBuilder;
