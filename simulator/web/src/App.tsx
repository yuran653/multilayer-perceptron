import { useEffect, useRef, useState, type MouseEvent } from "react";
import type { Result } from "./api/quiz";
import { getRoute, type RouteTopic } from "./api/route";
import { getTopic, type Topic } from "./api/topic";
import { Lesson } from "./lesson/Lesson";
import { Practice } from "./practice/Practice";
import { Boot, GridDrift, Readout, useClock } from "./shell/fx";
import { useMotion, type Motion } from "./shell/motion";
import { StatusLamp } from "./shell/StatusLamp";
import { Widget } from "./widgets/Widget";
import "./shell/shell.css";

// M1 has no server persistence: last result per quiz item, per topic, kept in localStorage when allowed.
type Progress = Record<string, Record<string, Result>>;
const PROGRESS_KEY = "progress";
function loadProgress(): Progress {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(PROGRESS_KEY) ?? "{}");
    return v && typeof v === "object" ? (v as Progress) : {};
  } catch {
    return {};
  }
}
function saveProgress(p: Progress) {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(p));
  } catch {
    // storage blocked: progress lasts for this page only
  }
}
const correctIn = (items: Record<string, Result> = {}) => Object.values(items).filter((r) => r === "correct").length;

type Link = "wait" | "up" | "down";
const LINK = { wait: "◌ LINK …", up: "● LINK UP", down: "✕ LINK DOWN" };
const hashId = () => decodeURIComponent(location.hash.replace(/^#\/?/, ""));

function Header({ link, correct }: { link: Link; correct: number }) {
  const clock = useClock();
  const { motion, setMotion } = useMotion();
  return (
    <header className="status-bar">
      <span className="sys">MLP-SIM <span className="serial">// BRIDGE-01</span></span>
      <span className="stat"><span className="label">Time</span> <time>{clock}</time></span>
      <span className="stat"><span className="label">Profile</span> ◉ LOCAL</span>
      <span className="stat" data-link={link}><span className="label">Link</span> {LINK[link]}</span>
      <span className="stat"><span className="label">Correct</span> <Readout value={correct} /></span>
      <span className="controls">
        <span role="group" aria-label="Language" className="lang">
          <button type="button" aria-pressed="true">EN</button>
          <button type="button" aria-pressed="false" disabled title="Thai arrives in a later release">TH · SOON</button>
        </span>
        <label>
          <span className="label">Motion</span>{" "}
          <select value={motion} onChange={(e) => setMotion(e.target.value as Motion)}>
            <option value="full">full</option>
            <option value="reduced">reduced</option>
            <option value="off">off</option>
          </select>
        </label>
      </span>
    </header>
  );
}

function Sidebar({ route, current, progress }: { route: RouteTopic[]; current: string; progress: Progress }) {
  return (
    <nav className="sidebar panel" data-anim="ticks" aria-label="Study route">
      <h2 className="label">Route <span className="serial">// {route.length} TOPICS</span></h2>
      <ol>
        {route.map((t) => {
          const body = (
            <>
              <span className="serial">{t.id === current ? "▸ " : ""}{t.id}</span> <span className="title">{t.title}</span>
              <span className="meta">
                {t.minutes} min · ✓ {correctIn(progress[t.id])}
                {t.state === "locked" && <> · <StatusLamp status="locked" /> needs {t.prereqs.join(", ")}</>}
              </span>
            </>
          );
          return (
            <li key={t.id}>
              {t.state === "locked" ? (
                <span className="route-link" aria-disabled="true">{body}</span>
              ) : (
                <a className="route-link" href={`#/${t.id}`} aria-current={t.id === current ? "page" : undefined}>{body}</a>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function TopicView({ topic, onResult, onShowWidget }: {
  topic: Topic; onResult: (topicId: string, itemId: string, r: Result) => void; onShowWidget: () => void;
}) {
  const [tab, setTab] = useState<"lesson" | "practice">("lesson");
  const tabBtn = (id: typeof tab, label: string) => (
    <button type="button" role="tab" id={`tab-${id}`} aria-selected={tab === id} aria-controls="tabpanel" onClick={() => setTab(id)}>
      {label}
    </button>
  );
  return (
    <>
      <h1 className="label">{topic.title} <span className="serial">// {topic.id}</span></h1>
      <div role="tablist" aria-label="Topic view" className="tabs">
        {tabBtn("lesson", "Lesson")}
        {tabBtn("practice", `Practice (${topic.quiz.length})`)}
      </div>
      <div role="tabpanel" id="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === "lesson" ? (
          <Lesson blocks={topic.lesson} panelWidget={topic.widget} onShowWidget={onShowWidget} />
        ) : (
          <Practice items={topic.quiz} onResult={(id, r) => onResult(topic.id, id, r)} />
        )}
      </div>
    </>
  );
}

export function App() {
  const [route, setRoute] = useState<RouteTopic[]>([]);
  const [hash, setHash] = useState(hashId);
  const [topic, setTopic] = useState<Topic | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [link, setLink] = useState<Link>("wait");
  const [progress, setProgress] = useState(loadProgress);
  const [events, setEvents] = useState<{ id: number; text: string }[]>([]);
  const eventId = useRef(0);
  const [panelOpen, setPanelOpen] = useState(false);
  const panel = useRef<HTMLElement>(null);
  const main = useRef<HTMLElement>(null);
  const { motion } = useMotion();

  const log = (msg: string) =>
    setEvents((ev) => [{ id: ++eventId.current, text: `${new Date().toLocaleTimeString("en-GB")} ${msg}` }, ...ev].slice(0, 12));

  const current = route.find((t) => t.id === hash && t.state !== "locked")?.id ?? route.find((t) => t.state !== "locked")?.id ?? "";

  useEffect(() => {
    const onHash = () => setHash(hashId());
    window.addEventListener("hashchange", onHash);
    getRoute()
      .then((r) => { setRoute(r.topics); setLink("up"); log(`ROUTE LOADED: ${r.topics.length} TOPICS`); })
      .catch((e: Error) => { setLink("down"); setError(e.message); log("✕ ROUTE FAILED"); });
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    if (!current) return;
    let live = true;
    setTopic(null);
    getTopic(current)
      .then((t) => { if (live) { setTopic(t); setError(null); setLink("up"); log(`OPEN ${t.id}`); } })
      .catch((e: Error) => { if (live) { setError(e.message); setLink("down"); log(`✕ OPEN ${current} FAILED`); } });
    return () => { live = false; };
  }, [current]);

  useEffect(() => { log(`MOTION ${motion.toUpperCase()}`); }, [motion]);

  const onResult = (topicId: string, itemId: string, r: Result) => {
    setProgress((p) => {
      const next = { ...p, [topicId]: { ...p[topicId], [itemId]: r } };
      saveProgress(next);
      return next;
    });
    log(`${itemId} ${{ correct: "✓ CORRECT", partial: "! PARTIAL", wrong: "✕ WRONG" }[r]}`);
  };

  const showWidget = () => {
    setPanelOpen(true);
    setTimeout(() => panel.current?.focus());
  };
  const skip = (e: MouseEvent) => {
    e.preventDefault(); // the hash holds the topic id, so the skip link moves focus instead of navigating
    main.current?.focus();
  };
  const totalCorrect = Object.values(progress).reduce((n, items) => n + correctIn(items), 0);

  return (
    <div className="shell">
      <a className="skip" href="#main" onClick={skip}>Skip to lesson</a>
      <GridDrift />
      <Boot />
      <div className="elbow" aria-hidden="true" />
      <Header link={link} correct={totalCorrect} />
      <Sidebar route={route} current={current} progress={progress} />
      <main id="main" ref={main} tabIndex={-1} className="main panel" data-anim="ticks">
        <button type="button" className="panel-toggle" aria-expanded={panelOpen} aria-controls="widget-panel" onClick={() => setPanelOpen(!panelOpen)}>
          {panelOpen ? "Hide widget panel" : "Show widget panel"}
        </button>
        {error && <p role="alert" className="err">✕ ERROR: {error}</p>}
        {topic ? (
          <TopicView key={topic.id} topic={topic} onResult={onResult} onShowWidget={showWidget} />
        ) : (
          !error && <p>Loading…</p>
        )}
      </main>
      <aside id="widget-panel" ref={panel} tabIndex={-1} className="widget-panel panel" data-anim="ticks" data-open={panelOpen} aria-label="Widget panel">
        <h2 className="label">Widget <span className="serial">// {topic?.widget ?? "NONE"}</span></h2>
        {topic?.widget ? <Widget key={topic.widget} id={topic.widget} /> : <p>No live widget for this topic.</p>}
      </aside>
      <footer className="ticker">
        <span className="label">Events</span>
        <div className="ticker-window" role="log" aria-label="Recent events" tabIndex={0}>
          <ul className="ticker-track">{events.map((ev) => <li key={ev.id}>{ev.text}</li>)}</ul>
        </div>
      </footer>
    </div>
  );
}
