import { useState, type ReactNode } from "react";
import { ACTIVATIONS } from "../../figures/activations";
import { gdOutcome, gdPath } from "../../figures/gdBowl";
import { dashed, line, Plot, sample, scale, solid, type Pt } from "../../figures/Figures";
import { useT } from "../../i18n";
import { useMotionValue } from "../../shell/motion";
import {
  activationsAt, bce, bestEpoch, EPOCHS, evalPoly, FIT_X, FIT_Y, fitErrors, SCORES, softmax, thresholdMetrics,
  trainIdx, trainLoss, valIdx, valLoss,
} from "./maths";

export const EXPLORER_IDS = [
  "activation-explorer", "softmax-lab", "bce-curve", "learning-curves", "fit-lab", "threshold-lab", "gd-lab",
] as const;
export type ExplorerId = (typeof EXPLORER_IDS)[number];

const f2 = (v: number | null, na: string) => (v === null ? na : v.toFixed(3));

function Slider({ label, min, max, step, value, set }: {
  label: string; min: number; max: number; step: number; value: number; set: (v: number) => void;
}) {
  return (
    <label className="ex-slider">
      <span>{label}: <b>{value}</b></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => set(Number(e.target.value))} />
    </label>
  );
}

// Frame: the readout paragraph is the text alternative of the plot (R-sim-widgets-04.i).
function Frame({ id, title, children, readout }: { id: string; title: string; children: ReactNode; readout: string }) {
  return (
    <section className="wg ex" data-widget={id} aria-label={title}>
      <h4 className="wg-step">{title}</h4>
      {children}
      <p className="ex-readout" aria-live="polite">{readout}</p>
    </section>
  );
}

function ActivationExplorer() {
  const t = useT();
  const [z, setZ] = useState(0.5);
  const a = activationsAt(z);
  const xs: Pt = [-6, 6], ys: Pt = [-1.2, 1.2], s = scale(xs, ys);
  const readout = (["sigmoid", "tanh", "relu"] as const).map((k) => `${ACTIVATIONS[k].label}(${z}) = ${a[k].f.toFixed(3)}, f' = ${a[k].df.toFixed(3)}`).join("; ");
  return (
    <Frame id="activation-explorer" title={t.exActivation} readout={readout}>
      <Plot label={`${t.exActivation}: sigmoid, tanh, ReLU. ${readout}`} s={s} xs={xs} ys={ys} xLabel="z" yLabel="f(z)">
        {(["sigmoid", "tanh", "relu"] as const).map((k, i) => (
          <path key={k} d={line(sample(-6, 6, 120, ACTIVATIONS[k].f), s)} style={i === 0 ? solid("--accent") : i === 1 ? solid("--ok") : dashed("--w-neg")} />
        ))}
        <line x1={s.x(z)} x2={s.x(z)} y1={32} y2={168} style={{ stroke: "var(--text-dim)" }} data-anim="pulse" />
      </Plot>
      <Slider label="z" min={-6} max={6} step={0.1} value={z} set={setZ} />
    </Frame>
  );
}

function SoftmaxLab() {
  const t = useT();
  const [z, setZ] = useState([2, 1, 0.1]);
  const [big, setBig] = useState(false);
  const logits = big ? z.map((v) => v + 1000) : z;
  const p = softmax(logits), naive = softmax(logits, false);
  const readout = `${t.exStable}: ${p.map((v) => v.toFixed(3)).join(", ")} (${t.exSum} ${p.reduce((a, b) => a + b).toFixed(3)}); ${t.exNaive}: ${naive.map((v) => (Number.isFinite(v) ? v.toFixed(3) : "NaN")).join(", ")}`;
  return (
    <Frame id="softmax-lab" title={t.exSoftmax} readout={readout}>
      <svg role="img" aria-label={`${t.exSoftmax}. ${readout}`} viewBox="0 0 320 90" className="ex-bars">
        {p.map((v, i) => (
          <rect key={i} x={20 + i * 100} y={80 - v * 70} width={60} height={v * 70} style={{ fill: "var(--accent)" }} data-anim="meter" />
        ))}
      </svg>
      {z.map((v, i) => (
        <Slider key={i} label={`${t.exLogit} ${i + 1}`} min={-5} max={5} step={0.1} value={v} set={(n) => setZ(z.map((o, k) => (k === i ? n : o)))} />
      ))}
      <label><input type="checkbox" checked={big} onChange={(e) => setBig(e.target.checked)} /> +1000</label>
    </Frame>
  );
}

function BceCurve() {
  const t = useT();
  const [p, setP] = useState(0.3);
  const xs: Pt = [0, 1], ys: Pt = [0, 14], s = scale(xs, ys);
  const readout = `p = ${p}: −log(p) = ${bce(p).toFixed(3)}. ${t.exClipped}`;
  return (
    <Frame id="bce-curve" title={t.exBce} readout={readout}>
      <Plot label={`${t.exBce}. ${readout}`} s={s} xs={xs} ys={ys} xLabel="p" yLabel="−log p">
        <path d={line(sample(0, 1, 200, bce), s)} style={solid("--accent")} />
        <circle cx={s.x(p)} cy={s.y(bce(p))} r={4} style={{ fill: "var(--ok)" }} data-anim="pulse" />
      </Plot>
      <Slider label="p" min={0} max={1} step={0.01} value={p} set={setP} />
    </Frame>
  );
}

function LearningCurves() {
  const t = useT();
  const [e, setE] = useState(EPOCHS - 1);
  const best = bestEpoch(e);
  const xs: Pt = [0, EPOCHS - 1], ys: Pt = [0, 0.9], s = scale(xs, ys);
  const pts = (f: (n: number) => number): Pt[] => Array.from({ length: e + 1 }, (_, n) => [n, f(n)]);
  const readout = `${t.exEpoch} ${e}: ${t.exTrain} ${trainLoss(e).toFixed(3)}, ${t.exVal} ${valLoss(e).toFixed(3)}; ${t.exBest} ${best}`;
  return (
    <Frame id="learning-curves" title={t.exCurves} readout={readout}>
      <Plot label={`${t.exCurves}. ${readout}`} s={s} xs={xs} ys={ys} xLabel={t.exEpoch} yLabel={t.exLoss}>
        <path d={line(pts(trainLoss), s)} style={solid("--accent")} />
        <path d={line(pts(valLoss), s)} style={dashed("--w-neg")} />
        <line x1={s.x(best)} x2={s.x(best)} y1={32} y2={168} style={{ stroke: "var(--ok)" }} data-anim="pulse" />
      </Plot>
      <Slider label={t.exEpoch} min={0} max={EPOCHS - 1} step={1} value={e} set={setE} />
    </Frame>
  );
}

function FitLab() {
  const t = useT();
  const [d, setD] = useState(3);
  const { coeffs, train, val } = fitErrors(d);
  const xs: Pt = [0, 1], ys: Pt = [-1.6, 1.6], s = scale(xs, ys);
  const readout = `${t.exDegree} ${d}: ${t.exTrain} MSE ${train.toFixed(4)}, ${t.exVal} MSE ${val.toFixed(4)}`;
  return (
    <Frame id="fit-lab" title={t.exFit} readout={readout}>
      <Plot label={`${t.exFit}. ${readout}`} s={s} xs={xs} ys={ys} xLabel="x" yLabel="y">
        <path d={line(sample(0, 1, 100, (x) => Math.max(-1.6, Math.min(1.6, evalPoly(coeffs, x)))), s)} style={solid("--accent")} />
        {trainIdx.map((i) => <circle key={i} cx={s.x(FIT_X[i])} cy={s.y(FIT_Y[i])} r={3.5} style={{ fill: "var(--ok)" }} />)}
        {valIdx.map((i) => <circle key={i} cx={s.x(FIT_X[i])} cy={s.y(FIT_Y[i])} r={3.5} style={{ fill: "none", stroke: "var(--w-neg)", strokeWidth: 2 }} />)}
      </Plot>
      <Slider label={t.exDegree} min={1} max={6} step={1} value={d} set={setD} />
    </Frame>
  );
}

function ThresholdLab() {
  const t = useT();
  const [th, setTh] = useState(0.5);
  const m = thresholdMetrics(th), c = m.counts;
  const readout = `TP ${c.tp}, FP ${c.fp}, FN ${c.fn}, TN ${c.tn}; precision ${f2(m.precision, t.exNoValue)}, recall ${f2(m.recall, t.exNoValue)}, F1 ${f2(m.f1, t.exNoValue)}`;
  return (
    <Frame id="threshold-lab" title={t.exThreshold} readout={readout}>
      <svg role="img" aria-label={`${t.exThreshold}. ${readout}`} viewBox="0 0 320 70" className="ex-bars">
        <line x1={10} x2={310} y1={50} y2={50} style={{ stroke: "var(--border-strong)" }} />
        {SCORES.map(([sc, y], i) => (
          <circle key={i} cx={10 + sc * 300} cy={y ? 36 : 50 + 0} r={4} style={{ fill: y ? "var(--w-neg)" : "var(--accent)" }} />
        ))}
        <line x1={10 + th * 300} x2={10 + th * 300} y1={10} y2={60} style={{ stroke: "var(--ok)", strokeWidth: 2 }} data-anim="pulse" />
      </svg>
      <Slider label={t.exCut} min={0} max={1} step={0.01} value={th} set={setTh} />
    </Frame>
  );
}

function GdLab() {
  const t = useT();
  const full = useMotionValue() === "full";
  const [lr, setLr] = useState(0.1);
  const [w0, setW0] = useState(3);
  const [n, setN] = useState(8);
  const path = gdPath(lr, w0, n);
  const outcome = gdOutcome(lr);
  const xs: Pt = [-6, 6], ys: Pt = [0, 36], s = scale(xs, ys);
  const word = { converges: t.exConverges, oscillates: t.exOscillates, diverges: t.exDiverges }[outcome];
  const readout = `lr ${lr}, w0 ${w0}: w = ${path.map((v) => v.toFixed(2)).join(" → ")}; ${t.exOutcome}: ${word}`;
  return (
    <Frame id="gd-lab" title={t.exGd} readout={readout}>
      <Plot label={`${t.exGd}. ${readout}`} s={s} xs={xs} ys={ys} xLabel="w" yLabel="L(w) = w²">
        <path d={line(sample(-6, 6, 120, (w) => w * w), s)} style={solid("--accent")} />
        {path.map((w, i) => w * w <= 36 && (
          <circle key={i} cx={s.x(w)} cy={s.y(w * w)} r={i === n ? 5 : 3} style={{ fill: i === 0 ? "var(--ok)" : "var(--w-neg)" }}
            data-anim={full && i === n ? "pulse" : undefined} />
        ))}
      </Plot>
      <Slider label={t.wgLr} min={0.05} max={1.2} step={0.05} value={lr} set={setLr} />
      <Slider label={t.exStart} min={-5} max={5} step={0.5} value={w0} set={setW0} />
      <Slider label={t.exSteps} min={1} max={12} step={1} value={n} set={setN} />
    </Frame>
  );
}

const COMPONENTS: Record<ExplorerId, () => ReactNode> = {
  "activation-explorer": ActivationExplorer, "softmax-lab": SoftmaxLab, "bce-curve": BceCurve,
  "learning-curves": LearningCurves, "fit-lab": FitLab, "threshold-lab": ThresholdLab, "gd-lab": GdLab,
};
export const isExplorer = (id: string): id is ExplorerId => Object.hasOwn(COMPONENTS, id);
export function Explorer({ id }: { id: ExplorerId }) {
  const C = COMPONENTS[id];
  return <C />;
}
