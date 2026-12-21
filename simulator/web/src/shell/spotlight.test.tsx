import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { MotionProvider, useMotion } from "./motion";
import { useSpotlight } from "./fx";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

let setMotion: (m: "full" | "reduced" | "off") => void = () => {};
function Probe() {
  useSpotlight();
  setMotion = useMotion().setMotion;
  return <div className="panel" data-testid="p" />;
}

// R-sim-route-07.g: the spotlight position follows the pointer only under full motion.
it("spotlight follows the pointer only under full motion", () => {
  localStorage.setItem("motion", "full");
  const { getByTestId } = render(<MotionProvider><Probe /></MotionProvider>);
  const p = getByTestId("p");
  fireEvent.pointerMove(p, { clientX: 40, clientY: 25 });
  expect(p.style.getPropertyValue("--x")).toBe("40px");
  expect(p.style.getPropertyValue("--y")).toBe("25px");
  act(() => setMotion("reduced"));
  fireEvent.pointerMove(p, { clientX: 90, clientY: 90 });
  expect(p.style.getPropertyValue("--x")).toBe("40px");
  act(() => setMotion("off"));
  fireEvent.pointerMove(p, { clientX: 70, clientY: 70 });
  expect(p.style.getPropertyValue("--x")).toBe("40px");
});
