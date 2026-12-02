import { api } from "./client";
import type { User } from "../types";

export async function loginRequest(username: string, password: string): Promise<User> {
  const res = await api.post<{ success: true; data: User }>("/api/auth/login", { username, password });
  return res.data.data;
}

export async function logoutRequest(): Promise<void> {
  await api.post("/api/auth/logout");
}

export async function meRequest(): Promise<User> {
  const res = await api.get<{ success: true; data: User }>("/api/auth/me");
  return res.data.data;
}

export async function updateProfileRequest(payload: {
  username?: string; email?: string; full_name?: string | null; phone?: string | null;
}): Promise<User> {
  const res = await api.put<{ success: true; data: User }>("/api/auth/profile", payload);
  return res.data.data;
}

export async function changePasswordRequest(current_password: string, new_password: string): Promise<void> {
  await api.put("/api/auth/password", { current_password, new_password });
}

export async function uploadAvatarRequest(file: File): Promise<User> {
  const form = new FormData();
  form.append("avatar", file);
  const res = await api.post<{ success: true; data: User }>("/api/auth/avatar", form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return res.data.data;
}