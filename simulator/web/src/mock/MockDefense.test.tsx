import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import type { MockView } from "../api/mock";
import { LangContext } from "../i18n";
import { MockDefense } from "./MockDefense";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const QUESTIONS = [
  { id: "T01-M01", topic: "T01", prompt: "What does W's shape mean?" },
  { id: "T02-M01", topic: "T02", prompt: "Walk me through it." },
];
const base: MockView = { session: 7, lang: "en", questions: QUESTIONS, results: ["", ""], current: 0, step: "answer" };
const rubric = ["Rows are inputs", "Columns are outputs"];
const followup = { prompt: "Follow-up: your answer did not cover this point: “Columns are outputs”. Explain it in your own words.", rubric_index: 1 };

// Replies in order, one per POST; records each request's URL and body.
function stub(replies: MockView[]) {
  const fn = vi.fn(async (_url: string, _init?: RequestInit) =>
    new Response(JSON.stringify(replies.shift()), { status: 200, headers: { "Content-Type": "application/json" } }));
  vi.stubGlobal("fetch", fn);
  return fn;
}

// R-sim-practice-07.c: the screen states that the questions are not checked against the official scale.
test("shows unverified scale notice", () => {
  render(<MockDefense />);
  expect(screen.getByRole("note").textContent).toMatch(/! CHECK Unverified: .*not checked against the official 42 evaluation scale/);
  expect(screen.queryByRole("timer")).toBeNull(); // timer off by default
});

// R-sim-practice-07.a, R-sim-practice-07.b: stored questions in order, the LLM grade with override,
// one follow-up from the rubric, then the model answer before the next question.
test("runs a question with one follow-up, then shows the model answer", async () => {
  const fn = stub([
    base,
    { ...base, step: "followup", review: { id: "T01-M01", rubric, points: [true, false], llm_points: [true, false], feedback: "Missed columns.", followup: { ...followup, points: null, llm_points: null } } },
    { ...base, current: 1, results: ["correct", ""], previous: { id: "T01-M01", rubric, points: [true, false], llm_points: [true, false], model_answer: "Rows index inputs; columns index outputs.", result: "correct", followup: { ...followup, points: [true], llm_points: [true] } } },
  ]);
  render(<MockDefense />);
  fireEvent.click(screen.getByRole("button", { name: "Start mock defense" }));
  const list = await screen.findByRole("list", { name: "Questions" });
  expect([...list.querySelectorAll("li")].map((li) => li.textContent)).toEqual(["▸ T01 What does W's shape mean?", "T02 Walk me through it."]);

  fireEvent.change(screen.getByLabelText(/Your answer/), { target: { value: "Rows are inputs." } });
  fireEvent.click(screen.getByRole("button", { name: "Submit answer" }));
  expect(await screen.findByText(/Follow-up: your answer did not cover/)).toBeTruthy();
  expect(screen.getByText("Missed columns.")).toBeTruthy();
  expect(screen.getByText("✕ MISSED")).toBeTruthy();
  expect(screen.queryByText(/Rows index inputs/)).toBeNull(); // model answer only after the follow-up

  fireEvent.click(screen.getByLabelText("Show a timer"));
  expect(screen.getByRole("timer").textContent).toBe("00:00");

  fireEvent.change(screen.getByLabelText(/Your answer/), { target: { value: "Columns are outputs." } });
  fireEvent.click(screen.getByRole("button", { name: "Submit answer" }));
  expect(await screen.findByText("Rows index inputs; columns index outputs.")).toBeTruthy();
  expect(screen.getByText(/Walk me through it\./, { selector: ".prompt" })).toBeTruthy();
  expect(fn.mock.calls.map(([u, i]) => [u, i?.body])).toEqual([
    ["/api/mock/start", undefined],
    ["/api/mock/7/answer", JSON.stringify({ answer: "Rows are inputs." })],
    ["/api/mock/7/answer", JSON.stringify({ answer: "Columns are outputs." })],
  ]);
});

// R-sim-practice-05.b: without an LLM grade the user self-grades against the model answer, with the reason shown.
test("falls back to self-grading with the model answer", async () => {
  const fn = stub([
    base,
    { ...base, step: "grade", fallback: "daily spend cap reached", review: { id: "T01-M01", rubric, points: null, llm_points: null, model_answer: "Rows index inputs; columns index outputs." } },
    { ...base, current: 1, results: ["correct", ""], previous: { id: "T01-M01", rubric, points: [true, true], llm_points: null, model_answer: "Rows index inputs; columns index outputs.", result: "correct" } },
  ]);
  render(<MockDefense />);
  fireEvent.click(screen.getByRole("button", { name: "Start mock defense" }));
  fireEvent.change(await screen.findByLabelText(/Your answer/), { target: { value: "Both." } });
  fireEvent.click(screen.getByRole("button", { name: "Submit answer" }));
  expect((await screen.findByText(/LLM grading unavailable/)).textContent).toContain("daily spend cap reached");
  expect(screen.getByText("Rows index inputs; columns index outputs.")).toBeTruthy();
  fireEvent.click(screen.getByLabelText("Rows are inputs"));
  fireEvent.click(screen.getByLabelText("Columns are outputs"));
  fireEvent.click(screen.getByRole("button", { name: "Submit self-grade" }));
  await screen.findByText(/^Result:/);
  expect(screen.getByRole("list", { name: "Questions" }).querySelector(".lamp")?.textContent).toBe("✓ CORRECT");
  expect(fn.mock.calls[2]).toEqual(["/api/mock/7/grade", expect.objectContaining({ body: JSON.stringify({ points: [true, true] }) })]);
});

// R-sim-route-06.a: in Thai the session starts with lang=th (the server serves the Thai questions)
// and the screen's own labels are Thai.
test("starts a Thai session with Thai labels", async () => {
  const fn = stub([{ ...base, lang: "th", questions: [{ id: "T01-M01", topic: "T01", prompt: "shape นี้หมายความว่าอย่างไร" }], results: [""] }]);
  render(<LangContext.Provider value="th"><MockDefense /></LangContext.Provider>);
  expect(screen.getByRole("note").textContent).toContain("evaluation scale ทางการของ 42");
  fireEvent.click(screen.getByRole("button", { name: "เริ่มซ้อม defense" }));
  expect(await screen.findByText(/shape นี้หมายความว่าอย่างไร/, { selector: ".prompt" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "ส่งคำตอบ" })).toBeTruthy();
  expect(document.querySelector(".mock-grid")?.getAttribute("lang")).toBe("th");
  expect(fn.mock.calls[0][0]).toBe("/api/mock/start?lang=th");
});
