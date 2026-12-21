import katex from "katex";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";

const files = import.meta.glob<string>("../../../content/topics/*.yaml", { query: "?raw", import: "default", eager: true });

type Block = { type: string; body: string };
type Item = { prompt?: string; choices?: string[]; answer?: unknown; explanation?: string; rubric?: string[]; model_answer?: string };

// Every learner-visible quiz and mock text of a topic, English and Thai (R-sim-route-08).
const quizTexts = (t: { quiz?: Item[]; mock_defense?: Item[]; th?: { quiz?: Item[]; mock_defense?: Item[] } }): string[] =>
  [t, t.th ?? {}].flatMap((x) =>
    [...(x.quiz ?? []), ...(x.mock_defense ?? [])].flatMap((i) => [
      i.prompt, ...(i.choices ?? []), typeof i.answer === "string" ? i.answer : undefined, i.explanation, ...(i.rubric ?? []), i.model_answer,
    ]),
  ).filter((s): s is string => typeof s === "string");

// Inline $...$ spans, split the way the Go content test does: \$ is a literal dollar.
function inlineSpans(s: string): string[] {
  const spans: string[] = [];
  let cur: string | null = null;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === "\\" && s[i + 1] === "$") {
      if (cur !== null) cur += "\\$";
      i++;
    } else if (s[i] === "$") {
      if (cur === null) cur = "";
      else {
        spans.push(cur);
        cur = null;
      }
    } else if (cur !== null) cur += s[i];
  }
  expect(cur, `unbalanced $ in: ${s}`).toBeNull();
  return spans;
}

describe("R-sim-route-01.d KaTeX", () => {
  it("renders every formula", () => {
    expect(Object.keys(files).length).toBeGreaterThan(0);
    const failures: string[] = [];
    let count = 0;
    for (const [path, raw] of Object.entries(files)) {
      const topic = parse(raw);
      const lesson: Block[] = topic.lesson ?? [];
      const math = [
        ...lesson.flatMap((b) =>
          b.type === "formula" ? [{ tex: b.body, displayMode: true }]
          : b.type === "text" ? inlineSpans(b.body).map((tex) => ({ tex, displayMode: false }))
          : [],
        ),
        ...quizTexts(topic).flatMap((s) => inlineSpans(s).map((tex) => ({ tex, displayMode: false }))),
      ];
      for (const { tex, displayMode } of math) {
        count++;
        try {
          katex.renderToString(tex, { throwOnError: true, displayMode });
        } catch (e) {
          failures.push(`${path.split("/").pop()}: ${tex}: ${(e as Error).message}`);
        }
      }
    }
    expect(failures).toEqual([]);
    expect(count).toBeGreaterThan(0);
  });
});
