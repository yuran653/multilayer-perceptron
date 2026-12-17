// Typed client for GET /api/route (design.md "HTTP API"; server/httpapi/content.go routeTopic).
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

export const getRoute = (): Promise<{ topics: RouteTopic[] }> => call("/api/route");
