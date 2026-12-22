import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { LangContext } from "../i18n";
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

// R-sim-route-04.e
test("confusion matrix opens with the program's validation counts", () => {
  render(<FigureBlock id="confusion-matrix" />);
  const val = (re: RegExp) => (screen.getByRole("spinbutton", { name: re }) as HTMLInputElement).value;
  expect({ tp: val(/^TP/), fn: val(/^FN/), fp: val(/^FP/), tn: val(/^TN/) }).toEqual({
    tp: "41", fn: "1", fp: "1", tn: "71",
  });
});

// R-sim-route-04.c
test("confusion-matrix recomputes metrics when a count is edited", () => {
  render(<FigureBlock id="confusion-matrix" />);
  fireEvent.change(screen.getByRole("spinbutton", { name: /^FP/ }), { target: { value: "0" } });
  const status = screen.getByRole("status").textContent ?? "";
  expect(status).toContain("1.000"); // precision 41/41
  fireEvent.change(screen.getByRole("spinbutton", { name: /^TP/ }), { target: { value: "-4" } });
  expect((screen.getByRole("spinbutton", { name: /^TP/ }) as HTMLInputElement).value).toBe("0");
  expect(screen.getByRole("status").textContent).toContain("n/a");
});

// R-sim-route-04.d
test("figure text follows the language", () => {
  const thai = /[\u0E00-\u0E7F]/;
  const keep: Record<string, string[]> = { activations: ["ReLU"], "confusion-matrix": ["TP", "F1"], "gd-bowl": [], "fit-curves": [] };
  const titles: string[] = [];
  for (const id of FIGURE_IDS) {
    const { unmount } = render(<LangContext.Provider value="th"><FigureBlock id={id} /></LangContext.Provider>);
    const fig = screen.getByRole("figure");
    const title = document.getElementById(fig.getAttribute("aria-labelledby")!)?.textContent ?? "";
    const desc = document.getElementById(fig.getAttribute("aria-describedby")!)?.textContent ?? "";
    expect(title).toMatch(thai);
    expect(desc).toMatch(thai);
    expect(desc.length).toBeGreaterThan(40);
    for (const img of screen.queryAllByRole("img")) expect(img.getAttribute("aria-label")).toMatch(thai);
    for (const term of keep[id]) expect(fig.textContent + [...fig.querySelectorAll("[aria-label]")].map((e) => e.getAttribute("aria-label")).join()).toContain(term);
    if (id === "gd-bowl") {
      expect(screen.getByRole("status").textContent).toContain("✓");
      expect(screen.getByRole("status").textContent).toMatch(thai);
      expect(screen.getByRole("slider", { name: /learning rate/i })).toBeTruthy();
    }
    if (id === "activations" || id === "fit-curves") expect(fig.querySelector("ul")?.textContent).toMatch(thai);
    titles.push(title);
    unmount();
  }
  for (const [i, id] of FIGURE_IDS.entries()) {
    render(<FigureBlock id={id} />);
    const fig = screen.getByRole("figure");
    const title = document.getElementById(fig.getAttribute("aria-labelledby")!)?.textContent ?? "";
    expect(title).not.toMatch(thai);
    expect(title).not.toBe(titles[i]);
    cleanup();
  }
  render(<FigureBlock id="gd-bowl" />);
  expect(screen.getByRole("status").textContent).toContain("CONVERGES");
});
