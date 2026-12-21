// Glyph + word so status never relies on color alone (R-sim-route-07.b); color comes from theme.css.
// "◷ DUE" and "⊘ LOCKED" were approved alongside the three glyphs design.md names; "✓ DONE" marks a finished topic.
import { useLang } from "../i18n";

const LAMPS = {
  correct: ["✓", "CORRECT", "ถูกต้อง"],
  warning: ["!", "CHECK", "ตรวจสอบ"],
  wrong: ["✕", "WRONG", "ผิด"],
  due: ["◷", "DUE", "ถึงกำหนด"],
  locked: ["⊘", "LOCKED", "ล็อก"],
  done: ["✓", "DONE", "เสร็จแล้ว"],
} as const;

export type Status = keyof typeof LAMPS;

export function StatusLamp({ status }: { status: Status }) {
  const [glyph, en, th] = LAMPS[status];
  const word = useLang() === "th" ? th : en;
  return (
    <span className="lamp" data-status={status}>
      <span aria-hidden="true">{glyph}</span> {word}
    </span>
  );
}
