import { useEffect, useState, type FormEvent } from "react";
import { addWhitelist, getCaps, getWhitelist, removeWhitelist, setCaps } from "../api/me";

// Admin screen: whitelist and daily spend caps only (R-sim-accounts-06.a); the server enforces admin.
const Msg = ({ err, ok }: { err: string | null; ok: string | null }) =>
  err ? <p role="alert" className="err">✕ ERROR: {err}</p> : ok ? <p role="status" className="ok">✓ {ok}</p> : null;

function Whitelist() {
  const [emails, setEmails] = useState<string[] | null>(null);
  const [draft, setDraft] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const load = () => getWhitelist().then((r) => setEmails(r.emails), (e: Error) => setErr(e.message));
  useEffect(() => { void load(); }, []);

  const add = (e: FormEvent) => {
    e.preventDefault();
    const email = draft.trim().toLowerCase();
    setOk(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setErr("not an email address");
    setErr(null);
    addWhitelist(email).then(() => { setDraft(""); setOk(`ADDED ${email}`); return load(); }, (e: Error) => setErr(e.message));
  };

  // Removing an email also signs that user out on the server.
  const remove = (email: string) => {
    setOk(null);
    setErr(null);
    removeWhitelist(email).then(() => { setOk(`REMOVED ${email}`); return load(); }, (e: Error) => setErr(e.message));
  };

  return (
    <section aria-labelledby="wl-h">
      <h2 id="wl-h" className="label">Whitelist <span className="serial">// {emails?.length ?? "…"} ACCOUNTS</span></h2>
      {emails && (emails.length ? <ul className="admin-list">{emails.map((m) => (
        <li key={m}>{m} <button type="button" aria-label={`Remove ${m}`} onClick={() => remove(m)}>Remove</button></li>
      ))}</ul> : <p>No accounts yet.</p>)}
      <form onSubmit={add} noValidate>
        <label className="field">Email <input type="email" value={draft} onChange={(e) => setDraft(e.target.value)} autoComplete="off" /></label>
        <button type="submit">Add</button>
      </form>
      <Msg err={err} ok={ok} />
    </section>
  );
}

function CapsForm() {
  const [draft, setDraft] = useState<{ per_user_usd: string; global_usd: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  useEffect(() => {
    getCaps().then((c) => setDraft({ per_user_usd: String(c.per_user_usd), global_usd: String(c.global_usd) }), (e: Error) => setErr(e.message));
  }, []);

  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    setOk(null);
    const per = Number(draft.per_user_usd), glob = Number(draft.global_usd);
    const bad = (s: string, n: number) => s.trim() === "" || !Number.isFinite(n) || n < 0;
    if (bad(draft.per_user_usd, per)) return setErr("per-user cap must be a number >= 0");
    if (bad(draft.global_usd, glob)) return setErr("global cap must be a number >= 0");
    setErr(null);
    setCaps({ per_user_usd: per, global_usd: glob }).then(() => setOk("CAPS SAVED"), (e: Error) => setErr(e.message));
  };
  const field = (key: "per_user_usd" | "global_usd", label: string) => (
    <label className="field">
      {label}
      <input type="number" inputMode="decimal" min={0} step="any" value={draft?.[key] ?? ""} disabled={!draft}
        onChange={(e) => setDraft((d) => d && { ...d, [key]: e.target.value })} />
    </label>
  );

  return (
    <section aria-labelledby="caps-h">
      <h2 id="caps-h" className="label">Daily caps <span className="serial">// USD, UTC DAY</span></h2>
      <form onSubmit={save} noValidate>
        {field("per_user_usd", "Per-user cap (USD)")}
        {field("global_usd", "Global cap (USD)")}
        <button type="submit" disabled={!draft}>Save caps</button>
      </form>
      <Msg err={err} ok={ok} />
    </section>
  );
}

export function Admin() {
  return (
    <>
      <h1 className="label">Admin <span className="serial">// WHITELIST + CAPS</span></h1>
      <Whitelist />
      <CapsForm />
    </>
  );
}
