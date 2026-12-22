import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Block } from "../api/topic";
import { Lesson } from "./Lesson";

afterEach(cleanup);

describe("R-sim-route-03.a lesson blocks", () => {
  it("renders blocks in order with inline math", () => {
    const blocks: Block[] = [
      { type: "text", body: "Costs \\$5, and $a = f(z)$ is the output." },
      { type: "formula", body: "\\sigma(z) = \\frac{1}{1 + e^{-z}}" },
      { type: "figure", body: "activations" },
      { type: "widget", body: "forward-pass" },
      { type: "text", body: "Plain closing text." },
    ];
    const onShow = vi.fn();
    const { container } = render(<Lesson blocks={blocks} panelWidget="forward-pass" onShowWidget={onShow} />);
    const kids = [...container.querySelector(".lesson")!.children];

    expect(kids.map((k) => k.tagName + (k.className ? "." + k.className : ""))).toEqual([
      "P", "DIV.formula", "FIGURE.figure", "P.widget-ref", "P",
    ]);
    // Inline math is typeset, the escaped dollar is a literal one and no $ delimiter is left.
    expect(kids[0].querySelector(".katex")).not.toBeNull();
    expect(kids[0].querySelector(".katex-display")).toBeNull();
    expect(kids[0].textContent).toMatch(/^Costs \$5, and /);
    expect(kids[0].textContent).not.toContain("\\$");
    expect(kids[0].textContent?.match(/\$/g)).toHaveLength(1);
    // Formula blocks are display math.
    expect(kids[1].querySelector(".katex-display")).not.toBeNull();
    expect(kids[2].querySelector("svg[role=img]")).not.toBeNull();
    // The topic's widget lives in the panel; its block points there.
    fireEvent.click(screen.getByRole("button", { name: /Open widget forward-pass/ }));
    expect(onShow).toHaveBeenCalledOnce();
    expect(kids[4].textContent).toBe("Plain closing text.");
  });

  it("renders backtick spans as inline code without the backticks", () => {
    const { container } = render(
      <Lesson blocks={[{ type: "text", body: "In numpy, `@` is the matrix product and `*` is element-wise; $a*b$ stays math; a lone ` stays." }]}
        panelWidget={null} onShowWidget={() => {}} />,
    );
    const p = container.querySelector(".lesson p")!;
    expect([...p.querySelectorAll("code")].map((c) => c.textContent)).toEqual(["@", "*"]);
    expect(p.textContent).toMatch(/^In numpy, @ is the matrix product and \* is element-wise; /);
    expect(p.querySelector(".katex")).not.toBeNull();
    expect(p.textContent?.match(/`/g)).toHaveLength(1); // the unmatched one is kept as text
  });

  // R-sim-route-03.b
  it("shows list lines as real lists", () => {
    const show = (body: string) => {
      cleanup();
      return [...render(<Lesson blocks={[{ type: "text", body }]} panelWidget={null} onShowWidget={() => {}} />)
        .container.querySelector(".lesson")!.children];
    };
    const [lead, ul, tail, ol, ...rest] = show("Lead line:\n- rate $\\eta$\n- run `split`\nText after.\n1. first\n2. second");
    expect([lead, ul, tail, ol].map((e) => e.tagName)).toEqual(["P", "UL", "P", "OL"]);
    expect(rest).toEqual([]);
    expect([lead.textContent, tail.textContent]).toEqual(["Lead line:", "Text after."]);
    expect([...ul.children].map((e) => e.tagName)).toEqual(["LI", "LI"]);
    expect(ul.children[0].querySelector(".katex")).not.toBeNull();
    expect(ul.children[1].textContent).toBe("run split");
    expect(ul.children[1].querySelector("code")?.textContent).toBe("split");
    expect([...ol.children].map((e) => e.textContent)).toEqual(["first", "second"]);

    // Folded text: the markers are inside one line, so it stays a paragraph.
    const inline = "Compute z = 3 - 1 and repeat - see T08 1. of the list.";
    expect(show(inline).map((e) => [e.tagName, e.textContent])).toEqual([["P", inline]]);
  });
});
