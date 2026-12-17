// Typed client for the mock-defense endpoints (design.md "HTTP API"; server/mock, server/httpapi/mock.go).
import type { Language } from "./me";
import type { Result } from "./quiz";
import { call } from "./widgets";

export type MockStep = "answer" | "followup" | "grade" | "finished";
// points: the user's, else the LLM's (null until graded); llm_points stay as the LLM gave them.
export type MockFollowUp = { prompt: string; rubric_index: number; points: boolean[] | null; llm_points: boolean[] | null; feedback?: string };
export type MockReview = {
  id: string;
  rubric: string[];
  points: boolean[] | null;
  llm_points: boolean[] | null;
  feedback?: string;
  followup?: MockFollowUp;
  model_answer?: string; // once the question is complete, or while the user self-grades
  result?: Result;
};
export type MockView = {
  session: number;
  lang: Language; // fixed when the session starts
  questions: { id: string; topic: string; prompt: string }[];
  results: (Result | "")[];
  current: number;
  step: MockStep;
  review?: MockReview;
  previous?: MockReview;
  fallback?: string;
};

const post = (path: string, body?: unknown) =>
  call<MockView>(path, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) });

export const startMock = (lang: Language = "en") => post(`/api/mock/start${lang === "th" ? "?lang=th" : ""}`);
export const answerMock = (session: number, answer: string) => post(`/api/mock/${session}/answer`, { answer });
// Grades (or overrides the LLM's points on) the session's latest answer.
export const gradeMock = (session: number, points: boolean[]) => post(`/api/mock/${session}/grade`, { points });
