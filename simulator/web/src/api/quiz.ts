// Typed client for the quiz endpoints (design.md "HTTP API"; server/httpapi/content.go).
import type { Language } from "./me";
import { call } from "./widgets";

export type Result = "correct" | "partial" | "wrong";
export type Graded = { attempt_id: number; correct: boolean; expected: string; explanation: string };
// grade: null when LLM grading is off; {fallback} when the user self-grades instead, with the reason.
export type LlmGrade = { points: boolean[]; result: Result; feedback: string; source: "llm" };
export type FreeText = { attempt_id: number; reference: string; rubric: string[]; explanation: string; grade: null | { fallback: string } | LlmGrade };
export type AnswerReply = Graded | FreeText;

const post = <T,>(path: string, body: unknown) => call<T>(path, { method: "POST", body: JSON.stringify(body) });
const item = (id: string) => `/api/quiz/${encodeURIComponent(id)}`;

// lang is the language the item was shown in: the reply's texts come in it.
export const answer = (itemId: string, text: string, lang: Language = "en"): Promise<AnswerReply> =>
  post(`${item(itemId)}/answer${lang === "th" ? "?lang=th" : ""}`, { answer: text });

// The user's points also override an LLM grade; they decide the result and the schedule.
export const selfGrade = (itemId: string, attemptId: number, points: boolean[]): Promise<{ result: Result }> =>
  post(`${item(itemId)}/self-grade`, { attempt_id: attemptId, points });

export const ackLlmNotice = (): Promise<{ ok: true }> => post("/api/llm/notice-ack", {});
