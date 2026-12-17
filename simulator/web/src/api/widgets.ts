// Typed client for the widget API (design.md, "HTTP API" and "Widget trace").

export type Net = { x: number[]; W1: number[][]; b1: number[]; W2: number[][]; b2: number[] };
export type Label = "M" | "B";
export type Step = { net: Net; label: Label; lr: number };

export type Trace = {
  forward: { z1: number[]; a1: number[]; z2: number[]; p: number[]; loss: number };
  backward: {
    delta2: number[];
    dW2: number[][];
    db2: number[];
    delta1: number[];
    dW1: number[][];
    db1: number[];
  };
  update: { W1: number[][]; b1: number[]; W2: number[][]; b2: number[] };
  loss_after: number;
};

// status and login let callers tell "sign in required" (401, google mode) and "topic locked" (403) apart.
export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly login?: string) {
    super(message);
  }
}

export async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, { ...init, headers: { "Content-Type": "application/json" } });
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const { error, login } = (body ?? {}) as { error?: unknown; login?: unknown };
    throw new ApiError(typeof error === "string" ? error : `HTTP ${res.status}`, res.status, typeof login === "string" ? login : undefined);
  }
  return body as T;
}

export const getDefault = (): Promise<Step> => call<Step>("/api/widgets/default");

export const runStep = (step: Step): Promise<Trace> =>
  call<Trace>("/api/widgets/step", { method: "POST", body: JSON.stringify(step) });
