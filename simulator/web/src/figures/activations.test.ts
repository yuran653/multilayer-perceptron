import { expect, test } from "vitest";
import { ACTIVATIONS } from "./activations";

// R-sim-route-04.a: the activations figure plots correct functions and derivatives.
test("activations and derivatives", () => {
  const { sigmoid, tanh, relu } = ACTIVATIONS;
  expect(sigmoid.f(0)).toBe(0.5);
  expect(sigmoid.df(0)).toBe(0.25);
  expect(tanh.f(0)).toBe(0);
  expect(tanh.df(0)).toBe(1);
  expect(relu.f(-2)).toBe(0);
  expect(relu.f(3)).toBe(3);
  expect([relu.df(-1), relu.df(0), relu.df(2)]).toEqual([0, 0, 1]);

  // Derivatives match a central finite difference.
  const h = 1e-5;
  for (const a of [sigmoid, tanh, relu])
    for (const x of [-2.5, -0.7, 0.4, 1.9]) expect(a.df(x)).toBeCloseTo((a.f(x + h) - a.f(x - h)) / (2 * h), 6);
});
