import type { Router } from "expo-router";

/** Reliable back navigation when stack history may be empty (re-login, deep link). */
export function navigateBackToDashboard(router: Router): void {
  if (router.canGoBack()) {
    router.back();
    return;
  }
  router.replace("/dashboard");
}

export function normalizeRouteParam(
  value: string | string[] | undefined,
): string | undefined {
  if (value == null) return undefined;
  return Array.isArray(value) ? value[0] : value;
}
