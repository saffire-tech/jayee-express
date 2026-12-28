import { cur, COUNTRIES, type Country } from "@/lib/money";
import { useMemo, useState } from 'react';
import { Link } from '@/lib/router-compat';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Users, Store, Package, ShoppingCart, TrendingUp, Eye, ArrowUpRight, ArrowDownRight, AlertCircle } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { AnimatedCounter } from '@/components/ui/AnimatedCounter';
import AdminAnalyticsCharts from '@/components/admin/AdminAnalyticsCharts';
import { buildAdminAnalytics, type TimeRangeDays } from '@/lib/adminAnalytics';
import AnnouncementsManager from '@/components/admin/AnnouncementsManager';
import RiderSubscriptionFeeManager from '@/components/admin/RiderSubscriptionFeeManager';
import KenyaSettingsManager from '@/components/admin/KenyaSettingsManager';
import LocationsManager from '@/components/admin/LocationsManager';
import MaintenanceModeCard from '@/components/admin/MaintenanceModeCard';

const RANGES: TimeRangeDays[] = [7, 30, 90];

function DeltaBadge({ value }: { value: number | null }) {
  if (value === null) return null;
  const positive = value >= 0;
  return (
    <span className={`inline-flex items-center text-[11px] font-medium tabular-nums ${positive ? 'text-primary' : 'text-destructive'}`}>
      {positive ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
      {Math.abs(value)}%
    </span>
  );
}

export default function AdminDashboard() {
  const [days, setDays] = useState<TimeRangeDays>(30);
  // Ghana and Kenya are reported separately: their money is in different currencies.
  const [country, setCountry] = useState<Country>('GH');

  const { data: stats, isLoading } = useQuery({
    queryKey: ['admin-stats', country],
    queryFn: async () => {
      const lookback = new Date();
      lookback.setUTCDate(lookback.getUTCDate() - 180);
      const since = lookback.toISOString();

      const [profiles, stores, products, orders] = await Promise.all([
        supabase.from('profiles').select('id, created_at', { count: 'exact' }).eq('country', country).gte('created_at', since),
        supabase.from('stores').select('id, name, city, is_verified, total_views, created_at', { count: 'exact' }).eq('country', country),
        supabase.from('products').select('id, is_active, stores!inner(country)', { count: 'exact' }).eq('stores.country', country),
        supabase.from('orders').select('id, total_amount, status, created_at, city, store_id', { count: 'exact' }).eq('country', country),
      ]);

      const orderRows = orders.data || [];
      const storeRows = stores.data || [];
      const productRows = products.data || [];
      const totalRevenue = orderRows
        .filter((o) => o.status !== 'cancelled')
        .reduce((sum, order) => sum + Number(order.total_amount || 0), 0);
      const totalViews = storeRows.reduce((sum, store) => sum + (store.total_views || 0), 0);
      const pendingOrders = orderRows.filter((o) => o.status === 'pending').length;
      const verifiedStores = storeRows.filter((s) => s.is_verified).length;
      const activeProducts = productRows.filter((p) => p.is_active !== false).length;

      return {
        users: profiles.count || 0,
        stores: stores.count || 0,
        verifiedStores,
        products: products.count || 0,
        activeProducts,
        orders: orders.count || 0,
        revenue: totalRevenue,
        views: totalViews,
        pendingOrders,
        orderRows,
        profileRows: profiles.data || [],
        storeRows,
      };
    },
  });

  const analytics = useMemo(
    () => buildAdminAnalytics(stats?.orderRows || [], stats?.profileRows || [], stats?.storeRows || [], days),
    [stats, days]
  );

  const kpis = [
    {
      title: `Revenue (${days}d)`,
      value: analytics.periodRevenue,
      isCurrency: true,
      icon: TrendingUp,
      delta: analytics.revenueDelta,
      sub: `All-time ${cur(country)}${(stats?.revenue || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`,
    },
    {
      title: `Orders (${days}d)`,
      value: analytics.periodOrders,
      isCurrency: false,
      icon: ShoppingCart,
      delta: analytics.ordersDelta,
      sub: `${analytics.completionRate}% completed`,
    },
    {
      title: 'Total Users',
      value: stats?.users || 0,
      isCurrency: false,
      icon: Users,
      delta: analytics.usersDelta,
      sub: `+${analytics.periodUsers} in ${days}d`,
    },
    {
      title: 'Stores',
      value: stats?.stores || 0,
      isCurrency: false,
      icon: Store,
      delta: analytics.storesDelta,
      sub: `${stats?.verifiedStores || 0} verified`,
    },
    {
      title: 'Products',
      value: stats?.products || 0,
      isCurrency: false,
      icon: Package,
      delta: null,
      sub: `${stats?.activeProducts || 0} active`,
    },
    {
      title: 'Platform Views',
      value: stats?.views || 0,
      isCurrency: false,
      icon: Eye,
      delta: null,
      sub: stats?.stores ? `${Math.round((stats.views || 0) / stats.stores)} / store` : '—',
    },
  ];

  return (
    <AdminLayout title="Dashboard" description="Platform analytics and operations">
      <div className="space-y-4">
        {/* Compact Toolbar: Time Range + Pending Orders Pill */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center rounded-lg border border-border bg-card p-0.5" role="group" aria-label="Country">
            {COUNTRIES.map((c) => (
              <Button key={c.id} size="sm" variant={country === c.id ? 'default' : 'ghost'} aria-pressed={country === c.id} className="h-7 px-2.5 text-xs" onClick={() => setCountry(c.id)}>
                {c.name}
              </Button>
            ))}
          </div>
          <div className="inline-flex items-center rounded-lg border border-border bg-card p-0.5">
            {RANGES.map((r) => (
              <Button
                key={r}
                size="sm"
                variant={days === r ? 'default' : 'ghost'}
                className="h-7 px-2.5 text-xs"
                onClick={() => setDays(r)}
              >
                {r}D
              </Button>
            ))}
          </div>

          {!!stats?.pendingOrders && stats.pendingOrders > 0 && (
            <Link
              to="/admin/orders"
              className="inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-accent px-3 py-1 text-xs font-medium text-accent-foreground hover:bg-primary/15 transition-colors"
            >
              <AlertCircle className="h-3.5 w-3.5 text-primary" />
              <span>{stats.pendingOrders} pending order{stats.pendingOrders > 1 ? 's' : ''}</span>
              <span className="underline">Review</span>
            </Link>
          )}
        </div>

        {/* Compact 6-Card KPI Strip */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-6">
          {kpis.map((stat) => (
            <Card key={stat.title} className="shadow-none">
              <CardContent className="p-3">
                <div className="flex items-center justify-between gap-1 text-muted-foreground">
                  <span className="text-[11px] font-medium truncate">{stat.title}</span>
                  <stat.icon className="h-3.5 w-3.5 text-primary shrink-0" />
                </div>
                {isLoading ? (
                  <Skeleton className="h-6 w-20 mt-1.5" />
                ) : (
                  <>
                    <div className="mt-1 flex items-baseline justify-between gap-1">
                      <span className="text-lg font-bold tabular-nums text-foreground truncate">
                        <AnimatedCounter
                          value={stat.value}
                          prefix={stat.isCurrency ? cur(country) : ''}
                          decimals={stat.isCurrency ? 2 : 0}
                          duration={600}
                        />
                      </span>
                      <DeltaBadge value={stat.delta} />
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted-foreground truncate tabular-nums">{stat.sub}</p>
                  </>
                )}
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Analyst Trend Charts */}
        <AdminAnalyticsCharts
          country={country}
          days={days}
          isLoading={isLoading}
          daily={analytics.daily}
          periodRevenue={analytics.periodRevenue}
          periodOrders={analytics.periodOrders}
          aov={analytics.aov}
          statusBreakdown={analytics.statusBreakdown}
          cities={analytics.cities}
          topStores={analytics.topStores}
        />

        {/* Compact Tabbed Platform Controls */}
        <Tabs defaultValue="announcements" className="pt-1">
          <TabsList className="w-full justify-start overflow-x-auto">
            <TabsTrigger value="announcements" className="text-xs">Announcements</TabsTrigger>
            <TabsTrigger value="rider-fee" className="text-xs">Rider Fee</TabsTrigger>
            <TabsTrigger value="locations" className="text-xs">Locations</TabsTrigger>
            <TabsTrigger value="maintenance" className="text-xs">Maintenance</TabsTrigger>
          </TabsList>
          <TabsContent value="announcements" className="mt-3">
            <AnnouncementsManager />
          </TabsContent>
          <TabsContent value="rider-fee" className="mt-3">
            <RiderSubscriptionFeeManager />
            <KenyaSettingsManager />
          </TabsContent>
          <TabsContent value="locations" className="mt-3">
            <LocationsManager />
          </TabsContent>
          <TabsContent value="maintenance" className="mt-3">
            <MaintenanceModeCard />
          </TabsContent>
        </Tabs>
      </div>
    </AdminLayout>
  );
}
