import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { Admin } from "./admin/Admin";
import { getMe, logout, savePreferences, type Language, type Me, type Pace } from "./api/me";
import { getPlacement, type PlacementItem } from "./api/placement";
import { ackLlmNotice, type Result } from "./api/quiz";
import { getDue, type DueItem } from "./api/review";
import { getRoute, type RouteTopic } from "./api/route";
import { getTopic, type Topic } from "./api/topic";
import { ApiError, onSignInRequired } from "./api/widgets";
import { LangContext, STRINGS, useT } from "./i18n";
import { Lesson } from "./lesson/Lesson";
import { MockDefense } from "./mock/MockDefense";
import { Placement } from "./placement/Placement";
import { Practice } from "./practice/Practice";
import { Orbs, ProgressRing, Readout, useClock, useSpotlight } from "./shell/fx";
import { useMotion, type Motion } from "./shell/motion";
import { StatusLamp } from "./shell/StatusLamp";
import { Widget } from "./widgets/Widget";
import "./shell/shell.css";

// Progress lives on the server per user (GET /api/route states); nothing about it is kept in the browser.
type Link = "wait" | "up" | "down";
type Prefs = { language?: Language; pace?: Pace };
const LINK_KEY = { wait: "linkWait", up: "linkUp", down: "linkDown" } as const;
const hashId = () => decodeURIComponent(location.hash.replace(/^#\/?/, ""));
const isDone = (t: RouteTopic) => t.state === "done" || t.state === "placed_out";
const LANG_KEY = "language"; // local mode keeps the language in the browser; google mode on the server

// Google mode without a session: every /api call answers 401 with the sign-in path.
function SignIn({ login }: { login: string }) {
  const code = new URLSearchParams(location.search).get("signin_error");
  const msg =
    code === "not_allowed" ? "⊘ NOT ALLOWED: this Google account is not on the whitelist. Ask the admin to add it."
    : code === "failed" ? "✕ SIGN-IN FAILED: Google sign-in did not complete. Try again."
    : null;
  return (
    <div className="signin-screen">
      <Orbs />
      <main className="signin panel" data-anim="spot">
        <h1 className="label">MLP Sim</h1>
        <p><span className="label">Profile</span> ○ SIGNED OUT</p>
        {msg && <p role="alert" className="err">{msg}</p>}
        <a className="button" href={login}>Sign in with Google</a>
      </main>
    </div>
  );
}

function Header({ link, done, total, me, lang, onLang, onPrefs, onLogout }: {
  link: Link; done: number; total: number; me: Me | null; lang: Language; onLang: (l: Language) => void;
  onPrefs: (p: Prefs) => void; onLogout: () => void;
}) {
  const clock = useClock();
  const tr = useT();
  const { motion, setMotion } = useMotion();
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const controls = useRef<HTMLSpanElement>(null);
  // The open menu closes on a press anywhere outside the profile button and the menu.
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => { if (!controls.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  const profile = !me ? "◌ …" : me.mode === "local" ? "◉ LOCAL" : `◉ ${me.email ?? ""}`;
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "Escape" || !open) return;
    setOpen(false);
    toggle.current?.focus();
  };
  return (
    <header className="status-bar">
      <span className="sys"><span className="logo" aria-hidden="true" />MLP Sim</span>
      <span className="stat"><span className="label">{tr.time}</span> <time>{clock}</time></span>
      <span className="stat" data-link={link}><span className="label">{tr.link}</span> {tr[LINK_KEY[link]]}</span>
      <span className="stat"><span className="label">{tr.done}</span> <Readout value={done} /> / {total}</span>
      <span className="controls" ref={controls} onKeyDown={onKey}>
        <span role="group" aria-label={tr.language} className="lang" data-lang={lang}>
          <button type="button" aria-pressed={lang === "en"} onClick={() => onLang("en")}>EN</button>
          <button type="button" aria-pressed={lang === "th"} onClick={() => onLang("th")}>TH</button>
        </span>
        <span className="label">{tr.profile}</span>
        <button type="button" ref={toggle} className="profile" aria-expanded={open} aria-controls="user-menu" onClick={() => setOpen(!open)}>
          {profile} <span aria-hidden="true">▾</span>
        </button>
        <div id="user-menu" className="user-menu panel" hidden={!open}>
          <label>
            <span className="label">{tr.pace}</span>{" "}
            <select value={me?.pace ?? "normal"} disabled={!me} onChange={(e) => onPrefs({ pace: e.target.value as Pace })}>
              <option value="light">light</option>
              <option value="normal">normal</option>
              <option value="intense">intense</option>
            </select>
          </label>
          <label>
            <span className="label">{tr.motion}</span>{" "}
            <select value={motion} onChange={(e) => setMotion(e.target.value as Motion)}>
              <option value="full">full</option>
              <option value="reduced">reduced</option>
              <option value="off">off</option>
            </select>
          </label>
          {me?.admin && <a href="#/admin" onClick={() => setOpen(false)}>{tr.adminLink}</a>}
          {me?.mode === "google" && <button type="button" onClick={onLogout}>{tr.logOut}</button>}
        </div>
      </span>
    </header>
  );
}

function Sidebar({ route, current }: { route: RouteTopic[]; current: string }) {
  const due = route.reduce((n, t) => n + t.due, 0);
  const tr = useT();
  return (
    <nav className="sidebar panel" data-anim="spot" aria-label={tr.studyRoute}>
      <ProgressRing done={route.filter(isDone).length} total={route.length} />
      <ul className="side-links">
        <li><a href="#/review"><StatusLamp status="due" /> {due} · {tr.reviewQueue}</a></li>
        <li><a href="#/mock">▸ {tr.mockDefense}</a></li>
      </ul>
      <h2 className="label">{tr.route} <span className="serial">· {route.length} {tr.topics}</span></h2>
      <ol>
        {route.map((t) => {
          const body = (
            <>
              <span className="serial">{t.id}</span> <span className="title">{t.title}</span>
              <span className="meta">
                {t.minutes} {tr.minutes}
                {isDone(t) && <> · <StatusLamp status="done" /></>}
                {t.due > 0 && <> · <StatusLamp status="due" /> {t.due}</>}
                {t.state === "locked" && <> · <StatusLamp status="locked" /> {tr.needs} {t.prereqs.join(", ")}</>}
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

function TopicView({ topic, asked, initialTab, onResult, onShowWidget, notice }: {
  topic: Topic; asked: Language; initialTab: "lesson" | "practice"; onResult: (topicId: string, itemId: string, r: Result) => void; onShowWidget: () => void;
  notice?: { onAck: () => Promise<void> };
}) {
  const [tab, setTab] = useState(initialTab);
  const tr = useT();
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
      <h1 className="label"><span className="serial">{topic.id}</span> {topic.title}</h1>
      {asked === "th" && topic.lang === "en" && <p role="note" className="lang-note"><StatusLamp status="warning" /> {tr.englishOnly}</p>}
      <div role="tablist" aria-label={tr.topicView} className="tabs" onKeyDown={onKey}>
        {tabBtn("lesson", tr.lesson)}
        {tabBtn("practice", `${tr.practice} (${topic.quiz.length})`)}
      </div>
      <div role="tabpanel" id="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === "lesson" ? (
          <Lesson blocks={topic.lesson} panelWidget={topic.widget} onShowWidget={onShowWidget} />
        ) : (
          <Practice items={topic.quiz} lang={topic.lang} onResult={(id, r) => onResult(topic.id, id, r)} notice={notice} />
        )}
      </div>
    </>
  );
}

// Review queue: the items due now (GET /api/review/due), each with a link to its topic's Practice tab.
function ReviewQueue({ route }: { route: RouteTopic[] }) {
  const tr = useT();
  const [items, setItems] = useState<DueItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { getDue().then((r) => setItems(r.items), (e: Error) => setError(e.message)); }, []);
  return (
    <section aria-labelledby="review-h">
      <h1 id="review-h" className="label">{tr.reviewTitle} <span className="serial">· {items ? items.length : "…"} {tr.dueUpper}</span></h1>
      {error && <p role="alert" className="err">{tr.errorLabel} {error}</p>}
      {items?.length === 0 && <p>{tr.nothingDue}</p>}
      <ol className="quiz">
        {items?.map((it) => (
          <li key={it.itemId} className="quiz-item">
            <span className="serial">{it.itemId}</span> {route.find((t) => t.id === it.topicId)?.title ?? it.topicId} · <StatusLamp status="due" /> {tr.since}{" "}
            <time dateTime={it.due_at}>{new Date(it.due_at).toLocaleString("en-GB", { timeZone: "UTC" })} UTC</time> ·{" "}
            <a href={`#/${it.topicId}/practice`}>{tr.openPractice.replace("{id}", it.topicId)}</a>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function App() {
  const [me, setMe] = useState<Me | null>(null);
  const [lang, setLang] = useState<Language>(() => (localStorage.getItem(LANG_KEY) === "th" ? "th" : "en"));
  const [login, setLogin] = useState<string | null>(null);
  const [lockedId, setLockedId] = useState<string | null>(null);
  const [route, setRoute] = useState<RouteTopic[]>([]);
  const [hash, setHash] = useState(hashId);
  const [topic, setTopic] = useState<Topic | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [link, setLink] = useState<Link>("wait");
  const [placement, setPlacement] = useState<PlacementItem[] | null | undefined>(undefined); // undefined: not known yet
  const [events, setEvents] = useState<{ id: number; text: string }[]>([]);
  const eventId = useRef(0);
  const [panelOpen, setPanelOpen] = useState(false);
  const panel = useRef<HTMLElement>(null);
  const main = useRef<HTMLElement>(null);
  const { motion } = useMotion();

  const log = (msg: string) =>
    setEvents((ev) => [{ id: ++eventId.current, text: `${new Date().toLocaleTimeString("en-GB")} ${msg}` }, ...ev].slice(0, 12));

  // #/admin waits for the profile and never loads a topic for the admin. #/mock, #/review and
  // placement (also while it is not known yet) load no topic and show no widget panel.
  const [hashTopic, hashTab] = hash.split("/");
  const adminView = hash === "admin" && (!me || me.admin);
  const mockView = hash === "mock";
  const reviewView = hash === "review";
  const noTopic = adminView || mockView || reviewView || placement !== null;
  const current = noTopic ? ""
    : route.find((t) => t.id === hashTopic && t.state !== "locked")?.id ?? route.find((t) => t.state !== "locked")?.id ?? "";

  // A 401 (google mode, no live session) already switched to the sign-in screen through onSignInRequired.
  const failed = (what: string) => (e: Error) => {
    if (e instanceof ApiError && e.status === 401) return;
    setLink("down");
    setError(e.message);
    log(`✕ ${what} FAILED`);
  };
  const loadRoute = () => getRoute(lang).then((r) => { setRoute(r.topics); setLink("up"); return r; });

  useEffect(() => {
    const onHash = () => { setHash(hashId()); setLockedId(null); };
    window.addEventListener("hashchange", onHash);
    onSignInRequired(setLogin);
    getMe().then((m) => { setMe(m); if (m.mode === "google") setLang(m.language); }, failed("PROFILE"));
    loadRoute().then((r) => log(`ROUTE LOADED: ${r.topics.length} TOPICS`), failed("ROUTE"));
    getPlacement(lang).then((p) => setPlacement(!p.taken && p.items.length ? p.items : null),
      (e: Error) => { setPlacement(null); failed("PLACEMENT")(e); });
    return () => { window.removeEventListener("hashchange", onHash); onSignInRequired(null); };
  }, []);

  useEffect(() => {
    if (!current) return;
    let live = true;
    setTopic(null);
    getTopic(current, lang)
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
  }, [current, lang]);

  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  // A language switch re-fetches what the server translates: route titles and, until taken, the placement items.
  const firstLang = useRef(true);
  useEffect(() => {
    if (firstLang.current) { firstLang.current = false; return; }
    loadRoute().catch(failed("ROUTE"));
    if (placement) getPlacement(lang).then((p) => { if (!p.taken && p.items.length) setPlacement(p.items); }, failed("PLACEMENT"));
  }, [lang]);
  useSpotlight();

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
  // Signed in: the language is a saved preference; local mode keeps it in localStorage.
  const onLang = (l: Language) => {
    setLang(l);
    if (me?.mode === "google") onPrefs({ language: l });
    else { localStorage.setItem(LANG_KEY, l); log(`LANG ${l.toUpperCase()}`); }
  };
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
    <LangContext.Provider value={lang}>
    <div className="shell" data-layout={mockView ? "full" : undefined} data-wide={noTopic && !mockView ? "" : undefined}>
      <a className="skip" href="#main" onClick={skip}>{STRINGS[lang].skipToLesson}</a>
      <Orbs />
      <Header link={link} done={route.filter(isDone).length} total={route.length} me={me} lang={lang} onLang={onLang} onPrefs={onPrefs} onLogout={onLogout} />
      {!mockView && <Sidebar route={route} current={current} />}
      <main id="main" ref={main} tabIndex={-1} className="main panel" data-anim="spot" lang={!noTopic && topic ? topic.lang : lang}>
        {!noTopic && (
          <button type="button" className="panel-toggle" aria-expanded={panelOpen} aria-controls="widget-panel" onClick={() => setPanelOpen(!panelOpen)}>
            {panelOpen ? STRINGS[lang].hideWidget : STRINGS[lang].showWidget}
          </button>
        )}
        {error && <p role="alert" className="err">{STRINGS[lang].errorLabel} {error}</p>}
        {lockedId && <p role="status"><StatusLamp status="locked" /> {STRINGS[lang].lockedNote.replace("{id}", lockedId)}</p>}
        {adminView ? (
          me && <Admin />
        ) : mockView ? (
          <MockDefense key={lang} notice={me?.llm && !me.llm_notice_ack ? { onAck: ackNotice } : undefined} />
        ) : reviewView ? (
          <ReviewQueue route={route} />
        ) : placement ? (
          <Placement items={placement} onDone={onPlaced} />
        ) : topic ? (
          <TopicView key={`${topic.id}/${topic.lang}/${hashTab ?? ""}`} topic={topic} asked={lang} initialTab={hashTab === "practice" ? "practice" : "lesson"} onResult={onResult} onShowWidget={showWidget}
            notice={me?.llm && !me.llm_notice_ack ? { onAck: ackNotice } : undefined} />
        ) : (
          !error && !lockedId && <p>{STRINGS[lang].loading}</p>
        )}
      </main>
      {!noTopic && (
        <aside id="widget-panel" ref={panel} tabIndex={-1} className="widget-panel panel" data-anim="spot" data-open={panelOpen} aria-label={STRINGS[lang].widgetPanel}>
          <button type="button" className="panel-close" onClick={() => setPanelOpen(false)}>{STRINGS[lang].hideWidget}</button>
          <h2 className="label">{STRINGS[lang].widget} <span className="serial">· {topic?.widget ?? "—"}</span></h2>
          {topic?.widget ? <Widget key={topic.widget} id={topic.widget} /> : <p>{STRINGS[lang].noWidget}</p>}
        </aside>
      )}
      <footer className="ticker">
        <span className="label">{STRINGS[lang].events}</span>
        <div className="ticker-window" role="log" aria-label={STRINGS[lang].recentEvents} tabIndex={0}>
          <ul className="ticker-track">{events.map((ev) => <li key={ev.id}>{ev.text}</li>)}</ul>
        </div>
      </footer>
    </div>
    </LangContext.Provider>
  );
}
