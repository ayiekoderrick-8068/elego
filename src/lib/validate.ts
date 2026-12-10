/** Safaricom numbers: 07xx / 01xx / +2547xx / +2541xx. */
export const isKenyanMobile = (s: string) => /^(?:\+?254|0)[17]\d{8}$/.test(s.replace(/[\s-]/g, ""));
export const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());
export const isEmailOrPhone = (s: string) => isEmail(s) || isKenyanMobile(s);
export const MIN_PASSWORD = 8;
export const passwordError = (s: string) => (s.length < MIN_PASSWORD ? `Password must be at least ${MIN_PASSWORD} characters` : undefined);
