// Gradient descent on L(w) = w^2, whose gradient is 2w: w <- w - lr * 2w.
export const loss = (w: number) => w * w;

/** Weights visited, starting with w0, after `steps` updates. */
export function gdPath(lr: number, w0 = 3, steps = 8): number[] {
  const path = [w0];
  for (let i = 0; i < steps; i++) path.push(path[i] - lr * 2 * path[i]);
  return path;
}

export type GdOutcome = "converges" | "oscillates" | "diverges";

/** Each step multiplies w by (1 - 2 lr); its size decides the outcome. Assumes lr > 0. */
export function gdOutcome(lr: number): GdOutcome {
  const r = Math.abs(1 - 2 * lr);
  if (r < 1 - 1e-9) return "converges";
  if (r > 1 + 1e-9) return "diverges";
  return "oscillates";
}
