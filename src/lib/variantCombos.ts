export interface ComboRow {
  barcode?: string | null | undefined;
  color: string;
  size: string;
  material: string;
  stock: number;
  imageUrl?: string | null | undefined;
  price?: number | null | undefined;
  description?: string | null | undefined;
  enabled: boolean;
}

const key = (c: string, s: string, m = "") => `${c.trim().toLowerCase()}|${s.trim().toLowerCase()}|${m.trim().toLowerCase()}`;

/** Every colour × size combination, keeping data already entered for matching rows. */
export function buildCombos(colors: string[], sizes: string[], existing: ComboRow[], defaultStock: number): ComboRow[] {
  const cs = colors.length ? colors : [""];
  const ss = sizes.length ? sizes : [""];
  if (!colors.length && !sizes.length) return existing.filter((r) => r.material);
  const byKey = new Map(existing.map((r) => [key(r.color, r.size, r.material), r]));
  const rows: ComboRow[] = [];
  for (const c of cs) for (const s of ss) {
    const prev = byKey.get(key(c, s)) ?? existing.find((r) => key(r.color, r.size) === key(c, s, "") || (r.color.trim().toLowerCase() === c.trim().toLowerCase() && r.size.trim().toLowerCase() === s.trim().toLowerCase()));
    rows.push(prev ? { ...prev, color: c, size: s } : { color: c, size: s, material: "", stock: defaultStock, price: null, imageUrl: null, description: null, enabled: true });
  }
  return rows;
}

/** Rows that get saved: switched-on rows only, without the UI flag. */
export function rowsToSave(rows: ComboRow[]) {
  return rows.filter((r) => r.enabled).map(({ enabled: _e, ...v }) => v);
}

export function uniq(values: string[]) {
  const seen = new Set<string>();
  return values.map((v) => v.trim()).filter((v) => v && !seen.has(v.toLowerCase()) && seen.add(v.toLowerCase()));
}
