import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { Admin } from "./admin/Admin";
import { getMe, logout, savePreferences, type Language, type Me, type Pace } from "./api/me";
import { getPlacement, type PlacementItem } from "./api/placement";
import { ackLlmNotice, type Result } from "./api/quiz";
import { getRoute, type RouteTopic } from "./api/route";
import { getTopic, type Topic } from "./api/topic";
import { ApiError, onSignInRequired } from "./api/widgets";
import { Lesson } from "./lesson/Lesson";
import { Placement } from "./placement/Placement";
import { Practice } from "./practice/Practice";
import { Boot, GridDrift, Readout, useClock } from "./shell/fx";
import { useMotion, type Motion } from "./shell/motion";
import { StatusLamp } from "./shell/StatusLamp";
import { Widget } from "./widgets/Widget";
import "./shell/shell.css";

// Progress lives on the server per user (GET /api/route states); nothing about it is kept in the browser.
type Link = "wait" | "up" | "down";
type Prefs = { language?: Language; pace?: Pace };
const LINK = { wait: "◌ LINK …", up: "● LINK UP", down: "✕ LINK DOWN" };
const hashId = () => decodeURIComponent(location.hash.replace(/^#\/?/, ""));
const isDone = (t: RouteTopic) => t.state === "done" || t.state === "placed_out";

// Google mode without a session: every /api call answers 401 with the sign-in path.
function SignIn({ login }: { login: string }) {
  const code = new URLSearchParams(location.search).get("signin_error");
  const msg =
    code === "not_allowed" ? "⊘ NOT ALLOWED: this Google account is not on the whitelist. Ask the admin to add it."
    : code === "failed" ? "✕ SIGN-IN FAILED: Google sign-in did not complete. Try again."
    : null;
  return (
    <div className="signin-screen">
      <GridDrift />
      <main className="signin panel" data-anim="ticks">
        <h1 className="label">MLP-SIM <span className="serial">// BRIDGE-01</span></h1>
        <p><span className="label">Profile</span> ○ SIGNED OUT</p>
        {msg && <p role="alert" className="err">{msg}</p>}
        <a className="button" href={login}>Sign in with Google</a>
      </main>
    </div>
  );
}

function Header({ link, done, total, me, onPrefs, onLogout }: {
  link: Link; done: number; total: number; me: Me | null; onPrefs: (p: Prefs) => void; onLogout: () => void;
}) {
  const clock = useClock();
  const { motion, setMotion } = useMotion();
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const profile = !me ? "◌ …" : me.mode === "local" ? "◉ LOCAL" : `◉ ${me.email ?? ""}`;
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "Escape" || !open) return;
    setOpen(false);
    toggle.current?.focus();
  };
  return (
    <header className="status-bar">
      <span className="sys">MLP-SIM <span className="serial">// BRIDGE-01</span></span>
      <span className="stat"><span className="label">Time</span> <time>{clock}</time></span>
      <span className="stat" data-link={link}><span className="label">Link</span> {LINK[link]}</span>
      <span className="stat"><span className="label">Done</span> <Readout value={done} /> / {total}</span>
      <span className="controls" onKeyDown={onKey}>
        <span className="label">Profile</span>
        <button type="button" ref={toggle} className="profile" aria-expanded={open} aria-controls="user-menu" onClick={() => setOpen(!open)}>
          {profile} <span aria-hidden="true">▾</span>
        </button>
        <div id="user-menu" className="user-menu panel" hidden={!open}>
          <span role="group" aria-label="Language" className="lang">
            <button type="button" aria-pressed={me?.language !== "th"} disabled={!me} onClick={() => onPrefs({ language: "en" })}>EN</button>
            <button type="button" aria-pressed={me?.language === "th"} disabled title="Thai arrives in a later release">TH · SOON</button>
          </span>
          <label>
            <span className="label">Pace</span>{" "}
            <select value={me?.pace ?? "normal"} disabled={!me} onChange={(e) => onPrefs({ pace: e.target.value as Pace })}>
              <option value="light">light</option>
              <option value="normal">normal</option>
              <option value="intense">intense</option>
            </select>
          </label>
          <label>
            <span className="label">Motion</span>{" "}
            <select value={motion} onChange={(e) => setMotion(e.target.value as Motion)}>
              <option value="full">full</option>
              <option value="reduced">reduced</option>
              <option value="off">off</option>
            </select>
          </label>
          {me?.admin && <a href="#/admin" onClick={() => setOpen(false)}>Admin: whitelist and caps</a>}
          {me?.mode === "google" && <button type="button" onClick={onLogout}>Log out</button>}
        </div>
      </span>
    </header>
  );
}

function Sidebar({ route, current }: { route: RouteTopic[]; current: string }) {
  return (
    <nav className="sidebar panel" data-anim="ticks" aria-label="Study route">
      <h2 className="label">Route <span className="serial">// {route.length} TOPICS</span></h2>
      <ol>
        {route.map((t) => {
          const body = (
            <>
              <span className="serial">{t.id === current ? "▸ " : ""}{t.id}</span> <span className="title">{t.title}</span>
              <span className="meta">
                {t.minutes} min
                {isDone(t) && <> · <StatusLamp status="done" /></>}
                {t.due > 0 && <> · <StatusLamp status="due" /> {t.due}</>}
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

function TopicView({ topic, onResult, onShowWidget, notice }: {
  topic: Topic; onResult: (topicId: string, itemId: string, r: Result) => void; onShowWidget: () => void;
  notice?: { onAck: () => Promise<void> };
}) {
  const [tab, setTab] = useState<"lesson" | "practice">("lesson");
  // Roving focus: only the selected tab is a tab stop; ArrowLeft/ArrowRight select and focus the other one.
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const next = tab === "lesson" ? "practice" : "lesson"; // two tabs: either arrow wraps to the other
    setTab(next);
    document.getElementById(`tab-${next}`)?.focus();
  };
  const tabBtn = (id: typeof tab, label: string) => (
    <button type="button" role="tab" id={`tab-${id}`} aria-selected={tab === id} aria-controls="tabpanel"
      tabIndex={tab === id ? 0 : -1} onClick={() => setTab(id)}>
      {label}
    </button>
  );
  return (
    <>
      <h1 className="label">{topic.title} <span className="serial">// {topic.id}</span></h1>
      <div role="tablist" aria-label="Topic view" className="tabs" onKeyDown={onKey}>
        {tabBtn("lesson", "Lesson")}
        {tabBtn("practice", `Practice (${topic.quiz.length})`)}
      </div>
      <div role="tabpanel" id="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === "lesson" ? (
          <Lesson blocks={topic.lesson} panelWidget={topic.widget} onShowWidget={onShowWidget} />
        ) : (
          <Practice items={topic.quiz} onResult={(id, r) => onResult(topic.id, id, r)} notice={notice} />
        )}
      </div>
    </>
  );
}

export function App() {
  const [me, setMe] = useState<Me | null>(null);
  const [login, setLogin] = useState<string | null>(null);
  const [lockedId, setLockedId] = useState<string | null>(null);
  const [route, setRoute] = useState<RouteTopic[]>([]);
  const [hash, setHash] = useState(hashId);
  const [topic, setTopic] = useState<Topic | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [link, setLink] = useState<Link>("wait");
  const [placement, setPlacement] = useState<PlacementItem[] | null>(null);
  const [events, setEvents] = useState<{ id: number; text: string }[]>([]);
  const eventId = useRef(0);
  const [panelOpen, setPanelOpen] = useState(false);
  const panel = useRef<HTMLElement>(null);
  const main = useRef<HTMLElement>(null);
  const { motion } = useMotion();

  const log = (msg: string) =>
    setEvents((ev) => [{ id: ++eventId.current, text: `${new Date().toLocaleTimeString("en-GB")} ${msg}` }, ...ev].slice(0, 12));

  // #/admin waits for the profile and never loads a topic for the admin.
  const adminView = hash === "admin" && (!me || me.admin);
  const current = adminView ? ""
    : route.find((t) => t.id === hash && t.state !== "locked")?.id ?? route.find((t) => t.state !== "locked")?.id ?? "";

  // A 401 (google mode, no live session) already switched to the sign-in screen through onSignInRequired.
  const failed = (what: string) => (e: Error) => {
    if (e instanceof ApiError && e.status === 401) return;
    setLink("down");
    setError(e.message);
    log(`✕ ${what} FAILED`);
  };
  const loadRoute = () => getRoute().then((r) => { setRoute(r.topics); setLink("up"); return r; });

  useEffect(() => {
    const onHash = () => { setHash(hashId()); setLockedId(null); };
    window.addEventListener("hashchange", onHash);
    onSignInRequired(setLogin);
    getMe().then(setMe, failed("PROFILE"));
    loadRoute().then((r) => log(`ROUTE LOADED: ${r.topics.length} TOPICS`), failed("ROUTE"));
    getPlacement().then((p) => { if (!p.taken && p.items.length) setPlacement(p.items); }, failed("PLACEMENT"));
    return () => { window.removeEventListener("hashchange", onHash); onSignInRequired(null); };
  }, []);

  useEffect(() => {
    if (!current) return;
    let live = true;
    setTopic(null);
    getTopic(current)
      .then((t) => { if (live) { setTopic(t); setError(null); setLink("up"); log(`OPEN ${t.id}`); } })
      .catch((e: Error) => {
        if (!live) return;
        if (!(e instanceof ApiError && e.status === 403)) return failed(`OPEN ${current}`)(e);
        // topic locked: the route we hold is stale, so show why and reload the states
        setLockedId(current);
        log(`⊘ ${current} LOCKED`);
        loadRoute().catch(failed("ROUTE"));
      });
    return () => { live = false; };
  }, [current]);

  useEffect(() => { log(`MOTION ${motion.toUpperCase()}`); }, [motion]);

  const onResult = (topicId: string, itemId: string, r: Result) => {
    log(`${itemId} ${{ correct: "✓ CORRECT", partial: "! PARTIAL", wrong: "✕ WRONG" }[r]}`);
    // the server decides done and unlocking (R-sim-route-02.b); reload the states after each result
    loadRoute().then((rt) => { if (rt.topics.find((t) => t.id === topicId && isDone(t))) log(`✓ ${topicId} DONE`); }, failed("ROUTE"));
  };

  const ackNotice = () =>
    ackLlmNotice().then(() => { setMe((m) => m && { ...m, llm_notice_ack: true }); log("LLM NOTICE ACKNOWLEDGED"); }, failed("NOTICE"));

  const onPlaced = (out: string[]) => {
    setPlacement(null);
    log(out.length ? `✓ PLACED OUT ${out.join(" ")}` : "PLACEMENT: NONE PLACED OUT");
    loadRoute().catch(failed("ROUTE"));
  };

  const onPrefs = (p: Prefs) =>
    savePreferences(p).then((r) => { setMe((m) => m && { ...m, ...r }); log(`PACE ${r.pace.toUpperCase()} · LANG ${r.language.toUpperCase()}`); }, failed("SAVE PREFERENCES"));
  const onLogout = () => logout().then(() => setLogin("/auth/login"), failed("LOG OUT"));

  const showWidget = () => {
    setPanelOpen(true);
    setTimeout(() => panel.current?.focus());
  };
  const skip = (e: MouseEvent) => {
    e.preventDefault(); // the hash holds the topic id, so the skip link moves focus instead of navigating
    main.current?.focus();
  };

  if (login) return <SignIn login={login} />;
  return (
    <div className="shell">
      <a className="skip" href="#main" onClick={skip}>Skip to lesson</a>
      <GridDrift />
      <Boot />
      <div className="elbow" aria-hidden="true" />
      <Header link={link} done={route.filter(isDone).length} total={route.length} me={me} onPrefs={onPrefs} onLogout={onLogout} />
      <Sidebar route={route} current={current} />
      <main id="main" ref={main} tabIndex={-1} className="main panel" data-anim="ticks">
        {!adminView && (
          <button type="button" className="panel-toggle" aria-expanded={panelOpen} aria-controls="widget-panel" onClick={() => setPanelOpen(!panelOpen)}>
            {panelOpen ? "Hide widget panel" : "Show widget panel"}
          </button>
        )}
        {error && <p role="alert" className="err">✕ ERROR: {error}</p>}
        {lockedId && <p role="status"><StatusLamp status="locked" /> {lockedId} needs its prerequisites done first.</p>}
        {adminView ? (
          me && <Admin />
        ) : placement ? (
          <Placement items={placement} onDone={onPlaced} />
        ) : topic ? (
          <TopicView key={topic.id} topic={topic} onResult={onResult} onShowWidget={showWidget}
            notice={me?.llm && !me.llm_notice_ack ? { onAck: ackNotice } : undefined} />
        ) : (
          !error && !lockedId && <p>Loading…</p>
        )}
      </main>
      {!adminView && (
        <aside id="widget-panel" ref={panel} tabIndex={-1} className="widget-panel panel" data-anim="ticks" data-open={panelOpen} aria-label="Widget panel">
          <h2 className="label">Widget <span className="serial">// {topic?.widget ?? "NONE"}</span></h2>
          {topic?.widget ? <Widget key={topic.widget} id={topic.widget} /> : <p>No live widget for this topic.</p>}
        </aside>
      )}
      <footer className="ticker">
        <span className="label">Events</span>
        <div className="ticker-window" role="log" aria-label="Recent events" tabIndex={0}>
          <ul className="ticker-track">{events.map((ev) => <li key={ev.id}>{ev.text}</li>)}</ul>
        </div>
      </footer>
    </div>
  );
}
