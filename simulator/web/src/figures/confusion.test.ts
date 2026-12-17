import { expect, test } from "vitest";
import { metrics } from "./confusion";

// R-sim-route-04.c
test("metrics from counts", () => {
  const m = metrics({ tp: 40, fn: 3, fp: 2, tn: 69 });
  expect(m.accuracy).toBeCloseTo(109 / 114);
  expect(m.precision).toBeCloseTo(40 / 42);
  expect(m.recall).toBeCloseTo(40 / 43);
  expect(m.f1).toBeCloseTo((2 * 40) / (2 * 40 + 2 + 3));

  // Nothing predicted M: precision divides by zero.
  expect(metrics({ tp: 0, fn: 5, fp: 0, tn: 5 })).toEqual({ accuracy: 0.5, precision: null, recall: 0, f1: null });
  expect(metrics({ tp: 0, fn: 0, fp: 0, tn: 0 }).accuracy).toBeNull();
});
