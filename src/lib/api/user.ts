import { apiFetch } from "./client";
import type {
  Friendship,
  MessageResponse,
  UpdateProfileInput,
  UserMe,
  UserProfile,
} from "../types";

export function getMe(): Promise<UserMe> {
  return apiFetch<UserMe>("/user/me");
}

export function updateMe(
  patch: UpdateProfileInput,
): Promise<MessageResponse> {
  return apiFetch<MessageResponse>("/user/me", { method: "PATCH", body: patch });
}

export function getUser(email: string): Promise<UserProfile> {
  return apiFetch<UserProfile>(`/users/${encodeURIComponent(email)}`);
}

export function sendFriendRequest(email: string): Promise<MessageResponse> {
  return apiFetch<MessageResponse>("/friends/request", {
    method: "POST",
    body: { email },
  });
}

export function acceptFriendRequest(email: string): Promise<MessageResponse> {
  return apiFetch<MessageResponse>("/friends/accept", {
    method: "POST",
    body: { email },
  });
}

export function listFriends(): Promise<Friendship[]> {
  return apiFetch<Friendship[]>("/friends");
}
