// Typed client for GET /api/route (design.md "HTTP API"; server/httpapi/content.go routeTopic).
import type { Language } from "./me";
import { call } from "./widgets";

export type TopicState = "locked" | "open" | "done" | "placed_out";
export type RouteTopic = {
  id: string;
  title: string;
  prereqs: string[];
  minutes: number;
  skippable: boolean;
  state: TopicState;
  due: number; // review items due now (M3)
};

// English is the server default, so only Thai adds the query.
export const getRoute = (lang: Language = "en"): Promise<{ topics: RouteTopic[] }> => call(lang === "th" ? "/api/route?lang=th" : "/api/route");
