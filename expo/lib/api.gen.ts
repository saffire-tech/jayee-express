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

export interface AddToCartInput {
  productId: string;
  quantity?: number;
  variantId?: string | null;
  menuDate?: string | null;
}
export interface AddToCartOutput {
  lines: {
    id: string;
    productId: string;
    name: string;
    price: number;
    lineTotal: number;
    imageUrl: string | null;
    quantity: number;
    shopName: string;
    variantId: string | null;
    menuDate: string | null;
    choice: string | null;
    needsChoice: boolean;
    menuDay: string | null;
    available: boolean;
  }[];
  itemCount: number;
  subtotal: number;
  payInApp: number;
  payToShops: number;
  directShopNames: string[];
  deliveryAvailable: boolean;
  deliveryNote: string | null;
  pendingPaymentReference: string | null;
  blocker: string | null;
}
export function addToCart(input: AddToCartInput): Promise<AddToCartOutput> {
  return api.post<AddToCartOutput>(`/api/public/cart`, input);
}

export interface CancelOrderInput {
  id: string;
}
export interface CancelOrderOutput {
  cancelled: boolean;
}
export function cancelOrder(input: CancelOrderInput): Promise<CancelOrderOutput> {
  const { id, ...rest } = input;
  return api.post<CancelOrderOutput>(`/api/public/orders/${encodeURIComponent(String(id))}/cancel`, rest);
}

export interface CheckoutInput {
  delivery: {
    type: "pickup" | "delivery";
    latitude?: number;
    longitude?: number;
    landmark?: string;
  };
}
export interface CheckoutOutput {
  directOrders: number;
  payment: {
    reference: string;
    url: string;
    amount: number;
  } | null;
  problem: string | null;
}
export function checkout(input: CheckoutInput): Promise<CheckoutOutput> {
  return api.post<CheckoutOutput>(`/api/public/checkout`, input);
}

export interface ClearCartOutput {
  lines: {
    id: string;
    productId: string;
    name: string;
    price: number;
    lineTotal: number;
    imageUrl: string | null;
    quantity: number;
    shopName: string;
    variantId: string | null;
    menuDate: string | null;
    choice: string | null;
    needsChoice: boolean;
    menuDay: string | null;
    available: boolean;
  }[];
  itemCount: number;
  subtotal: number;
  payInApp: number;
  payToShops: number;
  directShopNames: string[];
  deliveryAvailable: boolean;
  deliveryNote: string | null;
  pendingPaymentReference: string | null;
  blocker: string | null;
}
export function clearCart(): Promise<ClearCartOutput> {
  return api.delete<ClearCartOutput>(`/api/public/cart`);
}

export interface ConfirmOrderReceivedInput {
  id: string;
}
export interface ConfirmOrderReceivedOutput {
  received: boolean;
}
export function confirmOrderReceived(input: ConfirmOrderReceivedInput): Promise<ConfirmOrderReceivedOutput> {
  const { id, ...rest } = input;
  return api.post<ConfirmOrderReceivedOutput>(`/api/public/orders/${encodeURIComponent(String(id))}/received`, rest);
}

export interface DeleteMyAccountInput {
  confirm: "DELETE";
}
export interface DeleteMyAccountOutput {
  deleted: boolean;
}
export function deleteMyAccount(input: DeleteMyAccountInput): Promise<DeleteMyAccountOutput> {
  return api.delete<DeleteMyAccountOutput>(`/api/public/me` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface EstimateDeliveryInput {
  latitude: number;
  longitude: number;
}
export interface EstimateDeliveryOutput {
  shops: {
    name: string;
    km: number;
    fee: number;
  }[];
  total: number;
  adjust: number;
}
export function estimateDelivery(input: EstimateDeliveryInput): Promise<EstimateDeliveryOutput> {
  return api.post<EstimateDeliveryOutput>(`/api/public/delivery-estimate`, input);
}

export interface GetAppInfoOutput {
  cities: {
    id: string;
    description: string;
  }[];
  countries: {
    id: string;
    name: string;
    description: string;
  }[];
  passwordResetUrl: string;
  siteUrl: string;
}
export function getAppInfo(): Promise<GetAppInfoOutput> {
  return api.get<GetAppInfoOutput>(`/api/public/app-info`);
}

export interface GetCartOutput {
  lines: {
    id: string;
    productId: string;
    name: string;
    price: number;
    lineTotal: number;
    imageUrl: string | null;
    quantity: number;
    shopName: string;
    variantId: string | null;
    menuDate: string | null;
    choice: string | null;
    needsChoice: boolean;
    menuDay: string | null;
    available: boolean;
  }[];
  itemCount: number;
  subtotal: number;
  payInApp: number;
  payToShops: number;
  directShopNames: string[];
  deliveryAvailable: boolean;
  deliveryNote: string | null;
  pendingPaymentReference: string | null;
  blocker: string | null;
}
export function getCart(): Promise<GetCartOutput> {
  return api.get<GetCartOutput>(`/api/public/cart`);
}

export interface GetLegalPageInput {
  page: string;
}
export interface GetLegalPageOutput {
  title: string;
  updated: string;
  blocks: {
    kind: "heading" | "subheading" | "paragraph" | "bullets" | "__unknown__";
    text: string;
    items: string[];
  }[];
}
export function getLegalPage(input: GetLegalPageInput): Promise<GetLegalPageOutput> {
  const { page, ...rest } = input;
  return api.get<GetLegalPageOutput>(`/api/public/legal/${encodeURIComponent(String(page))}` + "?input=" + encodeURIComponent(JSON.stringify(rest))).then((data) => _knownEnums(data, {"props":{"blocks":{"items":{"props":{"kind":{"enum":["heading","subheading","paragraph","bullets"]}}}}}}) as GetLegalPageOutput);
}

export interface GetMyProfileOutput {
  fullName: string;
  phone: string;
  area: string | null;
  city: string | null;
  country: string | null;
  avatarUrl: string | null;
  suspended: boolean;
}
export function getMyProfile(): Promise<GetMyProfileOutput> {
  return api.get<GetMyProfileOutput>(`/api/public/me`);
}

export interface GetOrderInput {
  id: string;
}
export interface GetOrderOutput {
  id: string;
  reference: string;
  shopName: string;
  shopLogoUrl: string | null;
  total: number;
  status: "pending" | "confirmed" | "completed" | "cancelled" | "__unknown__";
  placedAt: string;
  itemCount: number;
  firstItem: string;
  imageUrl: string | null;
  nextStep: string | null;
  items: {
    id: string;
    productId: string;
    name: string;
    imageUrl: string | null;
    quantity: number;
    price: number;
    choice: string | null;
    menuDay: string | null;
    canReview: boolean;
    myRating: number | null;
  }[];
  cancelUntil: string | null;
  payment: {
    direct: boolean;
    paid: boolean;
    note: string;
    momo: {
      number: string;
      network: string;
      accountName: string | null;
      amount: number;
      reference: string;
    } | null;
  };
  delivery: {
    toBuyer: boolean;
    landmark: string | null;
    stage: string | null;
    fee: number | null;
    feeIsFinal: boolean;
    riderName: string | null;
    riderPhone: string | null;
    canConfirmReceived: boolean;
  };
}
export function getOrder(input: GetOrderInput): Promise<GetOrderOutput> {
  const { id, ...rest } = input;
  return api.get<GetOrderOutput>(`/api/public/orders/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest))).then((data) => _knownEnums(data, {"props":{"status":{"enum":["pending","confirmed","completed","cancelled"]}}}) as GetOrderOutput);
}

export interface GetProductInput {
  id: string;
  country?: string;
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
  options: {
    id: string;
    label: string;
    available: boolean;
  }[];
  orderDays: {
    date: string;
    label: string;
  }[];
  defaultDay: string | null;
}
export function getProduct(input: GetProductInput): Promise<GetProductOutput> {
  const { id, ...rest } = input;
  return api.get<GetProductOutput>(`/api/public/products/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest))).then((data) => _knownEnums(data, {"props":{"availability":{"enum":["available","low","out"]}}}) as GetProductOutput);
}

export interface GetShopInput {
  id: string;
  country?: string;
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
  services?: {
    id: string;
    name: string;
    description: string | null;
    price: number;
    durationMin: number;
    imageUrl: string | null;
    shopId: string;
    shopName: string;
    area: string | null;
  }[];
}
export function getShop(input: GetShopInput): Promise<GetShopOutput> {
  const { id, ...rest } = input;
  return api.get<GetShopOutput>(`/api/public/shops/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface ListAreasInput {
  city?: string;
  country?: string;
}
export interface ListAreasOutput {
  groups: {
    name: string;
    areas: string[];
  }[];
}
export function listAreas(input: ListAreasInput = {}): Promise<ListAreasOutput> {
  return api.get<ListAreasOutput>(`/api/public/areas` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface ListDeliveryPlacesInput {
  search?: string;
}
export interface ListDeliveryPlacesOutput {
  places: {
    id: string;
    name: string;
    latitude: number;
    longitude: number;
  }[];
}
export function listDeliveryPlaces(input: ListDeliveryPlacesInput = {}): Promise<ListDeliveryPlacesOutput> {
  return api.get<ListDeliveryPlacesOutput>(`/api/public/delivery-places` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface ListOrdersOutput {
  orders: {
    id: string;
    reference: string;
    shopName: string;
    shopLogoUrl: string | null;
    total: number;
    status: "pending" | "confirmed" | "completed" | "cancelled" | "__unknown__";
    placedAt: string;
    itemCount: number;
    firstItem: string;
    imageUrl: string | null;
    nextStep: string | null;
  }[];
}
export function listOrders(): Promise<ListOrdersOutput> {
  return api.get<ListOrdersOutput>(`/api/public/orders`).then((data) => _knownEnums(data, {"props":{"orders":{"items":{"props":{"status":{"enum":["pending","confirmed","completed","cancelled"]}}}}}}) as ListOrdersOutput);
}

export interface ListProductsInput {
  search?: string;
  category?: string;
  country?: string;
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

export interface ListPurchasesOutput {
  purchases: {
    id: string;
    reference: string;
    shopName: string;
    shopLogoUrl: string | null;
    total: number;
    status: "pending" | "confirmed" | "completed" | "cancelled" | "__unknown__";
    placedAt: string;
    itemCount: number;
    firstItem: string;
    imageUrl: string | null;
    nextStep: string | null;
  }[];
}
export function listPurchases(): Promise<ListPurchasesOutput> {
  return api.get<ListPurchasesOutput>(`/api/public/purchases`).then((data) => _knownEnums(data, {"props":{"purchases":{"items":{"props":{"status":{"enum":["pending","confirmed","completed","cancelled"]}}}}}}) as ListPurchasesOutput);
}

export interface ListServicesInput {
  country?: string;
}
export interface ListServicesOutput {
  services: {
    id: string;
    name: string;
    description: string | null;
    price: number;
    durationMin: number;
    imageUrl: string | null;
    shopId: string;
    shopName: string;
    area: string | null;
  }[];
}
export function listServices(input: ListServicesInput = {}): Promise<ListServicesOutput> {
  return api.get<ListServicesOutput>(`/api/public/services` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface ListShopsInput {
  country?: string;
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
export function listShops(input: ListShopsInput = {}): Promise<ListShopsOutput> {
  return api.get<ListShopsOutput>(`/api/public/shops` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface RemoveCartLineInput {
  id: string;
}
export interface RemoveCartLineOutput {
  lines: {
    id: string;
    productId: string;
    name: string;
    price: number;
    lineTotal: number;
    imageUrl: string | null;
    quantity: number;
    shopName: string;
    variantId: string | null;
    menuDate: string | null;
    choice: string | null;
    needsChoice: boolean;
    menuDay: string | null;
    available: boolean;
  }[];
  itemCount: number;
  subtotal: number;
  payInApp: number;
  payToShops: number;
  directShopNames: string[];
  deliveryAvailable: boolean;
  deliveryNote: string | null;
  pendingPaymentReference: string | null;
  blocker: string | null;
}
export function removeCartLine(input: RemoveCartLineInput): Promise<RemoveCartLineOutput> {
  const { id, ...rest } = input;
  return api.delete<RemoveCartLineOutput>(`/api/public/cart/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface ReviewProductInput {
  id: string;
  rating: number;
  comment?: string;
}
export interface ReviewProductOutput {
  rating: number;
}
export function reviewProduct(input: ReviewProductInput): Promise<ReviewProductOutput> {
  const { id, ...rest } = input;
  return api.post<ReviewProductOutput>(`/api/public/products/${encodeURIComponent(String(id))}/review`, rest);
}

export interface UpdateCartLineInput {
  id: string;
  quantity?: number;
  variantId?: string;
}
export interface UpdateCartLineOutput {
  lines: {
    id: string;
    productId: string;
    name: string;
    price: number;
    lineTotal: number;
    imageUrl: string | null;
    quantity: number;
    shopName: string;
    variantId: string | null;
    menuDate: string | null;
    choice: string | null;
    needsChoice: boolean;
    menuDay: string | null;
    available: boolean;
  }[];
  itemCount: number;
  subtotal: number;
  payInApp: number;
  payToShops: number;
  directShopNames: string[];
  deliveryAvailable: boolean;
  deliveryNote: string | null;
  pendingPaymentReference: string | null;
  blocker: string | null;
}
export function updateCartLine(input: UpdateCartLineInput): Promise<UpdateCartLineOutput> {
  const { id, ...rest } = input;
  return api.patch<UpdateCartLineOutput>(`/api/public/cart/${encodeURIComponent(String(id))}`, rest);
}

export interface UpdateMyProfileInput {
  fullName?: string;
  phone?: string;
  area?: string | null;
  city?: string;
  country?: "GH" | "KE";
}
export interface UpdateMyProfileOutput {
  fullName: string;
  phone: string;
  area: string | null;
  city: string | null;
  country: string | null;
  avatarUrl: string | null;
  suspended: boolean;
}
export function updateMyProfile(input: UpdateMyProfileInput = {}): Promise<UpdateMyProfileOutput> {
  return api.patch<UpdateMyProfileOutput>(`/api/public/me`, input);
}

export interface VerifyPaymentInput {
  reference: string;
}
export interface VerifyPaymentOutput {
  state: "paid" | "pending" | "failed" | "__unknown__";
  message: string;
}
export function verifyPayment(input: VerifyPaymentInput): Promise<VerifyPaymentOutput> {
  return api.post<VerifyPaymentOutput>(`/api/public/payments/verify`, input).then((data) => _knownEnums(data, {"props":{"state":{"enum":["paid","pending","failed"]}}}) as VerifyPaymentOutput);
}
