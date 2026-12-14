/** Normalise a Kenyan mobile number to +254XXXXXXXXX, or null. Mirrors the app (src/lib/phone.ts). */
export function normalizePhone(input: string): string | null {
  const d = input.replace(/[\s-]/g, "").replace(/^\+/, "");
  if (!/^(254|0)?[17]\d{8}$/.test(d)) return null;
  return "+254" + d.replace(/^254/, "").replace(/^0/, "");
}
