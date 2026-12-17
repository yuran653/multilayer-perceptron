// Typed client for the account endpoints (design.md "HTTP API"; server/httpapi/account.go, server/auth).
import { call } from "./widgets";

export type Language = "en" | "th";
export type Pace = "light" | "normal" | "intense";
export type Me = { mode: "local" | "google"; email?: string; admin: boolean; language: Language; pace: Pace; llm_notice_ack: boolean; llm: boolean };
export type Caps = { per_user_usd: number; global_usd: number };

const post = <T,>(path: string, body?: unknown) => call<T>(path, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) });

export const getMe = (): Promise<Me> => call("/api/me");
export const savePreferences = (p: { language?: Language; pace?: Pace }): Promise<{ language: Language; pace: Pace }> =>
  post("/api/me/preferences", p);
export const logout = (): Promise<null> => post("/auth/logout"); // 204, no body

export const getWhitelist = (): Promise<{ emails: string[] }> => call("/api/admin/whitelist");
export const addWhitelist = (email: string): Promise<{ ok: true }> => post("/api/admin/whitelist", { email });
export const removeWhitelist = (email: string): Promise<{ ok: true }> => post("/api/admin/whitelist/remove", { email });
export const getCaps = (): Promise<Caps> => call("/api/admin/caps");
export const setCaps = (caps: Caps): Promise<{ ok: true }> => post("/api/admin/caps", caps);
