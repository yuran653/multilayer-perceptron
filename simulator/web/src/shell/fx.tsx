import { useEffect, useRef, useState } from "react";
import { useMotion } from "./motion";

// Small motion pieces of ADR-0006. Each marks itself with data-anim; theme.css stops them unless motion is "full".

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

const BOOT_KEY = "booted";
const seenBoot = () => {
  try {
    return sessionStorage.getItem(BOOT_KEY) !== null;
  } catch {
    return true; // storage blocked: cannot tell "once per session", so skip the boot
  }
};

// Boot sequence, ~1 s, once per session, decorative only (never blocks input).
export function Boot() {
  const { motion } = useMotion();
  const [on, setOn] = useState(() => motion === "full" && !seenBoot());
  useEffect(() => {
    if (!on) return;
    try {
      sessionStorage.setItem(BOOT_KEY, "1");
    } catch {
      // storage blocked: the boot may show again on reload
    }
    const t = setTimeout(() => setOn(false), 1000);
    return () => clearTimeout(t);
  }, [on]);
  if (!on) return null;
  return (
    <div className="boot" data-anim="boot" aria-hidden="true">
      <p>MLP-SIM // BRIDGE CONSOLE</p>
      <p>LINK ......... OK</p>
      <p>ROUTE ........ OK</p>
      <p>READY</p>
    </div>
  );
}

// Idle background grid drift; paused while the tab is hidden.
export function GridDrift() {
  useEffect(() => {
    const sync = () => document.documentElement.toggleAttribute("data-hidden", document.visibilityState === "hidden");
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);
  return <div className="grid-bg" data-anim="grid" aria-hidden="true" />;
}

export function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  return now.toLocaleTimeString("en-GB");
}
