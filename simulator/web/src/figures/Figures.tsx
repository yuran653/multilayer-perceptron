import { useId, useState, type CSSProperties, type ReactNode } from "react";
import { ACTIVATIONS, type ActivationName } from "./activations";
import { gdOutcome, gdPath, loss } from "./gdBowl";
import { metrics, type Counts } from "./confusion";

// Hand-rolled SVG plots (no chart library, ADR-0006). Colors come only from theme.css tokens.
// No animation or transition here, so every motion setting is respected.
const W = 320;
const H = 200;
const P = 32;
export type Pt = [number, number];
type Scale = { x: (v: number) => number; y: (v: number) => number };

export const scale = ([x0, x1]: Pt, [y0, y1]: Pt): Scale => ({
  x: (v) => P + ((v - x0) / (x1 - x0)) * (W - 2 * P),
  y: (v) => H - P - ((v - y0) / (y1 - y0)) * (H - 2 * P),
});
export const line = (pts: Pt[], s: Scale) =>
  pts.map(([x, y], i) => `${i ? "L" : "M"}${s.x(x).toFixed(1)},${s.y(y).toFixed(1)}`).join("");
export const sample = (x0: number, x1: number, n: number, f: (x: number) => number): Pt[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const x = x0 + ((x1 - x0) * i) / n;
    return [x, f(x)];
  });

const text: CSSProperties = { fill: "var(--text-dim)", fontSize: 10, fontFamily: "Share Tech Mono, monospace" };
export const solid = (color: string): CSSProperties => ({ fill: "none", stroke: `var(${color})`, strokeWidth: 2 });
export const dashed = (color: string): CSSProperties => ({ ...solid(color), strokeDasharray: "6 4" });

export function Plot({ label, s, xs, ys, xLabel, yLabel, children }: {
  label: string; s: Scale; xs: Pt; ys: Pt; xLabel: string; yLabel: string; children: ReactNode;
}) {
  const clip = useId();
  const axis: CSSProperties = { stroke: "var(--border-strong)", strokeWidth: 1 };
  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", maxWidth: 480, background: "var(--bg-2)" }}>
      <defs><clipPath id={clip}><rect x={P} y={P} width={W - 2 * P} height={H - 2 * P} /></clipPath></defs>
      {ys[0] < 0 && ys[1] > 0 && <line x1={P} x2={W - P} y1={s.y(0)} y2={s.y(0)} style={{ stroke: "var(--border)" }} />}
      {xs[0] < 0 && xs[1] > 0 && <line x1={s.x(0)} x2={s.x(0)} y1={P} y2={H - P} style={{ stroke: "var(--border)" }} />}
      <line x1={P} x2={W - P} y1={H - P} y2={H - P} style={axis} />
      <line x1={P} x2={P} y1={P} y2={H - P} style={axis} />
      <text x={P} y={H - P + 12} textAnchor="middle" style={text}>{xs[0]}</text>
      <text x={W - P} y={H - P + 12} textAnchor="middle" style={text}>{xs[1]}</text>
      <text x={P - 4} y={H - P} textAnchor="end" style={text}>{ys[0]}</text>
      <text x={P - 4} y={P + 4} textAnchor="end" style={text}>{ys[1]}</text>
      <text x={W / 2} y={H - 6} textAnchor="middle" style={text}>{xLabel}</text>
      <text x={P} y={P - 10} style={text}>{yLabel}</text>
      <g clipPath={`url(#${clip})`}>{children}</g>
    </svg>
  );
}

export function Legend({ items }: { items: [string, CSSProperties][] }) {
  return (
    <ul style={{ display: "flex", gap: 16, listStyle: "none", padding: 0, margin: "4px 0", color: "var(--text)" }}>
      {items.map(([name, style]) => (
        <li key={name}>
          <svg width="24" height="8" aria-hidden="true"><line x1="0" x2="24" y1="4" y2="4" style={style} /></svg> {name}
        </li>
      ))}
    </ul>
  );
}

function Frame({ title, desc, children }: { title: string; desc: string; children: ReactNode }) {
  const id = useId();
  return (
    <figure
      aria-labelledby={`${id}t`}
      aria-describedby={`${id}d`}
      style={{ margin: "16px 0", padding: 12, background: "var(--bg-1)", border: "1px solid var(--border)", color: "var(--text)" }}
    >
      <figcaption>
        <strong id={`${id}t`} style={{ fontFamily: "Share Tech Mono, monospace", color: "var(--accent)" }}>{title}</strong>
        <p id={`${id}d`} style={{ color: "var(--text-dim)", margin: "4px 0 8px" }}>{desc}</p>
      </figcaption>
      {children}
    </figure>
  );
}

function Choice<T extends string>({ legend, value, options, onChange }: {
  legend: string; value: T; options: [T, string][]; onChange: (v: T) => void;
}) {
  const name = useId();
  return (
    <fieldset style={{ border: "1px solid var(--border-strong)", display: "flex", gap: 12 }}>
      <legend>{legend}</legend>
      {options.map(([v, label]) => (
        <label key={v}>
          <input type="radio" name={name} value={v} checked={v === value} onChange={() => onChange(v)} /> {label}
        </label>
      ))}
    </fieldset>
  );
}

function Activations() {
  const [name, setName] = useState<ActivationName>("sigmoid");
  const a = ACTIVATIONS[name];
  const xs: Pt = [-5, 5];
  const s = scale(xs, a.y);
  return (
    <Frame title="Activation functions and their derivatives" desc={a.desc}>
      <Choice legend="Activation" value={name} onChange={setName}
        options={(Object.keys(ACTIVATIONS) as ActivationName[]).map((k) => [k, ACTIVATIONS[k].label])} />
      <Plot label={`${a.label} (solid) and its derivative (dashed) for x from -5 to 5. ${a.desc}`} s={s} xs={xs} ys={a.y} xLabel="x" yLabel="y">
        <path d={line(sample(-5, 5, 200, a.f), s)} style={solid("--accent")} />
        <path d={line(sample(-5, 5, 200, a.df), s)} style={dashed("--violet")} />
      </Plot>
      <Legend items={[[`${a.label} f(x), solid`, solid("--accent")], [`derivative f'(x), dashed`, dashed("--violet")]]} />
    </Frame>
  );
}

const OUTCOME = {
  converges: { cue: "✓ CONVERGES", color: "--ok", say: "each step shrinks |w|, so w approaches the minimum at 0" },
  oscillates: { cue: "! OSCILLATES", color: "--warn", say: "each step jumps to the mirror point, so w bounces between 3 and -3 forever" },
  diverges: { cue: "✕ DIVERGES", color: "--err", say: "each step overshoots further, so |w| and the loss grow without bound" },
} as const;

function GdBowl() {
  const [lr, setLr] = useState(0.1);
  const id = useId();
  const path = gdPath(lr);
  const o = OUTCOME[gdOutcome(lr)];
  const xs: Pt = [-5, 5];
  const ys: Pt = [0, 25];
  const s = scale(xs, ys);
  const steps = path.map((w) => w.toFixed(2)).join(" → ");
  return (
    <Frame title="Gradient descent on a loss bowl"
      desc="Gradient descent on L(w) = w² from w = 3. Each step moves w against the gradient 2w, scaled by the learning rate η. Small η converges, η = 1 oscillates, η > 1 diverges.">
      <label htmlFor={id}>Learning rate η </label>
      <input id={id} type="range" min={0.05} max={1.2} step={0.05} value={lr} onChange={(e) => setLr(Number(e.target.value))} />
      <span aria-hidden="true" style={{ fontFamily: "Share Tech Mono, monospace" }}> {lr.toFixed(2)}</span>
      <Plot label={`Loss bowl L(w) = w² with ${path.length - 1} gradient-descent steps at η = ${lr.toFixed(2)}: ${o.say}.`} s={s} xs={xs} ys={ys} xLabel="w" yLabel="L(w)">
        <path d={line(sample(-5, 5, 100, loss), s)} style={solid("--text-dim")} />
        <path d={line(path.map((w) => [w, loss(w)]), s)} style={dashed("--violet")} />
        {path.map((w, i) => <circle key={i} cx={s.x(w)} cy={s.y(loss(w))} r={3.5} style={{ fill: "var(--accent)" }} />)}
      </Plot>
      <p role="status" style={{ margin: "4px 0" }}>
        <strong style={{ color: `var(${o.color})` }}>{o.cue}</strong>: {o.say}.
      </p>
      <p style={{ fontFamily: "Share Tech Mono, monospace", margin: 0 }}>w: {steps}</p>
    </Frame>
  );
}

type Fit = "under" | "good" | "over";
// Illustrative curves over normalized epochs e in [0, 1], not real training runs.
const FITS: Record<Fit, { label: string; train: (e: number) => number; val: (e: number) => number; desc: string }> = {
  under: {
    label: "Underfit",
    train: (e) => 0.6 + 0.3 * Math.exp(-3 * e),
    val: (e) => 0.65 + 0.3 * Math.exp(-3 * e),
    desc: "Underfitting: training and validation loss both stay high and close together; the model is too simple or trained too little.",
  },
  good: {
    label: "Good fit",
    train: (e) => 0.1 + 0.8 * Math.exp(-5 * e),
    val: (e) => 0.16 + 0.8 * Math.exp(-5 * e),
    desc: "Good fit: both losses fall and level off low, with validation loss slightly above training loss.",
  },
  over: {
    label: "Overfit",
    train: (e) => 0.02 + 0.88 * Math.exp(-6 * e),
    val: (e) => 0.25 + 0.65 * Math.exp(-6 * e) + 0.5 * e * e,
    desc: "Overfitting: training loss keeps falling towards 0 while validation loss reaches a minimum and then rises; early stopping keeps the weights from that minimum.",
  },
};

function FitCurves() {
  const [fit, setFit] = useState<Fit>("good");
  const f = FITS[fit];
  const xs: Pt = [0, 1];
  const ys: Pt = [0, 1];
  const s = scale(xs, ys);
  return (
    <Frame title="Learning curves: underfit, good fit, overfit" desc={f.desc}>
      <Choice legend="Fit" value={fit} onChange={setFit} options={(Object.keys(FITS) as Fit[]).map((k) => [k, FITS[k].label])} />
      <Plot label={`Training loss (solid) and validation loss (dashed) over training epochs. ${f.desc}`} s={s} xs={xs} ys={ys} xLabel="epochs (normalized)" yLabel="loss">
        <path d={line(sample(0, 1, 100, f.train), s)} style={solid("--accent")} />
        <path d={line(sample(0, 1, 100, f.val), s)} style={dashed("--violet")} />
      </Plot>
      <Legend items={[["training loss, solid", solid("--accent")], ["validation loss, dashed", dashed("--violet")]]} />
    </Frame>
  );
}

const fmt = (v: number | null) => (v === null ? "n/a" : v.toFixed(3));
const CELLS: [keyof Counts, string][][] = [
  [["tp", "TP: actual M, predicted M"], ["fn", "FN: actual M, predicted B"]],
  [["fp", "FP: actual B, predicted M"], ["tn", "TN: actual B, predicted B"]],
];

function ConfusionMatrix() {
  const [c, setC] = useState<Counts>({ tp: 40, fn: 3, fp: 2, tn: 69 });
  const m = metrics(c);
  const cell: CSSProperties = { border: "1px solid var(--border-strong)", padding: 6 };
  return (
    <Frame title="Confusion matrix and metrics"
      desc="Counts of validation predictions by actual and predicted class, with M (malignant) as the positive class. Edit any count to see accuracy, precision, recall and F1 change.">
      <table style={{ borderCollapse: "collapse", fontFamily: "Share Tech Mono, monospace" }}>
        <thead>
          <tr><td /><th scope="col" style={cell}>predicted M</th><th scope="col" style={cell}>predicted B</th></tr>
        </thead>
        <tbody>
          {CELLS.map((row, r) => (
            <tr key={r}>
              <th scope="row" style={cell}>{r ? "actual B" : "actual M"}</th>
              {row.map(([k, label]) => (
                <td key={k} style={cell}>
                  {k.toUpperCase()}{" "}
                  <input type="number" min={0} step={1} aria-label={label} value={c[k]} style={{ width: 64 }}
                    onChange={(e) => setC({ ...c, [k]: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <dl role="status" style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "2px 12px", fontFamily: "Share Tech Mono, monospace" }}>
        <dt>accuracy = (TP+TN)/total</dt><dd>{fmt(m.accuracy)}</dd>
        <dt>precision = TP/(TP+FP)</dt><dd>{fmt(m.precision)}</dd>
        <dt>recall = TP/(TP+FN)</dt><dd>{fmt(m.recall)}</dd>
        <dt>F1 = 2PR/(P+R)</dt><dd>{fmt(m.f1)}</dd>
      </dl>
    </Frame>
  );
}

const FIGURES: Record<string, () => ReactNode> = {
  activations: Activations,
  "gd-bowl": GdBowl,
  "fit-curves": FitCurves,
  "confusion-matrix": ConfusionMatrix,
};
export const FIGURE_IDS = Object.keys(FIGURES);

export function FigureBlock({ id }: { id: string }) {
  const Figure = Object.hasOwn(FIGURES, id) ? FIGURES[id] : undefined;
  if (!Figure) return <p role="note" style={{ color: "var(--warn)" }}>! Unknown figure: {id}</p>;
  return <Figure />;
}
