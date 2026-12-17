import { useEffect, useState, type FormEvent } from "react";
import { answerMock, gradeMock, startMock, type MockReview, type MockView } from "../api/mock";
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
  const submit = (e: FormEvent) => { e.preventDefault(); onSubmit(points); };
  return (
    <form onSubmit={submit}>
      <fieldset>
        <legend>{llm ? "LLM grade per point: flip any point you disagree with, then confirm" : "Tick each point your answer covers"}</legend>
        {rubric.map((pt, k) => (
          <label key={k} className="check">
            <input type="checkbox" checked={points[k] ?? false} onChange={(e) => setPoints(points.map((v, j) => (j === k ? e.target.checked : v)))} />{" "}
            {llm && <span className="point-mark">{points[k] ? "✓ MET" : "✕ MISSED"}{points[k] !== llm[k] && " (changed by you)"} </span>}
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
export function MockDefense({ notice }: { notice?: { onAck: () => Promise<void> } }) {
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
      <h1 id="mock-h" className="label">Mock defense <span className="serial">// {view ? `${Math.min(view.current + 1, view.questions.length)} / ${view.questions.length}` : "STANDBY"}</span></h1>
      <p className="llm-notice" role="note">
        <StatusLamp status="warning" /> Unverified: these questions are estimates, not checked against the official 42 evaluation scale.
      </p>
      {notice && <Notice onAck={notice.onAck} />}
      <p><a href="#/">◂ Back to the route</a></p>
      <label className="check"><input type="checkbox" checked={timer} onChange={(e) => setTimer(e.target.checked)} /> Show a timer</label>
      {error && <p role="alert" className="err">✕ ERROR: {error}</p>}
      {!view ? (
        <>
          <p>A corrector-style run over the stored mock-defense questions of every topic, in route order. Answer each in your own
            words; an answer that misses a rubric point gets one follow-up, then the model answer.</p>
          <button type="button" disabled={busy} onClick={() => run(startMock)}>Start mock defense</button>
        </>
      ) : (
        <div className="mock-grid">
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
                <p className="label">Model answer // {prev.id}</p>
                <p><MathText text={prev.model_answer ?? ""} /></p>
                {prev.result && <p>Result: <StatusLamp status={LAMP[prev.result]} /></p>}
                {last?.feedback && <p className="llm-feedback">{last.feedback}</p>}
                {last && (view.step === "answer" || view.step === "finished") && (
                  <Points key={`${prev.id}-${String(last.initial)}`} rubric={last.rubric} initial={last.initial} llm={last.llm}
                    busy={busy} label="Update grade" onSubmit={grade} />
                )}
              </div>
            )}
            {view.step === "finished" && <p role="status"><StatusLamp status="done" /> Mock defense complete.</p>}
            {q && (
              <div className="quiz-item">
                <p className="prompt"><span className="serial">{q.id}</span> <MathText text={q.prompt} /></p>
                {timer && <Stopwatch key={`${view.current}-${view.step}`} />}
                {r && view.step === "followup" && (
                  <>
                    {r.feedback && <p className="llm-feedback">{r.feedback}</p>}
                    <Points key={`${r.id}-${String(r.points)}`} rubric={r.rubric} initial={r.points ?? []} llm={r.llm_points} busy={busy} label="Confirm grade" onSubmit={grade} />
                    <p className="prompt"><span className="serial">FOLLOW-UP</span> <MathText text={r.followup!.prompt} /></p>
                  </>
                )}
                {(view.step === "answer" || view.step === "followup") && (
                  <form onSubmit={submit}>
                    <label className="field">
                      <span>Your answer ({draft.length} / 4000)</span>
                      <textarea rows={6} maxLength={4000} value={draft} onChange={(e) => setDraft(e.target.value)} />
                    </label>
                    <button type="submit" disabled={busy || !draft.trim()}>Submit answer</button>
                  </form>
                )}
                {r && view.step === "grade" && (
                  <div className="feedback">
                    <p className="llm-note">
                      <StatusLamp status="warning" /> {view.fallback ? `LLM grading unavailable: ${view.fallback}.` : "No LLM grade."} Grade yourself against the model answer.
                    </p>
                    <p className="label">Model answer</p>
                    <p><MathText text={r.model_answer ?? ""} /></p>
                    <Points key={`${r.id}-${r.points ? "f" : "a"}`} busy={busy} label="Submit self-grade" onSubmit={grade} llm={null}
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
