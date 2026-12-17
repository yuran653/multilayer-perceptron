import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StatusLamp, type Status } from "./StatusLamp";
import css from "../theme/theme.css?raw";

describe("R-sim-route-07.b status lamp", () => {
  it("status shows glyph and word", () => {
    const cases: [Status, string, string][] = [
      ["correct", "✓", "CORRECT"],
      ["warning", "!", "CHECK"],
      ["wrong", "✕", "WRONG"],
      ["due", "◷", "DUE"],
      ["locked", "⊘", "LOCKED"],
      ["done", "✓", "DONE"],
    ];
    for (const [status, glyph, word] of cases) {
      const { container, unmount } = render(<StatusLamp status={status} />);
      const lamp = container.querySelector(".lamp")!;
      expect(lamp.getAttribute("data-status")).toBe(status);
      expect(lamp.textContent).toBe(`${glyph} ${word}`);
      expect(css).toMatch(new RegExp(`\\.lamp\\[data-status="${status}"\\] { color: var\\(--`));
      unmount();
    }
  });
});
