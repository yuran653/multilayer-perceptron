import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

// Motion setting (R-sim-route-07.c, ADR-0008): theme.css reads data-motion on <html>.
export type Motion = "full" | "reduced" | "off";
const KEY = "motion";
const VALUES: readonly Motion[] = ["full", "reduced", "off"];

export function initialMotion(): Motion {
  try {
    const stored = localStorage.getItem(KEY) as Motion | null;
    if (stored && VALUES.includes(stored)) return stored;
  } catch {
    // storage blocked: fall through to the OS preference
  }
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "reduced" : "full";
}

const MotionContext = createContext<{ motion: Motion; setMotion: (m: Motion) => void } | null>(null);

export function MotionProvider({ children }: { children: ReactNode }) {
  const [motion, setState] = useState(initialMotion);
  useEffect(() => {
    document.documentElement.dataset.motion = motion;
  }, [motion]);
  const setMotion = (m: Motion) => {
    setState(m);
    try {
      localStorage.setItem(KEY, m);
    } catch {
      // storage blocked: the setting lasts for this page only
    }
  };
  return <MotionContext.Provider value={{ motion, setMotion }}>{children}</MotionContext.Provider>;
}

export function useMotion() {
  const ctx = useContext(MotionContext);
  if (!ctx) throw new Error("useMotion needs a MotionProvider");
  return ctx;
}

// For components that also render without a provider (widget tests): no provider means no motion.
export function useMotionValue(): Motion {
  return useContext(MotionContext)?.motion ?? "off";
}
