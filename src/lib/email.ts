/** Normalize emails the same way as the backend (trim + lowercase). */
export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}
