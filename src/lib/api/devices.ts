import { apiFetch } from "./client";
import type { Device, Grant, MessageResponse } from "../types";

export function registerDevice(
  deviceName: string,
  platform?: string,
  licenseToken?: string,
): Promise<Device> {
  return apiFetch<Device>("/devices", {
    method: "POST",
    body: {
      device_name: deviceName,
      platform: platform ?? null,
      license_token: licenseToken ?? null,
    },
  });
}

export function listDevices(): Promise<Device[]> {
  return apiFetch<Device[]>("/devices");
}

export function listSharedDevices(): Promise<Device[]> {
  return apiFetch<Device[]>("/devices/shared");
}

export function deleteDevice(id: string): Promise<MessageResponse> {
  return apiFetch<MessageResponse>(`/devices/${id}`, { method: "DELETE" });
}

export function grantControl(
  id: string,
  email: string,
): Promise<MessageResponse> {
  return apiFetch<MessageResponse>(`/devices/${id}/grants`, {
    method: "POST",
    body: { email },
  });
}

export function listGrants(id: string): Promise<Grant[]> {
  return apiFetch<Grant[]>(`/devices/${id}/grants`);
}

export function revokeControl(
  id: string,
  email: string,
): Promise<MessageResponse> {
  return apiFetch<MessageResponse>(
    `/devices/${id}/grants/${encodeURIComponent(email)}`,
    { method: "DELETE" },
  );
}

export function sendCommand(
  id: string,
  action: string,
  value?: string,
): Promise<MessageResponse> {
  return apiFetch<MessageResponse>(`/devices/${id}/command`, {
    method: "POST",
    body: { action, value: value ?? null },
  });
}

export function getDeviceState(id: string): Promise<Device> {
  return apiFetch<Device>(`/devices/${id}/state`);
}
