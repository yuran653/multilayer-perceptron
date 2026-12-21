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

// One listener for "sign in required": any 401, wherever it happens, switches the app to the sign-in screen.
let signInRequired: ((login: string) => void) | null = null;
export const onSignInRequired = (f: typeof signInRequired) => { signInRequired = f; };

export async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, { ...init, headers: { "Content-Type": "application/json" } });
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const { error, login } = (body ?? {}) as { error?: unknown; login?: unknown };
    const loginPath = typeof login === "string" ? login : undefined;
    if (res.status === 401) signInRequired?.(loginPath ?? "/auth/login");
    throw new ApiError(typeof error === "string" ? error : `HTTP ${res.status}`, res.status, loginPath);
  }
  return body as T;
}

export const getDefault = (): Promise<Step> => call<Step>("/api/widgets/default");

export const runStep = (step: Step): Promise<Trace> =>
  call<Trace>("/api/widgets/step", { method: "POST", body: JSON.stringify(step) });

// Registry route (R-sim-widgets-05): the body is the widget's params, the result its own document.
export const runWidget = <R>(id: string, params: unknown): Promise<R> =>
  call<R>(`/api/widgets/${id}`, { method: "POST", body: JSON.stringify(params) });
