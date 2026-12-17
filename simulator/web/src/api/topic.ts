// Typed client for GET /api/topics/{id} (design.md "HTTP API"; server/httpapi/content.go).
// The payload never carries answers: choices arrive shuffled by the server.
import type { WidgetId } from "../widgets/phases";
import { call } from "./widgets";

export type Block = { type: "text" | "formula" | "figure" | "widget"; body: string };
export type QuizItem = { id: string; kind: "mcq" | "numeric" | "free-text"; prompt: string; choices?: string[] };
export type Topic = {
  id: string;
  title: string;
  lang: "en" | "th";
  widget: WidgetId | null;
  lesson: Block[];
  quiz: QuizItem[];
};

// lang is the language asked for; the reply's lang is the one served (English when the topic has no Thai).
export const getTopic = (id: string, lang: "en" | "th" = "en"): Promise<Topic> => call(`/api/topics/${encodeURIComponent(id)}?lang=${lang}`);
