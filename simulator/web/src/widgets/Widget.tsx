import katex from "katex";
import "katex/dist/katex.min.css";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useLang, useT } from "../i18n";
import { useMotionValue } from "../shell/motion";
import { getDefault, runStep, type Label, type Step, type Trace } from "../api/widgets";
import { Explorer, isExplorer } from "./explorers/Explorers";
import { isServerWidget, ServerWidget } from "./explorers/ServerWidgets";
import { fmt, phases, type NetworkWidgetId, type Phase, type WidgetId } from "./phases";
import "./widget.css";

const COL = { x: 40, h: 180, o: 320 };
const ROWS = { x: [70, 150], h: [40, 110, 180], o: [70, 150] };

// Counts a node value up to its new number over 300 ms under full motion; otherwise shows it at once.
function Num({ v, className, x, y }: { v: number; className?: string; x: number; y: number }) {
  const full = useMotionValue() === "full";
  const [shown, setShown] = useState(v);
  const from = useRef(v);
  useEffect(() => {
    const start = from.current;
    from.current = v;
    if (!full || start === v || typeof requestAnimationFrame !== "function") { setShown(v); return; }
    const t0 = performance.now();
    let id = 0;
    const tick = (t: number) => {
      const k = Math.max(0, Math.min(1, (t - t0) / 300));
      setShown(start + (v - start) * k);
      if (k < 1) id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [v, full]);
  return <text className={className} data-anim="readout" x={x} y={y} textAnchor="middle">{fmt(full ? shown : v)}</text>;
}

function Edge({ name, w, from, to, active, dir, delay }: {
  name: string; delay: number; w: number; from: [number, number]; to: [number, number]; active: boolean; dir?: "fwd" | "bwd";
}) {
  const sign = w < 0 ? "neg" : "pos";
  const [a, b] = dir === "bwd" ? [to, from] : [from, to];
  return (
    <g>
      <line
        className={`wg-edge wg-${sign}${active ? " wg-active" : ""}`}
        data-weight={name}
        x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]}
        strokeWidth={1 + 2 * Math.min(Math.abs(w), 3)}
        strokeDasharray={w < 0 ? "6 4" : undefined}
      >
        <title>{`${name} = ${fmt(w)}`}</title>
      </line>
      {active && dir && (
        <line className={`wg-pulse wg-pulse-${dir}`} data-anim="pulse" data-weight={name} style={{ animationDelay: `${delay}ms` }} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />
      )}
    </g>
  );
}

function Diagram({ step, phase }: { step: Step; phase: Phase }) {
  const t = useT();
  const W1 = phase.weights?.W1 ?? step.net.W1;
  const W2 = phase.weights?.W2 ?? step.net.W2;
  const on = (l: Phase["layer"]) => phase.layer === l || phase.layer === "all";
  const node = (layer: "x" | "h" | "o", i: number, label: string, v?: number) => (
    <g key={`${layer}${i}`} className={`wg-node${on(layer) ? " wg-active" : ""}`} data-anim="pulse">
      <circle cx={COL[layer]} cy={ROWS[layer][i]} r={18} />
      <text x={COL[layer]} y={ROWS[layer][i] + 4} textAnchor="middle">{label}</text>
      {v !== undefined && (
        <Num className="wg-val" v={v} x={COL[layer]} y={ROWS[layer][i] + 32} />
      )}
    </g>
  );
  return (
    <svg className="wg-diagram" viewBox="0 0 360 225" role="img" aria-label={t.wgDiagram.replace("{step}", phase.title)}>
      {W1.map((row, i) => row.map((w, j) => (
        <Edge key={`W1${i}${j}`} delay={(i * 3 + j) * 90} name={`W1[${i + 1},${j + 1}]`} w={w}
          from={[COL.x, ROWS.x[i]]} to={[COL.h, ROWS.h[j]]}
          active={phase.edges === "W1" || phase.layer === "all"} dir={phase.edges === "W1" ? phase.dir : undefined} />
      )))}
      {W2.map((row, j) => row.map((w, k) => (
        <Edge key={`W2${j}${k}`} delay={(j * 2 + k) * 90} name={`W2[${j + 1},${k + 1}]`} w={w}
          from={[COL.h, ROWS.h[j]]} to={[COL.o, ROWS.o[k]]}
          active={phase.edges === "W2" || phase.layer === "all"} dir={phase.edges === "W2" ? phase.dir : undefined} />
      )))}
      {step.net.x.map((v, i) => node("x", i, `x${i + 1}`, v))}
      {[0, 1, 2].map((j) => node("h", j, `h${j + 1}`, phase.hidden?.[j]))}
      {["B", "M"].map((l, k) => node("o", k, l, phase.out?.[k]))}
    </svg>
  );
}

type Field = { key: string; label: string; path: (string | number)[] };

const FIELDS: Field[] = [
  ...[0, 1].map((i) => ({ key: `x${i}`, label: `x${i + 1}`, path: ["net", "x", i] })),
  ...[0, 1].flatMap((i) => [0, 1, 2].map((j) => ({ key: `W1${i}${j}`, label: `W1[${i + 1},${j + 1}]`, path: ["net", "W1", i, j] }))),
  ...[0, 1, 2].map((j) => ({ key: `b1${j}`, label: `b1[${j + 1}]`, path: ["net", "b1", j] })),
  ...[0, 1, 2].flatMap((j) => [0, 1].map((k) => ({ key: `W2${j}${k}`, label: `W2[${j + 1},${k + 1}]`, path: ["net", "W2", j, k] }))),
  ...[0, 1].map((k) => ({ key: `b2${k}`, label: `b2[${k + 1}]`, path: ["net", "b2", k] })),
  { key: "lr", label: "learning rate", path: ["lr"] },
];

const getAt = (s: Step, path: Field["path"]): number => path.reduce((o: any, k) => o[k], s);
function setAt(s: Step, path: Field["path"], v: number): Step {
  const c = structuredClone(s);
  const parent = path.slice(0, -1).reduce((o: any, k) => o[k], c);
  parent[path[path.length - 1]] = v;
  return c;
}

// Mirrors the backend's validation so bad input never leaves the page; the backend still checks.
function check(key: string, text: string): string | null {
  const v = Number(text);
  if (text.trim() === "" || !Number.isFinite(v)) return "not a number";
  if (key === "lr") return v > 0 && v <= 10 ? null : "must be in (0, 10]";
  return Math.abs(v) <= 100 ? null : "must be between -100 and 100";
}

const nextNet = (s: Step, t: Trace): Step => ({ ...s, net: { x: s.net.x, ...t.update } });

function Tex({ tex }: { tex: string }) {
  return <div className="wg-tex" dangerouslySetInnerHTML={{ __html: katex.renderToString(tex, { throwOnError: false }) }} />;
}

const PHASE_TITLES = "Input|Hidden pre-activation|Hidden activation|Output pre-activation|Softmax|Loss|Output error|Output-layer gradients|Hidden error|Hidden-layer gradients|Weight update|Loss after the update".split("|");

export function Widget({ id }: { id: WidgetId }) {
  if (isExplorer(id)) return <Explorer id={id} />;
  return isServerWidget(id) ? <ServerWidget id={id} /> : <NetworkWidget id={id} />;
}

function NetworkWidget({ id }: { id: NetworkWidgetId }) {
  const [step, setStep] = useState<Step | null>(null);
  const [trace, setTrace] = useState<Trace | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [at, setIdx] = useState(0);
  const [runN, setRunN] = useState("10");
  const [losses, setLosses] = useState<number[] | null>(null);
  const [playing, setPlaying] = useState(false);
  const seq = useRef(0);
  const t = useT();
  const lang = useLang();
  const count = step && trace ? phases(id, step, trace).length : 0;

  const fetchTrace = (s: Step) => {
    const n = ++seq.current;
    runStep(s)
      .then((t) => { if (n === seq.current) { setTrace(t); setApiError(null); } })
      .catch((e: Error) => { if (n === seq.current) setApiError(e.message); });
  };

  useEffect(() => {
    getDefault().then((s) => { setStep(s); fetchTrace(s); }).catch((e: Error) => setApiError(e.message));
  }, []);

  // Autoplay: one phase a second, stops itself at the last; the cleanup clears it on pause and unmount.
  useEffect(() => {
    if (!playing) return;
    const h = setInterval(() => setIdx((k) => {
      if (k + 1 >= count - 1) setPlaying(false);
      return Math.min(k + 1, count - 1);
    }), 1000);
    return () => clearInterval(h);
  }, [playing, count]);

  if (!step || !trace) {
    return <section className="wg">{apiError ? <p role="alert" className="wg-err">✕ ERROR: {apiError}</p> : <p>{t.wgLoading}</p>}</section>;
  }

  const list = phases(id, step, trace);
  const i = Math.min(at, list.length - 1);
  const phase = list[i];
  const title = lang === "th" ? (t.wgPhases.split("|")[PHASE_TITLES.indexOf(phase.title)] ?? phase.title) : phase.title;
  const go = (d: number) => { setPlaying(false); setIdx(Math.max(0, Math.min(list.length - 1, i + d))); };

  const edit = (f: Field, text: string) => {
    setDrafts({ ...drafts, [f.key]: text });
    const err = check(f.key, text);
    setErrors({ ...errors, [f.key]: err ?? "" });
    if (err) return;
    const s = setAt(step, f.path, Number(text));
    setStep(s);
    setLosses(null);
    fetchTrace(s);
  };
  const setLabel = (label: Label) => {
    const s = { ...step, label };
    setStep(s);
    setLosses(null);
    fetchTrace(s);
  };

  const nErr = /^\d+$/.test(runN) && +runN >= 1 && +runN <= 50 ? null : "must be a whole number from 1 to 50";
  const run = async () => {
    if (nErr) return;
    const out: number[] = [];
    let s = step;
    try {
      for (let k = 0; k < +runN; k++) {
        const t = await runStep(s);
        out.push(t.forward.loss);
        s = nextNet(s, t);
      }
      setLosses(out);
      setApiError(null);
    } catch (e) {
      setApiError((e as Error).message);
    }
  };

  const onKey = (e: KeyboardEvent) => {
    if ((e.target as HTMLElement).closest("input, select, textarea")) return;
    if (e.key === "ArrowRight") { e.preventDefault(); go(1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); }
  };

  const maxLoss = losses ? Math.max(...losses) || 1 : 1;
  return (
    <section className="wg" data-widget={id} aria-label={`Widget ${id}`} onKeyDown={onKey}>
      <div className="wg-main">
        <Diagram step={step} phase={phase} />
        <div className="wg-eq">
          <p className="wg-step" aria-live="polite">{t.wgStep} {i + 1} / {list.length}: {title}</p>
          <Tex tex={phase.tex} />
          <div className="wg-nav">
            <button type="button" onClick={() => go(-1)} disabled={i === 0}>{t.wgBack}</button>
            <button type="button" onClick={() => go(1)} disabled={i === list.length - 1}>{t.wgNext}</button>
            <button type="button" aria-pressed={playing} onClick={() => { if (!playing && i === list.length - 1) setIdx(0); setPlaying(!playing); }}>
              {playing ? t.wgPause : t.wgPlay}
            </button>
          </div>
        </div>
      </div>
      {apiError && <p role="alert" className="wg-err">✕ ERROR: {apiError}</p>}
      <fieldset className="wg-fields">
        <legend>{t.wgValues}</legend>
        {FIELDS.map((f) => {
          const err = errors[f.key];
          return (
            <div key={f.key} className="wg-field">
              <label>
                <span>{f.key === "lr" ? t.wgLr : f.label}</span>
                <input
                  inputMode="decimal"
                  value={drafts[f.key] ?? String(getAt(step, f.path))}
                  aria-invalid={err ? true : undefined}
                  aria-describedby={err ? `${id}-${f.key}-err` : undefined}
                  onChange={(e) => edit(f, e.target.value)}
                />
              </label>
              {err && <span id={`${id}-${f.key}-err`} className="wg-err">✕ {err}</span>}
            </div>
          );
        })}
        <label>
          <span>{t.wgLabel}</span>
          <select value={step.label} onChange={(e) => setLabel(e.target.value as Label)}>
            <option value="B">{t.wgBenign}</option>
            <option value="M">{t.wgMalignant}</option>
          </select>
        </label>
      </fieldset>
      {id === "weight-update" && (
        <div className="wg-run">
          <label>
            <span>{t.wgSteps}</span>
            <input inputMode="numeric" value={runN} aria-invalid={nErr ? true : undefined} onChange={(e) => setRunN(e.target.value)} />
          </label>
          <button type="button" onClick={run} disabled={!!nErr}>{t.wgRun.replace("{n}", nErr ? "N" : runN)}</button>
          {nErr && <span className="wg-err">✕ {nErr}</span>}
          {losses && (
            <>
              <svg className="wg-spark" viewBox="0 0 200 60" role="img" aria-label={t.wgLossPerStep}>
                <polyline points={losses.map((l, k) => `${(k / Math.max(losses.length - 1, 1)) * 200},${60 - (l / maxLoss) * 56}`).join(" ")} />
              </svg>
              <ol className="wg-losses" aria-label={t.wgLossPerStep}>
                {losses.map((l, k) => <li key={k}>{fmt(l)}</li>)}
              </ol>
            </>
          )}
        </div>
      )}
    </section>
  );
}
