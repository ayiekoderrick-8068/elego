/** Day bucket, "days ago" and a short label for a finished trip's timestamp, in the device's local time. */
export type DayBucket = "Today" | "Yesterday" | "Earlier";

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const pad = (n: number) => String(n).padStart(2, "0");

export function daysAgo(ts: number, now = Date.now()): number {
  return Math.max(0, Math.round((startOfDay(new Date(now)) - startOfDay(new Date(ts))) / 86_400_000));
}
export function dayBucket(ts: number, now = Date.now()): DayBucket {
  const n = daysAgo(ts, now);
  return n === 0 ? "Today" : n === 1 ? "Yesterday" : "Earlier";
}
/** "Today · 07:30", "Yesterday · 15:03", "Mon · 18:45" (within a week), otherwise "12 Mar · 12:20". */
export function whenLabel(ts: number, now = Date.now()): string {
  const d = new Date(ts);
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const n = daysAgo(ts, now);
  if (n === 0) return `Today · ${time}`;
  if (n === 1) return `Yesterday · ${time}`;
  if (n < 7) return `${d.toLocaleDateString("en-GB", { weekday: "short" })} · ${time}`;
  return `${d.toLocaleDateString("en-GB", { day: "numeric", month: "short" })} · ${time}`;
}
