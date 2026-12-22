export type TimeRangeDays = 7 | 30 | 90;

export interface OrderRow {
  id: string;
  total_amount: number | string;
  status: string;
  created_at: string;
  city?: string | null;
  store_id?: string | null;
}

export interface ProfileRow {
  id: string;
  created_at: string;
}

export interface StoreRow {
  id: string;
  name?: string | null;
  city?: string | null;
  is_verified?: boolean | null;
  total_views?: number | null;
  created_at: string;
}

export interface DailyTrendPoint {
  date: string;
  label: string;
  revenue: number;
  orders: number;
  users: number;
  stores: number;
}

export interface StatusSlice {
  status: string;
  label: string;
  count: number;
  pct: number;
}

export interface CityMetric {
  city: string;
  revenue: number;
  orders: number;
}

export interface TopStoreMetric {
  id: string;
  name: string;
  revenue: number;
  orders: number;
  views: number;
}

const dayKey = (d: Date) => d.toISOString().slice(0, 10);

const shortLabel = (isoDay: string) => {
  const d = new Date(`${isoDay}T00:00:00Z`);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
};

export function pctChange(current: number, previous: number): number | null {
  if (previous === 0) return current > 0 ? 100 : 0;
  return Number((((current - previous) / previous) * 100).toFixed(1));
}

export function buildAdminAnalytics(
  orders: OrderRow[],
  profiles: ProfileRow[],
  stores: StoreRow[],
  days: TimeRangeDays,
  now: Date = new Date()
) {
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - (days - 1));

  const prevEnd = new Date(start);
  prevEnd.setUTCDate(prevEnd.getUTCDate() - 1);
  const prevStart = new Date(prevEnd);
  prevStart.setUTCDate(prevStart.getUTCDate() - (days - 1));

  const startKey = dayKey(start);
  const endKey = dayKey(end);
  const prevStartKey = dayKey(prevStart);
  const prevEndKey = dayKey(prevEnd);

  const seriesMap = new Map<string, DailyTrendPoint>();
  for (let i = 0; i < days; i++) {
    const d = new Date(start);
    d.setUTCDate(start.getUTCDate() + i);
    const key = dayKey(d);
    seriesMap.set(key, {
      date: key,
      label: shortLabel(key),
      revenue: 0,
      orders: 0,
      users: 0,
      stores: 0,
    });
  }

  let periodRevenue = 0;
  let prevRevenue = 0;
  let periodOrders = 0;
  let prevOrders = 0;
  let completedInPeriod = 0;
  let nonCancelledInPeriod = 0;

  const statusCounts: Record<string, number> = {
    completed: 0,
    pending: 0,
    confirmed: 0,
    cancelled: 0,
  };
  const cityMap = new Map<string, CityMetric>();
  const storeRevMap = new Map<string, { revenue: number; orders: number }>();

  for (const o of orders) {
    const key = (o.created_at || '').slice(0, 10);
    const amt = Number(o.total_amount) || 0;
    const isCancelled = o.status === 'cancelled';

    if (key >= startKey && key <= endKey) {
      periodOrders += 1;
      if (!isCancelled) {
        periodRevenue += amt;
        nonCancelledInPeriod += 1;
      }
      if (o.status === 'completed') completedInPeriod += 1;

      const bucket = statusCounts[o.status] !== undefined ? o.status : 'confirmed';
      statusCounts[bucket] = (statusCounts[bucket] || 0) + 1;

      const point = seriesMap.get(key);
      if (point) {
        point.orders += 1;
        if (!isCancelled) point.revenue = Number((point.revenue + amt).toFixed(2));
      }

      const cityName = o.city?.trim() || 'Other';
      const c = cityMap.get(cityName) || { city: cityName, revenue: 0, orders: 0 };
      c.orders += 1;
      if (!isCancelled) c.revenue = Number((c.revenue + amt).toFixed(2));
      cityMap.set(cityName, c);

      if (o.store_id) {
        const s = storeRevMap.get(o.store_id) || { revenue: 0, orders: 0 };
        s.orders += 1;
        if (!isCancelled) s.revenue = Number((s.revenue + amt).toFixed(2));
        storeRevMap.set(o.store_id, s);
      }
    } else if (key >= prevStartKey && key <= prevEndKey) {
      prevOrders += 1;
      if (!isCancelled) prevRevenue += amt;
    }
  }

  let periodUsers = 0;
  let prevUsers = 0;
  for (const p of profiles) {
    const key = (p.created_at || '').slice(0, 10);
    if (key >= startKey && key <= endKey) {
      periodUsers += 1;
      const point = seriesMap.get(key);
      if (point) point.users += 1;
    } else if (key >= prevStartKey && key <= prevEndKey) {
      prevUsers += 1;
    }
  }

  let periodStores = 0;
  let prevStores = 0;
  for (const s of stores) {
    const key = (s.created_at || '').slice(0, 10);
    if (key >= startKey && key <= endKey) {
      periodStores += 1;
      const point = seriesMap.get(key);
      if (point) point.stores += 1;
    } else if (key >= prevStartKey && key <= prevEndKey) {
      prevStores += 1;
    }
  }

  const statusLabels: Record<string, string> = {
    completed: 'Completed',
    pending: 'Pending',
    confirmed: 'Confirmed',
    cancelled: 'Cancelled',
  };
  const statusBreakdown: StatusSlice[] = Object.entries(statusCounts)
    .map(([status, count]) => ({
      status,
      label: statusLabels[status] || status,
      count,
      pct: periodOrders > 0 ? Math.round((count / periodOrders) * 100) : 0,
    }))
    .filter((s) => s.count > 0);

  const cities = Array.from(cityMap.values()).sort((a, b) => b.revenue - a.revenue);

  const topStores: TopStoreMetric[] = stores
    .map((s) => {
      const rev = storeRevMap.get(s.id) || { revenue: 0, orders: 0 };
      return {
        id: s.id,
        name: s.name || 'Unnamed Store',
        revenue: rev.revenue,
        orders: rev.orders,
        views: s.total_views || 0,
      };
    })
    .sort((a, b) => b.revenue - a.revenue || b.orders - a.orders || b.views - a.views)
    .slice(0, 5);

  return {
    daily: Array.from(seriesMap.values()),
    periodRevenue: Number(periodRevenue.toFixed(2)),
    revenueDelta: pctChange(periodRevenue, prevRevenue),
    periodOrders,
    ordersDelta: pctChange(periodOrders, prevOrders),
    aov: nonCancelledInPeriod > 0 ? Number((periodRevenue / nonCancelledInPeriod).toFixed(2)) : 0,
    completionRate: periodOrders > 0 ? Math.round((completedInPeriod / periodOrders) * 100) : 0,
    periodUsers,
    usersDelta: pctChange(periodUsers, prevUsers),
    periodStores,
    storesDelta: pctChange(periodStores, prevStores),
    statusBreakdown,
    cities,
    topStores,
  };
}