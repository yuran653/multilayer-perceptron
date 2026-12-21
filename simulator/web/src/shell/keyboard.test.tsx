import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import css from "../theme/theme.css?raw";
import shellCss from "./shell.css?raw";
import { bodiesFor, fakeApi } from "./fakeApi";
import { MotionProvider } from "./motion";

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  location.hash = "";
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("R-sim-route-07.d keyboard", () => {
  it("route lesson and practice work by keyboard", async () => {
    const fn = fakeApi();
    const user = userEvent.setup();
    render(<MotionProvider><App /></MotionProvider>);
    await screen.findByRole("heading", { name: /Vectors/ });

    const reached: Element[] = [];
    const tabTo = async (match: (el: Element) => boolean) => {
      for (let k = 0; k < 80 && !match(document.activeElement!); k++) {
        await user.tab();
        reached.push(document.activeElement!);
      }
      expect(match(document.activeElement!)).toBe(true);
    };

    // Skip link first, then move through the route and open a lesson.
    await user.tab();
    expect(document.activeElement?.textContent).toBe("Skip to lesson");
    // The user menu opens from the profile button and closes with Escape, focus back on the button.
    await tabTo((el) => el.getAttribute("aria-controls") === "user-menu");
    await user.keyboard("{Enter}");
    await tabTo((el) => el.closest("label")?.textContent?.startsWith("Pace") === true);
    await user.keyboard("{Escape}");
    expect(document.activeElement?.getAttribute("aria-controls")).toBe("user-menu");
    expect(document.activeElement?.getAttribute("aria-expanded")).toBe("false");

    await tabTo((el) => el.getAttribute("href") === "#/T02");
    await user.keyboard("{Enter}");
    await screen.findByRole("heading", { name: /Derivatives/ });
    expect(screen.getByRole("link", { name: /T02/ }).getAttribute("aria-current")).toBe("page");
    // A locked topic is not a link, so it is never a tab stop.
    expect(screen.queryByRole("link", { name: /T03/ })).toBeNull();

    // Tablist roving focus: only the selected tab is a tab stop; ArrowRight/ArrowLeft move and select.
    await tabTo((el) => el.id === "tab-lesson");
    expect(document.getElementById("tab-practice")?.getAttribute("tabindex")).toBe("-1");
    await user.keyboard("{ArrowLeft}");
    expect(document.activeElement?.id).toBe("tab-practice");
    await user.keyboard("{ArrowRight}");
    expect(document.activeElement?.id).toBe("tab-lesson");
    await user.keyboard("{ArrowRight}");
    expect(document.activeElement?.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement?.id).toBe("tab-practice");

    // Practice: pick a choice, submit.
    await tabTo((el) => el.getAttribute("type") === "radio");
    while ((document.activeElement as HTMLInputElement).value !== "2x") await user.keyboard("{ArrowDown}");
    await user.keyboard(" ");
    await tabTo((el) => el.textContent === "Submit");
    await user.keyboard("{Enter}");
    await waitFor(() => expect(document.querySelector(".outcome .lamp")?.textContent).toBe("✓ CORRECT"));
    expect(bodiesFor(fn, "/api/quiz/T02-Q01/answer")).toEqual([{ answer: "2x" }]);

    // Change a widget value in the panel (jsdom is 1024 px wide, so the panel opens from its toggle).
    await tabTo((el) => el.getAttribute("aria-controls") === "widget-panel");
    await user.keyboard("{Enter}");
    expect(document.activeElement?.getAttribute("aria-expanded")).toBe("true");
    await tabTo((el) => el.closest("label")?.textContent?.startsWith("x1") === true);
    await user.clear(document.activeElement!);
    await user.keyboard("0.7");
    await waitFor(() => expect(bodiesFor(fn, "/api/widgets/step").at(-1).net.x).toEqual([0.7, -1]));

    // Every stop was a real control, and the focus ring is never switched off for controls.
    expect(reached.every((el) => el !== document.body)).toBe(true);
    expect(css).toMatch(/:focus-visible {\s*outline: 2px solid var\(--accent\)/);
    expect(shellCss.match(/[^\n]*outline: none[^\n]*/g)).toEqual([
      expect.stringMatching(/^\.main:focus/),
      expect.stringMatching(/^\.widget-panel:focus/),
    ]);
  });
});
