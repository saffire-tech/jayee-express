import { describe, expect, it } from 'vitest';
import { buildAdminAnalytics, pctChange } from './adminAnalytics';

describe('adminAnalytics', () => {
  it('computes period-over-period percentage deltas', () => {
    expect(pctChange(150, 100)).toBe(50);
    expect(pctChange(50, 100)).toBe(-50);
    expect(pctChange(20, 0)).toBe(100);
    expect(pctChange(0, 0)).toBe(0);
  });

  it('excludes cancelled orders from revenue and AOV while tracking daily series and breakdowns', () => {
    const now = new Date('2026-12-22T12:00:00Z');
    const orders = [
      { id: '1', total_amount: 100, status: 'completed', created_at: '2026-12-22T10:00:00Z', city: 'Tamale', store_id: 's1' },
      { id: '2', total_amount: 50, status: 'pending', created_at: '2026-12-21T10:00:00Z', city: 'Wa', store_id: 's2' },
      { id: '3', total_amount: 200, status: 'cancelled', created_at: '2026-12-22T11:00:00Z', city: 'Tamale', store_id: 's1' },
      // Prior 7-day window (Dec 9 - Dec 15)
      { id: '4', total_amount: 75, status: 'completed', created_at: '2026-12-12T10:00:00Z', city: 'Tamale', store_id: 's1' },
    ];
    const profiles = [
      { id: 'u1', created_at: '2026-12-22T09:00:00Z' },
      { id: 'u2', created_at: '2026-12-11T09:00:00Z' },
    ];
    const stores = [
      { id: 's1', name: 'Alpha Shop', city: 'Tamale', is_verified: true, total_views: 40, created_at: '2026-12-20T09:00:00Z' },
      { id: 's2', name: 'Beta Shop', city: 'Wa', is_verified: true, total_views: 20, created_at: '2026-12-10T09:00:00Z' },
    ];

    const res = buildAdminAnalytics(orders, profiles, stores, 7, now);
    expect(res.daily).toHaveLength(7);
    expect(res.periodRevenue).toBe(150);
    expect(res.revenueDelta).toBe(100);
    expect(res.periodOrders).toBe(3);
    expect(res.aov).toBe(75);
    expect(res.completionRate).toBe(33);
    expect(res.cities[0]).toEqual({ city: 'Tamale', revenue: 100, orders: 2 });
    expect(res.topStores[0]?.name).toBe('Alpha Shop');
  });
});