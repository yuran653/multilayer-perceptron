import { describe, expect, it } from "vitest";
import css from "./theme.css?raw";

const tokens = Object.fromEntries(
  [...css.matchAll(/(--[\w-]+):\s*(#[0-9A-Fa-f]{6})\s*;/g)].map((m) => [m[1], m[2]]),
);

// Every color token has one role; the test fails when a token is added without one.
const backgrounds = ["--bg-0", "--bg-1", "--bg-2"];
const text = ["--text", "--text-dim", "--accent", "--violet", "--w-pos-text", "--w-neg", "--ok", "--warn", "--err"];
const ui = ["--border-strong", "--accent", "--w-pos", "--w-neg"]; // control boundaries, focus ring, weight lines
const decorative = ["--border"]; // decorative lines only, exempt from WCAG (design.md)

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("R-sim-route-07.a theme contrast", () => {
  it("every token pair meets WCAG", () => {
    const roles = new Set([...backgrounds, ...text, ...ui, ...decorative]);
    expect(Object.keys(tokens).filter((t) => !roles.has(t))).toEqual([]);
    expect([...roles].filter((t) => !tokens[t])).toEqual([]);

    const failures: string[] = [];
    for (const bg of backgrounds) {
      for (const [list, min] of [[text, 4.5], [ui, 3]] as const) {
        for (const fg of list) {
          const r = contrast(tokens[fg], tokens[bg]);
          if (r < min) failures.push(`${fg} on ${bg}: ${r.toFixed(2)} < ${min}`);
        }
      }
    }
    expect(failures).toEqual([]);
  });

  it("matches the ratios design.md quotes", () => {
    expect(contrast("#3B82F6", "#14161D")).toBeCloseTo(4.91, 2);
    expect(contrast("#60A5FA", "#14161D")).toBeCloseTo(7.11, 2);
  });
});
