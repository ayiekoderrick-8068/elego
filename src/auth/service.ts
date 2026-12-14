/**
 * Authentication boundary. No auth backend exists yet, so the default service reports "unavailable"
 * for everything: the UI never signs anyone in, sends a code, or resets a password on its own.
 * A real implementation must authenticate server-side and return the role the SERVER assigns.
 */
export type Role = "passenger" | "driver";
export type Result<T = void> = { ok: true; data: T } | { ok: false; message: string };
export type OtpPurpose = "register" | "reset";

export interface AuthService {
  signIn(req: { id: string; password: string; role: Role }): Promise<Result<{ role: Role }>>;
  /** A returned role means the server created the account AND signed the user in (no code step needed). */
  register(req: { name: string; phone: string; email?: string; password: string }): Promise<Result<{ role: Role } | void>>;
  requestOtp(req: { purpose: OtpPurpose }): Promise<Result>;
  verifyOtp(req: { purpose: OtpPurpose; code: string }): Promise<Result<{ role?: Role }>>;
  requestPasswordReset(req: { id: string }): Promise<Result>;
  resetPassword(req: { password: string }): Promise<Result>;
  /**
   * Optional. Restore a previous session at cold launch (e.g. validate a refresh token SERVER-side).
   * Resolve `{ok:true,data:null}` for "no session". The role MUST come from the server.
   */
  restoreSession?(): Promise<Result<{ role: Role } | null>>;
  /** Optional. End the session SERVER-side (invalidate the cookie/token). */
  signOut?(): Promise<void>;
  /** Optional. Persist profile changes SERVER-side. Absent => the UI reports "not connected" and saves nothing. */
  updateProfile?(req: { name: string; phone: string; email?: string }): Promise<Result>;
  /** Optional. Download a copy of the account's data. Must re-check the password server-side. */
  exportData?(req: { password: string }): Promise<Result<{ filename: string; contents: string }>>;
  /** Optional. Permanently delete the account. Must re-check the password server-side; absent => the UI says it isn't connected. */
  deleteAccount?(req: { password: string }): Promise<Result>;
  /** Optional. Must verify `current` server-side before changing the password and should revoke other sessions. */
  changePassword?(req: { current: string; next: string }): Promise<Result>;
}

export const NOT_CONNECTED = "Account services aren't connected yet. Nothing was sent or changed.";
const off = async (): Promise<{ ok: false; message: string }> => ({ ok: false, message: NOT_CONNECTED });
export const unavailableAuthService: AuthService = {
  signIn: off, register: off, requestOtp: off, verifyOtp: off, requestPasswordReset: off, resetPassword: off,
};
