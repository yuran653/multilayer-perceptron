import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { App } from "./App";

test("placeholder app renders its title", () => {
  render(<App />);
  expect(screen.getByRole("heading").textContent).toBe("MLP study simulator");
});
