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

  it("every bundled family ships its SIL OFL 1.1 license", () => {
    const dirs = new Set(fontFiles.map((p) => p.split("/")[3]));
    expect(dirs.size).toBe(3);
    for (const d of dirs) {
      expect(licenses[`../assets/fonts/${d}/OFL.txt`]).toContain("SIL OPEN FONT LICENSE Version 1.1");
    }
  });
});
