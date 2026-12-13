/**
 * DEMO DATA ONLY. No Elego backend, map or routing provider is connected yet, so every value here
 * is sample content taken from the Figma master board. Nothing in this module is real data, and
 * screens must not present it as live navigation, availability or pricing.
 * Replace by a real service layer (see docs/KNOWN_ISSUES.md).
 */
export interface Place { id: string; name: string; detail: string }
export interface RideOption { id: string; name: string; eta: string; trip?: string; fare: number; kind: "electric" | "standard" }

export const SAMPLE_PICKUP = "Westlands, Nairobi";
export const SAMPLE_PLACES: Place[] = [
  { id: "jkia", name: "JKIA Terminal 1A", detail: "Jomo Kenyatta International Airport" },
  { id: "sarit", name: "Sarit Centre", detail: "Westlands, Nairobi" },
  { id: "kencom", name: "Kencom", detail: "Moi Avenue, Nairobi CBD" },
];
export const SAMPLE_RECENT: Place = { id: "jkia", name: "JKIA Terminal 1A", detail: "Airport · Nairobi" };
export const SAMPLE_RIDES: RideOption[] = [
  { id: "electric", name: "Elego Electric", eta: "4 min away", trip: "26 min trip", fare: 970, kind: "electric" },
  { id: "standard", name: "Standard", eta: "6 min away", fare: 1050, kind: "standard" },
];
export const SAMPLE_DRIVER = { name: "Mercy Wanjiku", vehicle: "Electric · KDM 234A", rating: 4.9 };
export const SAMPLE_TRIP = { distanceKm: 12.8, minutes: 26, payment: "M-Pesa" };
export const SAMPLE_WALLET_BALANCE = 24580;
/** Illustrative route geometry in px of a 350px-wide map frame (measured from the Figma board) — NOT navigation data. */
export const SAMPLE_ROUTE: [number, number][] = [[72, 176], [115, 176], [115, 130], [175, 130], [175, 92], [260, 92], [260, 44]];
export const SAMPLE_ROUTE_TALL: [number, number][] = [[71, 255], [114, 255], [114, 186], [172, 186], [172, 130], [260, 130], [260, 64]];
export const SAMPLE_CARS: [number, number][] = [[19, 36], [70, 57]];

export const kes = (n: number) => `KES ${n.toLocaleString("en-KE")}`;

/* ---- Driver sample data (DEMO ONLY, from the Figma board) ---- */
export const SAMPLE_DRIVER_TODAY = { earnings: 2450, trips: 5 };
export const SAMPLE_REQUEST = {
  fare: 850, rating: 4.8, rides: 32, payment: "M-Pesa", pickup: "Westlands", dropoff: "Nairobi CBD",
  km: 8.5, minutes: 18, note: "Call rider on arrival.", passenger: "Brian",
  pickupAddress: "Westgate Mall, Mwanzi Road", destinationAddress: "Kencom, Moi Avenue", pickupEtaMin: 4,
};
export interface SampleEarningsDay { slug: string; label: string; short: string; amount: number; rides: number }
/** Per-day sample earnings (DEMO ONLY — no earnings service). Sums to the week totals below (KES 12,450 / 23 rides). */
export const SAMPLE_EARNINGS_DAYS: SampleEarningsDay[] = [
  { slug: "mon", label: "Monday", short: "M", amount: 1250, rides: 3 },
  { slug: "tue", label: "Tuesday", short: "T", amount: 1900, rides: 4 },
  { slug: "wed", label: "Wednesday", short: "W", amount: 1200, rides: 2 },
  { slug: "thu", label: "Thursday", short: "T", amount: 2450, rides: 5 },
  { slug: "fri", label: "Friday", short: "F", amount: 1700, rides: 3 },
  { slug: "sat", label: "Saturday", short: "S", amount: 2350, rides: 4 },
  { slug: "sun", label: "Sunday", short: "S", amount: 1600, rides: 2 },
];
const WEEK_TOTAL = SAMPLE_EARNINGS_DAYS.reduce((a, d) => a + d.amount, 0);
const WEEK_MAX = Math.max(...SAMPLE_EARNINGS_DAYS.map((d) => d.amount));
export const SAMPLE_WEEK = {
  total: WEEK_TOTAL,
  rides: SAMPLE_EARNINGS_DAYS.reduce((a, d) => a + d.rides, 0),
  bars: SAMPLE_EARNINGS_DAYS.map((d) => [d.short, Math.round((d.amount / WEEK_MAX) * 94)] as [string, number]),
  highlight: SAMPLE_EARNINGS_DAYS.findIndex((d) => d.amount === WEEK_MAX),
};

/* ---- Wallet sample data (DEMO ONLY, from the Figma board) ---- */
export interface SampleTx { id: string; title: string; sub: string; amount: number; kind: "deposit" | "ride" | "wallet" | "withdraw"; day: "Today" | "Yesterday" }
export const SAMPLE_TX: SampleTx[] = [
  { id: "t1", title: "M-Pesa deposit", sub: "Successful · 08:15", amount: 2000, kind: "deposit", day: "Today" },
  { id: "t2", title: "Ride payment", sub: "Completed · 07:30", amount: -470, kind: "ride", day: "Today" },
  { id: "t3", title: "Wallet deposit", sub: "Successful · 17:20", amount: 500, kind: "wallet", day: "Yesterday" },
  { id: "t4", title: "Ride payment", sub: "Completed · 15:03", amount: -850, kind: "ride", day: "Yesterday" },
];
export const signed = (n: number) => `${n < 0 ? "−" : "+"} ${Math.abs(n).toLocaleString("en-KE")}`;
/** Figma "Recent transactions" on the wallet home (subtitle uses the day, unlike the history list). */
export const SAMPLE_RECENT_TX: SampleTx[] = [
  { id: "r1", title: "M-Pesa deposit", sub: "Today · Successful", amount: 2000, kind: "deposit", day: "Today" },
  { id: "r2", title: "Ride payment", sub: "Today · Completed", amount: -470, kind: "ride", day: "Today" },
  { id: "r3", title: "Ride payment", sub: "Yesterday · Completed", amount: -850, kind: "ride", day: "Yesterday" },
];

/* ---- Account / notifications sample data (DEMO ONLY — no Figma frame for these screens was available) ---- */
export const SAMPLE_PROFILE = { name: "Demo Rider", phone: "+254 7•• ••• •••" };
export interface SampleNotification { id: string; title: string; body: string; time: string; day: "Today" | "Yesterday"; kind: "ride" | "payment" | "promo" | "system"; read: boolean }
export const SAMPLE_NOTIFICATIONS: SampleNotification[] = [
  { id: "n1", title: "Your driver is arriving", body: "Mercy is 2 minutes from Westlands.", time: "08:12", day: "Today", kind: "ride", read: false },
  { id: "n2", title: "Deposit received", body: "KES 2,000 was added to your wallet.", time: "08:15", day: "Today", kind: "payment", read: false },
  { id: "n3", title: "Trip completed", body: "Westlands → Nairobi CBD · KES 470", time: "07:48", day: "Today", kind: "ride", read: true },
  { id: "n4", title: "Go electric this week", body: "Sample promotion text for the layout.", time: "18:30", day: "Yesterday", kind: "promo", read: true },
  { id: "n5", title: "Security tip", body: "Elego will never ask for your PIN or OTP.", time: "09:00", day: "Yesterday", kind: "system", read: true },
];

/* ---- Trip history sample data (DEMO ONLY — no trip records service exists) ---- */
export interface SampleTrip {
  id: string; /** Age in days relative to "now" (sample data is relative so filters stay meaningful). */ daysAgo: number; day: "Today" | "Yesterday" | "Earlier"; when: string; pickup: string; dropoff: string;
  status: "completed" | "cancelled"; fare: number; payment: string; km: number; minutes: number; driver: string; vehicle: string;
}
export const SAMPLE_TRIPS: SampleTrip[] = [
  { id: "trip-1", daysAgo: 0, day: "Today", when: "Today · 07:30", pickup: "Westlands", dropoff: "Nairobi CBD", status: "completed", fare: 470, payment: "Wallet", km: 8.5, minutes: 18, driver: "Mercy Wanjiku", vehicle: "Electric · KDM 234A" },
  { id: "trip-2", daysAgo: 1, day: "Yesterday", when: "Yesterday · 15:03", pickup: "Sarit Centre", dropoff: "JKIA Terminal 1A", status: "completed", fare: 850, payment: "M-Pesa", km: 12.8, minutes: 26, driver: "Mercy Wanjiku", vehicle: "Electric · KDM 234A" },
  { id: "trip-3", daysAgo: 1, day: "Yesterday", when: "Yesterday · 09:12", pickup: "Kencom", dropoff: "Westlands", status: "cancelled", fare: 0, payment: "—", km: 0, minutes: 0, driver: "—", vehicle: "—" },
  { id: "trip-4", daysAgo: 3, day: "Earlier", when: "Mon · 18:45", pickup: "Westgate Mall", dropoff: "Kencom", status: "completed", fare: 620, payment: "M-Pesa", km: 9.1, minutes: 21, driver: "Mercy Wanjiku", vehicle: "Electric · KDM 234A" },
  { id: "trip-5", daysAgo: 12, day: "Earlier", when: "12 days ago · 12:20", pickup: "Yaya Centre", dropoff: "Karen", status: "completed", fare: 780, payment: "Card", km: 11.2, minutes: 24, driver: "Peter Kamau", vehicle: "Standard · KCB 118T" },
  { id: "trip-6", daysAgo: 25, day: "Earlier", when: "25 days ago · 20:05", pickup: "Two Rivers", dropoff: "Westlands", status: "completed", fare: 540, payment: "Cash", km: 7.9, minutes: 19, driver: "Peter Kamau", vehicle: "Standard · KCB 118T" },
  { id: "trip-7", daysAgo: 45, day: "Earlier", when: "45 days ago · 08:40", pickup: "Upper Hill", dropoff: "JKIA Terminal 1A", status: "cancelled", fare: 0, payment: "—", km: 0, minutes: 0, driver: "—", vehicle: "—" },
];

/* ---- Driver trip history sample data (DEMO ONLY — no trips service). Today's completed trips sum to SAMPLE_DRIVER_TODAY (KES 2,450 / 5). ---- */
export interface SampleDriverTrip {
  id: string; daysAgo: number; day: "Today" | "Yesterday" | "Earlier"; when: string; pickup: string; dropoff: string;
  status: "completed" | "cancelled"; earned: number; km: number; minutes: number; rider: string;
}
export const SAMPLE_DRIVER_TRIPS: SampleDriverTrip[] = [
  { id: "dt-1", daysAgo: 0, day: "Today", when: "Today · 17:40", pickup: "Westlands", dropoff: "Kilimani", status: "completed", earned: 420, km: 6.2, minutes: 16, rider: "Amina" },
  { id: "dt-2", daysAgo: 0, day: "Today", when: "Today · 15:10", pickup: "Sarit Centre", dropoff: "Nairobi CBD", status: "completed", earned: 560, km: 8.8, minutes: 22, rider: "Brian" },
  { id: "dt-3", daysAgo: 0, day: "Today", when: "Today · 12:55", pickup: "Yaya Centre", dropoff: "Lavington", status: "completed", earned: 480, km: 7.1, minutes: 18, rider: "Cynthia" },
  { id: "dt-4", daysAgo: 0, day: "Today", when: "Today · 10:20", pickup: "Kencom", dropoff: "Upper Hill", status: "completed", earned: 520, km: 7.9, minutes: 20, rider: "David" },
  { id: "dt-5", daysAgo: 0, day: "Today", when: "Today · 08:05", pickup: "Westgate Mall", dropoff: "Parklands", status: "completed", earned: 470, km: 6.8, minutes: 17, rider: "Esther" },
  { id: "dt-6", daysAgo: 1, day: "Yesterday", when: "Yesterday · 18:30", pickup: "Two Rivers", dropoff: "Westlands", status: "completed", earned: 540, km: 7.9, minutes: 19, rider: "Faith" },
  { id: "dt-7", daysAgo: 1, day: "Yesterday", when: "Yesterday · 14:12", pickup: "JKIA Terminal 1A", dropoff: "Sarit Centre", status: "cancelled", earned: 0, km: 0, minutes: 0, rider: "George" },
  { id: "dt-8", daysAgo: 1, day: "Yesterday", when: "Yesterday · 09:45", pickup: "Karen", dropoff: "Yaya Centre", status: "completed", earned: 780, km: 11.2, minutes: 24, rider: "Hilda" },
  { id: "dt-9", daysAgo: 4, day: "Earlier", when: "Fri · 19:05", pickup: "Kencom", dropoff: "Kileleshwa", status: "completed", earned: 450, km: 6.5, minutes: 17, rider: "Ian" },
  { id: "dt-10", daysAgo: 9, day: "Earlier", when: "9 days ago · 11:30", pickup: "Westlands", dropoff: "Gigiri", status: "completed", earned: 610, km: 9.4, minutes: 23, rider: "Joy" },
  { id: "dt-11", daysAgo: 20, day: "Earlier", when: "20 days ago · 16:15", pickup: "Upper Hill", dropoff: "Embakasi", status: "cancelled", earned: 0, km: 0, minutes: 0, rider: "Kevin" },
  { id: "dt-12", daysAgo: 28, day: "Earlier", when: "28 days ago · 08:40", pickup: "Lavington", dropoff: "Nairobi CBD", status: "completed", earned: 700, km: 10.3, minutes: 27, rider: "Lucy" },
];

/* ---- Driver ratings & reviews sample data (DEMO ONLY — no ratings service). The average is derived from the distribution. ---- */
/** Rating counts for 5, 4, 3, 2, 1 stars (sample). */
export const SAMPLE_RATING_COUNTS: Record<1 | 2 | 3 | 4 | 5, number> = { 5: 112, 4: 18, 3: 4, 2: 1, 1: 1 };
export interface SampleReview { id: string; stars: 1 | 2 | 3 | 4 | 5; rider: string; when: string; comment?: string }
export const SAMPLE_REVIEWS: SampleReview[] = [
  { id: "r1", stars: 5, rider: "Amina", when: "Today", comment: "Smooth, quiet ride and right on time." },
  { id: "r2", stars: 5, rider: "Brian", when: "Today" },
  { id: "r3", stars: 4, rider: "Cynthia", when: "Yesterday", comment: "Good driver. Took a slightly longer route." },
  { id: "r4", stars: 5, rider: "Faith", when: "Yesterday", comment: "Very polite and the car was spotless." },
  { id: "r5", stars: 3, rider: "Hilda", when: "4 days ago", comment: "Arrived a few minutes late." },
  { id: "r6", stars: 5, rider: "Ian", when: "5 days ago" },
  { id: "r7", stars: 4, rider: "Joy", when: "9 days ago", comment: "Comfortable ride." },
  { id: "r8", stars: 2, rider: "Kevin", when: "20 days ago", comment: "Pickup took longer than expected." },
];

/* ---- Driver vehicle sample data (DEMO ONLY — no vehicle/compliance service). Plate matches SAMPLE_DRIVER. ---- */
export const SAMPLE_VEHICLE = { type: "Electric", plate: "KDM 234A", colour: "White", seats: 4 };
export interface SampleVehicleDoc { id: string; name: string; /** Days until expiry, relative to now; negative = already expired. */ daysLeft: number }
export const SAMPLE_VEHICLE_DOCS: SampleVehicleDoc[] = [
  { id: "reg", name: "Vehicle registration", daysLeft: 310 },
  { id: "ins", name: "Insurance", daysLeft: 45 },
  { id: "insp", name: "Inspection certificate", daysLeft: 12 },
];

/* ---- Driver payout sample data (DEMO ONLY — no payouts service exists) ---- */
export interface SamplePayout { id: string; day: "This week" | "Earlier"; when: string; method: string; amount: number; status: "paid" | "pending" | "failed"; ref: string; requested: string; settled?: string; reason?: string }
export const SAMPLE_PAYOUTS: SamplePayout[] = [
  { id: "p1", day: "This week", when: "Today · 10:05", method: "M-Pesa •••• 678", amount: 5000, status: "pending", ref: "SAMPLE-0005", requested: "Today · 10:05" },
  { id: "p2", day: "This week", when: "Mon · 16:40", method: "M-Pesa •••• 678", amount: 3200, status: "paid", ref: "SAMPLE-0004", requested: "Mon · 16:38", settled: "Mon · 16:40" },
  { id: "p3", day: "Earlier", when: "12 Jan · 09:12", method: "Bank •••• 4421", amount: 8000, status: "paid", ref: "SAMPLE-0003", requested: "12 Jan · 09:10", settled: "12 Jan · 09:12" },
  { id: "p4", day: "Earlier", when: "05 Jan · 18:30", method: "M-Pesa •••• 678", amount: 1500, status: "failed", ref: "SAMPLE-0002", requested: "05 Jan · 18:28", reason: "The provider could not complete this transfer (sample reason)." },
];

/* ---- Messages sample data (DEMO ONLY — no messaging service) ---- */
export interface SampleMessage { id: string; from: "me" | "them"; text: string; time: string }
export const SAMPLE_MESSAGES: SampleMessage[] = [
  { id: "m1", from: "them", text: "Hi, I'm on my way to your pickup point.", time: "08:10" },
  { id: "m2", from: "me", text: "Great, I'll be at the main entrance.", time: "08:11" },
  { id: "m3", from: "them", text: "I'm 2 minutes away.", time: "08:12" },
];
export const QUICK_REPLIES = ["I'm here", "Running 2 min late", "Thanks!", "Please call me"];
