import { apiFetch } from "./client";
import type { AccessTokenResponse, MessageResponse } from "../types";

export function register(
  clientEmail: string,
  clientPassword: string,
): Promise<AccessTokenResponse> {
  return apiFetch<AccessTokenResponse>("/auth/register", {
    method: "POST",
    body: { client_email: clientEmail, client_password: clientPassword },
    auth: false,
  });
}

export function login(
  clientEmail: string,
  clientPassword: string,
): Promise<AccessTokenResponse> {
  return apiFetch<AccessTokenResponse>("/auth/login", {
    method: "POST",
    body: { client_email: clientEmail, client_password: clientPassword },
    auth: false,
  });
}

export function verifyEmail(token: string): Promise<MessageResponse> {
  return apiFetch<MessageResponse>("/auth/verify-email", {
    method: "POST",
    body: { token },
    auth: false,
  });
}

export function resendVerification(
  clientEmail: string,
): Promise<MessageResponse> {
  return apiFetch<MessageResponse>("/auth/resend-verification", {
    method: "POST",
    body: { client_email: clientEmail },
    auth: false,
  });
}

export function forgotPassword(clientEmail: string): Promise<MessageResponse> {
  return apiFetch<MessageResponse>("/auth/forgot-password", {
    method: "POST",
    body: { client_email: clientEmail },
    auth: false,
  });
}

export function resetPassword(
  token: string,
  newPassword: string,
): Promise<MessageResponse> {
  return apiFetch<MessageResponse>("/auth/reset-password", {
    method: "POST",
    body: { token, new_password: newPassword },
    auth: false,
  });
}

export function googleAuth(idToken: string): Promise<AccessTokenResponse> {
  return apiFetch<AccessTokenResponse>("/auth/google", {
    method: "POST",
    body: { id_token: idToken },
    auth: false,
  });
}

export function googleLink(idToken: string): Promise<MessageResponse> {
  return apiFetch<MessageResponse>("/auth/google/link", {
    method: "POST",
    body: { id_token: idToken },
  });
}
