import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { App } from "../App";
import { bodiesFor, fakeApi, LOCAL_ME } from "../shell/fakeApi";
import { MotionProvider } from "../shell/motion";
import { Admin } from "./Admin";

beforeEach(() => {
  localStorage.clear();
  history.replaceState(null, "", "/");
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// R-sim-accounts-06.a: the admin manages the whitelist and the daily caps; bad input never reaches the server.
test("admin lists and adds whitelist emails and edits caps with validation", async () => {
  const fn = fakeApi();
  render(<Admin />);
  expect(await screen.findByText("a@example.com")).toBeTruthy();

  const email = screen.getByLabelText("Email");
  fireEvent.change(email, { target: { value: "not an email" } });
  fireEvent.click(screen.getByRole("button", { name: "Add" }));
  expect(screen.getByRole("alert").textContent).toBe("✕ ERROR: not an email address");
  fireEvent.change(email, { target: { value: " Bob@Example.com " } });
  fireEvent.click(screen.getByRole("button", { name: "Add" }));
  expect(await screen.findByText("bob@example.com")).toBeTruthy();
  expect(bodiesFor(fn, "/api/admin/whitelist")).toEqual([{ email: "bob@example.com" }]);
  expect(screen.getByRole("status").textContent).toBe("✓ ADDED bob@example.com");

  const per = screen.getByLabelText("Per-user cap (USD)") as HTMLInputElement;
  await waitFor(() => expect(per.value).toBe("1"));
  expect((screen.getByLabelText("Global cap (USD)") as HTMLInputElement).value).toBe("3");
  for (const bad of ["", "-1"]) {
    fireEvent.change(per, { target: { value: bad } });
    fireEvent.click(screen.getByRole("button", { name: "Save caps" }));
    expect(screen.getByRole("alert").textContent).toBe("✕ ERROR: per-user cap must be a number >= 0");
  }
  fireEvent.change(per, { target: { value: "0.5" } });
  fireEvent.click(screen.getByRole("button", { name: "Save caps" }));
  await waitFor(() => expect(screen.getAllByRole("status").map((s) => s.textContent)).toContain("✓ CAPS SAVED"));
  expect(bodiesFor(fn, "/api/admin/caps")).toEqual([{ per_user_usd: 0.5, global_usd: 3 }]);
});

// R-sim-accounts-06.a: the screen is reachable only for the admin; a server refusal is shown in words.
test("admin screen shows only for the admin", async () => {
  location.hash = "#/admin";
  const fn = fakeApi();
  render(<MotionProvider><App /></MotionProvider>);
  expect(await screen.findByRole("heading", { name: /Admin/ })).toBeTruthy();
  expect(fn.mock.calls.filter(([u]) => String(u).startsWith("/api/topics/"))).toEqual([]); // no topic behind the admin view
  expect(screen.queryByRole("complementary", { name: "Widget panel" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "◉ LOCAL" }));
  expect(screen.getByRole("link", { name: /Admin/ }).getAttribute("href")).toBe("#/admin");
  cleanup();

  fakeApi({ me: { ...LOCAL_ME, mode: "google", email: "ann@example.com", admin: false } });
  render(<MotionProvider><App /></MotionProvider>);
  expect(await screen.findByRole("heading", { name: /Vectors/ })).toBeTruthy();
  expect(screen.queryByRole("heading", { name: /Admin/ })).toBeNull();
  cleanup();

  render(<Admin />);
  expect((await screen.findAllByRole("alert"))[0].textContent).toBe("✕ ERROR: admin only");
});

// R-sim-accounts-06.a: the admin removes an email from the whitelist (the server also ends its sessions).
test("admin removes a whitelist email", async () => {
  const fn = fakeApi();
  render(<Admin />);
  fireEvent.click(await screen.findByRole("button", { name: "Remove a@example.com" }));
  expect(await screen.findByText("No accounts yet.")).toBeTruthy();
  expect(bodiesFor(fn, "/api/admin/whitelist/remove")).toEqual([{ email: "a@example.com" }]);
  expect(screen.getByRole("status").textContent).toBe("✓ REMOVED a@example.com");
});
