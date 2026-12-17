import { expect, test } from "vitest";
import { gdOutcome, gdPath } from "./gdBowl";

// R-sim-route-04.b
test("path by learning rate", () => {
  const slow = gdPath(0.1);
  expect(slow[0]).toBe(3);
  expect(slow[1]).toBeCloseTo(2.4);
  for (let i = 1; i < slow.length; i++) expect(Math.abs(slow[i])).toBeLessThan(Math.abs(slow[i - 1]));
  expect(gdOutcome(0.1)).toBe("converges");

  expect(gdPath(1.0, 3, 4)).toEqual([3, -3, 3, -3, 3]);
  expect(gdOutcome(1.0)).toBe("oscillates");

  const fast = gdPath(1.1);
  expect(fast[1]).toBeCloseTo(-3.6);
  for (let i = 1; i < fast.length; i++) expect(Math.abs(fast[i])).toBeGreaterThan(Math.abs(fast[i - 1]));
  expect(gdOutcome(1.1)).toBe("diverges");
});
