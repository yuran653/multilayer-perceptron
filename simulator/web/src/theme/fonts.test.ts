import { describe, expect, it } from "vitest";
import css from "./theme.css?raw";
import html from "../../index.html?raw";

const fontFiles = Object.keys(import.meta.glob("../assets/fonts/*/*.woff2"));
const licenses = import.meta.glob<string>("../assets/fonts/*/OFL.txt", { query: "?raw", import: "default", eager: true });

describe("R-sim-route-07.e bundled fonts", () => {
  it("fonts load only from bundled files", () => {
    const faces = css.match(/@font-face\s*{[^}]*}/g) ?? [];
    const families = new Set(faces.map((f) => /font-family:\s*"([^"]+)"/.exec(f)?.[1]));
    expect(families).toEqual(new Set(["Share Tech Mono", "IBM Plex Sans", "Noto Sans Thai"]));

    const urls = faces.flatMap((f) => [...f.matchAll(/url\("([^"]+)"\)/g)].map((m) => m[1]));
    expect(urls.length).toBe(faces.length);
    for (const u of urls) expect(fontFiles).toContain(u);

    // No system or remote fonts anywhere in the theme or the page shell.
    for (const src of [css, html]) {
      expect(src).not.toMatch(/local\(/);
      expect(src).not.toMatch(/@import|https?:\/\/(?!localhost)/);
    }
  });

  it("Thai text falls back to the bundled Noto Sans Thai in both font stacks", () => {
    for (const v of ["--font-ui", "--font-mono"]) {
      expect(new RegExp(`${v}:\\s*"[^"]+",\\s*"Noto Sans Thai"`).test(css)).toBe(true);
    }
    const thai = (css.match(/@font-face\s*{[^}]*}/g) ?? []).find((f) => f.includes('"Noto Sans Thai"'))!;
    expect(thai).toMatch(/unicode-range:[^;]*U\+0E01-0E5B/); // the Thai block
    for (const f of (css.match(/@font-face\s*{[^}]*}/g) ?? []).filter((f) => f.includes('"IBM Plex Sans"'))) {
      expect(f).not.toMatch(/0E[0-5]/); // Plex is Latin only, so Thai glyphs come from Noto
    }
  });

  it("every bundled family ships its SIL OFL 1.1 license", () => {
    const dirs = new Set(fontFiles.map((p) => p.split("/")[3]));
    expect(dirs.size).toBe(3);
    for (const d of dirs) {
      expect(licenses[`../assets/fonts/${d}/OFL.txt`]).toContain("SIL OPEN FONT LICENSE Version 1.1");
    }
  });
});
