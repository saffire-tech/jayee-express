// Days use ISO numbering: 1 = Monday … 7 = Sunday (matches Postgres isodow).
export const WEEKDAYS = [
  { iso: 1, short: "Mon", long: "Monday" },
  { iso: 2, short: "Tue", long: "Tuesday" },
  { iso: 3, short: "Wed", long: "Wednesday" },
  { iso: 4, short: "Thu", long: "Thursday" },
  { iso: 5, short: "Fri", long: "Friday" },
  { iso: 6, short: "Sat", long: "Saturday" },
  { iso: 7, short: "Sun", long: "Sunday" },
];

export const isoDow = (d: Date) => ((d.getDay() + 6) % 7) + 1;

export const toISODate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Today plus the next 6 days — the window customers may order or book for. */
export const next7Days = (from = new Date()) =>
  Array.from({ length: 7 }, (_, i) => {
    const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i);
    return { date: toISODate(d), iso: isoDow(d), label: i === 0 ? "Today" : i === 1 ? "Tomorrow" : WEEKDAYS[isoDow(d) - 1]!.short, day: d.getDate() };
  });

export const isOnMenu = (menuDays: number[] | null | undefined, isoDate: string) =>
  !!menuDays?.length && menuDays.includes(isoDow(new Date(isoDate + "T12:00:00")));

export const formatMenuDate = (isoDate: string) =>
  new Date(isoDate + "T12:00:00").toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" });

const toMin = (t: string) => { const [h = NaN, m = NaN] = t.split(":").map(Number); return h * 60 + m; };
const toTime = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/** Start times between opening and closing for a service of `durationMin` minutes. */
export const buildSlots = (open: string, close: string, durationMin: number) => {
  const out: string[] = [];
  const step = Math.max(5, durationMin);
  for (let m = toMin(open); m + durationMin <= toMin(close); m += step) out.push(toTime(m));
  return out;
};

/** ISO weekday (1=Mon…7=Sun) in Accra, which runs on UTC all year. */
export const accraIsoDow = (d: Date = new Date()) => ((d.getUTCDay() + 6) % 7) + 1;

/** PostgREST `.or()` filter: non-menu products, or menu dishes served today. */
export const onMenuTodayFilter = (d: Date = new Date()) => `menu_days.is.null,menu_days.cs.{${accraIsoDow(d)}}`;

/** Client-side equivalent of onMenuTodayFilter. */
export const isAvailableToday = (menuDays: number[] | null | undefined, d: Date = new Date()) =>
  !menuDays?.length || menuDays.includes(accraIsoDow(d));

/** Order dates use the shop's Accra date, not the customer's device timezone. */
export const foodOrderDates = (menuDays: number[] | null | undefined, from = new Date()) =>
  Array.from({ length: 7 }, (_, i) => {
    const day = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate() + i));
    return { date: day.toISOString().slice(0, 10), iso: accraIsoDow(day) };
  }).filter((day) => !menuDays?.length || menuDays.includes(day.iso));

export const defaultFoodOrderDate = (menuDays: number[] | null | undefined, from = new Date()) =>
  isAvailableToday(menuDays, from) ? from.toISOString().slice(0, 10) : null;

/** Restaurant dishes are not stock-tracked; this stands in for "unlimited". */
export const UNTRACKED_STOCK = 100000;
