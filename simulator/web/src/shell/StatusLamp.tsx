// Glyph + word so status never relies on color alone (R-sim-route-07.b); color comes from theme.css.
// "◷ DUE" and "⊘ LOCKED" were approved alongside the three glyphs design.md names; "✓ DONE" marks a finished topic.
const LAMPS = {
  correct: ["✓", "CORRECT"],
  warning: ["!", "CHECK"],
  wrong: ["✕", "WRONG"],
  due: ["◷", "DUE"],
  locked: ["⊘", "LOCKED"],
  done: ["✓", "DONE"],
} as const;

export type Status = keyof typeof LAMPS;

export function StatusLamp({ status }: { status: Status }) {
  const [glyph, word] = LAMPS[status];
  return (
    <span className="lamp" data-status={status}>
      <span aria-hidden="true">{glyph}</span> {word}
    </span>
  );
}
