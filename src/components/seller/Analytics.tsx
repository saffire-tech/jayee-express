import { cur } from "@/lib/money";
import { Eye, DollarSign, ShoppingBag, TrendingUp } from "lucide-react";
import { AnimatedCounter } from "@/components/ui/AnimatedCounter";
import type { Store, Product, Order } from "@/hooks/useStore";

import { usePosSummary } from "@/hooks/usePosSummary";

interface AnalyticsProps {
  store: Store;
  products: Product[];
  orders: Order[];
}

const Analytics = ({ store, products, orders }: AnalyticsProps) => {
  const totalViews = store.total_views + products.reduce((sum, p) => sum + p.views, 0);
  const pos = usePosSummary(store.id);
  const totalSales = (pos.data?.sales ?? 0) + orders.filter(o => o.status === "completed").length;
  const onlineRevenue = orders
    .filter(o => o.status === "completed")
    .reduce((sum, o) => sum + o.total_amount, 0);
  const totalRevenue = onlineRevenue + (pos.data?.revenue ?? 0);
  const pendingOrders = orders.filter(o => o.status === "pending").length;

  const stats = [
    {
      label: "Total Views",
      value: totalViews,
      icon: Eye,
      color: "bg-muted text-muted-foreground",
      isCurrency: false,
    },
    {
      label: "Completed Sales",
      value: totalSales,
      icon: ShoppingBag,
      color: "bg-accent text-accent-foreground",
      isCurrency: false,
    },
    {
      label: "Total Revenue",
      value: totalRevenue,
      icon: DollarSign,
      color: "bg-primary/10 text-primary",
      isCurrency: true,
    },
    {
      label: "Pending Orders",
      value: pendingOrders,
      icon: TrendingUp,
      color: "bg-secondary text-secondary-foreground",
      isCurrency: false,
    },
  ];

  return (
    <div>
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {stats.map((stat) => (
        <div
          key={stat.label}
          className="bg-card border border-border rounded-xl p-5"
        >
          <div className={`inline-flex items-center justify-center w-10 h-10 rounded-lg ${stat.color} mb-3`}>
            <stat.icon className="h-5 w-5" />
          </div>
          <p className="text-2xl font-bold">
            <AnimatedCounter 
              value={stat.value} 
              prefix={stat.isCurrency ? cur() : ""} 
              decimals={stat.isCurrency ? 2 : 0}
              duration={1200}
            />
          </p>
          <p className="text-sm text-muted-foreground">{stat.label}</p>
        </div>
      ))}
    </div>
    <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground">
      <span>Online revenue: <b className="text-foreground">{cur()}{onlineRevenue.toFixed(2)}</b></span>
      <span>In-store revenue: <b className="text-foreground">{pos.isLoading ? "…" : pos.isError ? "Unavailable" : `${cur()}${(pos.data?.revenue ?? 0).toFixed(2)}`}</b></span>
    </div>
    </div>
  );
};

export default Analytics;
