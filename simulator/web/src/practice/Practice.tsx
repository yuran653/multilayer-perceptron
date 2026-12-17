import { useState, type FormEvent } from "react";
import { answer, selfGrade, type AnswerReply, type FreeText, type LlmGrade, type Result } from "../api/quiz";
import type { Language } from "../api/me";
import type { QuizItem } from "../api/topic";
import { useT } from "../i18n";
import { MathText } from "../lesson/Lesson";
import { StatusLamp } from "../shell/StatusLamp";

export const LAMP = { correct: "correct", partial: "warning", wrong: "wrong" } as const;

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

function Item({ item, n, lang, onResult }: { item: QuizItem; n: number; lang: Language; onResult: (id: string, r: Result) => void }) {
  const tr = useT();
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
      const r = await answer(item.id, draft, lang);
      setReply(r);
      if ("correct" in r) onResult(item.id, r.correct ? "correct" : "wrong");
      else if (r.grade && "points" in r.grade) {
        setPoints(r.grade.points);
        onResult(item.id, r.grade.result); // the server scheduled the LLM's result until the user confirms
      } else setPoints(r.rubric.map(() => false));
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
            <span>{tr.number}</span>
            <input inputMode="decimal" value={draft} readOnly={done} onChange={(e) => setDraft(e.target.value)} />
          </label>
        ) : (
          <label className="field">
            <span>{tr.yourAnswer} ({draft.length} / 4000)</span>
            <textarea rows={4} maxLength={4000} value={draft} readOnly={done} onChange={(e) => setDraft(e.target.value)} />
          </label>
        )}
        {!done && <button type="submit" disabled={busy || !draft.trim()}>{tr.submit}</button>}
      </form>
      {error && <p role="alert" className="err">✕ ERROR: {error}</p>}
      {reply && "correct" in reply && (
        <div className="feedback" aria-live="polite">
          <Outcome result={reply.correct ? "correct" : "wrong"} score={reply.correct ? 1 : 0} />
          <p>{tr.expected}: <MathText text={reply.expected} /></p>
          <p><MathText text={reply.explanation} /></p>
        </div>
      )}
      {reply && !("correct" in reply) && (
        <form className="feedback" onSubmit={grade(reply)}>
          <p className="label">{tr.reference}</p>
          <p><MathText text={reply.reference} /></p>
          {reply.explanation && <p><MathText text={reply.explanation} /></p>}
          {reply.grade && "fallback" in reply.grade && (
            <p className="llm-note"><StatusLamp status="warning" /> LLM grading unavailable: {reply.grade.fallback}. Grade yourself.</p>
          )}
          {llm(reply) && (
            <div className="llm-note">
              <p>LLM grade: <StatusLamp status={LAMP[llm(reply)!.result]} /></p>
              {llm(reply)!.feedback && <p className="llm-feedback">{llm(reply)!.feedback}</p>}
            </div>
          )}
          <fieldset disabled={self !== null}>
            <legend>{llm(reply) ? tr.llmPoints : tr.tickPoints}</legend>
            {reply.rubric.map((pt, k) => (
              <label key={k} className="check">
                <input
                  type="checkbox"
                  checked={points[k] ?? false}
                  onChange={(e) => setPoints(points.map((v, j) => (j === k ? e.target.checked : v)))}
                />{" "}
                {llm(reply) && (
                  <span className="point-mark">
                    {points[k] ? "✓ MET" : "✕ MISSED"}
                    {points[k] !== llm(reply)!.points[k] && " (changed by you)"}{" "}
                  </span>
                )}
                <MathText text={pt} />
              </label>
            ))}
          </fieldset>
          {self === null ? (
            <button type="submit" disabled={busy}>{llm(reply) ? tr.confirmGrade : tr.submitSelfGrade}</button>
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

const llm = (r: FreeText): LlmGrade | null => (r.grade && "points" in r.grade ? r.grade : null);

// One-time notice (R-sim-practice-05.c): until acknowledged, free-text answers are self-graded only.
export function Notice({ onAck }: { onAck: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  return (
    <section className="llm-notice" aria-label="Third-party grading notice">
      <p>
        <StatusLamp status="warning" /> Free-text answers are graded by an LLM: your answer text, the question, its reference answer
        and rubric are sent to OpenRouter and the provider serving the model. No name, email or account data is sent. Until you
        accept, you grade free-text answers yourself.
      </p>
      <button type="button" disabled={busy} onClick={() => { setBusy(true); void onAck().finally(() => setBusy(false)); }}>
        I understand, grade with the LLM
      </button>
    </section>
  );
}

// lang is the language the items were served in; answers are graded and explained in it.
export function Practice({ items, onResult, notice, lang = "en" }: {
  items: QuizItem[];
  onResult: (id: string, r: Result) => void;
  notice?: { onAck: () => Promise<void> }; // set while the user has not acknowledged the third-party notice
  lang?: Language;
}) {
  const tr = useT();
  if (!items.length) return <p>{tr.noPractice}</p>;
  return (
    <>
      {notice && items.some((it) => it.kind === "free-text") && <Notice onAck={notice.onAck} />}
      <ol className="quiz">
        {items.map((it, k) => <Item key={it.id} item={it} n={k + 1} lang={lang} onResult={onResult} />)}
      </ol>
    </>
  );
}
