import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import golden from "./testdata/golden_trace.json";
import type { Step, Trace } from "../api/widgets";
import { Widget } from "./Widget";
import { LangContext, STRINGS } from "../i18n";
import { MotionProvider } from "../shell/motion";

// Copy of the Go backend golden trace (server/widgets testdata); refresh it when the trace shape changes.
const DEFAULT: Step = {
  net: {
    x: [0.5, -1.0],
    W1: [[0.1, -0.2, 0.3], [0.4, 0.5, -0.6]],
    b1: [0.0, 0.1, -0.1],
    W2: [[0.2, -0.3], [-0.4, 0.5], [0.6, 0.1]],
    b2: [0.0, 0.0],
  },
  label: "M",
  lr: 0.5,
};
const GOLDEN = golden as Trace;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function mockFetch(traceFor: (s: Step) => Trace = () => GOLDEN) {
  const fn = vi.fn(async (url: string, init?: RequestInit) => {
    if (url === "/api/widgets/default") return json(DEFAULT);
    if (url === "/api/widgets/step") return json(traceFor(JSON.parse(String(init?.body))));
    return json({ error: "not found" }, 404);
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}
const stepBodies = (fn: ReturnType<typeof mockFetch>) =>
  fn.mock.calls.filter(([u]) => u === "/api/widgets/step").map(([, i]) => JSON.parse(String(i?.body)) as Step);
const edge = (c: HTMLElement, name: string) => c.querySelector(`line.wg-edge[data-weight="${name}"]`)!;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// R-sim-widgets-03.a
test("shows backend trace values", async () => {
  // A trace no formula produces: the widget can only show it by taking the backend's numbers.
  const edited: Trace = { ...GOLDEN, forward: { ...GOLDEN.forward, p: [0.1111, 0.8889], loss: 0.1234 } };
  const fn = mockFetch((s) => (s.net.x[0] === 0.7 ? edited : GOLDEN));
  const { container } = render(<Widget id="forward-pass" />);
  await screen.findByText(/Step 1 \/ 6/);
  for (let k = 0; k < 5; k++) fireEvent.click(screen.getByRole("button", { name: /Next/ }));
  expect(screen.getByText(/Step 6 \/ 6: Loss/)).toBeTruthy();
  expect(container.textContent).toContain("0.7956");

  fireEvent.change(screen.getByLabelText("x1"), { target: { value: "0.7" } });
  await waitFor(() => expect(container.textContent).toContain("0.1234"));
  expect(container.textContent).toContain("0.8889");
  expect(stepBodies(fn).at(-1)!.net.x).toEqual([0.7, -1]);

  fireEvent.change(screen.getByLabelText("label"), { target: { value: "B" } });
  fireEvent.change(screen.getByLabelText("learning rate"), { target: { value: "0.25" } });
  await waitFor(() => expect(stepBodies(fn).at(-1)).toMatchObject({ label: "B", lr: 0.25 }));
});

// R-sim-widgets-03.b
test("weight sign by color and line style", async () => {
  mockFetch();
  const { container } = render(<Widget id="forward-pass" />);
  await screen.findByText(/Step 1 \/ 6/);
  const pos = edge(container, "W1[1,1]"); // 0.1
  const neg = edge(container, "W1[1,2]"); // -0.2
  expect(pos.classList.contains("wg-pos")).toBe(true);
  expect(pos.getAttribute("stroke-dasharray")).toBeNull();
  expect(neg.classList.contains("wg-neg")).toBe(true);
  expect(neg.getAttribute("stroke-dasharray")).toBeTruthy();
  // thickness follows magnitude: |-0.6| draws thicker than |0.1|
  expect(Number(edge(container, "W1[2,3]").getAttribute("stroke-width"))).toBeGreaterThan(
    Number(pos.getAttribute("stroke-width")),
  );

  fireEvent.change(screen.getByLabelText("W1[1,1]"), { target: { value: "-0.5" } });
  const flipped = edge(container, "W1[1,1]");
  expect(flipped.classList.contains("wg-neg")).toBe(true);
  expect(flipped.getAttribute("stroke-dasharray")).toBeTruthy();
});

// R-sim-widgets-03.a: the step-through walks the backend trace with buttons and arrow keys.
test("step navigation by buttons and arrow keys", async () => {
  mockFetch();
  const user = userEvent.setup();
  render(<Widget id="backward-pass" />);
  await screen.findByText(/Step 1 \/ 10: Input/);
  const back = screen.getByRole("button", { name: /Back/ });
  const next = screen.getByRole("button", { name: /Next/ });
  expect((back as HTMLButtonElement).disabled).toBe(true);
  await user.click(next);
  expect(screen.getByText(/Step 2 \/ 10: Hidden pre-activation/)).toBeTruthy();
  await user.keyboard("{ArrowRight}{ArrowRight}");
  expect(screen.getByText(/Step 4 \/ 10/)).toBeTruthy();
  await user.keyboard("{ArrowLeft}");
  expect(screen.getByText(/Step 3 \/ 10/)).toBeTruthy();
  await user.click(back);
  await user.click(back);
  expect(screen.getByText(/Step 1 \/ 10/)).toBeTruthy();
});

test("inputs validate before any request", async () => {
  const fn = mockFetch();
  render(<Widget id="forward-pass" />);
  await screen.findByText(/Step 1 \/ 6/);
  const before = stepBodies(fn).length;
  const x1 = screen.getByLabelText("x1");
  fireEvent.change(x1, { target: { value: "abc" } });
  expect(x1.getAttribute("aria-invalid")).toBe("true");
  expect(screen.getByText("✕ not a number")).toBeTruthy();
  fireEvent.change(x1, { target: { value: "150" } });
  expect(screen.getByText("✕ must be between -100 and 100")).toBeTruthy();
  fireEvent.change(screen.getByLabelText("learning rate"), { target: { value: "0" } });
  expect(screen.getByText("✕ must be in (0, 10]")).toBeTruthy();
  expect(stepBodies(fn).length).toBe(before);
  fireEvent.change(x1, { target: { value: "1" } });
  expect(x1.getAttribute("aria-invalid")).toBeNull();
  await waitFor(() => expect(stepBodies(fn).length).toBe(before + 1));
});

test("backend errors are shown", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => json({ error: "lr: must be in (0, 10]" }, 400)));
  render(<Widget id="forward-pass" />);
  expect((await screen.findByRole("alert")).textContent).toBe("✕ ERROR: lr: must be in (0, 10]");
});

test("backward pulses run in reverse", async () => {
  mockFetch();
  const { container, unmount } = render(<Widget id="forward-pass" />);
  await screen.findByText(/Step 1 \/ 6/);
  fireEvent.click(screen.getByRole("button", { name: /Next/ })); // z1: W1 edges, forward
  let pulses = [...container.querySelectorAll("line.wg-pulse")];
  expect(pulses).toHaveLength(6);
  for (const p of pulses) {
    expect(p.classList.contains("wg-pulse-fwd")).toBe(true);
    expect(p.getAttribute("data-anim")).toBe("pulse"); // R-sim-route-07.c: the motion setting stops it
    expect(Number(p.getAttribute("x1"))).toBeLessThan(Number(p.getAttribute("x2")));
  }
  unmount();

  const bwd = render(<Widget id="backward-pass" />);
  await screen.findByText(/Step 1 \/ 10/);
  for (let k = 0; k < 7; k++) fireEvent.click(screen.getByRole("button", { name: /Next/ }));
  expect(screen.getByText(/Step 8 \/ 10: Output-layer gradients/)).toBeTruthy();
  pulses = [...bwd.container.querySelectorAll("line.wg-pulse")];
  expect(pulses).toHaveLength(6);
  for (const p of pulses) {
    expect(p.classList.contains("wg-pulse-bwd")).toBe(true);
    expect(Number(p.getAttribute("x1"))).toBeGreaterThan(Number(p.getAttribute("x2")));
  }
});

// R-sim-widgets-03.a: 'run N steps' chains backend updates and lists the backend's losses.
test("weight-update runs N steps and lists the backend losses", async () => {
  let call = 0;
  const fn = mockFetch(() => ({ ...GOLDEN, forward: { ...GOLDEN.forward, loss: 0.6 - 0.1 * call++ } }));
  render(<Widget id="weight-update" />);
  await screen.findByText(/Step 1 \/ 12/);
  call = 0;
  fireEvent.change(screen.getByLabelText("steps"), { target: { value: "3" } });
  fireEvent.click(screen.getByRole("button", { name: "Run 3 steps" }));
  const list = await screen.findByRole("list", { name: "loss per step" });
  expect([...list.querySelectorAll("li")].map((li) => li.textContent)).toEqual(["0.6000", "0.5000", "0.4000"]);
  // the second request starts from the first response's updated weights
  expect(stepBodies(fn).at(-2)!.net.W1).toEqual(GOLDEN.update.W1);
});

// R-sim-widgets-03.d
test("signal animates only under full motion", async () => {
  mockFetch();
  for (const motion of ["full", "off"] as const) {
    localStorage.setItem("motion", motion);
    const { container, unmount } = render(<MotionProvider><Widget id="forward-pass" /></MotionProvider>);
    await screen.findByText(/Step 1 \/ 6/);
    fireEvent.click(screen.getByRole("button", { name: /Next/ }));
    await waitFor(() => expect(container.querySelectorAll(".wg-pulse").length).toBeGreaterThan(0));
    // The theme rules key off data-motion on <html>; the pulses carry data-anim and a staggered delay.
    expect(document.documentElement.dataset.motion).toBe(motion);
    const pulses = [...container.querySelectorAll<SVGElement>(".wg-pulse")];
    expect(pulses.every((p) => p.getAttribute("data-anim") === "pulse")).toBe(true);
    expect(new Set(pulses.map((p) => p.style.animationDelay)).size).toBeGreaterThan(1);
    unmount();
  }
  localStorage.removeItem("motion");
});

// R-sim-widgets-03.d
test("node values count up under full motion and show at once under off", async () => {
  mockFetch();
  const frames: FrameRequestCallback[] = [];
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => frames.push(cb));
  vi.stubGlobal("cancelAnimationFrame", () => {});
  const run = (ms: number) => act(() => { frames.splice(0).forEach((cb) => cb(performance.now() + ms)); });
  const results: Record<string, { before: string; mid: string; end: string; queued: number }> = {};
  for (const motion of ["full", "off"] as const) {
    localStorage.setItem("motion", motion);
    const { container, unmount } = render(<MotionProvider><Widget id="forward-pass" /></MotionProvider>);
    await screen.findByText(/Step 1 \/ 6/);
    run(1000);
    const vals = () => [...container.querySelectorAll(".wg-val")].map((e) => e.textContent).join(",");
    // Step until a value that is already on screen changes: new nodes appear at their value, old ones count up.
    let before = vals();
    let queued = 0;
    for (let i = 0; i < 5 && queued === 0 && motion === "full"; i++) {
      before = vals();
      fireEvent.click(screen.getByRole("button", { name: /Next/ }));
      queued = frames.length;
    }
    if (motion === "off") {
      for (let i = 0; i < 5; i++) fireEvent.click(screen.getByRole("button", { name: /Next/ }));
      queued = frames.length;
    }
    const mid0 = vals();
    run(150);
    const half = vals();
    run(400);
    void mid0;
    results[motion] = { before, mid: motion === "full" ? half : mid0, end: vals(), queued };
    unmount();
  }
  vi.unstubAllGlobals();
  localStorage.removeItem("motion");
  expect(results.full.queued).toBeGreaterThan(0); // a count-up is running
  expect(results.full.mid).not.toBe(results.full.end); // halfway shows a value between the old and the new
  expect(results.off.queued).toBe(0); // nothing animates
  expect(results.off.mid).toBe(results.off.end); // the new values show at once
});

// R-sim-widgets-03.e
test("play steps to the last phase and pause holds", async () => {
  mockFetch();
  render(<Widget id="forward-pass" />);
  await screen.findByText(/Step 1 \/ 6/);
  vi.useFakeTimers();
  fireEvent.click(screen.getByRole("button", { name: /Play/ }));
  act(() => { vi.advanceTimersByTime(1000); });
  expect(screen.getByText(/Step 2 \/ 6/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /Pause/ }));
  act(() => { vi.advanceTimersByTime(5000); });
  expect(screen.getByText(/Step 2 \/ 6/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /Play/ }));
  act(() => { vi.advanceTimersByTime(10000); });
  expect(screen.getByText(/Step 6 \/ 6/)).toBeTruthy();
  expect(screen.getByRole("button", { name: /Play/ })).toBeTruthy();
  vi.useRealTimers();
});

// R-sim-widgets-03.f
test("widget labels follow the language", async () => {
  mockFetch();
  render(<LangContext.Provider value="th"><Widget id="forward-pass" /></LangContext.Provider>);
  await screen.findByText(/ขั้นที่ 1 \/ 6/);
  expect(screen.getByRole("button", { name: /ถัดไป/ })).toBeTruthy();
  expect(screen.getByRole("button", { name: /เล่น/ })).toBeTruthy();
  expect(screen.getByLabelText("W1[1,1]")).toBeTruthy();
  expect(document.querySelector("svg.wg-diagram")?.getAttribute("aria-label")).toMatch(/เครือข่าย/);
  expect(Object.values(STRINGS.th).join(" ")).not.toContain("ซอฟต์แมกซ์"); // softmax stays English
});

// R-sim-widgets-03.g
test("output neurons are benign then malignant", async () => {
  mockFetch();
  const { container } = render(<Widget id="forward-pass" />);
  await screen.findByText(/Step 1 \/ 6/);
  const nodes = [...container.querySelectorAll("svg.wg-diagram g.wg-node")]
    .filter((g) => g.querySelector("circle")?.getAttribute("cx") === "320")
    .map((g) => ({ label: g.querySelector("text")?.textContent, y: Number(g.querySelector("circle")?.getAttribute("cy")) }))
    .sort((a, b) => a.y - b.y);
  expect(nodes.map((n) => n.label)).toEqual(["B", "M"]);
  const opts = [...screen.getByLabelText("label").querySelectorAll("option")].map((o) => o.getAttribute("value"));
  expect(opts).toEqual(["B", "M"]);
  for (let k = 0; k < 5; k++) fireEvent.click(screen.getByRole("button", { name: /Next/ }));
  expect(container.textContent).toContain("01");
});
