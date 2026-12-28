import { cur, curLabel } from "@/lib/money";
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  BarChart,
  AreaChart,
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import type { DailyTrendPoint, StatusSlice, CityMetric, TopStoreMetric, TimeRangeDays } from '@/lib/adminAnalytics';

interface AdminAnalyticsChartsProps {
  /** Whose money is shown: totals are per country and never mixed. */
  country: string;
  days: TimeRangeDays;
  isLoading: boolean;
  daily: DailyTrendPoint[];
  periodRevenue: number;
  periodOrders: number;
  aov: number;
  statusBreakdown: StatusSlice[];
  cities: CityMetric[];
  topStores: TopStoreMetric[];
}

const STATUS_COLORS: Record<string, string> = {
  completed: 'hsl(var(--success))',
  pending: 'hsl(var(--warning))',
  confirmed: 'hsl(var(--primary))',
  cancelled: 'hsl(var(--destructive))',
};

const tooltipStyle = {
  backgroundColor: 'hsl(var(--popover))',
  border: '1px solid hsl(var(--border))',
  borderRadius: '0.5rem',
  fontSize: '12px',
  color: 'hsl(var(--popover-foreground))',
};

export default function AdminAnalyticsCharts({
  country,
  days,
  isLoading,
  daily,
  periodRevenue,
  periodOrders,
  aov,
  statusBreakdown,
  cities,
  topStores,
}: AdminAnalyticsChartsProps) {
  if (isLoading) {
    return (
      <div className="grid gap-3 lg:grid-cols-3">
        <Skeleton className="h-[260px] lg:col-span-2 rounded-xl" />
        <Skeleton className="h-[260px] rounded-xl" />
        <Skeleton className="h-[220px] lg:col-span-2 rounded-xl" />
        <Skeleton className="h-[220px] rounded-xl" />
      </div>
    );
  }

  const tickInterval = days === 7 ? 0 : days === 30 ? 4 : 13;

  return (
    <div className="space-y-3">
      {/* Row 1: Revenue & Orders Trend (2/3) + Order Status Mix (1/3) */}
      <div className="grid gap-3 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="p-3 pb-1 flex flex-row flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-sm font-semibold">Revenue & Order Volume ({days}d)</CardTitle>
              <p className="text-[11px] text-muted-foreground">Daily GMV ({curLabel(country)}) overlaid with order count</p>
            </div>
            <div className="flex items-center gap-3 text-xs tabular-nums">
              <span className="text-muted-foreground">
                GMV <strong className="text-foreground">{cur(country)}{periodRevenue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
              </span>
              <span className="text-muted-foreground">
                AOV <strong className="text-foreground">{cur(country)}{aov.toFixed(2)}</strong>
              </span>
            </div>
          </CardHeader>
          <CardContent className="p-3 pt-2">
            <div className="h-[210px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={daily} margin={{ top: 6, right: 6, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="adminRevGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.32} />
                      <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} interval={tickInterval} tickLine={false} axisLine={false} />
                  <YAxis yAxisId="rev" tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} tickLine={false} axisLine={false} tickFormatter={(v) => `${cur(country)}${v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v}`} />
                  <YAxis yAxisId="ord" orientation="right" tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} tickLine={false} axisLine={false} allowDecimals={false} width={28} />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(val: number, name: string) =>
                      name === 'revenue' ? [`${cur(country)}${Number(val).toFixed(2)}`, 'Revenue'] : [val, 'Orders']
                    }
                  />
                  <Bar yAxisId="ord" dataKey="orders" fill="hsl(var(--foreground) / 0.16)" radius={[3, 3, 0, 0]} maxBarSize={18} />
                  <Area yAxisId="rev" type="monotone" dataKey="revenue" stroke="hsl(var(--primary))" strokeWidth={2} fill="url(#adminRevGrad)" />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="p-3 pb-1">
            <CardTitle className="text-sm font-semibold">Order Status ({days}d)</CardTitle>
            <p className="text-[11px] text-muted-foreground">{periodOrders} total orders in window</p>
          </CardHeader>
          <CardContent className="p-3 pt-1">
            {statusBreakdown.length === 0 ? (
              <div className="h-[210px] flex items-center justify-center text-xs text-muted-foreground">
                No orders in this period
              </div>
            ) : (
              <div className="flex flex-col justify-between h-[210px]">
                <div className="h-[120px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={statusBreakdown} dataKey="count" nameKey="label" innerRadius={34} outerRadius={52} paddingAngle={2}>
                        {statusBreakdown.map((entry) => (
                          <Cell key={entry.status} fill={STATUS_COLORS[entry.status] || 'hsl(var(--muted-foreground))'} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={tooltipStyle} formatter={(val: number, name: string) => [`${val} orders`, name]} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                  {statusBreakdown.map((s) => (
                    <div key={s.status} className="flex items-center justify-between gap-1.5">
                      <span className="flex items-center gap-1.5 truncate text-muted-foreground">
                        <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: STATUS_COLORS[s.status] || 'hsl(var(--muted-foreground))' }} />
                        {s.label}
                      </span>
                      <span className="font-medium tabular-nums text-foreground">{s.count} ({s.pct}%)</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Row 2: Growth Trend + City & Top Stores */}
      <div className="grid gap-3 lg:grid-cols-2">
        <Card>
          <CardHeader className="p-3 pb-1 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-sm font-semibold">User & Store Acquisition ({days}d)</CardTitle>
              <p className="text-[11px] text-muted-foreground">Daily new accounts vs new shops</p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-primary" />Users</span>
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full" style={{ backgroundColor: 'hsl(var(--success))' }} />Stores</span>
            </div>
          </CardHeader>
          <CardContent className="p-3 pt-2">
            <div className="h-[175px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={daily} margin={{ top: 6, right: 8, left: -24, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} interval={tickInterval} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} tickLine={false} axisLine={false} allowDecimals={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Area type="monotone" dataKey="users" name="New Users" stroke="hsl(var(--primary))" fill="hsl(var(--primary) / 0.16)" strokeWidth={2} />
                  <Area type="monotone" dataKey="stores" name="New Stores" stroke="hsl(var(--success))" fill="hsl(var(--success) / 0.16)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="p-3 pb-1">
            <CardTitle className="text-sm font-semibold">City Split & Top Stores ({days}d)</CardTitle>
            <p className="text-[11px] text-muted-foreground">Revenue by city and top performing shops</p>
          </CardHeader>
          <CardContent className="p-3 pt-2 space-y-3">
            {cities.length > 0 && (
              <div className="h-[68px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={cities} layout="vertical" margin={{ top: 0, right: 12, left: 0, bottom: 0 }}>
                    <XAxis type="number" hide />
                    <YAxis type="category" dataKey="city" width={64} tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={tooltipStyle} formatter={(val: number) => [`${cur(country)}${Number(val).toFixed(2)}`, 'Revenue']} />
                    <Bar dataKey="revenue" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} barSize={14} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
            <div className="border-t border-border pt-2">
              <div className="grid grid-cols-12 text-[10px] font-medium uppercase tracking-wider text-muted-foreground pb-1">
                <span className="col-span-6">Top Stores</span>
                <span className="col-span-2 text-right">Orders</span>
                <span className="col-span-4 text-right">Revenue</span>
              </div>
              {topStores.length === 0 ? (
                <p className="text-xs text-muted-foreground py-2">No store activity yet</p>
              ) : (
                <div className="divide-y divide-border/60">
                  {topStores.map((s) => (
                    <div key={s.id} className="grid grid-cols-12 py-1 text-xs items-center">
                      <span className="col-span-6 truncate font-medium text-foreground">{s.name}</span>
                      <span className="col-span-2 text-right tabular-nums text-muted-foreground">{s.orders}</span>
                      <span className="col-span-4 text-right tabular-nums font-semibold text-foreground">{cur(country)}{s.revenue.toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}