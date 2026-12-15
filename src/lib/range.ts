import { ADMIN_TIME_ZONE } from "@/components/data/bits";

/** Gerald's beta window: 4 December to 4 January (the API uses the same dates). */
export const BETA_RANGE = { from: "2026-12-04", to: "2027-01-04" } as const;

export type RangeKey = "7" | "30" | "90" | "beta" | "custom";

export interface PickedRange {
  key: RangeKey;
  from: string;
  to: string;
}

const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Today in the team's time zone, YYYY-MM-DD. */
export const teamToday = (now = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: ADMIN_TIME_ZONE }).format(now);

const shift = (day: string, days: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);

/**
 * The range a page shows, from its search params: `?range=7|30|90|beta`, or `?from=…&to=…` for
 * chosen days. The API stops any range at today.
 */
export function pickRange(
  params: Record<string, string | string[] | undefined>,
  fallback: Exclude<RangeKey, "custom">,
): PickedRange {
  const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
  const from = one(params.from);
  const to = one(params.to);
  if (from && to && DAY_KEY.test(from) && DAY_KEY.test(to) && from <= to) return { key: "custom", from, to };
  const asked = one(params.range);
  const key = (["7", "30", "90", "beta"] as const).find((item) => item === asked) ?? fallback;
  if (key === "beta") return { key, ...BETA_RANGE };
  const today = teamToday();
  return { key, from: shift(today, -(Number(key) - 1)), to: today };
}

/** "4 Dec 2026", for range labels. */
export const dayLabel = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
