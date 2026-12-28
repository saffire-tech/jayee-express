import { cur } from "@/lib/money";
import { PUBLIC_SITE_URL } from "@/lib/siteUrl";

/** WhatsApp accepts about 30 pictures per share. */
export const STATUS_BATCH_SIZE = 30;

export const chunk = <T,>(items: T[], size = STATUS_BATCH_SIZE): T[][] => {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
};

/** Invoke directly from a click, with already-generated files, to retain user activation. */
export function shareStatusFiles(files: File[]): Promise<void> {
  const data: ShareData = { files };
  if (!navigator.share || !navigator.canShare?.(data)) {
    throw new DOMException("File sharing is unavailable", "NotSupportedError");
  }
  return navigator.share(data);
}

export interface StatusCardProduct {
  id: string;
  name: string;
  price: number;
  slug?: string | null;
  image_url: string | null;
  images?: string[];
}

const loadImage = (src: string) =>
  new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });

const wrap = (ctx: CanvasRenderingContext2D, text: string, maxW: number, maxLines: number) => {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) { lines.length = maxLines; lines[maxLines - 1] += "…"; }
  return lines;
};

export async function makeStatusCard(p: StatusCardProduct, shopName: string): Promise<File> {
  const W = 1080, H = 1920;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Picture creation is unavailable in this browser");
  ctx.fillStyle = "#0b0b0b"; ctx.fillRect(0, 0, W, H);

  const src = p.image_url || p.images?.[0];
  const img = src ? await loadImage(src) : null;
  const box = { x: 60, y: 200, w: 960, h: 1100 };
  ctx.fillStyle = "#ffffff"; ctx.fillRect(box.x, box.y, box.w, box.h);
  if (img) {
    const s = Math.max(box.w / img.width, box.h / img.height);
    const dw = img.width * s, dh = img.height * s;
    ctx.save(); ctx.beginPath(); ctx.rect(box.x, box.y, box.w, box.h); ctx.clip();
    ctx.drawImage(img, box.x + (box.w - dw) / 2, box.y + (box.h - dh) / 2, dw, dh);
    ctx.restore();
  }

  ctx.fillStyle = "#f97316"; ctx.fillRect(0, 0, W, 150);
  ctx.fillStyle = "#ffffff"; ctx.font = "bold 56px sans-serif"; ctx.textAlign = "center";
  ctx.fillText(wrap(ctx, shopName, W - 120, 1)[0] ?? "", W / 2, 98);

  ctx.textAlign = "left"; ctx.font = "bold 72px sans-serif"; ctx.fillStyle = "#ffffff";
  wrap(ctx, p.name, W - 120, 2).forEach((l, i) => ctx.fillText(l, 60, 1420 + i * 86));
  ctx.fillStyle = "#f97316"; ctx.font = "bold 96px sans-serif";
  ctx.fillText(`${cur()}${Number(p.price).toFixed(2)}`, 60, 1640);

  ctx.fillStyle = "#f97316"; ctx.fillRect(60, 1720, W - 120, 120);
  ctx.fillStyle = "#ffffff"; ctx.font = "bold 40px sans-serif"; ctx.textAlign = "center";
  const link = `${PUBLIC_SITE_URL.replace(/^https?:\/\//, "")}/products/${p.slug || p.id}`;
  ctx.fillText(wrap(ctx, link, W - 160, 1)[0] ?? "", W / 2, 1795);

  let blob: Blob | null = null;
  try { blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.9)); } catch { blob = null; }
  if (!blob) {
    // Image host blocked reuse; redraw without the photo.
    if (!src) throw new Error("Could not create a product picture");
    return makeStatusCard({ ...p, image_url: null, images: [] }, shopName);
  }
  const safe = p.name.replace(/[^a-z0-9]+/gi, "-").slice(0, 40) || "product";
  return new File([blob], `${safe}.jpg`, { type: "image/jpeg" });
}
