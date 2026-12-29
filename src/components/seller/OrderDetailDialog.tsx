import { cur, directPayName } from "@/lib/money";
import MenuDateLabel from "@/components/store/MenuDateLabel";
import { getCdnImageUrl } from "@/lib/cdn";
import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { supabase } from "@/integrations/supabase/client";
import { Package, User, MapPin, Truck, Phone, Clock, CreditCard } from "lucide-react";
import { format } from "date-fns";
import type { Order } from "@/hooks/useStore";
import AssignRider from "./AssignRider";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

interface OrderDetailDialogProps {
  order: Order | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const statusConfig: Record<string, { label: string; color: string }> = {
  pending: { label: "Pending", color: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400" },
  confirmed: { label: "Confirmed", color: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400" },
  completed: { label: "Completed", color: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400" },
  cancelled: { label: "Cancelled", color: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400" },
};

const OrderDetailDialog = ({ order, open, onOpenChange }: OrderDetailDialogProps) => {
  const [buyer, setBuyer] = useState<{ full_name: string | null; phone: string | null; campus: string | null } | null>(null);

  const [variantImages, setVariantImages] = useState<Record<string, string | null>>({});

  useEffect(() => {
    if (!order || !open) return;
    const ids = ((order.order_items || []) as any[]).map((i) => i.variant_id).filter(Boolean);
    if (ids.length === 0) { setVariantImages({}); return; }
    supabase.from("product_variants").select("id, image_url").in("id", ids).then(({ data }) => {
      setVariantImages(Object.fromEntries((data || []).map((v: any) => [v.id, v.image_url])));
    });
  }, [order?.id, open]);

  useEffect(() => {
    if (!order || !open) return;
    const fetchBuyer = async () => {
      const { data } = await supabase.rpc("get_order_contact", { _order_id: order.id });
      const row = Array.isArray(data) ? data[0] : null;
      setBuyer(row ? { full_name: row.buyer_name, phone: row.buyer_phone, campus: null } : null);
    };
    fetchBuyer();
  }, [order?.id, open]);

  const [assigned, setAssigned] = useState<{ riderId: string; fee: number } | null>(null);
  const [paidDirect, setPaidDirect] = useState(false);
  const [marking, setMarking] = useState(false);
  useEffect(() => setPaidDirect(false), [order?.id]);
  useEffect(() => setAssigned(null), [order?.id]);

  if (!order) return null;

  const status = statusConfig[order.status] || { label: "Pending", color: "bg-yellow-500/10 text-yellow-600" };
  const orderData = order as any;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Package className="h-5 w-5 text-primary" /> {orderData.scs_code || `Order #${order.id.slice(0, 8)}`}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Status & Date */}
          <div className="flex items-center justify-between">
            <Badge className={status.color}>{status.label}</Badge>
            <span className="text-sm text-muted-foreground flex items-center gap-1">
              <Clock className="h-3 w-3" /> {format(new Date(order.created_at), "MMM d, yyyy h:mm a")}
            </span>
          </div>

          <Separator />

          {/* Buyer Info */}
          <div>
            <h4 className="text-sm font-semibold mb-2 flex items-center gap-2">
              <User className="h-4 w-4 text-primary" /> Buyer
            </h4>
            <div className="bg-muted/50 rounded-lg p-3 space-y-1 text-sm">
              <p className="font-medium">{buyer?.full_name || "Unknown"}</p>
              {buyer?.phone && (
                <p className="flex items-center gap-1 text-muted-foreground">
                  <Phone className="h-3 w-3" /> {buyer.phone}
                </p>
              )}
              {buyer?.campus && (
                <p className="flex items-center gap-1 text-muted-foreground">
                  <MapPin className="h-3 w-3" /> {buyer.campus}
                </p>
              )}
            </div>
          </div>

          <Separator />

          {/* Delivery Info */}
          <div>
            <h4 className="text-sm font-semibold mb-2 flex items-center gap-2">
              <Truck className="h-4 w-4 text-primary" /> Delivery
            </h4>
            <div className="bg-muted/50 rounded-lg p-3 space-y-1 text-sm">
              <p>
                <span className="text-muted-foreground">Type: </span>
                <Badge variant="outline" className="ml-1">
                  {orderData.delivery_type === "delivery" ? "Delivery" : "Pickup"}
                </Badge>
              </p>
              {orderData.delivery_address && (
                <p>
                  <span className="text-muted-foreground">Address: </span> {orderData.delivery_address}
                </p>
              )}
              {orderData.delivery_landmark && (
                <p>
                  <span className="text-muted-foreground">Landmark: </span> {orderData.delivery_landmark}
                </p>
              )}
              {orderData.delivery_status && (
                <p>
                  <span className="text-muted-foreground">Status: </span>
                  <Badge variant="secondary" className="ml-1">{orderData.delivery_status}</Badge>
                </p>
              )}
              {orderData.delivery_fee > 0 && (
                <p>
                  <span className="text-muted-foreground">Delivery Fee: </span> {cur()}{Number(orderData.delivery_fee).toLocaleString()}
                </p>
              )}
              {(assigned?.fee ?? orderData.suggested_delivery_fee) != null && orderData.final_delivery_fee == null && (
                <p>
                  <span className="text-muted-foreground">Suggested rider fee: </span> {cur()}{Number(assigned?.fee ?? orderData.suggested_delivery_fee).toFixed(2)}
                </p>
              )}
              {orderData.final_delivery_fee != null && (
                <p>
                  <span className="text-muted-foreground">Rider's bill: </span> {cur()}{Number(orderData.final_delivery_fee).toFixed(2)} (cash)
                </p>
              )}
              {orderData.delivery_type === "delivery" && order.status !== "completed" && order.status !== "cancelled" && (
                <AssignRider
                  orderId={order.id}
                  storeId={order.store_id}
                  currentRiderId={assigned?.riderId ?? orderData.delivery_person_id ?? null}
                  deliveryStatus={assigned ? "assigned" : orderData.delivery_status}
                  onAssigned={(riderId, fee) => setAssigned({ riderId, fee })}
                />
              )}
            </div>
          </div>

          <Separator />

          {/* Order Items with Variant details */}
          {order.order_items && order.order_items.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold mb-2">Items</h4>
              <div className="space-y-2">
                {order.order_items.map((item: any) => {
                  const thumb = (item.variant_id && variantImages[item.variant_id]) || item.product?.image_url || null;

                  return (
                    <div key={item.id} className="flex items-center justify-between bg-muted/50 rounded-lg p-3 text-sm">
                      <div className="flex items-center gap-3">
                        {thumb ? (
                          <img
                            src={getCdnImageUrl(thumb)}
                            loading="lazy"
                            alt={item.product?.name || "Product"}
                            className="h-10 w-10 rounded-md object-cover"
                          />
                        ) : (
                          <div className="h-10 w-10 rounded-md bg-muted flex items-center justify-center">
                            <Package className="h-5 w-5 text-muted-foreground" />
                          </div>
                        )}

                        <div>
                          <p className="font-medium">{item.product?.name || "Product"}</p>

                          <p className="text-muted-foreground">Qty: {item.quantity}</p>
                          {item.serving_style && <p className="font-medium text-primary">{item.serving_style === "eat_in" ? "Eat in" : "Package"}</p>}
                          {item.menu_date && <MenuDateLabel date={item.menu_date} />}

                          {/* Variant the seller must serve */}
                          {(item.color || item.size || item.material) && (
                            <div className="mt-1.5 rounded-md border border-primary/30 bg-primary/10 px-2 py-1.5 text-xs">
                              <p className="font-semibold text-primary mb-0.5">Variant to serve</p>
                              <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-muted-foreground">
                                {item.color && <span>Color: <strong className="text-foreground">{item.color}</strong></span>}
                                {item.size && <span>Size: <strong className="text-foreground">{item.size}</strong></span>}
                                {item.material && <span>Material: <strong className="text-foreground">{item.material}</strong></span>}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="text-right">
                        <p className="font-semibold">{cur()}{Number(item.price).toLocaleString()}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <Separator />

          {/* Payment Summary */}
          <div>
            <h4 className="text-sm font-semibold mb-2 flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-primary" /> Payment
            </h4>
            <div className="bg-muted/50 rounded-lg p-3 space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Payment Status</span>
                <Badge variant={["paid", "paid_direct"].includes(orderData.payment_status) || paidDirect ? "default" : "secondary"}>
                  {paidDirect || orderData.payment_status === "paid_direct"
                    ? `Paid by ${directPayName()}`
                    : orderData.payment_status === "awaiting_direct"
                    ? "Awaiting payment"
                    : orderData.payment_status || "unpaid"}
                </Badge>
              </div>
              {orderData.payment_method === "direct_momo" && (
                <p className="text-xs text-muted-foreground">
                  Customer pays your {directPayName()} number directly. They see it after you confirm the order.
                </p>
              )}
              {orderData.payment_status === "awaiting_direct" && !paidDirect && order.status !== "cancelled" && (
                <Button
                  size="sm"
                  className="w-full mt-2"
                  disabled={marking}
                  onClick={async () => {
                    setMarking(true);
                    const { error } = await (supabase.rpc as any)("mark_direct_payment_received", { _order_id: order.id });
                    setMarking(false);
                    if (error) { toast.error(error.message); return; }
                    setPaidDirect(true);
                    toast.success("Marked as paid");
                  }}
                >
                  Mark payment received
                </Button>
              )}
              {orderData.delivery_fee > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Delivery Fee</span>
                  <span>{cur()}{Number(orderData.delivery_fee).toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between font-semibold text-base pt-1 border-t border-border">
                <span>Total</span>
                <span className="text-primary">{cur()}{Number(order.total_amount).toLocaleString()}</span>
              </div>
            </div>
          </div>

          {/* Notes */}
          {order.notes && (
            <>
              <Separator />
              <div>
                <h4 className="text-sm font-semibold mb-1">Notes</h4>
                <p className="text-sm text-muted-foreground bg-muted/50 rounded-lg p-3">{order.notes}</p>
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default OrderDetailDialog;
