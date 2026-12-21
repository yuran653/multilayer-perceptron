import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { MotionProvider } from "../../shell/motion";
import { LangContext } from "../../i18n";
import { Widget } from "../Widget";
import { EXPLORER_IDS } from "./Explorers";

afterEach(() => {
  cleanup();
  localStorage.removeItem("motion");
});

// R-sim-widgets-04.i
test("explorers have alt text and stay still without full motion", () => {
  localStorage.setItem("motion", "off");
  for (const id of EXPLORER_IDS) {
    const { container } = render(<MotionProvider><Widget id={id} /></MotionProvider>);
    const img = screen.getAllByRole("img").find((e) => e.tagName.toLowerCase() === "svg")!;
    expect(img.getAttribute("aria-label")!.length).toBeGreaterThan(30);
    expect(container.querySelector(".ex-readout")!.textContent!.length).toBeGreaterThan(10);
    expect(document.documentElement.dataset.motion).toBe("off");
    // no SMIL; every CSS-moving element carries data-anim, which theme.css stops outside "full"
    expect(container.querySelectorAll("animate, animateTransform").length).toBe(0);
    cleanup();
  }
});

test("sliders update the readout and Thai labels apply", () => {
  render(<LangContext.Provider value="th"><Widget id="threshold-lab" /></LangContext.Provider>);
  const before = document.querySelector(".ex-readout")!.textContent;
  fireEvent.change(screen.getByRole("slider", { name: /เกณฑ์ตัดสิน/ }), { target: { value: "0.9" } });
  expect(document.querySelector(".ex-readout")!.textContent).not.toBe(before);
});
