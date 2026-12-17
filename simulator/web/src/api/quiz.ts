// Typed client for the quiz endpoints (design.md "HTTP API"; server/httpapi/content.go).
import { call } from "./widgets";

export type Result = "correct" | "partial" | "wrong";
export type Graded = { attempt_id: number; correct: boolean; expected: string; explanation: string };
export type FreeText = { attempt_id: number; reference: string; rubric: string[]; explanation: string; grade: null };
export type AnswerReply = Graded | FreeText;

const post = <T,>(path: string, body: unknown) => call<T>(path, { method: "POST", body: JSON.stringify(body) });
const item = (id: string) => `/api/quiz/${encodeURIComponent(id)}`;

export const answer = (itemId: string, text: string): Promise<AnswerReply> => post(`${item(itemId)}/answer`, { answer: text });

export const selfGrade = (itemId: string, attemptId: number, points: boolean[]): Promise<{ result: Result }> =>
  post(`${item(itemId)}/self-grade`, { attempt_id: attemptId, points });
