import { useState, type FormEvent } from "react";
import { answer, selfGrade, type AnswerReply, type FreeText, type Result } from "../api/quiz";
import type { QuizItem } from "../api/topic";
import { MathText } from "../lesson/Lesson";
import { StatusLamp } from "../shell/StatusLamp";

const LAMP = { correct: "correct", partial: "warning", wrong: "wrong" } as const;

// Glyph + word lamp, a meter that sweeps to the score, and a ring pulse (correct) or orange flicker (wrong).
function Outcome({ result, score }: { result: Result; score: number }) {
  return (
    <div className="outcome" data-anim="meter" data-result={result}>
      <StatusLamp status={LAMP[result]} />
      <div className="meter" role="meter" aria-label="score" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(score * 100)}>
        <span className="meter-fill" style={{ width: `${score * 100}%` }} />
      </div>
    </div>
  );
}

function Item({ item, n, onResult }: { item: QuizItem; n: number; onResult: (id: string, r: Result) => void }) {
  const [draft, setDraft] = useState("");
  const [reply, setReply] = useState<AnswerReply | null>(null);
  const [points, setPoints] = useState<boolean[]>([]);
  const [self, setSelf] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = `q-${item.id}`;

  const run = async (f: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await f();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || reply) return;
    void run(async () => {
      const r = await answer(item.id, draft);
      setReply(r);
      if ("correct" in r) onResult(item.id, r.correct ? "correct" : "wrong");
      else setPoints(r.rubric.map(() => false));
    });
  };

  const grade = (r: FreeText) => (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const { result } = await selfGrade(item.id, r.attempt_id, points);
      setSelf(result);
      onResult(item.id, result);
    });
  };

  const done = reply !== null;
  return (
    <li className="quiz-item">
      <form onSubmit={submit} aria-labelledby={`${name}-p`}>
        <p id={`${name}-p`} className="prompt">
          <span className="serial">Q{String(n).padStart(2, "0")}</span> <MathText text={item.prompt} />
        </p>
        {item.kind === "mcq" ? (
          <fieldset className="choices" disabled={done}>
            <legend className="sr-only">Choices</legend>
            {(item.choices ?? []).map((c) => (
              <label key={c}>
                <input type="radio" name={name} value={c} checked={draft === c} onChange={() => setDraft(c)} /> <MathText text={c} />
              </label>
            ))}
          </fieldset>
        ) : item.kind === "numeric" ? (
          <label className="field">
            <span>Number</span>
            <input inputMode="decimal" value={draft} readOnly={done} onChange={(e) => setDraft(e.target.value)} />
          </label>
        ) : (
          <label className="field">
            <span>Your answer ({draft.length} / 4000)</span>
            <textarea rows={4} maxLength={4000} value={draft} readOnly={done} onChange={(e) => setDraft(e.target.value)} />
          </label>
        )}
        {!done && <button type="submit" disabled={busy || !draft.trim()}>Submit</button>}
      </form>
      {error && <p role="alert" className="err">✕ ERROR: {error}</p>}
      {reply && "correct" in reply && (
        <div className="feedback" aria-live="polite">
          <Outcome result={reply.correct ? "correct" : "wrong"} score={reply.correct ? 1 : 0} />
          <p>Expected: <MathText text={reply.expected} /></p>
          <p><MathText text={reply.explanation} /></p>
        </div>
      )}
      {reply && !("correct" in reply) && (
        <form className="feedback" onSubmit={grade(reply)}>
          <p className="label">Reference answer</p>
          <p><MathText text={reply.reference} /></p>
          {reply.explanation && <p><MathText text={reply.explanation} /></p>}
          <fieldset disabled={self !== null}>
            <legend>Tick each point your answer covers</legend>
            {reply.rubric.map((pt, k) => (
              <label key={k} className="check">
                <input
                  type="checkbox"
                  checked={points[k] ?? false}
                  onChange={(e) => setPoints(points.map((v, j) => (j === k ? e.target.checked : v)))}
                />{" "}
                <MathText text={pt} />
              </label>
            ))}
          </fieldset>
          {self === null ? (
            <button type="submit" disabled={busy}>Submit self-grade</button>
          ) : (
            <div aria-live="polite">
              <Outcome result={self} score={points.filter(Boolean).length / points.length} />
            </div>
          )}
        </form>
      )}
    </li>
  );
}

export function Practice({ items, onResult }: { items: QuizItem[]; onResult: (id: string, r: Result) => void }) {
  if (!items.length) return <p>No practice items for this topic.</p>;
  return (
    <ol className="quiz">
      {items.map((it, k) => <Item key={it.id} item={it} n={k + 1} onResult={onResult} />)}
    </ol>
  );
}
