import { cur, directPayName } from "@/lib/money";
import { useState, useEffect } from 'react';
import { Link, useNavigate } from '@/lib/router-compat';
import { getCdnImageUrl } from '@/lib/cdn';
import MoMoPaymentDialog from '@/components/payments/MoMoPaymentDialog';
import { useCart } from '@/contexts/CartContext';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import SEO from '@/components/SEO';
import DeliveryOption from '@/components/checkout/DeliveryOption';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Trash2, Minus, Plus, ShoppingBag, ArrowRight, Loader2, History, WifiOff } from 'lucide-react';
import { toast } from 'sonner';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';

interface StoreInfo {
  id: string;
  name: string;
  latitude: number | null;
  longitude: number | null;
  delivery_enabled?: boolean | null | undefined;
  online_payment_enabled?: boolean | null | undefined;
}

const Cart = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const online = useOnlineStatus();
  const {
    items,
    loading,
    removeFromCart,
    updateQuantity,
    clearCart,
    totalPrice,
    itemNeedsVariant,
    chooseVariantForItem,
  } = useCart();

  const [checkingOut, setCheckingOut] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [deliveryData, setDeliveryData] = useState<{
    deliveryType: 'pickup' | 'delivery';
    deliveryFee: number;
    deliveryLatitude?: number | undefined;
    deliveryLongitude?: number | undefined;
    deliveryAddress?: string | undefined;
    deliveryLandmark?: string | undefined;
  }>({ deliveryType: 'pickup', deliveryFee: 0 });

  const [cartStores, setCartStores] = useState<StoreInfo[]>([]);
  const [pendingAttempt, setPendingAttempt] = useState<{ reference: string; created_at: string } | null>(null);

  // Check for a recent in-flight payment attempt
  useEffect(() => {
    if (!user) return;

    const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();
    supabase
      .from('payment_attempts')
      .select('reference, created_at')
      .eq('buyer_id', user.id)
      .eq('status', 'initialized')
      .gte('created_at', fiveMinAgo)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => setPendingAttempt(data || null));
  }, [user, items.length]);

  useEffect(() => {
    if (items.length === 0) {
      setCartStores([]);
      return;
    }

    const uniqueStoreIds = [...new Set(items.flatMap((item) => item.product ? [item.product.store_id] : []))];

    supabase
      .from('stores')
      .select('id, name, latitude, longitude, delivery_enabled, online_payment_enabled')
      .in('id', uniqueStoreIds)
      .then(({ data }) => {
        if (data) {
          setCartStores(data as StoreInfo[]);
        }
      });
  }, [items]);

  const handleCheckout = () => {
    if (!user || items.length === 0) return;

    if (!online) {
      toast.error("You're offline. Please connect to the internet to complete your purchase.");
      return;
    }

    const missing = items.find((i) => itemNeedsVariant(i));
    if (missing) {
      toast.error(`Please choose a variant for "${missing.product?.name}" before checkout.`);
      chooseVariantForItem(missing.id);
      return;
    }

    if (directItems.length > 0) {
      void placeDirectOrders();
      return;
    }
    setPayOpen(true);
  };

  const directStoreIds = new Set(cartStores.filter((s) => s.online_payment_enabled === false).map((s) => s.id));
  const directItems = items.filter((i) => directStoreIds.has(i.product?.store_id ?? ""));
  const onlineItems = items.filter((i) => !directStoreIds.has(i.product?.store_id ?? ""));
  const onlineTotal = onlineItems.reduce((sum, i) => sum + Number(i.product?.price || 0) * i.quantity, 0);

  const placeDirectOrders = async () => {
    setCheckingOut(true);
    const { error } = await (supabase.rpc as any)('create_direct_orders', {
      _items: directItems.map((i) => ({ product_id: i.product_id, variant_id: i.variant_id || null, quantity: i.quantity, menu_date: (i as any).menu_date || null })),
      _delivery: deliveryData,
    });
    setCheckingOut(false);
    if (error) { toast.error(error.message); return; }
    window.dispatchEvent(new Event('inventory-updated'));
    if (onlineItems.length > 0) {
      toast.success(`Direct ${directPayName()} orders placed. Now pay for the rest in the app.`);
      setPayOpen(true);
    } else {
      toast.success(`Order placed! You'll see the shop's ${directPayName()} number once they confirm.`);
      navigate('/purchases');
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 py-16 text-center">
          <ShoppingBag className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
          <h1 className="text-2xl font-bold mb-2">Your cart is waiting</h1>
          <p className="text-muted-foreground mb-6">Please login to view your cart</p>
          <Link to="/auth">
            <Button>Login to Continue</Button>
          </Link>
        </div>
        <Footer />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 py-8 flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 py-16 text-center">
          <ShoppingBag className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
          <h1 className="text-2xl font-bold mb-2">Your cart is empty</h1>
          <p className="text-muted-foreground mb-6">Start shopping to add items to your cart</p>
          <Link to="/">
            <Button>Browse Products</Button>
          </Link>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title="Your Cart | Jayee Express"
        description="Review the items in your Jayee Express cart and check out."
        canonicalPath="/cart"
        noindex
      />
      <Navbar />

      <main className="container mx-auto px-4 pt-24 pb-8">
        <div className="flex items-center justify-between mb-6 md:mb-8">
          <h1 className="text-2xl md:text-3xl font-bold">Shopping Cart</h1>
          <Link to="/purchases">
            <Button variant="outline" size="sm">
              <History className="mr-2 h-4 w-4" /> View Purchases
            </Button>
          </Link>
        </div>

        {pendingAttempt && (
          <div className="mb-4 p-3 rounded-lg border border-yellow-500/30 bg-yellow-500/10 text-sm">
            <p className="font-medium text-yellow-700 dark:text-yellow-400">
              A recent payment is still being confirmed.
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Please wait a minute before trying again — if the payment succeeded, your cart will clear automatically and you will not be charged twice.
            </p>
          </div>
        )}

        {!online && (
          <div className="mb-4 p-3 rounded-lg border border-yellow-500/30 bg-yellow-500/10 text-sm flex items-start gap-2">
            <WifiOff className="h-4 w-4 mt-0.5 text-yellow-600" />
            <div>
              <p className="font-medium text-yellow-700 dark:text-yellow-400">You're offline</p>
              <p className="text-xs text-muted-foreground mt-1">
                You can review your cart, but you'll need an internet connection to complete your purchase.
              </p>
            </div>
          </div>
        )}

        <div className="grid lg:grid-cols-3 gap-6 md:gap-8">
          <div className="lg:col-span-2 space-y-3 md:space-y-4">
            {items.map((item) => (
              <Card key={item.id}>
                <CardContent className="p-3 md:p-4">
                  <div className="flex gap-3 md:gap-4">
                    <div className="w-20 h-20 md:w-24 md:h-24 bg-muted rounded-lg overflow-hidden flex-shrink-0">
                      {item.product?.image_url ? (
                        <img
                          src={getCdnImageUrl(item.product.image_url)}
                          loading="lazy"
                          alt={item.product.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                          <ShoppingBag className="h-6 w-6 md:h-8 md:w-8" />
                        </div>
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <Link
                        to={`/products/${item.product_id}`}
                        className="font-semibold hover:text-primary truncate block text-sm md:text-base"
                      >
                        {item.product?.name}
                      </Link>

                      {(item as any).menu_date && (
                        <p className="text-xs text-primary font-medium mt-1">
                          For {new Date((item as any).menu_date + "T12:00:00").toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" })}
                        </p>
                      )}
                      {(item.color || item.size || item.material) && (
                        <div className="text-xs text-muted-foreground mt-1 space-x-2">
                          {item.color && (
                            <span>
                              Color: <strong className="text-foreground">{item.color}</strong>
                            </span>
                          )}
                          {item.size && (
                            <span>
                              Size: <strong className="text-foreground">{item.size}</strong>
                            </span>
                          )}
                          {item.material && (
                            <span>
                              Material: <strong className="text-foreground">{item.material}</strong>
                            </span>
                          )}
                        </div>
                      )}

                      {itemNeedsVariant(item) && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="mt-1 h-7 text-xs border-destructive text-destructive"
                          onClick={() => chooseVariantForItem(item.id)}
                        >
                          Choose variant (required)
                        </Button>
                      )}

                      <p className="text-base md:text-lg font-bold text-primary mt-1">
                        {cur()}{item.product?.price.toLocaleString()}
                      </p>

                      <div className="flex items-center justify-between mt-2 md:mt-3">
                        <div className="flex items-center border rounded-md">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => updateQuantity(item.id, item.quantity - 1)}
                          >
                            <Minus className="h-3 w-3" />
                          </Button>
                          <span className="w-8 text-center text-sm">{item.quantity}</span>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => updateQuantity(item.id, item.quantity + 1)}
                          >
                            <Plus className="h-3 w-3" />
                          </Button>
                        </div>

                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-destructive hover:text-destructive h-8 w-8"
                          onClick={() => removeFromCart(item.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>

                    <div className="text-right hidden sm:block">
                      <p className="font-bold">
                        {cur()}{((item.product?.price || 0) * item.quantity).toLocaleString()}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="lg:col-span-1 space-y-4">
            <Card>
              <CardContent className="p-4">
                <DeliveryOption stores={cartStores} onDeliveryChange={setDeliveryData} />
              </CardContent>
            </Card>

            <Card className="lg:sticky lg:top-24">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg md:text-xl">Order Summary</CardTitle>
              </CardHeader>

              <CardContent className="space-y-3 md:space-y-4">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Subtotal ({items.length} items)</span>
                  <span>{cur()}{totalPrice.toLocaleString()}</span>
                </div>

                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Delivery</span>
                  {deliveryData.deliveryFee > 0 ? (
                    <span>{cur()}{deliveryData.deliveryFee.toLocaleString()}</span>
                  ) : (
                    <span className="text-primary">
                      {deliveryData.deliveryType === 'pickup' ? 'Pickup' : 'Cash to rider'}
                    </span>
                  )}
                </div>

                {directItems.length > 0 && (
                  <p className="text-xs text-muted-foreground rounded-md bg-muted/50 p-2">
                    {directItems.length === items.length ? 'This shop takes' : 'Some shops take'} payment directly by {directPayName()}. After the shop confirms your order, you'll see their number to pay.
                  </p>
                )}

                <Separator />

                <div className="flex justify-between font-bold text-base md:text-lg">
                  <span>Total</span>
                  <span className="text-primary">
                    {cur()}{(totalPrice + deliveryData.deliveryFee).toLocaleString()}
                  </span>
                </div>
              </CardContent>

              <CardFooter className="flex-col gap-2 md:gap-3">
                <Button
                  className="w-full"
                  size="lg"
                  onClick={handleCheckout}
                  disabled={
                    checkingOut ||
                    !!pendingAttempt ||
                    !online ||
                    items.some((i) => itemNeedsVariant(i))
                  }
                >
                  {checkingOut ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Processing...
                    </>
                  ) : (
                    <>
                      Checkout <ArrowRight className="ml-2 h-4 w-4" />
                    </>
                  )}
                </Button>

                <Link to="/purchases" className="w-full">
                  <Button variant="outline" className="w-full">
                    <History className="mr-2 h-4 w-4" /> View Purchases
                  </Button>
                </Link>

                <Button
                  variant="ghost"
                  className="w-full text-destructive hover:text-destructive"
                  onClick={clearCart}
                  disabled={checkingOut}
                >
                  Clear Cart
                </Button>
              </CardFooter>
            </Card>
          </div>
        </div>
      </main>

      <MoMoPaymentDialog
        open={payOpen}
        onOpenChange={setPayOpen}
        amount={onlineTotal + deliveryData.deliveryFee}
        title="Complete payment"
        description={`You are paying ${cur()}${(onlineTotal + deliveryData.deliveryFee).toLocaleString()} for your order.`}
        functionName="initialize-payment"
        body={{
          items: onlineItems.map((item) => ({
            product_id: item.product_id,
            quantity: item.quantity,
            variant_id: item.variant_id || null,
            menu_date: (item as any).menu_date || null,
            color: item.color || null,
            size: item.size || null,
            material: item.material || null,
            product: {
              store_id: item.product?.store_id,
              price: item.product?.price,
              name: item.product?.name,
            },
          })),
          deliveryData,
          email: user.email,
        }}
        onSuccess={() => {
          toast.success('Payment successful');
          navigate('/purchases');
        }}
      />

      <Footer />
    </div>
  );
};

export default Cart;
