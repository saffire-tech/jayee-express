import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { useToast } from "@/components/ui/Toast";

import { refusal, useAccount } from "./account";
import { addToCart, clearCart, getCart, removeCartLine, updateCartLine, type GetCartOutput } from "./api.gen";

export type Cart = GetCartOutput;
export type CartLine = Cart["lines"][number];

/** Where a delivery goes: a place the buyer picked or the phone's own position. */
export interface DeliveryPlace {
  name: string;
  latitude: number;
  longitude: number;
}

interface CartState {
  /** Undefined while it loads, and when nobody is signed in. */
  cart: Cart | undefined;
  failed: boolean;
  count: number;
  reload: () => void;
  /** Throws with the server's reason when the product cannot be added as asked. */
  add: (input: { productId: string; quantity: number; variantId?: string; menuDate?: string }) => Promise<void>;
  setQuantity: (line: CartLine, quantity: number) => void;
  remove: (line: CartLine) => void;
  choose: (lineId: string, variantId: string) => Promise<void>;
  clear: () => void;
  place: DeliveryPlace | undefined;
  setPlace: (place: DeliveryPlace | undefined) => void;
}

const CartContext = createContext<CartState | undefined>(undefined);

export function useCart(): CartState {
  const value = useContext(CartContext);
  if (!value) throw new Error("useCart needs CartProvider above it");
  return value;
}

const totals = (lines: CartLine[]) => lines.reduce((sum, l) => sum + (l.available ? l.quantity : 0), 0);

export function CartProvider({ children }: { children: ReactNode }) {
  const { signedIn, profile } = useAccount();
  const toast = useToast();
  const [cart, setCart] = useState<Cart | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const [place, setPlace] = useState<DeliveryPlace | undefined>(undefined);
  const turn = useRef(0);
  // The cart is read as the signed-in person, so it waits until their session is known to the server calls.
  const ready = signedIn && profile !== undefined;

  const reload = useCallback(() => {
    const mine = ++turn.current;
    if (!ready) {
      setCart(undefined);
      setFailed(false);
      return;
    }
    getCart()
      .then((next) => {
        if (mine !== turn.current) return;
        setCart(next);
        setFailed(false);
      })
      .catch(() => {
        if (mine === turn.current) setFailed(true);
      });
  }, [ready]);

  useEffect(() => {
    if (!ready) setPlace(undefined);
    reload();
  }, [reload, ready]);

  /** Shows the change at once, then takes the server's cart; on a refusal says why and restores the real cart. */
  const change = useCallback(
    (optimistic: (lines: CartLine[]) => CartLine[], call: () => Promise<Cart>, fallback: string) => {
      const mine = ++turn.current;
      setCart((current) => {
        if (!current) return current;
        const lines = optimistic(current.lines);
        return { ...current, lines, itemCount: totals(lines) };
      });
      call()
        .then((next) => {
          if (mine === turn.current) setCart(next);
        })
        .catch((error: unknown) => {
          toast.show({ message: refusal(error, fallback) });
          reload();
        });
    },
    [toast, reload],
  );

  const value = useMemo<CartState>(
    () => ({
      cart: ready ? cart : undefined,
      failed,
      count: ready ? (cart?.itemCount ?? 0) : 0,
      reload,
      add: async (input) => {
        const next = await addToCart(input);
        turn.current++;
        setCart(next);
      },
      setQuantity: (line, quantity) =>
        change(
          (lines) => lines.map((l) => (l.id === line.id ? { ...l, quantity, lineTotal: l.price * quantity } : l)),
          () => updateCartLine({ id: line.id, quantity }),
          "We couldn't change the quantity. Try again.",
        ),
      remove: (line) => {
        change(
          (lines) => lines.filter((l) => l.id !== line.id),
          () => removeCartLine({ id: line.id }),
          "We couldn't remove that item. Try again.",
        );
        toast.show({
          message: `Removed ${line.name}`,
          ...(line.available
            ? {
                action: {
                  label: "Undo",
                  onPress: () => {
                    addToCart({
                      productId: line.productId,
                      quantity: line.quantity,
                      ...(line.variantId ? { variantId: line.variantId } : {}),
                      ...(line.menuDate ? { menuDate: line.menuDate } : {}),
                    })
                      .then((next) => {
                        turn.current++;
                        setCart(next);
                      })
                      .catch((error: unknown) => toast.show({ message: refusal(error, "We couldn't put that item back.") }));
                  },
                },
              }
            : {}),
        });
      },
      choose: async (lineId, variantId) => {
        const next = await updateCartLine({ id: lineId, variantId });
        turn.current++;
        setCart(next);
      },
      clear: () => change(() => [], () => clearCart(), "We couldn't empty your cart. Try again."),
      place,
      setPlace,
    }),
    [ready, cart, failed, reload, change, toast, place],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
