import { useEffect, useRef, useState } from "react";
import { useMotion } from "./motion";

// Small motion pieces of ADR-0008. Each marks itself with data-anim; theme.css stops them unless motion is "full".

// Number that counts to its new value in ~300 ms (readout count).
export function Readout({ value }: { value: number }) {
  const { motion } = useMotion();
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current;
    from.current = value;
    if (motion !== "full" || start === value || typeof requestAnimationFrame !== "function") {
      setShown(value);
      return;
    }
    const t0 = performance.now();
    let id = 0;
    const tick = (t: number) => {
      const k = Math.max(0, Math.min(1, (t - t0) / 300)); // a frame time may precede t0
      setShown(Math.round(start + (value - start) * k));
      if (k < 1) id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [value, motion]);
  return <span className="readout" data-anim="readout">{shown}</span>;
}

// Soft background glow, two slow orbs; paused while the tab is hidden.
export function Orbs() {
  useEffect(() => {
    const sync = () => document.documentElement.toggleAttribute("data-hidden", document.visibilityState === "hidden");
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);
  return (
    <div className="orbs" aria-hidden="true">
      <i data-anim="orbs" />
      <i data-anim="orbs" />
    </div>
  );
}

// Cursor spotlight (R-sim-route-07.g): under full motion the panel under the pointer gets --x/--y for its glow.
export function useSpotlight() {
  const { motion } = useMotion();
  useEffect(() => {
    if (motion !== "full") return;
    const move = (e: PointerEvent) => {
      const panel = e.target instanceof Element ? e.target.closest<HTMLElement>(".panel") : null;
      if (!panel) return;
      const r = panel.getBoundingClientRect();
      panel.style.setProperty("--x", `${e.clientX - r.left}px`);
      panel.style.setProperty("--y", `${e.clientY - r.top}px`);
    };
    document.addEventListener("pointermove", move);
    return () => document.removeEventListener("pointermove", move);
  }, [motion]);
}

// Progress ring of the route: done topics out of all; the arc fills with a CSS transition under full motion.
export function ProgressRing({ done, total }: { done: number; total: number }) {
  const C = 2 * Math.PI * 28;
  const k = total > 0 ? done / total : 0;
  return (
    <div className="ring" role="img" aria-label={`${done} / ${total}`}>
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <defs>
          <linearGradient id="ring-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--accent)" />
            <stop offset="1" stopColor="var(--ok)" />
          </linearGradient>
        </defs>
        <circle className="ring-track" cx="32" cy="32" r="28" />
        <circle className="ring-fill" data-anim="ring" cx="32" cy="32" r="28" strokeDasharray={C} strokeDashoffset={C * (1 - k)} />
      </svg>
      <span className="ring-text">{done}/{total}</span>
    </div>
  );
}

export function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  return now.toLocaleTimeString("en-GB");
}
