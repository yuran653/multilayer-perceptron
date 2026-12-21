import { useEffect, useState, type ReactNode } from "react";
import { runWidget } from "../../api/widgets";
import { dashed, line, Plot, scale, solid, type Pt } from "../../figures/Figures";
import { useT } from "../../i18n";

export const SERVER_IDS = ["optimizer-race", "minibatch", "init-lab", "normalize", "split-seed"] as const;
export type ServerId = (typeof SERVER_IDS)[number];

type Path = { w: [number, number][]; loss: number[] };
type Race = { sgd: Path; momentum: Path; adam: Path };
type Minibatch = { batches_per_epoch: number; last_batch_size: number; updates: number; first_epoch: number[][] };
type Init = { weights: number[][]; activations: number[]; deltas: number[]; symmetric: boolean };
type Norm = {
  features: string[]; mean: number[]; std: number[]; train_mean_after: number[]; train_std_after: number[];
  train_idx: number[]; val_idx: number[]; leak: boolean;
};
type Split = { train: number[]; val: number[]; val_malignant: number };

// Debounced call: the shown result is always the backend's answer to the latest params.
function useRun<R>(id: string, params: object) {
  const [data, setData] = useState<R | null>(null);
  const [error, setError] = useState<string | null>(null);
  const key = JSON.stringify(params);
  useEffect(() => {
    let live = true;
    const h = setTimeout(() => {
      runWidget<R>(id, JSON.parse(key))
        .then((d) => { if (live) { setData(d); setError(null); } })
        .catch((e: Error) => { if (live) setError(e.message); });
    }, 150);
    return () => { live = false; clearTimeout(h); };
  }, [id, key]);
  return { data, error };
}

function Num({ label, min, max, step, value, set }: {
  label: string; min: number; max: number; step: number; value: number; set: (v: number) => void;
}) {
  return (
    <label className="ex-slider">
      <span>{label}: <b>{value}</b></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => set(Number(e.target.value))} />
    </label>
  );
}

function Shell({ id, title, error, readout, children }: { id: string; title: string; error: string | null; readout: string; children: ReactNode }) {
  const t = useT();
  return (
    <section className="wg ex" data-widget={id} aria-label={title}>
      <h4 className="wg-step">{title}</h4>
      {children}
      {error && <p role="alert" className="wg-err">{t.errorLabel} {error}</p>}
      <p className="ex-readout" aria-live="polite">{readout || t.exWait}</p>
      <p className="ex-note">{t.exIllustrative}</p>
    </section>
  );
}

function OptimizerRace() {
  const t = useT();
  const [lr, setLr] = useState(0.05);
  const [steps, setSteps] = useState(30);
  const { data, error } = useRun<Race>("optimizer-race", { lr, steps, start: [2, 1] });
  const xs: Pt = [-1, 3], ys: Pt = [-1.5, 1.5], s = scale(xs, ys);
  const last = (p: Path) => p.loss[p.loss.length - 1].toExponential(2);
  const readout = data ? `${t.exLoss}: SGD ${last(data.sgd)}, momentum ${last(data.momentum)}, Adam ${last(data.adam)}` : "";
  return (
    <Shell id="optimizer-race" title={t.exRace} error={error} readout={readout}>
      {data && (
        <Plot label={`${t.exRace}: SGD, momentum, Adam on L = 0.5 (w1² + 10 w2²). ${readout}`} s={s} xs={xs} ys={ys} xLabel="w1" yLabel="w2">
          <path d={line(data.sgd.w, s)} style={solid("--accent")} />
          <path d={line(data.momentum.w, s)} style={dashed("--w-neg")} />
          <path d={line(data.adam.w, s)} style={solid("--ok")} />
        </Plot>
      )}
      <Num label={t.wgLr} min={0.01} max={0.2} step={0.01} value={lr} set={setLr} />
      <Num label={t.exSteps} min={5} max={100} step={5} value={steps} set={setSteps} />
    </Shell>
  );
}

function MinibatchWidget() {
  const t = useT();
  const [n, setN] = useState(10);
  const [b, setB] = useState(4);
  const [epochs, setEpochs] = useState(3);
  const [seed, setSeed] = useState(1);
  const bs = Math.min(b, n);
  const { data, error } = useRun<Minibatch>("minibatch", { n, batch_size: bs, epochs, seed });
  const readout = data ? `${t.exBatches} ${data.batches_per_epoch}; ${t.exLastBatch} ${data.last_batch_size}; ${t.exUpdates} ${data.updates}` : "";
  return (
    <Shell id="minibatch" title={t.exMinibatch} error={error} readout={readout}>
      {data && (
        <ol className="ex-batches" role="img" aria-label={`${t.exMinibatch}. ${readout}`}>
          {data.first_epoch.map((batch, k) => <li key={k}>{batch.join(" ")}</li>)}
        </ol>
      )}
      <Num label={t.exN} min={1} max={60} step={1} value={n} set={setN} />
      <Num label={t.exBatch} min={1} max={60} step={1} value={bs} set={setB} />
      <Num label={t.exEpochsN} min={1} max={10} step={1} value={epochs} set={setEpochs} />
      <Num label={t.exSeed} min={0} max={20} step={1} value={seed} set={setSeed} />
    </Shell>
  );
}

function InitLab() {
  const t = useT();
  const [scheme, setScheme] = useState("he_uniform");
  const [fanIn, setFanIn] = useState(4);
  const [hidden, setHidden] = useState(4);
  const [seed, setSeed] = useState(1);
  const { data, error } = useRun<Init>("init-lab", { scheme, fan_in: fanIn, hidden, seed, constant: 0.5 });
  const readout = data ? `a = ${data.activations.map((a) => a.toFixed(3)).join(", ")}. ${data.symmetric ? t.exSymmetric : t.exAsym}` : "";
  return (
    <Shell id="init-lab" title={t.exInit} error={error} readout={readout}>
      {data && (
        <svg role="img" aria-label={`${t.exInit}. ${readout}`} viewBox="0 0 320 90" className="ex-bars">
          {data.activations.map((a, i) => (
            <rect key={i} x={10 + i * (300 / hidden)} y={80 - a * 70} width={Math.max(300 / hidden - 6, 4)} height={a * 70}
              style={{ fill: data.symmetric ? "var(--w-neg)" : "var(--accent)" }} data-anim="meter" />
          ))}
        </svg>
      )}
      <label className="ex-slider">
        <span>{t.exScheme}</span>
        <select value={scheme} onChange={(e) => setScheme(e.target.value)}>
          <option value="he_uniform">he_uniform</option><option value="zeros">zeros</option><option value="constant">constant (0.5)</option>
        </select>
      </label>
      <Num label={t.exFanIn} min={1} max={16} step={1} value={fanIn} set={setFanIn} />
      <Num label={t.exHidden} min={2} max={12} step={1} value={hidden} set={setHidden} />
      <Num label={t.exSeed} min={0} max={20} step={1} value={seed} set={setSeed} />
    </Shell>
  );
}

function NormalizeWidget() {
  const t = useT();
  const [fitOn, setFitOn] = useState("train");
  const { data, error } = useRun<Norm>("normalize", { fit_on: fitOn });
  const readout = data
    ? `${data.features.map((f, i) => `${f}: ${t.exMean} ${data.mean[i].toFixed(2)}, ${t.exStd} ${data.std[i].toFixed(2)}`).join("; ")}. ${t.exMeanAfter} ${data.train_mean_after.map((v) => v.toFixed(2)).join(", ")}; ${t.exStdAfter} ${data.train_std_after.map((v) => v.toFixed(2)).join(", ")}. ${data.leak ? t.exLeak : ""}`
    : "";
  return (
    <Shell id="normalize" title={t.exNormalize} error={error} readout={readout}>
      <label className="ex-slider">
        <span>{t.exFitOn}</span>
        <select value={fitOn} onChange={(e) => setFitOn(e.target.value)}>
          <option value="train">{t.exTrainSet}</option><option value="all">all</option>
        </select>
      </label>
      {data?.leak && <p role="note" className="wg-err">{t.exLeak}</p>}
    </Shell>
  );
}

function SplitWidget() {
  const t = useT();
  const [seed, setSeed] = useState(1);
  const [fraction, setFraction] = useState(0.25);
  const { data, error } = useRun<Split>("split-seed", { seed, fraction });
  const readout = data ? `${t.exTrainSet} ${data.train.join(" ")}; ${t.exValSet} ${data.val.join(" ")} (M: ${data.val_malignant})` : "";
  return (
    <Shell id="split-seed" title={t.exSplit} error={error} readout={readout}>
      {data && (
        <svg role="img" aria-label={`${t.exSplit}. ${readout}`} viewBox="0 0 320 50" className="ex-bars">
          {Array.from({ length: 12 }, (_, i) => (
            <rect key={i} x={10 + i * 25} y={12} width={22} height={26} style={{ fill: data.val.includes(i) ? "var(--w-neg)" : "var(--accent)" }} />
          ))}
        </svg>
      )}
      <Num label={t.exSeed} min={0} max={20} step={1} value={seed} set={setSeed} />
      <Num label={t.exFraction} min={0.1} max={0.9} step={0.05} value={fraction} set={setFraction} />
    </Shell>
  );
}

const COMPONENTS: Record<ServerId, () => ReactNode> = {
  "optimizer-race": OptimizerRace, minibatch: MinibatchWidget, "init-lab": InitLab, normalize: NormalizeWidget, "split-seed": SplitWidget,
};
export const isServerWidget = (id: string): id is ServerId => Object.hasOwn(COMPONENTS, id);
export function ServerWidget({ id }: { id: ServerId }) {
  const C = COMPONENTS[id];
  return <C />;
}
