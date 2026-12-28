import { cur } from "@/lib/money";
import { useState } from "react";
import { Link } from "@/lib/router-compat";
import { Button } from "@/components/ui/button";
import { UtensilsCrossed, ShoppingCart } from "lucide-react";
import { getCdnImageUrl } from "@/lib/cdn";
import { cn } from "@/lib/utils";
import { next7Days, isOnMenu, formatMenuDate } from "@/lib/menuDays";
import { useCart } from "@/contexts/CartContext";

export interface MenuProduct {
  slug?: string | null;
  id: string;
  name: string;
  description: string | null;
  price: number;
  image_url: string | null;
  stock: number | null;
  is_service: boolean | null;
  menu_days: number[] | null;
}

const DailyMenu = ({ products }: { products: MenuProduct[] }) => {
  const days = next7Days();
  const [date, setDate] = useState(days[0]?.date ?? "");
  const { addToCart } = useCart();
  const dishes = products.filter((p) => isOnMenu(p.menu_days, date));

  return (
    <section className="container mx-auto px-4 py-8">
      <div className="flex items-center gap-2 mb-4">
        <UtensilsCrossed className="h-5 w-5 text-primary" />
        <h2 className="text-xl font-bold">Daily menu</h2>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-2 mb-6" role="tablist" aria-label="Menu day">
        {days.map((d) => (
          <button key={d.date} role="tab" aria-selected={date === d.date} onClick={() => setDate(d.date)}
            className={cn("min-w-[72px] rounded-xl border px-3 py-2 text-center transition-colors",
              date === d.date ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:border-primary/40")}>
            <span className="block text-xs font-medium">{d.label}</span>
            <span className="block text-lg font-bold">{d.day}</span>
          </button>
        ))}
      </div>
      {date !== (days[0]?.date ?? "") && (
        <p className="mb-4 text-sm text-muted-foreground">Pre-ordering for {formatMenuDate(date)}.</p>
      )}
      {dishes.length === 0 ? (
        <div className="rounded-xl border border-border bg-card py-12 text-center text-muted-foreground">
          Nothing on the menu for this day.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {dishes.map((p) => {
            const soldOut = !p.is_service && (!p.stock || p.stock <= 0);
            return (
              <div key={p.id} className="flex gap-4 rounded-2xl border border-border bg-card p-3">
                <Link to={`/products/${p.slug || p.id}`} className="h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-muted">
                  {p.image_url ? (
                    <img src={getCdnImageUrl(p.image_url)} alt={p.name} loading="lazy" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center"><UtensilsCrossed className="h-8 w-8 text-muted-foreground" /></div>
                  )}
                </Link>
                <div className="flex min-w-0 flex-1 flex-col">
                  <h3 className="font-semibold line-clamp-1">{p.name}</h3>
                  {p.description && <p className="text-sm text-muted-foreground line-clamp-2">{p.description}</p>}
                  <div className="mt-auto flex items-center justify-between pt-2">
                    <span className="font-bold">{cur()}{Number(p.price).toFixed(2)}</span>
                    <Button size="sm" className="gap-1" disabled={soldOut}
                      onClick={() => addToCart(p.id, 1, { menuDate: date })}>
                      <ShoppingCart className="h-4 w-4" /> {soldOut ? "Sold out" : "Order"}
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
export default DailyMenu;
