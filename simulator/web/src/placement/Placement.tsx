import { useState, type FormEvent } from "react";
import { takePlacement, type PlacementItem } from "../api/placement";
import { MathText } from "../lesson/Lesson";

// Placement quiz (R-sim-route-05.a): two auto-graded items per math topic; both right places the topic out.
// Offered once: submitting or skipping stores the result on the server.
export function Placement({ items, onDone }: { items: PlacementItem[]; onDone: (placedOut: string[]) => void }) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const topics = [...new Set(items.map((it) => it.topic))];
  const set = (id: string, v: string) => setAnswers((a) => ({ ...a, [id]: v }));

  const send = (a: Record<string, string>) => {
    setBusy(true);
    setError(null);
    takePlacement(a).then((r) => onDone(r.placed_out), (e: Error) => { setError(e.message); setBusy(false); });
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    send(Object.fromEntries(Object.entries(answers).filter(([, v]) => v.trim() !== "")));
  };

  return (
    <section aria-labelledby="placement-h">
      <h1 id="placement-h" className="label">Placement <span className="serial">// {topics.join(" ")}</span></h1>
      <p>Already know the math? Answer two questions per topic: both right places that topic out, and it counts as done.
        This is offered once; skip it to learn every topic.</p>
      <form onSubmit={submit}>
        <ol className="quiz">
          {items.map((it) => (
            <li key={it.id} className="quiz-item">
              <p id={`pl-${it.id}`} className="prompt"><span className="serial">{it.topic}</span> <MathText text={it.prompt} /></p>
              {it.kind === "mcq" ? (
                <fieldset className="choices" aria-labelledby={`pl-${it.id}`}>
                  {(it.choices ?? []).map((c) => (
                    <label key={c}>
                      <input type="radio" name={`pl-${it.id}`} value={c} checked={answers[it.id] === c} onChange={() => set(it.id, c)} /> <MathText text={c} />
                    </label>
                  ))}
                </fieldset>
              ) : (
                <label className="field">
                  <span>Number</span>
                  <input inputMode="decimal" aria-describedby={`pl-${it.id}`} value={answers[it.id] ?? ""} onChange={(e) => set(it.id, e.target.value)} />
                </label>
              )}
            </li>
          ))}
        </ol>
        <button type="submit" disabled={busy}>Submit placement</button>{" "}
        <button type="button" disabled={busy} onClick={() => send({})}>Skip placement</button>
      </form>
      {error && <p role="alert" className="err">✕ ERROR: {error}</p>}
    </section>
  );
}
