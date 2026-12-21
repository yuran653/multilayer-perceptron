import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { App } from "./App";
import { bodiesFor, fakeApi, LOCAL_ME, ROUTE } from "./shell/fakeApi";
import { MotionProvider } from "./shell/motion";

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  history.replaceState(null, "", "/");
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
  const profile = screen.getByRole("button", { name: "◉ LOCAL" });
  expect(profile.getAttribute("aria-expanded")).toBe("false");
  const langs = screen.getByRole("group", { name: "Language" });
  expect(langs.closest("#user-menu")).toBeNull(); // in the header, not the user menu
  expect(screen.getByRole("button", { name: "EN" }).getAttribute("aria-pressed")).toBe("true");
  expect((screen.getByRole("button", { name: "TH" }) as HTMLButtonElement).disabled).toBe(false);
  fireEvent.click(profile);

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

// Sign-in screen in google mode: the 401 login path, and refusal messages in words (R-sim-accounts-03.b).
test("without a session the sign-in screen links to /auth/login and explains a refusal", async () => {
  history.replaceState(null, "", "/?signin_error=not_allowed");
  fakeApi({ me: null });
  render(<MotionProvider><App /></MotionProvider>);
  const link = await screen.findByRole("link", { name: "Sign in with Google" });
  expect(link.getAttribute("href")).toBe("/auth/login");
  expect(screen.getByRole("alert").textContent).toMatch(/^⊘ NOT ALLOWED: .*whitelist/);
  expect(screen.queryByRole("navigation", { name: "Study route" })).toBeNull();
  cleanup();

  history.replaceState(null, "", "/?signin_error=failed");
  render(<MotionProvider><App /></MotionProvider>);
  expect((await screen.findByRole("alert")).textContent).toMatch(/^✕ SIGN-IN FAILED/);
  cleanup();

  history.replaceState(null, "", "/?signin_error=bogus");
  render(<MotionProvider><App /></MotionProvider>);
  await screen.findByRole("link", { name: "Sign in with Google" });
  expect(screen.queryByRole("alert")).toBeNull();
});

// R-sim-accounts-07.c, R-sim-accounts-04.c: the user menu saves pace on the server and logs out.
test("user menu shows the signed-in user, saves pace and logs out", async () => {
  const fn = fakeApi({ me: { ...LOCAL_ME, mode: "google", email: "ann@example.com", admin: false } });
  render(<MotionProvider><App /></MotionProvider>);
  await screen.findByRole("heading", { name: /Vectors/ });
  fireEvent.click(await screen.findByRole("button", { name: "◉ ann@example.com" }));
  expect(screen.queryByRole("link", { name: /Admin/ })).toBeNull(); // not the admin

  fireEvent.change(screen.getByLabelText(/Pace/), { target: { value: "intense" } });
  await waitFor(() => expect((screen.getByLabelText(/Pace/) as HTMLSelectElement).value).toBe("intense"));
  expect(bodiesFor(fn, "/api/me/preferences")).toEqual([{ pace: "intense" }]);

  fireEvent.keyDown(screen.getByLabelText(/Pace/), { key: "Escape" });
  expect(screen.getByRole("button", { name: "◉ ann@example.com" }).getAttribute("aria-expanded")).toBe("false");
  expect(document.activeElement?.textContent).toContain("ann@example.com");

  fireEvent.click(screen.getByRole("button", { name: "◉ ann@example.com" }));
  fireEvent.click(screen.getByRole("button", { name: "Log out" }));
  expect(await screen.findByRole("link", { name: "Sign in with Google" })).toBeTruthy();
  expect(fn.mock.calls.find(([u]) => u === "/auth/logout")?.[1]?.method).toBe("POST");
});

// R-sim-route-02.b, R-sim-accounts-07.a: done and locked come from the server, never from browser storage.
test("route states come from the server and a locked topic is refused", async () => {
  localStorage.setItem("progress", JSON.stringify({ T01: { x: "correct" } })); // an M1 leftover is ignored
  localStorage.setItem("motion", "off"); // the readout shows its value at once
  const route = [{ ...ROUTE[0], state: "done" as const }, ROUTE[1], ROUTE[2]];
  const fn = fakeApi({ route });
  location.hash = "#/T02";
  render(<MotionProvider><App /></MotionProvider>);
  await screen.findByRole("heading", { name: /Derivatives/ });
  const nav = screen.getByRole("navigation", { name: "Study route" });
  expect(nav.querySelector('a[href="#/T01"] .lamp')?.textContent).toBe("✓ DONE");
  expect(nav.querySelector('a[href="#/T02"] .lamp')).toBeNull();
  expect(screen.getByText("Done").parentElement?.textContent).toBe("Done 1 / 3");

  // A result reloads the route from the server; nothing is written to localStorage.
  const routeCalls = () => fn.mock.calls.filter(([u]) => u === "/api/route").length;
  const before = routeCalls();
  fireEvent.click(screen.getByRole("tab", { name: /Practice/ }));
  fireEvent.click(screen.getByLabelText("2x"));
  fireEvent.click(screen.getAllByRole("button", { name: "Submit" })[0]);
  await waitFor(() => expect(routeCalls()).toBe(before + 1));
  expect(Object.keys(localStorage).filter((k) => k !== "motion")).toEqual(["progress"]); // untouched leftover only
  cleanup();

  // The server says locked although the held route said open: show why, then reload the states.
  fakeApi({ locked: ["T02"] });
  location.hash = "#/T02";
  render(<MotionProvider><App /></MotionProvider>);
  expect((await screen.findByRole("status")).textContent).toBe("⊘ LOCKED T02 needs its prerequisites done first.");
  expect(screen.queryByRole("alert")).toBeNull();
});

// R-sim-practice-04.b: the route shows each topic's due review count with the ◷ DUE lamp.
test("sidebar shows due badges", async () => {
  fakeApi({ route: [ROUTE[0], { ...ROUTE[1], due: 2 }, ROUTE[2]] });
  render(<MotionProvider><App /></MotionProvider>);
  await screen.findByRole("heading", { name: /Vectors/ });
  const nav = screen.getByRole("navigation", { name: "Study route" });
  expect(nav.querySelector('a[href="#/T02"] .meta')?.textContent).toBe("20 min · ◷ DUE 2");
  expect(nav.querySelector('a[href="#/T01"] .lamp')).toBeNull();
});

// R-sim-accounts-04.c: a session that ends mid-use (a 401 from any call) switches to the sign-in screen.
test("a 401 anywhere switches to the sign-in screen", async () => {
  fakeApi({ expired: ["/api/quiz/T02-Q01/answer"] });
  location.hash = "#/T02";
  render(<MotionProvider><App /></MotionProvider>);
  await screen.findByRole("heading", { name: /Derivatives/ });
  fireEvent.click(screen.getByRole("tab", { name: /Practice/ }));
  fireEvent.click(screen.getByLabelText("2x"));
  fireEvent.click(screen.getAllByRole("button", { name: "Submit" })[0]);
  expect(await screen.findByRole("link", { name: "Sign in with Google" })).toBeTruthy();
  cleanup();

  fakeApi({ expired: ["/api/admin/caps"] });
  location.hash = "#/admin";
  render(<MotionProvider><App /></MotionProvider>);
  expect(await screen.findByRole("link", { name: "Sign in with Google" })).toBeTruthy();
});

// R-sim-practice-05.c: with LLM grading on, the notice shows until acknowledged, which is stored on the server once.
test("third-party notice is acknowledged once", async () => {
  const fn = fakeApi({ me: { ...LOCAL_ME, llm: true } });
  location.hash = "#/T02";
  render(<MotionProvider><App /></MotionProvider>);
  await screen.findByRole("heading", { name: /Derivatives/ });
  fireEvent.click(screen.getByRole("tab", { name: /Practice/ }));
  fireEvent.click(await screen.findByRole("button", { name: /I understand/ }));
  await waitFor(() => expect(screen.queryByRole("region", { name: "Third-party grading notice" })).toBeNull());
  expect(fn.mock.calls.filter(([u]) => u === "/api/llm/notice-ack")).toHaveLength(1);
});

// R-sim-practice-04.b: the sidebar's due count opens the review queue, which links each due item to its topic's Practice tab.
test("review queue lists due items and opens their practice tab", async () => {
  fakeApi({ route: [ROUTE[0], { ...ROUTE[1], due: 1 }, ROUTE[2]], due: [{ itemId: "T02-Q01", topicId: "T02", due_at: "2026-12-17T12:00:00Z" }] });
  render(<MotionProvider><App /></MotionProvider>);
  await screen.findByRole("heading", { name: /Vectors/ });
  const queue = screen.getByRole("link", { name: /1 · review queue/ });
  expect(queue.getAttribute("href")).toBe("#/review");
  location.hash = "#/review";
  expect(await screen.findByRole("heading", { name: /Review queue/ })).toBeTruthy();
  const open = await screen.findByRole("link", { name: "Open T02 practice" });
  expect(open.closest("li")?.textContent).toContain("T02-Q01 Derivatives · ◷ DUE since 17/12/2026, 12:00:00 UTC");
  expect(screen.queryByRole("complementary", { name: "Widget panel" })).toBeNull();
  location.hash = open.getAttribute("href")!;
  expect((await screen.findByRole("tab", { name: /Practice/ })).getAttribute("aria-selected")).toBe("true");
  expect(await screen.findByLabelText("2x")).toBeTruthy();
});

// R-sim-practice-07.c: the mock defense is a full-width screen (no route sidebar, no widget panel) with the unverified-scale notice.
test("mock defense opens full width from the sidebar", async () => {
  const fn = fakeApi();
  location.hash = "#/mock";
  render(<MotionProvider><App /></MotionProvider>);
  expect(await screen.findByRole("heading", { name: /Mock defense/ })).toBeTruthy();
  expect(screen.getByRole("note").textContent).toContain("not checked against the official 42 evaluation scale");
  expect(screen.queryByRole("navigation", { name: "Study route" })).toBeNull();
  expect(screen.queryByRole("complementary", { name: "Widget panel" })).toBeNull();
  expect(fn.mock.calls.filter(([u]) => u.startsWith("/api/topics/"))).toEqual([]);
});

// R-sim-route-06.a: the header EN/TH toggle refetches the topic in Thai (lang="th" on the content),
// switches the UI labels, grades in Thai, labels a topic without Thai "English only", and in local
// mode keeps the choice in localStorage, not on the server.
test("EN/TH toggle serves Thai and keeps the choice in local mode", async () => {
  const fn = fakeApi();
  render(<MotionProvider><App /></MotionProvider>);
  await screen.findByRole("heading", { name: /Vectors/ });
  fireEvent.click(screen.getByRole("button", { name: "TH" }));
  const h = await screen.findByRole("heading", { name: /เวกเตอร์/ });
  expect(h.closest("main")?.getAttribute("lang")).toBe("th");
  expect(document.documentElement.lang).toBe("th");
  expect(screen.getByRole("group", { name: "ภาษา" })).toBeTruthy();
  expect(screen.getByText("@", { selector: "code" })).toBeTruthy(); // backtick spans render as code
  expect(screen.queryByRole("note")).toBeNull();

  fireEvent.click(screen.getByRole("tab", { name: /แบบฝึกหัด/ }));
  fireEvent.click(screen.getByLabelText("(2, 5)"));
  fireEvent.click(screen.getByRole("button", { name: "ส่งคำตอบ" }));
  expect(await screen.findByText(/ขนาดด้านในตรงกัน/)).toBeTruthy();
  expect(bodiesFor(fn, "/api/quiz/T01-Q01/answer?lang=th")).toEqual([{ answer: "(2, 5)" }]);

  location.hash = "#/T02";
  const en = await screen.findByRole("heading", { name: /Derivatives/ });
  expect(en.closest("main")?.getAttribute("lang")).toBe("en");
  expect(screen.getByRole("note").textContent).toContain("English only");
  expect(localStorage.getItem("language")).toBe("th");
  expect(bodiesFor(fn, "/api/me/preferences")).toEqual([]);
  cleanup();

  location.hash = "";
  fakeApi();
  render(<MotionProvider><App /></MotionProvider>);
  expect(await screen.findByRole("heading", { name: /เวกเตอร์/ })).toBeTruthy(); // kept across reloads
});

// R-sim-accounts-07.c: signed in, the language comes from and is saved to the profile.
test("signed in, the language follows the saved preference", async () => {
  const fn = fakeApi({ me: { ...LOCAL_ME, mode: "google", email: "ann@example.com", language: "th" } });
  render(<MotionProvider><App /></MotionProvider>);
  await screen.findByRole("heading", { name: /เวกเตอร์/ });
  fireEvent.click(screen.getByRole("button", { name: "EN" }));
  await screen.findByRole("heading", { name: /Vectors/ });
  await waitFor(() => expect(bodiesFor(fn, "/api/me/preferences")).toEqual([{ language: "en" }]));
  expect(localStorage.getItem("language")).toBeNull();
});

test("user menu closes on a click outside it", async () => {
  fakeApi();
  render(<MotionProvider><App /></MotionProvider>);
  await screen.findByRole("heading", { name: /Vectors/ });
  const profile = screen.getByRole("button", { name: "◉ LOCAL" });
  fireEvent.click(profile);
  fireEvent.mouseDown(screen.getByLabelText(/Motion/)); // inside the menu: stays open
  expect(profile.getAttribute("aria-expanded")).toBe("true");
  fireEvent.mouseDown(screen.getByRole("heading", { name: /Vectors/ }));
  expect(profile.getAttribute("aria-expanded")).toBe("false");
});

// R-sim-route-06.c, R-sim-route-06.e: switching to Thai translates the route titles and the app labels, and back.
test("switching to Thai translates the app labels", async () => {
  fakeApi();
  render(<MotionProvider><App /></MotionProvider>);
  await screen.findByRole("heading", { name: /Vectors/ });
  fireEvent.click(screen.getByRole("button", { name: "TH" }));
  const nav = await screen.findByRole("navigation", { name: "เส้นทางการเรียน" });
  expect(await screen.findByText("เวกเตอร์", { selector: ".route-link .title" })).toBeTruthy();
  expect(nav.textContent).toContain("นาที");
  expect(screen.getByText("● เชื่อมต่อแล้ว")).toBeTruthy();
  expect(screen.getByText("ข้ามไปที่บทเรียน")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "EN" }));
  expect(await screen.findByRole("navigation", { name: "Study route" })).toBeTruthy();
  await waitFor(() => expect(screen.getByText("Vectors", { selector: ".route-link .title" })).toBeTruthy());
});

// R-sim-route-06.d: the placement quiz is re-fetched in Thai when the language changes before it is taken.
test("placement items follow the language", async () => {
  fakeApi({ placement: { taken: false, placed_out: [], items: [{ id: "T01-P1", kind: "mcq", prompt: "Pick the shape of A·B", choices: ["(2, 5)", "(3, 3)"], topic: "T01" }] } });
  render(<MotionProvider><App /></MotionProvider>);
  await screen.findByText(/Pick the shape/);
  fireEvent.click(screen.getByRole("button", { name: "TH" }));
  expect(await screen.findByText(/เลือกขนาดของ A·B/)).toBeTruthy();
  expect(screen.getByRole("button", { name: "ข้ามการทดสอบ" })).toBeTruthy();
});
