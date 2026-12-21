import { expect, test } from "vitest";
import { gdOutcome, gdPath } from "../../figures/gdBowl";
import {
  activationsAt, bce, bestEpoch, countsAt, EPOCHS, fitErrors, SCORES, softmax, thresholdMetrics, valLoss,
} from "./maths";

// R-sim-widgets-04.b
test("activation values match formulas", () => {
  const a = activationsAt(0);
  expect(a.sigmoid.f).toBeCloseTo(0.5);
  expect(a.sigmoid.df).toBeCloseTo(0.25);
  expect(a.tanh.df).toBeCloseTo(1);
  const n = activationsAt(-2);
  expect(n.relu).toEqual({ f: 0, df: 0 });
  expect(activationsAt(2).relu).toEqual({ f: 2, df: 1 });
  expect(activationsAt(2).tanh.f).toBeCloseTo(Math.tanh(2));
});

// R-sim-widgets-04.c
test("softmax is stable for large logits", () => {
  const p = softmax([1000, 1000, 999]);
  expect(p.every(Number.isFinite)).toBe(true);
  expect(p.reduce((a, b) => a + b)).toBeCloseTo(1);
  expect(softmax([1000, 1000], false).some(Number.isNaN)).toBe(true);
  expect(softmax([1, 2, 3])[2]).toBeCloseTo(Math.exp(3) / (Math.exp(1) + Math.exp(2) + Math.exp(3)));
});

// R-sim-widgets-04.d
test("bce clips at zero", () => {
  expect(bce(0)).toBeCloseTo(-Math.log(1e-12));
  expect(Number.isFinite(bce(0))).toBe(true);
  expect(Number.isFinite(bce(1))).toBe(true);
  expect(bce(0.5)).toBeCloseTo(Math.LN2);
});

// R-sim-widgets-04.e
test("learning curves mark the best epoch", () => {
  const best = bestEpoch(EPOCHS - 1);
  expect(best).toBeGreaterThan(5);
  expect(best).toBeLessThan(EPOCHS - 1);
  for (let e = 0; e < EPOCHS; e++) expect(valLoss(e)).toBeGreaterThanOrEqual(valLoss(best));
  expect(bestEpoch(3)).toBe(3); // still improving early on
});

// R-sim-widgets-04.f
test("train error never rises with degree", () => {
  let prev = Infinity;
  for (let d = 1; d <= 6; d++) {
    const { train } = fitErrors(d);
    expect(train).toBeLessThanOrEqual(prev + 1e-9);
    prev = train;
  }
  expect(fitErrors(6).val).toBeGreaterThan(fitErrors(3).val);
});

// R-sim-widgets-04.g
test("threshold metrics equal the formulas", () => {
  const c = countsAt(0.5);
  expect(c.tp + c.fp + c.fn + c.tn).toBe(SCORES.length);
  const m = thresholdMetrics(0.5);
  expect(m.precision).toBeCloseTo(c.tp / (c.tp + c.fp));
  expect(m.recall).toBeCloseTo(c.tp / (c.tp + c.fn));
  expect(m.f1).toBeCloseTo((2 * c.tp) / (2 * c.tp + c.fp + c.fn));
  expect(thresholdMetrics(1.1).precision).toBeNull(); // nothing predicted positive
});

// R-sim-widgets-04.h
test("gd lab path matches the figure", () => {
  expect(gdPath(0.1, 3)[1]).toBeCloseTo(2.4);
  expect(gdOutcome(0.1)).toBe("converges");
  expect(gdOutcome(1.0)).toBe("oscillates");
  expect(gdOutcome(1.1)).toBe("diverges");
  expect(Math.abs(gdPath(1.1, 3, 8)[8])).toBeGreaterThan(3);
});
