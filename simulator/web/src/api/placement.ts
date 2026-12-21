// Typed client for the placement quiz (design.md "HTTP API", "Spaced repetition and placement"; server/httpapi/srs.go).
import type { Language } from "./me";
import type { QuizItem } from "./topic";
import { call } from "./widgets";

export type PlacementItem = QuizItem & { topic: string };
export type Placement = { taken: boolean; placed_out: string[]; items: PlacementItem[] };

export const getPlacement = (lang: Language = "en"): Promise<Placement> => call(lang === "th" ? "/api/placement?lang=th" : "/api/placement");
// Empty answers skip placement; either way it is offered once.
export const takePlacement = (answers: Record<string, string>): Promise<{ placed_out: string[] }> =>
  call("/api/placement", { method: "POST", body: JSON.stringify({ answers }) });
