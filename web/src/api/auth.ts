import { api, ApiError } from "./client";
import type { User } from "./types";

export type Credentials = { email: string; password: string };

export async function fetchMe(): Promise<User | null> {
  try {
    return await api<User>("/auth/me");
  } catch (err) {
    // 401 means "nobody is logged in": an answer, not an error.
    if (err instanceof ApiError && err.status === 401) return null;
    throw err;
  }
}

export function login(credentials: Credentials) {
  return api<User>("/auth/login", { method: "POST", body: JSON.stringify(credentials) });
}

export function signup(credentials: Credentials) {
  return api<User>("/auth/signup", { method: "POST", body: JSON.stringify(credentials) });
}

export function logout() {
  return api<void>("/auth/logout", { method: "POST" });
}
