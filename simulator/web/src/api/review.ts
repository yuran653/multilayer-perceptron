// Typed client for GET /api/review/due (design.md "HTTP API"; server/httpapi/srs.go).
import { call } from "./widgets";

export type DueItem = { itemId: string; topicId: string; due_at: string };

export const getDue = (): Promise<{ items: DueItem[] }> => call("/api/review/due");
