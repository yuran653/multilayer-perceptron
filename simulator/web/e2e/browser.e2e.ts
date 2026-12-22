// Real-browser checks of R-sim-route-07.f, .h, R-sim-route-08.c and R-sim-widgets-03.d, .h against the built binary.
// The server runs on a throwaway HTTPS setup in a temp folder; simulator/local/ is never touched.
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { chmodSync, existsSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";

const BIN = fileURLToPath(new URL("../../bin/simulator", import.meta.url));
let tmp = "";
let proc: ChildProcess | undefined;
let base = "";

const freePort = () =>
  new Promise<number>((ok, fail) => {
    const s = createServer();
    s.once("error", fail);
    s.listen(0, "127.0.0.1", () => {
      const { port } = s.address() as { port: number };
      s.close(() => ok(port));
    });
  });

test.describe.configure({ mode: "serial" });

test.beforeAll(async ({ browser }) => {
  if (!existsSync(BIN)) throw new Error("simulator/bin/simulator is missing: run `sh simulator/build.sh` first");
  tmp = await mkdtemp(join(tmpdir(), "sim-e2e-"));
  execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1", "-subj", "/CN=localhost",
    "-keyout", "localhost-key.pem", "-out", "localhost.pem"], { cwd: tmp, stdio: "ignore" });
  chmodSync(join(tmp, "localhost-key.pem"), 0o600);
  const port = await freePort();
  await writeFile(join(tmp, "config.yaml"), `bind: 127.0.0.1\nport: ${port}\nauth: local\ndb: e2e.db\n`, { mode: 0o600 });
  // Only PATH and a temp HOME: no OPENROUTER_API_KEY (no LLM call) and no SIM_* variables.
  proc = spawn(BIN, ["-local", tmp], { cwd: tmp, env: { PATH: process.env.PATH ?? "", HOME: tmp } });
  let out = "";
  const ready = new Promise<void>((ok, fail) => {
    const timer = setTimeout(() => fail(new Error(`server not ready in 15 s:\n${out}`)), 15_000);
    const on = (b: Buffer) => {
      out += b;
      if (out.includes(`serving https://localhost:${port}`)) { clearTimeout(timer); ok(); }
    };
    proc!.stdout!.on("data", on);
    proc!.stderr!.on("data", on);
    proc!.once("exit", () => { clearTimeout(timer); fail(new Error(`server exited:\n${out}`)); });
  });
  await ready;
  base = `https://localhost:${port}`;
  // A fresh database shows the placement first: skip it once.
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true });
  const page = await ctx.newPage();
  await page.goto(base);
  await page.getByRole("button", { name: "Skip placement" }).click();
  await expect(page.locator("main h1 .serial")).toBeVisible();
  await ctx.close();
});

test.afterAll(async () => {
  if (proc && proc.exitCode === null) {
    const gone = new Promise((ok) => proc!.once("exit", ok));
    proc.kill();
    await gone;
  }
  if (tmp) await rm(tmp, { recursive: true, force: true });
});

type Lang = "en" | "th";
type Motion = "full" | "reduced" | "off";

async function open(page: Page, lang: Lang, motion: Motion, hash = "") {
  await page.addInitScript(([l, m]) => { localStorage.setItem("language", l); localStorage.setItem("motion", m); }, [lang, motion]);
  await page.goto(`${base}/${hash}`);
}

// Shows a topic and waits until its lesson (or practice) tab is rendered.
async function show(page: Page, id: string, tab = "") {
  await page.evaluate(([i, t]) => { location.hash = `#/${i}${t ? "/" + t : ""}`; }, [id, tab]);
  await expect(page.locator("main h1 .serial")).toHaveText(id);
  await expect(page.locator("#tabpanel")).toBeVisible();
  await settle(page);
}

// Widgets show a "…" while they load; fonts load with the first text that uses them.
const settle = async (page: Page) => {
  await page.waitForFunction(() => !document.querySelector("#widget-panel")?.textContent?.includes("…"));
  await page.evaluate(() => document.fonts.ready);
};

const overflow = (page: Page, sel: string) =>
  page.evaluate((s) => { const e = document.querySelector(s); return e ? e.scrollWidth - e.clientWidth : 0; }, sel); // 0 when absent (no sidebar on the mock screen)

// R-sim-route-07.f
test("route lessons and widget panel fit 900 and 1440 px without horizontal scroll", async ({ browser }) => {
  test.setTimeout(180_000);
  for (const width of [900, 1440]) {
    for (const lang of ["en", "th"] as const) {
      const ctx = await browser.newContext({ viewport: { width, height: 900 } });
      const page = await ctx.newPage();
      await open(page, lang, "full");
      await expect(page.locator(".sidebar a.route-link").first()).toBeVisible();
      const ids: string[] = await page.evaluate(() => fetch("/api/route").then((r) => r.json()).then((j) => j.topics.map((t: { id: string }) => t.id)));
      expect(ids.length).toBeGreaterThan(20);
      const fits = async (what: string) => {
        for (const sel of ["html", ".main", ".sidebar"]) expect(await overflow(page, sel), `${what} ${sel} at ${width} ${lang}`).toBeLessThanOrEqual(0);
      };
      for (const view of ["review", "mock"]) {
        await page.evaluate((v) => { location.hash = `#/${v}`; }, view);
        await page.waitForFunction((v) => !!document.querySelector(v === "mock" ? "main button, main h1" : "main h1 + *, main h1"), view);
        await page.evaluate(() => document.fonts.ready);
        await fits(view);
      }
      for (const id of ids) {
        await show(page, id);
        await fits(id);
        const panel = page.locator("#widget-panel");
        const toggle = page.locator('button[aria-controls="widget-panel"]');
        const hasWidget = !(await panel.locator("h2 .serial").innerText()).includes("—");
        if (width >= 1200) {
          await expect(panel).toBeVisible();
          await expect(toggle).toBeHidden();
          expect(await overflow(page, "#widget-panel"), `${id} panel at ${width} ${lang}`).toBeLessThanOrEqual(0);
        } else {
          await expect(panel).toBeHidden();
          await expect(toggle).toBeVisible();
          if (hasWidget) {
            await toggle.click();
            await expect(toggle).toHaveAttribute("aria-expanded", "true");
            await expect(panel).toBeVisible();
            await settle(page);
            const box = (await panel.boundingBox())!;
            expect(box.x).toBeGreaterThanOrEqual(0);
            expect(box.x + box.width).toBeLessThanOrEqual(width);
            expect(await overflow(page, "#widget-panel"), `${id} open panel at ${width} ${lang}`).toBeLessThanOrEqual(0);
            await fits(`${id} with panel`);
            await panel.locator(".panel-close").click(); // the open panel covers its own toggle
            await expect(panel).toBeHidden();
            await expect(toggle).toHaveAttribute("aria-expanded", "false");
          }
        }
      }
      await ctx.close();
    }
  }
});

const FONT = (page: Page, sel: string) =>
  page.locator(sel).first().evaluate((e) => { const c = getComputedStyle(e); return `${c.fontFamily} / ${c.fontSize}`; });

// Texts of Practice's own labels (not item content), in the page's current language.
const chrome = (page: Page) =>
  page.locator("#tabpanel").evaluate((root) => {
    const out: string[] = [];
    root.querySelectorAll("button, legend, .field > span, .feedback .lamp, .feedback > .label").forEach((e) => out.push(e.textContent ?? ""));
    root.querySelectorAll(".feedback > p:first-child:not(.label)").forEach((p) => { const t = p.textContent ?? ""; if (t.includes(":")) out.push(t.split(":")[0]); });
    return out.map((t) => t.replace(/[\d/()]+/g, "").replace(/\s+/g, " ").trim()).filter(Boolean);
  });

// R-sim-route-08.c
test("practice uses lesson type with Thai labels and glyph and word feedback", async ({ browser }) => {
  const english: string[] = [];
  for (const lang of ["en", "th"] as const) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await open(page, lang, "full");
    await show(page, "T05");
    const body = await FONT(page, "#tabpanel p");
    await show(page, "T05", "practice");
    await expect(page.locator(".quiz-item")).toHaveCount(5);
    const item = (q: string) => page.locator(`.quiz-item:has(#q-T05-${q}-p)`);
    // Q01 numeric (answer -0.5): right; Q04 numeric (answer 1): wrong; Q02 choice; Q05 typed text.
    await item("Q01").locator(".field input").fill("-0.5");
    await item("Q04").locator(".field input").fill("7");
    await item("Q02").locator(".choices input").first().check();
    await item("Q05").locator("textarea").fill("x");
    for (const q of ["Q01", "Q04", "Q02", "Q05"]) await item(q).locator('form button[type="submit"]').click();
    await expect(page.locator(".feedback")).toHaveCount(4);
    for (const [sel, what] of [[".prompt", "prompt"], [".choices label", "choice"], [".field input", "input"], [".field textarea", "textarea"],
      [".feedback p", "feedback"]] as const) {
      expect(await FONT(page, `#tabpanel ${sel}`), `${what} in ${lang}`).toBe(body);
    }
    // The status lamp is a smaller chip by design (0.85em); its family is the lesson's.
    expect((await FONT(page, "#tabpanel .feedback .lamp")).split(" / ")[0], `lamp family in ${lang}`).toBe(body.split(" / ")[0]);
    expect(await FONT(page, ".quiz-item:has(#q-T05-Q01-p) .feedback p"), `correct feedback in ${lang}`).toBe(body);
    expect(await FONT(page, ".quiz-item:has(#q-T05-Q04-p) .feedback p"), `wrong feedback in ${lang}`).toBe(body);
    for (const [q, glyph, word] of [["Q01", "✓", { en: "CORRECT", th: "ถูกต้อง" }], ["Q04", "✕", { en: "WRONG", th: "ผิด" }]] as const) {
      const text = (await item(q).locator(".feedback .lamp").innerText()).replace(/\s+/g, " ").trim();
      expect(text, `${q} status in ${lang}`).toBe(`${glyph} ${word[lang]}`);
    }
    const labels = await chrome(page);
    expect(labels.length).toBeGreaterThan(5);
    if (lang === "en") english.push(...labels);
    else for (const l of english) expect(labels, `English label "${l}" left in Thai`).not.toContain(l);
    await ctx.close();
  }
});

// Node values of the diagram as one string per frame; clicks Next inside the page, so the first sample is the frame after the click.
const sampleAfterNext = (page: Page) =>
  page.evaluate(() => new Promise<string[]>((done) => {
    const vals = () => [...document.querySelectorAll("#widget-panel .wg-val")].map((e) => e.textContent).join(" ");
    const seen: string[] = [];
    const next = [...document.querySelectorAll<HTMLButtonElement>("#widget-panel .wg-nav button")][1];
    next.click();
    const t0 = performance.now();
    const tick = () => {
      seen.push(vals());
      if (performance.now() - t0 < 1000) requestAnimationFrame(tick);
      else done(seen);
    };
    requestAnimationFrame(tick);
  }));

const widgetAnimations = (page: Page) =>
  page.locator("#widget-panel").evaluate((el) =>
    el.getAnimations({ subtree: true }).map((a) => ({
      type: a instanceof CSSAnimation ? "animation" : a instanceof CSSTransition ? "transition" : "other",
      name: a instanceof CSSAnimation ? a.animationName : a instanceof CSSTransition ? a.transitionProperty : "",
    })));

// R-sim-widgets-03.d
test("signal pulses and count-up run only under full motion", async ({ browser }) => {
  for (const motion of ["full", "reduced", "off"] as const) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await open(page, "en", motion);
    await show(page, "T05");
    await expect(page.locator("#widget-panel .wg-nav")).toBeVisible();
    const next = page.getByRole("button", { name: "Next →" });
    await next.click(); // step 2: hidden pre-activation, pulses on W1
    await expect(page.locator("#widget-panel .wg-step")).toContainText("2 /");
    const pulses = page.locator("#widget-panel .wg-pulse");
    if (motion === "full") {
      expect(await pulses.count()).toBe(6);
      const info = await pulses.evaluateAll((els) => els.map((e) => {
        const a = e.getAnimations().find((x) => x instanceof CSSAnimation) as CSSAnimation | undefined;
        return { name: a?.animationName, state: a?.playState, delay: Number(a?.effect?.getTiming().delay) };
      }));
      for (const i of info) expect(i).toMatchObject({ name: "wg-flow", state: "running" });
      expect(info.map((i) => i.delay)).toEqual([...info.map((i) => i.delay)].sort((a, b) => a - b));
      expect(info[5].delay).toBeGreaterThan(info[0].delay);
      const seen = await sampleAfterNext(page); // step 3: z1 -> a1, values count up
      const [first, last] = [seen[0], seen[seen.length - 1]];
      expect(first, "count-up starts at the old value").not.toBe(last);
      expect(seen.filter((s) => s !== first && s !== last).length, "an intermediate value is shown").toBeGreaterThan(0);
    } else {
      for (const d of await pulses.evaluateAll((els) => els.map((e) => getComputedStyle(e).display))) expect(d).toBe("none");
      const seen = await sampleAfterNext(page);
      expect(new Set(seen).size, "values show at once").toBe(1);
      const left = (await widgetAnimations(page)).filter((a) => a.type === "animation" || (a.type === "transition" && a.name !== "opacity"));
      expect(left, `${motion}: animations or non-opacity transitions in the widget`).toEqual([]);
    }
    await ctx.close();
  }
});

// R-sim-route-07.h
test("every bundled font loads under the content security policy", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const blocked: string[] = [];
  page.on("console", (m) => { if (m.text().includes("Content Security Policy")) blocked.push(m.text().slice(0, 120)); });
  await open(page, "en", "off");
  await show(page, "T11");
  const fonts = await page.evaluate(() => Promise.all([...document.fonts].map((f) =>
    f.load().then(() => ({ family: f.family, ok: true }), () => ({ family: f.family, ok: false })))));
  expect(fonts.some((f) => f.family.includes("KaTeX_Size3"))).toBe(true);
  expect(fonts.filter((f) => !f.ok)).toEqual([]);
  expect(blocked).toEqual([]);
  await ctx.close();
});

// R-sim-widgets-03.h
test("network widget inputs neither overlap nor get cut off at 900 and 1440 px", async ({ browser }) => {
  for (const width of [900, 1440]) {
    for (const lang of ["en", "th"] as const) {
      const ctx = await browser.newContext({ viewport: { width, height: 900 } });
      const page = await ctx.newPage();
      await open(page, lang, "off");
      for (const [topic, widget] of [["T05", "forward-pass"], ["T11", "backward-pass"], ["T12", "weight-update"]]) {
        await show(page, topic);
        if (width < 1200) await page.locator('button[aria-controls="widget-panel"]').click();
        const wg = page.locator(`#widget-panel .wg[data-widget="${widget}"]`);
        await expect(wg).toBeVisible();
        const inputs = wg.locator(".wg-fields input");
        await expect(inputs).toHaveCount(20);
        for (const k of [3, 17]) await inputs.nth(k).fill("-0.045"); // a weight and a bias
        const bad = await wg.evaluate((root) => {
          const els = [...root.querySelectorAll<HTMLElement>(".wg-fields input, .wg-fields select")];
          const box = els.map((e) => e.getBoundingClientRect());
          const frame = root.querySelector(".wg-fields")!.getBoundingClientRect();
          const out: string[] = [];
          els.forEach((e, i) => {
            const a = box[i];
            if (a.left < frame.left || a.right > frame.right) out.push(`${i} leaves the frame`);
            if (e.scrollWidth > e.clientWidth) out.push(`${i} cuts its value off`);
            box.forEach((b, j) => {
              if (j > i && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) out.push(`${i} overlaps ${j}`);
            });
          });
          return out;
        });
        expect(bad, `${widget} at ${width} ${lang}`).toEqual([]);
        if (width < 1200) await page.locator("#widget-panel .panel-close").click();
      }
      await ctx.close();
    }
  }
});
