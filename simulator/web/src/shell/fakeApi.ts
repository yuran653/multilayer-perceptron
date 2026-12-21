// Test-only fake of the /api endpoints, with payloads shaped like server/httpapi/{content,account}.go and server/auth.
import { vi } from "vitest";
import type { Me } from "../api/me";
import type { Placement } from "../api/placement";
import type { DueItem } from "../api/review";
import type { RouteTopic } from "../api/route";
import type { Topic } from "../api/topic";
import type { Step, Trace } from "../api/widgets";
import golden from "../widgets/testdata/golden_trace.json";

export const ROUTE: RouteTopic[] = [
  { id: "T01", title: "Vectors", prereqs: [], minutes: 15, skippable: true, state: "open", due: 0 },
  { id: "T02", title: "Derivatives", prereqs: [], minutes: 20, skippable: true, state: "open", due: 0 },
  { id: "T03", title: "Chain rule", prereqs: ["T02"], minutes: 15, skippable: true, state: "locked", due: 0 },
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

// Thai text where the server has it (T01 only): T02 asked in Thai comes back in English, lang "en".
export const TOPICS_TH: Record<string, Topic> = {
  T01: {
    id: "T01", title: "เวกเตอร์", lang: "th", widget: null, lesson: [{ type: "text", body: "เวกเตอร์ $v$ ใน numpy `@` คือผลคูณเมทริกซ์" }],
    quiz: [{ id: "T01-Q01", kind: "mcq", prompt: "เลือก (2, 5)", choices: ["(2, 5)", "ไม่มีนิยาม"] }],
  },
};

const DEFAULT: Step = {
  net: { x: [0.5, -1.0], W1: [[0.1, -0.2, 0.3], [0.4, 0.5, -0.6]], b1: [0.0, 0.1, -0.1], W2: [[0.2, -0.3], [-0.4, 0.5], [0.6, 0.1]], b2: [0.0, 0.0] },
  label: "M",
  lr: 0.5,
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

export const LOCAL_ME: Me = { mode: "local", admin: true, language: "en", pace: "normal", llm_notice_ack: false, llm: false };

// opts.me = null: google mode without a session, so every /api call answers 401 (server/httpapi signedIn);
// opts.expired lists URLs that answer 401 as if the session ended mid-use. Placement is taken unless opts.placement says otherwise.
// opts.grade is the free-text answer's grade (default null: LLM grading off).
export function fakeApi(opts: { me?: Me | null; route?: RouteTopic[]; locked?: string[]; expired?: string[]; placement?: Placement; grade?: unknown; due?: DueItem[] } = {}) {
  let attempt = 0;
  let me = opts.me === undefined ? { ...LOCAL_ME } : opts.me;
  const emails = ["a@example.com"];
  let caps = { per_user_usd: 1, global_usd: 3 };
  const fn = vi.fn(async (url: string, init?: RequestInit) => {
    const body = init?.body ? JSON.parse(String(init.body)) : null;
    const topic = url.match(/^\/api\/topics\/(\w+)\?lang=(en|th)$/);
    if (url === "/auth/logout") { me = null; return new Response(null, { status: 204 }); }
    if ((url.startsWith("/api/") && !me) || opts.expired?.includes(url)) return json({ error: "sign in required", login: "/auth/login" }, 401);
    if (url === "/api/me") return json(me);
    if (url === "/api/llm/notice-ack") { me = { ...me!, llm_notice_ack: true }; return json({ ok: true }); }
    if (url === "/api/me/preferences") { me = { ...me!, ...body }; return json({ language: me!.language, pace: me!.pace }); }
    if (url.startsWith("/api/admin/") && !me!.admin) return json({ error: "admin only" }, 403);
    if (url === "/api/admin/whitelist") {
      if (init?.method !== "POST") return json({ emails: [...emails] });
      emails.push(body.email);
      return json({ ok: true });
    }
    if (url === "/api/admin/whitelist/remove") {
      emails.splice(emails.indexOf(body.email), 1);
      return json({ ok: true });
    }
    if (url === "/api/placement?lang=th") return json(!opts.placement ? { taken: true, placed_out: [], items: [] } : { taken: false, placed_out: [], items: [{ id: "T01-P1", kind: "mcq", prompt: "เลือกขนาดของ A·B", choices: ["(2, 5)", "(3, 3)"], topic: "T01" }] });
    if (url === "/api/placement") {
      if (init?.method !== "POST") return json(opts.placement ?? { taken: true, placed_out: [], items: [] });
      const a = body.answers as Record<string, string>;
      return json({ placed_out: a["T01-P1"] === "2" && a["T01-P2"] === "5" ? ["T01"] : [] });
    }
    if (url === "/api/admin/caps") {
      if (init?.method !== "POST") return json(caps);
      caps = body;
      return json({ ok: true });
    }
    if (url === "/api/route?lang=th") return json({ topics: (opts.route ?? ROUTE).map((t) => ({ ...t, title: t.id === "T01" ? "เวกเตอร์" : t.title })) });
    if (url === "/api/route") return json({ topics: opts.route ?? ROUTE });
    if (url === "/api/review/due") return json({ items: opts.due ?? [] });
    if (topic && opts.locked?.includes(topic[1])) return json({ error: "topic locked" }, 403);
    if (topic && topic[2] === "th" && TOPICS_TH[topic[1]]) return json(TOPICS_TH[topic[1]]);
    if (topic && TOPICS[topic[1]]) return json(TOPICS[topic[1]]);
    if (url === "/api/quiz/T01-Q01/answer?lang=th")
      return json({ attempt_id: ++attempt, correct: body.answer === "(2, 5)", expected: "(2, 5)", explanation: "ขนาดด้านในตรงกัน" });
    if (url === "/api/widgets/default") return json(DEFAULT);
    if (url === "/api/widgets/step") return json(golden as Trace);
    if (url === "/api/quiz/T02-Q01/answer")
      return json({ attempt_id: ++attempt, correct: body.answer === "2x", expected: "2x", explanation: "Power rule." });
    if (url === "/api/quiz/T02-Q02/answer") {
      if (Number.isNaN(Number(body.answer))) return json({ error: "not a number" }, 422);
      return json({ attempt_id: ++attempt, correct: body.answer === "2", expected: "2", explanation: "2x at 1." });
    }
    if (url === "/api/quiz/T02-Q03/answer")
      return json({ attempt_id: ++attempt, reference: "It splits a composite.", rubric: ["names composition", "multiplies local derivatives"], explanation: "", grade: opts.grade ?? null });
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
  fn.mock.calls.filter(([u, i]) => u === url && i?.body).map(([, i]) => JSON.parse(String(i?.body)));
