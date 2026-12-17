import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { FIGURE_IDS, FigureBlock } from "./Figures";

afterEach(cleanup);

// R-sim-route-04.a
test("each figure renders with a text alternative", () => {
  expect(FIGURE_IDS).toEqual(["activations", "gd-bowl", "fit-curves", "confusion-matrix"]);
  for (const id of FIGURE_IDS) {
    render(<FigureBlock id={id} />);
    const fig = screen.getByRole("figure");
    expect(fig.getAttribute("aria-labelledby")).toBeTruthy();
    const desc = document.getElementById(fig.getAttribute("aria-describedby")!);
    expect(desc?.textContent?.length).toBeGreaterThan(40);
    expect(screen.getByRole("figure", { name: /.+/ })).toBe(fig);
    for (const img of screen.queryAllByRole("img")) expect(img.getAttribute("aria-label")?.length).toBeGreaterThan(40);
    cleanup();
  }
});

test("unknown figure id renders a fallback", () => {
  render(<FigureBlock id="nope" />);
  expect(screen.getByRole("note").textContent).toContain("Unknown figure: nope");
});

// R-sim-route-04.a: selecting an activation changes what the figure describes.
test("activations selector switches the plotted function", () => {
  render(<FigureBlock id="activations" />);
  fireEvent.click(screen.getByRole("radio", { name: "ReLU" }));
  expect(screen.getByRole("img").getAttribute("aria-label")).toContain("ReLU");
});

// R-sim-route-04.b
test("gd-bowl slider shows the outcome as a word, not only a color", () => {
  render(<FigureBlock id="gd-bowl" />);
  const slider = screen.getByRole("slider", { name: /learning rate/i });
  expect(screen.getByRole("status").textContent).toContain("CONVERGES");
  fireEvent.change(slider, { target: { value: "1" } });
  expect(screen.getByRole("status").textContent).toContain("OSCILLATES");
  expect(screen.getByText(/^w: 3\.00 → -3\.00 → 3\.00/)).toBeTruthy();
  fireEvent.change(slider, { target: { value: "1.1" } });
  expect(screen.getByRole("status").textContent).toContain("DIVERGES");
});

// R-sim-route-04.c
test("confusion-matrix recomputes metrics when a count is edited", () => {
  render(<FigureBlock id="confusion-matrix" />);
  fireEvent.change(screen.getByRole("spinbutton", { name: /^FP/ }), { target: { value: "0" } });
  const status = screen.getByRole("status").textContent ?? "";
  expect(status).toContain("1.000"); // precision 40/40
  fireEvent.change(screen.getByRole("spinbutton", { name: /^TP/ }), { target: { value: "-4" } });
  expect((screen.getByRole("spinbutton", { name: /^TP/ }) as HTMLInputElement).value).toBe("0");
  expect(screen.getByRole("status").textContent).toContain("n/a");
});
