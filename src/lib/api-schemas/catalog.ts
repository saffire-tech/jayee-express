import { z } from "zod/v4";

/** A product as the phone's lists show it. */
export const ProductCard = z.object({
  id: z.string(),
  name: z.string(),
  price: z.number(),
  imageUrl: z.string().nullable(),
  category: z.string().nullable(),
  shopName: z.string(),
  area: z.string().nullable(),
});

export const ShopCard = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  logoUrl: z.string().nullable(),
  coverUrl: z.string().nullable(),
  area: z.string().nullable(),
  location: z.string().nullable(),
});

export type ProductCardRow = {
  id: string;
  name: string;
  price: number | string;
  image_url: string | null;
  category: string | null;
  store: { name: string; campus: string | null } | { name: string; campus: string | null }[] | null;
};

export function toProductCard(row: ProductCardRow): z.infer<typeof ProductCard> {
  const store = Array.isArray(row.store) ? row.store[0] : row.store;
  return {
    id: row.id,
    name: row.name,
    price: Number(row.price),
    imageUrl: row.image_url,
    category: row.category,
    shopName: store?.name ?? "",
    area: store?.campus ?? null,
  };
}

export type ShopCardRow = {
  id: string;
  name: string;
  description: string | null;
  logo_url: string | null;
  cover_url: string | null;
  campus: string | null;
  location: string | null;
};

export function toShopCard(row: ShopCardRow): z.infer<typeof ShopCard> {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    logoUrl: row.logo_url,
    coverUrl: row.cover_url,
    area: row.campus,
    location: row.location,
  };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: string) => UUID.test(value);

/** Keeps a typed search from acting as a pattern. */
export const searchPattern = (value: string) => `%${value.replace(/[%_\\,()]/g, " ").trim()}%`;

/** A bookable service as the phone's lists show it. */
export const ServiceCard = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  price: z.number(),
  durationMin: z.number(),
  imageUrl: z.string().nullable(),
  shopId: z.string(),
  shopName: z.string(),
  area: z.string().nullable(),
});

export const SERVICE_COLUMNS = "id, name, description, price, duration_min, image_url, store_id, store:stores!inner(name, campus)";

export type ServiceCardRow = {
  id: string;
  name: string;
  description: string | null;
  price: number | string;
  duration_min: number;
  image_url: string | null;
  store_id: string;
  store: { name: string; campus: string | null } | { name: string; campus: string | null }[] | null;
};

export function toServiceCard(row: ServiceCardRow): z.infer<typeof ServiceCard> {
  const store = Array.isArray(row.store) ? row.store[0] : row.store;
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    price: Number(row.price),
    durationMin: row.duration_min,
    imageUrl: row.image_url,
    shopId: row.store_id,
    shopName: store?.name ?? "",
    area: store?.campus ?? null,
  };
}
