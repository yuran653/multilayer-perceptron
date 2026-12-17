import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Placement } from "../api/placement";
import { App } from "../App";
import { bodiesFor, fakeApi } from "../shell/fakeApi";
import { MotionProvider } from "../shell/motion";

const OFFER: Placement = {
  taken: false,
  placed_out: [],
  items: [
    { id: "T01-P1", topic: "T01", kind: "numeric", prompt: "Give $1 + 1$." },
    { id: "T01-P2", topic: "T01", kind: "mcq", prompt: "Pick five.", choices: ["4", "5"] },
  ],
};

beforeEach(() => {
  localStorage.clear();
  history.replaceState(null, "", "/");
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// R-sim-route-05.a: placement is offered until taken; the answers go to the server, which decides what is
// placed out; the route is reloaded so placed-out topics show as done.
test("placement is offered once, sends the answers and reloads the route", async () => {
  const fn = fakeApi({ placement: OFFER });
  render(<MotionProvider><App /></MotionProvider>);
  expect(await screen.findByRole("heading", { name: /Placement/ })).toBeTruthy();
  // the placement view loads no topic and shows no widget panel
  expect(fn.mock.calls.filter(([u]) => u.startsWith("/api/topics/"))).toEqual([]);
  expect(screen.queryByRole("complementary", { name: "Widget panel" })).toBeNull();
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "2" } });
  fireEvent.click(screen.getByLabelText("5"));
  const routeCalls = () => fn.mock.calls.filter(([u]) => u === "/api/route").length;
  const before = routeCalls();
  fireEvent.click(screen.getByRole("button", { name: "Submit placement" }));

  expect(await screen.findByRole("heading", { name: /Vectors/ })).toBeTruthy(); // back to the route
  expect(bodiesFor(fn, "/api/placement")).toEqual([{ answers: { "T01-P1": "2", "T01-P2": "5" } }]);
  expect(routeCalls()).toBe(before + 1);
  expect(screen.getByRole("log", { name: "Recent events" }).textContent).toContain("✓ PLACED OUT T01");
});

test("placement can be skipped, and is not offered once taken", async () => {
  const fn = fakeApi({ placement: OFFER });
  render(<MotionProvider><App /></MotionProvider>);
  fireEvent.click(await screen.findByRole("button", { name: "Skip placement" }));
  await waitFor(() => expect(screen.queryByRole("heading", { name: /Placement/ })).toBeNull());
  expect(bodiesFor(fn, "/api/placement")).toEqual([{ answers: {} }]);
  cleanup();

  fakeApi(); // taken
  render(<MotionProvider><App /></MotionProvider>);
  await screen.findByRole("heading", { name: /Vectors/ });
  expect(screen.queryByRole("heading", { name: /Placement/ })).toBeNull();
});
