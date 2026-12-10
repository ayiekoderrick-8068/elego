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
export const SAMPLE_WEEK = { total: 12450, rides: 23, bars: [["M", 48], ["T", 72], ["W", 45], ["T", 94], ["F", 65], ["S", 89], ["S", 60]] as [string, number][], highlight: 3 };
