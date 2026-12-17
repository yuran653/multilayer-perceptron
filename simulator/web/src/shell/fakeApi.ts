// Test-only fake of the /api endpoints, with payloads shaped like server/httpapi/content.go.
import { vi } from "vitest";
import type { RouteTopic } from "../api/route";
import type { Topic } from "../api/topic";
import type { Step, Trace } from "../api/widgets";
import golden from "../widgets/testdata/golden_trace.json";

export const ROUTE: RouteTopic[] = [
  { id: "T01", title: "Vectors", prereqs: [], minutes: 15, skippable: true, state: "open" },
  { id: "T02", title: "Derivatives", prereqs: [], minutes: 20, skippable: true, state: "open" },
  { id: "T03", title: "Chain rule", prereqs: ["T02"], minutes: 15, skippable: true, state: "locked" },
];

export const TOPICS: Record<string, Topic> = {
  T01: { id: "T01", title: "Vectors", lang: "en", widget: null, lesson: [{ type: "text", body: "A vector $v$." }], quiz: [] },
  T02: {
    id: "T02", title: "Derivatives", lang: "en", widget: "forward-pass",
    lesson: [{ type: "text", body: "Slope of $f$." }, { type: "widget", body: "forward-pass" }],
    quiz: [
      { id: "T02-Q01", kind: "mcq", prompt: "Derivative of $x^2$?", choices: ["x", "2x", "x^2"] },
      { id: "T02-Q02", kind: "numeric", prompt: "f'(1) for $x^2$?" },
      { id: "T02-Q03", kind: "free-text", prompt: "Why use the chain rule?" },
    ],
  },
};

const DEFAULT: Step = {
  net: { x: [0.5, -1.0], W1: [[0.1, -0.2, 0.3], [0.4, 0.5, -0.6]], b1: [0.0, 0.1, -0.1], W2: [[0.2, -0.3], [-0.4, 0.5], [0.6, 0.1]], b2: [0.0, 0.0] },
  label: "M",
  lr: 0.5,
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

export function fakeApi() {
  let attempt = 0;
  const fn = vi.fn(async (url: string, init?: RequestInit) => {
    const body = init?.body ? JSON.parse(String(init.body)) : null;
    const topic = url.match(/^\/api\/topics\/(\w+)\?lang=en$/);
    if (url === "/api/route") return json({ topics: ROUTE });
    if (topic && TOPICS[topic[1]]) return json(TOPICS[topic[1]]);
    if (url === "/api/widgets/default") return json(DEFAULT);
    if (url === "/api/widgets/step") return json(golden as Trace);
    if (url === "/api/quiz/T02-Q01/answer")
      return json({ attempt_id: ++attempt, correct: body.answer === "2x", expected: "2x", explanation: "Power rule." });
    if (url === "/api/quiz/T02-Q02/answer") {
      if (Number.isNaN(Number(body.answer))) return json({ error: "not a number" }, 422);
      return json({ attempt_id: ++attempt, correct: body.answer === "2", expected: "2", explanation: "2x at 1." });
    }
    if (url === "/api/quiz/T02-Q03/answer")
      return json({ attempt_id: ++attempt, reference: "It splits a composite.", rubric: ["names composition", "multiplies local derivatives"], explanation: "", grade: null });
    if (url === "/api/quiz/T02-Q03/self-grade") {
      const n = (body.points as boolean[]).filter(Boolean).length;
      return json({ result: n === 2 ? "correct" : n === 0 ? "wrong" : "partial" });
    }
    return json({ error: "not found" }, 404);
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}

export const bodiesFor = (fn: ReturnType<typeof fakeApi>, url: string) =>
  fn.mock.calls.filter(([u]) => u === url).map(([, i]) => JSON.parse(String(i?.body)));
