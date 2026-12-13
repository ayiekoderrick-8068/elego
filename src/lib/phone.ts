import { isKenyanMobile } from "./validate";

/** Normalise a Kenyan mobile number to +254XXXXXXXXX, or null if it isn't one. */
export function normalizePhone(input: string): string | null {
  if (!isKenyanMobile(input)) return null;
  const d = input.replace(/[\s-]/g, "").replace(/^\+/, "");
  return "+254" + d.replace(/^254/, "").replace(/^0/, "");
}
/** "+254712345678" -> "+254 712 345 678" */
export const formatPhone = (p: string) => p.replace(/^(\+254)(\d{3})(\d{3})(\d{3})$/, "$1 $2 $3 $4");
