// Pure maths of the browser-side explorers (R-sim-widgets-04). No fetch, no React.
import { sigmoid, sigmoidPrime, tanh, tanhPrime, relu, reluPrime } from "../../figures/activations";
import { metrics, type Counts } from "../../figures/confusion";

export function activationsAt(z: number) {
  return {
    sigmoid: { f: sigmoid(z), df: sigmoidPrime(z) },
    tanh: { f: tanh(z), df: tanhPrime(z) },
    relu: { f: relu(z), df: reluPrime(z) },
  };
}

/** Max-shifted softmax; with shift=false the naive form that overflows for large logits. */
export function softmax(z: number[], shift = true): number[] {
  const m = shift ? Math.max(...z) : 0;
  const e = z.map((v) => Math.exp(v - m));
  const s = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / s);
}

const EPS = 1e-12;
export const clip = (p: number) => Math.min(1 - EPS, Math.max(EPS, p));
export const bce = (p: number) => -Math.log(clip(p));

// Fixed synthetic training run: 30 epochs; validation loss turns up after the best epoch.
export const EPOCHS = 30;
export const trainLoss = (e: number) => 0.7 * Math.exp(-e / 8) + 0.04;
export const valLoss = (e: number) => 0.7 * Math.exp(-e / 8) + 0.1 + 0.0008 * Math.max(0, e - 12) ** 2;
/** Epoch (0-based) with the lowest validation loss among epochs 0..upTo. */
export function bestEpoch(upTo: number): number {
  let best = 0;
  for (let e = 1; e <= upTo; e++) if (valLoss(e) < valLoss(best)) best = e;
  return best;
}

// Fixed noisy samples of a sine; every third point is validation.
export const FIT_X = [0, 0.09, 0.18, 0.27, 0.36, 0.45, 0.55, 0.64, 0.73, 0.82, 0.91, 1];
export const FIT_Y = [0.1, 0.62, 0.93, 1.12, 0.74, 0.35, -0.2, -0.61, -1.12, -0.85, -0.3, 0.12];
const isVal = (i: number) => i % 3 === 2;
export const trainIdx = FIT_X.map((_, i) => i).filter((i) => !isVal(i));
export const valIdx = FIT_X.map((_, i) => i).filter(isVal);
export const evalPoly = (c: number[], x: number) => c.reduceRight((a, k) => a * x + k, 0);

/** Least-squares polynomial of `degree` on the training points (normal equations, Gaussian elimination). */
export function polyfit(degree: number): number[] {
  const n = degree + 1;
  const A = Array.from({ length: n }, (_, r) =>
    Array.from({ length: n + 1 }, (_, c) =>
      trainIdx.reduce((s, i) => s + FIT_X[i] ** (r + (c < n ? c : 0)) * (c < n ? 1 : FIT_Y[i]), 0)));
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const k = A[r][c] / A[c][c];
      for (let j = c; j <= n; j++) A[r][j] -= k * A[c][j];
    }
  }
  return A.map((row, i) => row[n] / row[i]);
}
export function fitErrors(degree: number) {
  const c = polyfit(degree);
  const mse = (idx: number[]) => idx.reduce((s, i) => s + (evalPoly(c, FIT_X[i]) - FIT_Y[i]) ** 2, 0) / idx.length;
  return { coeffs: c, train: mse(trainIdx), val: mse(valIdx) };
}

// Fixed model scores for 20 cases; label 1 is M (malignant, the positive class).
export const SCORES: [number, 0 | 1][] = [
  [0.05, 0], [0.1, 0], [0.12, 0], [0.2, 0], [0.25, 0], [0.31, 0], [0.38, 1], [0.42, 0], [0.47, 0], [0.55, 1],
  [0.52, 0], [0.61, 1], [0.66, 1], [0.7, 0], [0.74, 1], [0.8, 1], [0.86, 1], [0.91, 1], [0.95, 1], [0.98, 1],
];
export function countsAt(threshold: number): Counts {
  const c = { tp: 0, fp: 0, fn: 0, tn: 0 };
  for (const [s, y] of SCORES) {
    const pred = s >= threshold;
    if (pred && y) c.tp++; else if (pred) c.fp++; else if (y) c.fn++; else c.tn++;
  }
  return c;
}
export const thresholdMetrics = (t: number) => ({ counts: countsAt(t), ...metrics(countsAt(t)) });
