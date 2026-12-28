// lovable-skill: expo-backend-api@14. Generated from src/routes/api/public/ by `bun run gen:api`; do not edit.
import { api, setTokenProvider } from "./lovable-api";
import { getAccessToken } from "./api-auth";

export { ApiError } from "./lovable-api";

setTokenProvider(getAccessToken);

// An enum value in a response that this build was not generated with reaches screens as this literal.
export const UNKNOWN_ENUM_VALUE = "__unknown__";

interface EnumShape {
  enum?: unknown[];
  props?: Record<string, EnumShape>;
  items?: EnumShape;
  anyOf?: Record<string, EnumShape>;
}

function _knownEnums(value: unknown, shape: EnumShape): unknown {
  if (shape.enum) return shape.enum.includes(value) ? value : UNKNOWN_ENUM_VALUE;
  if (shape.anyOf) {
    const branch = shape.anyOf[value === null ? "null" : Array.isArray(value) ? "array" : typeof value];
    return branch ? _knownEnums(value, branch) : value;
  }
  if (Array.isArray(value)) {
    const items = shape.items;
    return items ? value.map((item) => _knownEnums(item, items)) : value;
  }
  if (value !== null && typeof value === "object" && shape.props) {
    const record = value as Record<string, unknown>;
    for (const [key, prop] of Object.entries(shape.props)) {
      if (Object.prototype.hasOwnProperty.call(record, key)) record[key] = _knownEnums(record[key], prop);
    }
  }
  return value;
}

export interface GetProductInput {
  id: string;
}
export interface GetProductOutput {
  id: string;
  name: string;
  description: string | null;
  price: number;
  images: string[];
  category: string | null;
  isService: boolean;
  availability: "available" | "low" | "out" | "__unknown__";
  stockLeft: number | null;
  shop: {
    id: string;
    name: string;
    area: string | null;
    logoUrl: string | null;
  };
  webUrl: string;
}
export function getProduct(input: GetProductInput): Promise<GetProductOutput> {
  const { id, ...rest } = input;
  return api.get<GetProductOutput>(`/api/public/products/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest))).then((data) => _knownEnums(data, {"props":{"availability":{"enum":["available","low","out"]}}}) as GetProductOutput);
}

export interface GetShopInput {
  id: string;
}
export interface GetShopOutput {
  shop: {
    id: string;
    name: string;
    description: string | null;
    logoUrl: string | null;
    coverUrl: string | null;
    area: string | null;
    location: string | null;
  };
  products: {
    id: string;
    name: string;
    price: number;
    imageUrl: string | null;
    category: string | null;
    shopName: string;
    area: string | null;
  }[];
}
export function getShop(input: GetShopInput): Promise<GetShopOutput> {
  const { id, ...rest } = input;
  return api.get<GetShopOutput>(`/api/public/shops/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface ListProductsInput {
  search?: string;
  category?: string;
}
export interface ListProductsOutput {
  products: {
    id: string;
    name: string;
    price: number;
    imageUrl: string | null;
    category: string | null;
    shopName: string;
    area: string | null;
  }[];
  categories: string[];
}
export function listProducts(input: ListProductsInput = {}): Promise<ListProductsOutput> {
  return api.get<ListProductsOutput>(`/api/public/products` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface ListShopsOutput {
  shops: {
    id: string;
    name: string;
    description: string | null;
    logoUrl: string | null;
    coverUrl: string | null;
    area: string | null;
    location: string | null;
  }[];
}
export function listShops(): Promise<ListShopsOutput> {
  return api.get<ListShopsOutput>(`/api/public/shops`);
}
