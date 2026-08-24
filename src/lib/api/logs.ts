import { apiFetch } from "./client";
import type { ActionLog } from "../types";

export function getMyActionLogs(limit = 100): Promise<ActionLog[]> {
  return apiFetch<ActionLog[]>(`/logs?limit=${encodeURIComponent(String(limit))}`);
}
