import { useEffect, useState, type FormEvent } from "react";
import { answerMock, gradeMock, startMock, type MockReview, type MockView } from "../api/mock";
import { useLang, useT } from "../i18n";
import { MathText } from "../lesson/Lesson";
import { LAMP, Notice } from "../practice/Practice";
import { StatusLamp } from "../shell/StatusLamp";

// Optional stopwatch for the current step; remounted (reset) by its key.
function Stopwatch() {
  const [s, setS] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setS((v) => v + 1), 1000);
    return () => clearInterval(id);
  }, []);
  return <span role="timer" aria-label="Time on this step" className="serial">{String(Math.floor(s / 60)).padStart(2, "0")}:{String(s % 60).padStart(2, "0")}</span>;
}

// One tick per rubric point; submits the user's points (a self-grade, or an override of the LLM's).
function Points({ rubric, initial, llm, label, busy, onSubmit }: {
  rubric: string[]; initial: boolean[]; llm: boolean[] | null; label: string; busy: boolean; onSubmit: (p: boolean[]) => void;
}) {
  const [points, setPoints] = useState(initial);
  const tr = useT();
  const submit = (e: FormEvent) => { e.preventDefault(); onSubmit(points); };
  return (
    <form onSubmit={submit}>
      <fieldset>
        <legend>{llm ? tr.llmPoints : tr.tickPoints}</legend>
        {rubric.map((pt, k) => (
          <label key={k} className="check">
            <input type="checkbox" checked={points[k] ?? false} onChange={(e) => setPoints(points.map((v, j) => (j === k ? e.target.checked : v)))} />{" "}
            {llm && <span className="point-mark">{points[k] ? tr.met : tr.missed}{points[k] !== llm[k] && ` ${tr.changedByYou}`} </span>}
            <MathText text={pt} />
          </label>
        ))}
      </fieldset>
      <button type="submit" disabled={busy}>{label}</button>
    </form>
  );
}

// The latest graded answer of a question: its follow-up once graded, else the answer itself.
const latest = (r: MockReview) =>
  r.followup?.points
    ? { rubric: [r.rubric[r.followup.rubric_index]], initial: r.followup.points, llm: r.followup.llm_points, feedback: r.followup.feedback }
    : { rubric: r.rubric, initial: r.points ?? r.rubric.map(() => false), llm: r.llm_points, feedback: r.feedback };

// Mock defense (R-sim-practice-07): stored questions only, at most one follow-up from the rubric,
// then the model answer. Mock answers do not change the review schedule or topic progress.
// A session starts in the picked language and keeps it (the server stores it).
export function MockDefense({ notice }: { notice?: { onAck: () => Promise<void> } }) {
  const lang = useLang();
  const tr = useT();
  const [view, setView] = useState<MockView | null>(null);
  const [draft, setDraft] = useState("");
  const [timer, setTimer] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = (f: () => Promise<MockView>) => {
    setBusy(true);
    setError(null);
    f().then((v) => { setView(v); setDraft(""); }, (e: Error) => setError(e.message)).finally(() => setBusy(false));
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (view && draft.trim()) run(() => answerMock(view.session, draft));
  };
  const grade = (p: boolean[]) => { if (view) run(() => gradeMock(view.session, p)); };

  const q = view && view.step !== "finished" ? view.questions[view.current] : null;
  const r = view?.review;
  const prev = view?.previous;
  const last = prev && latest(prev);
  return (
    <section aria-labelledby="mock-h" className="mock">
      <h1 id="mock-h" className="label">{tr.mockDefense} <span className="serial">// {view ? `${Math.min(view.current + 1, view.questions.length)} / ${view.questions.length}` : tr.standby}</span></h1>
      <p className="llm-notice" role="note">
        <StatusLamp status="warning" /> {tr.unverified}
      </p>
      {notice && <Notice onAck={notice.onAck} />}
      <p><a href="#/">{tr.back}</a></p>
      <label className="check"><input type="checkbox" checked={timer} onChange={(e) => setTimer(e.target.checked)} /> {tr.showTimer}</label>
      {error && <p role="alert" className="err">{tr.errorLabel} {error}</p>}
      {!view ? (
        <>
          <p>{tr.mockIntro}</p>
          <button type="button" disabled={busy} onClick={() => run(() => startMock(lang))}>{tr.startMock}</button>
        </>
      ) : (
        <div className="mock-grid" lang={view.lang}>
          <ol className="mock-list" aria-label="Questions">
            {view.questions.map((mq, k) => (
              <li key={mq.id} aria-current={k === view.current ? "step" : undefined}>
                <span className="serial">{k === view.current ? "▸ " : ""}{mq.topic}</span> <MathText text={mq.prompt} />
                {view.results[k] && <> <StatusLamp status={LAMP[view.results[k] as keyof typeof LAMP]} /></>}
              </li>
            ))}
          </ol>
          <div>
            {prev && (
              <div className="feedback" aria-label="Previous question">
                <p className="label">{tr.modelAnswer} // {prev.id}</p>
                <p><MathText text={prev.model_answer ?? ""} /></p>
                {prev.result && <p>{tr.result} <StatusLamp status={LAMP[prev.result]} /></p>}
                {last?.feedback && <p className="llm-feedback">{last.feedback}</p>}
                {last && (view.step === "answer" || view.step === "finished") && (
                  <Points key={`${prev.id}-${String(last.initial)}`} rubric={last.rubric} initial={last.initial} llm={last.llm}
                    busy={busy} label={tr.updateGrade} onSubmit={grade} />
                )}
              </div>
            )}
            {view.step === "finished" && <p role="status"><StatusLamp status="done" /> {tr.mockComplete}</p>}
            {q && (
              <div className="quiz-item">
                <p className="prompt"><span className="serial">{q.id}</span> <MathText text={q.prompt} /></p>
                {timer && <Stopwatch key={`${view.current}-${view.step}`} />}
                {r && view.step === "followup" && (
                  <>
                    {r.feedback && <p className="llm-feedback">{r.feedback}</p>}
                    <Points key={`${r.id}-${String(r.points)}`} rubric={r.rubric} initial={r.points ?? []} llm={r.llm_points} busy={busy} label={tr.confirmGrade} onSubmit={grade} />
                    <p className="prompt"><span className="serial">{tr.followUp}</span> <MathText text={r.followup!.prompt} /></p>
                  </>
                )}
                {(view.step === "answer" || view.step === "followup") && (
                  <form onSubmit={submit}>
                    <label className="field">
                      <span>{tr.yourAnswer} ({draft.length} / 4000)</span>
                      <textarea rows={6} maxLength={4000} value={draft} onChange={(e) => setDraft(e.target.value)} />
                    </label>
                    <button type="submit" disabled={busy || !draft.trim()}>{tr.submitAnswer}</button>
                  </form>
                )}
                {r && view.step === "grade" && (
                  <div className="feedback">
                    <p className="llm-note">
                      <StatusLamp status="warning" /> {view.fallback ? tr.llmUnavailable.replace("{reason}", view.fallback) : tr.noLlmGrade} {tr.gradeYourself}
                    </p>
                    <p className="label">{tr.modelAnswer}</p>
                    <p><MathText text={r.model_answer ?? ""} /></p>
                    <Points key={`${r.id}-${r.points ? "f" : "a"}`} busy={busy} label={tr.submitSelfGrade} onSubmit={grade} llm={null}
                      rubric={r.points ? [r.rubric[r.followup!.rubric_index]] : r.rubric} initial={(r.points ? [false] : r.rubric.map(() => false))} />
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
