import katex from "katex";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";

const files = import.meta.glob<string>("../../../content/topics/*.yaml", { query: "?raw", import: "default", eager: true });

type Block = { type: string; body: string };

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
      const lesson: Block[] = parse(raw).lesson ?? [];
      const math = lesson.flatMap((b) =>
        b.type === "formula" ? [{ tex: b.body, displayMode: true }]
        : b.type === "text" ? inlineSpans(b.body).map((tex) => ({ tex, displayMode: false }))
        : [],
      );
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
