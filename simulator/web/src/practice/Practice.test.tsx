import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { bodiesFor, fakeApi, TOPICS } from "../shell/fakeApi";
import { Practice } from "./Practice";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const lamp = (c: HTMLElement) => c.querySelector(".outcome .lamp")?.textContent;

describe("Practice UI", () => {
  it("R-sim-practice-03.a free-text shows the reference, then self-grades by rubric", async () => {
    const fn = fakeApi();
    const onResult = vi.fn();
    const { container } = render(<Practice items={[TOPICS.T02.quiz[2]]} onResult={onResult} />);
    expect(screen.queryByText(/splits a composite/)).toBeNull(); // nothing of the answer before submit

    fireEvent.change(screen.getByLabelText(/Your answer/), { target: { value: "Because layers compose." } });
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    await screen.findByText("It splits a composite.");
    const boxes = screen.getAllByRole("checkbox");
    expect(boxes).toHaveLength(2);
    fireEvent.click(boxes[0]);
    fireEvent.click(screen.getByRole("button", { name: "Submit self-grade" }));

    await waitFor(() => expect(lamp(container)).toBe("! CHECK"));
    expect(bodiesFor(fn, "/api/quiz/T02-Q03/self-grade")).toEqual([{ attempt_id: 1, points: [true, false] }]);
    expect(container.querySelector(".outcome")?.getAttribute("data-result")).toBe("partial");
    expect(screen.getByRole("meter").getAttribute("aria-valuenow")).toBe("50");
    expect(onResult).toHaveBeenCalledWith("T02-Q03", "partial");
  });

  it("R-sim-route-07.b numeric: a wrong answer shows glyph and word, a non-number the server's error", async () => {
    const fn = fakeApi();
    const { container } = render(<Practice items={[TOPICS.T02.quiz[1]]} onResult={() => {}} />);
    const input = screen.getByLabelText("Number");

    fireEvent.change(input, { target: { value: "two" } });
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    expect((await screen.findByRole("alert")).textContent).toBe("✕ ERROR: not a number");

    fireEvent.change(input, { target: { value: "3" } });
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    await waitFor(() => expect(lamp(container)).toBe("✕ WRONG"));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(container.textContent).toContain("Expected: 2");
    expect(bodiesFor(fn, "/api/quiz/T02-Q02/answer")).toEqual([{ answer: "two" }, { answer: "3" }]);
  });

  it("R-sim-practice-05.d LLM grade per point with words, the user flips a point and confirms", async () => {
    const fn = fakeApi({ grade: { points: [true, true], result: "correct", feedback: "Covers both <b>points</b>.", source: "llm" } });
    const onResult = vi.fn();
    const { container } = render(<Practice items={[TOPICS.T02.quiz[2]]} onResult={onResult} />);
    fireEvent.change(screen.getByLabelText(/Your answer/), { target: { value: "Because layers compose." } });
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));

    await screen.findByText("Covers both <b>points</b>."); // plain text, never HTML
    expect(onResult).toHaveBeenCalledWith("T02-Q03", "correct");
    const boxes = screen.getAllByRole("checkbox") as HTMLInputElement[];
    expect(boxes.map((b) => b.checked)).toEqual([true, true]);
    expect(container.querySelectorAll(".point-mark")[0].textContent).toContain("✓ MET");

    fireEvent.click(boxes[1]);
    expect(container.querySelectorAll(".point-mark")[1].textContent).toContain("✕ MISSED (changed by you)");
    fireEvent.click(screen.getByRole("button", { name: "Confirm grade" }));
    await waitFor(() => expect(lamp(container)).toBe("! CHECK"));
    expect(bodiesFor(fn, "/api/quiz/T02-Q03/self-grade")).toEqual([{ attempt_id: 1, points: [true, false] }]);
    expect(onResult).toHaveBeenLastCalledWith("T02-Q03", "partial");
  });

  it("R-sim-practice-05.b a fallback shows its reason and leaves self-grading", async () => {
    fakeApi({ grade: { fallback: "daily spend cap reached" } });
    render(<Practice items={[TOPICS.T02.quiz[2]]} onResult={() => {}} />);
    fireEvent.change(screen.getByLabelText(/Your answer/), { target: { value: "x" } });
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    await screen.findByText(/LLM grading unavailable: daily spend cap reached/);
    expect(screen.getByRole("button", { name: "Submit self-grade" })).toBeTruthy();
  });

  it("R-sim-practice-05.c the third-party notice shows before free-text items until acknowledged", async () => {
    const onAck = vi.fn(async () => {});
    const { rerender } = render(<Practice items={TOPICS.T02.quiz} onResult={() => {}} notice={{ onAck }} />);
    const notice = screen.getByRole("region", { name: "Third-party grading notice" });
    expect(notice.textContent).toContain("sent to OpenRouter");
    expect(notice.textContent).toContain("! CHECK");
    fireEvent.click(screen.getByRole("button", { name: /I understand/ }));
    expect(onAck).toHaveBeenCalledTimes(1);
    rerender(<Practice items={TOPICS.T02.quiz} onResult={() => {}} />);
    expect(screen.queryByRole("region", { name: "Third-party grading notice" })).toBeNull();
    rerender(<Practice items={[TOPICS.T02.quiz[0]]} onResult={() => {}} notice={{ onAck }} />);
    expect(screen.queryByRole("region", { name: "Third-party grading notice" })).toBeNull(); // no free text, no notice
  });
});

// R-sim-route-08.b: Practice shows math between $ typeset like lessons, and backtick spans as code.
describe("R-sim-route-08.b typeset quiz text", () => {
  it("quiz text is typeset like lessons", () => {
    const item = { id: "Tx-Q01", kind: "mcq" as const, prompt: "What is $f'(2)$ for $f(x) = x^3$? Use `np.exp`.", choices: ["$x^2$", "$3x^2$"] };
    const { container } = render(<Practice items={[item]} onResult={() => {}} />);
    expect(container.querySelectorAll(".katex").length).toBe(4);
    expect(container.querySelector("p.prompt code")?.textContent).toBe("np.exp");
    expect(container.textContent).not.toContain("$");
  });
});
