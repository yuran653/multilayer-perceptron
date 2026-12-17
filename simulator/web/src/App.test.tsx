import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { App } from "./App";
import { fakeApi } from "./shell/fakeApi";
import { MotionProvider } from "./shell/motion";

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  location.hash = "";
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// R-sim-route-07.b, R-sim-route-07.c: header states carry glyph + word; the motion control drives data-motion.
test("shell shows header states, the route with lock lamps, and logs events", async () => {
  fakeApi();
  render(<MotionProvider><App /></MotionProvider>);
  await screen.findByRole("heading", { name: /Vectors/ }); // no hash: the first open topic

  expect(screen.getByText("● LINK UP")).toBeTruthy();
  expect(screen.getByText("◉ LOCAL")).toBeTruthy();
  expect(screen.getByRole("button", { name: "EN" }).getAttribute("aria-pressed")).toBe("true");
  expect((screen.getByRole("button", { name: /TH/ }) as HTMLButtonElement).disabled).toBe(true);

  const nav = screen.getByRole("navigation", { name: "Study route" });
  expect([...nav.querySelectorAll(".route-link .serial")].map((s) => s.textContent?.replace("▸ ", ""))).toEqual(["T01", "T02", "T03"]);
  expect(nav.querySelector('[aria-disabled="true"]')?.textContent).toContain("⊘ LOCKED needs T02");

  fireEvent.change(screen.getByLabelText(/Motion/), { target: { value: "off" } });
  expect(document.documentElement.dataset.motion).toBe("off");
  const log = screen.getByRole("log", { name: "Recent events" });
  await waitFor(() => expect(log.textContent).toContain("MOTION OFF"));
  expect(log.textContent).toContain("OPEN T01");
  expect(screen.getByText("No live widget for this topic.")).toBeTruthy();
});

test("connection state shows the failure in words", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 500 })));
  render(<MotionProvider><App /></MotionProvider>);
  expect(await screen.findByText("✕ LINK DOWN")).toBeTruthy();
  expect(screen.getByRole("alert").textContent).toBe("✕ ERROR: HTTP 500");
});
