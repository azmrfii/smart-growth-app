import { apiRequest, SmartGrowthAPI } from "@/lib/api-client";
import { useAppStore, type UserSession } from "@/lib/nutrition-store";
import { findUserByUsername } from "@/lib/users";

export const AUTH_FAILED_MESSAGE = "Username atau password tidak valid. Silakan coba lagi.";

const TOKEN_KEY = "smart_growth_token";
const EXPIRES_KEY = "smart_growth_expires_at";

export type LoginResult =
  | { status: "success"; user: UserSession }
  | { status: "needs-activation"; email: string }
  | { status: "failed"; message: string; fieldErrors: { username?: string; password?: string } };

export const AuthController = {
  async login(username: string, password: string): Promise<LoginResult> {
    const res = await apiRequest<any>("/login", {
      method: "POST",
      body: JSON.stringify({ username: username.trim(), password }),
    });

    if (res.ok && res.data?.data) {
      const { token, user, expires_at } = res.data.data;
      const session: UserSession = {
        id: user.id,
        username: user.username,
        name: user.name,
        role: user.role,
        avatarInitials: user.avatarInitials,
        defaultPage: user.defaultPage,
      };
      AuthController.initSession(session, token, expires_at);
      return { status: "success", user: session };
    }

    if (!res.ok && res.status !== 0) {
      if (res.body?.code === "ACCOUNT_NOT_ACTIVATED") {
        return { status: "needs-activation", email: res.body.email || "" };
      }
      if (res.errors.username || res.errors.password) {
        return { status: "failed", message: "", fieldErrors: res.errors };
      }
      return { status: "failed", message: res.message, fieldErrors: {} };
    }

    const localUser = findUserByUsername(username);
    if (!localUser || !AuthController.validatePassword(localUser.password, password)) {
      return AuthController.authFailed();
    }
    const session: UserSession = {
      id: localUser.id,
      username: localUser.username,
      name: localUser.name,
      role: localUser.role,
      avatarInitials: localUser.avatarInitials,
      defaultPage: localUser.defaultPage,
    };
    AuthController.initSession(session);
    return { status: "success", user: session };
  },

  validatePassword(expectedPassword: string, inputPassword: string): boolean {
    return expectedPassword === inputPassword;
  },

  initSession(user: UserSession, token?: string, expiresAt?: string): void {
    if (typeof window !== "undefined") {
      if (token) localStorage.setItem(TOKEN_KEY, token);
      // Simpan waktu kedaluwarsa sesi (dikirim backend, 1 jam setelah login).
      if (expiresAt) localStorage.setItem(EXPIRES_KEY, expiresAt);
      else localStorage.removeItem(EXPIRES_KEY);
    }
    useAppStore.getState().login(user);
  },

  // Cek apakah sesi sudah lewat dari waktu kedaluwarsa.
  isSessionExpired(): boolean {
    if (typeof window === "undefined") return false;
    const expiresAt = localStorage.getItem(EXPIRES_KEY);
    if (!expiresAt) return false;
    return Date.now() >= new Date(expiresAt).getTime();
  },

  // Akhiri sesi yang sudah kedaluwarsa (token di backend sudah tidak berlaku).
  endExpiredSession(): void {
    if (typeof window !== "undefined") localStorage.removeItem(EXPIRES_KEY);
    useAppStore.getState().logout();
  },

  authFailed(): LoginResult {
    return { status: "failed", message: AUTH_FAILED_MESSAGE, fieldErrors: {} };
  },

  redirectDashboard(user: Pick<UserSession, "defaultPage">): string {
    return user.defaultPage || "/kelola-pengguna";
  },

  async invalidateSession(): Promise<void> {
    try {
      await SmartGrowthAPI.logout();
    } catch {
    }
    if (typeof window !== "undefined") localStorage.removeItem(EXPIRES_KEY);
    useAppStore.getState().logout();
  },

  async logout(): Promise<string> {
    await AuthController.invalidateSession();
    return AuthController.redirectToLogin();
  },

  redirectToLogin(): string {
    return "/masuk";
  },
};