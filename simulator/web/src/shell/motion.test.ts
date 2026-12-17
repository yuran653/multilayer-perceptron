import { act, renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import css from "../theme/theme.css?raw";
import { initialMotion, MotionProvider, useMotion } from "./motion";

function osReduce(reduce: boolean) {
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: reduce && q === "(prefers-reduced-motion: reduce)" }));
}

const wrapper = ({ children }: { children: ReactNode }) => createElement(MotionProvider, null, children);
const ANIMS = ["boot", "ticks", "pulse", "readout", "meter", "grid"]; // ADR-0006

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
  document.head.innerHTML = "";
  document.body.innerHTML = "";
  delete document.documentElement.dataset.motion;
});

describe("R-sim-route-07.c motion setting", () => {
  it("motion setting follows the OS and off disables animation", () => {
    osReduce(true);
    expect(initialMotion()).toBe("reduced");
    osReduce(false);
    expect(initialMotion()).toBe("full");

    const { result } = renderHook(() => useMotion(), { wrapper });
    expect(document.documentElement.dataset.motion).toBe("full");
    act(() => result.current.setMotion("off"));
    expect(localStorage.getItem("motion")).toBe("off");
    expect(document.documentElement.dataset.motion).toBe("off");

    document.head.innerHTML = `<style>${css}
      .moving { animation: spin 1s infinite; transition: transform 1s, opacity 1s; }</style>`;
    document.body.innerHTML = ANIMS.map((a) => `<div class="moving" data-anim="${a}"></div>`).join("");
    for (const el of document.querySelectorAll(".moving")) {
      const s = getComputedStyle(el);
      expect(s.animationName).toBe("none");
      expect(s.transitionDuration).toBe("0s");
    }

    act(() => result.current.setMotion("reduced"));
    for (const el of document.querySelectorAll(".moving")) {
      const s = getComputedStyle(el);
      expect(s.animationName).toBe("none");
      expect(s.transitionProperty).toBe("opacity");
      expect(s.transitionDuration).toBe("0.15s");
    }
  });

  it("a stored setting wins over the OS, and blocked storage falls back to the OS", () => {
    osReduce(true);
    localStorage.setItem("motion", "full");
    expect(initialMotion()).toBe("full");
    localStorage.setItem("motion", "bogus");
    expect(initialMotion()).toBe("reduced");

    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(initialMotion()).toBe("reduced");
    const { result } = renderHook(() => useMotion(), { wrapper });
    act(() => result.current.setMotion("off"));
    expect(result.current.motion).toBe("off");
  });
});
