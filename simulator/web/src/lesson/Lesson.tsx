import katex from "katex";
import { Fragment } from "react";
import "katex/dist/katex.min.css";
import type { Block } from "../api/topic";
import { FigureBlock } from "../figures/Figures";
import { useT } from "../i18n";
import { Widget } from "../widgets/Widget";
import type { WidgetId } from "../widgets/phases";

const tex = (src: string, displayMode: boolean) => katex.renderToString(src, { displayMode, throwOnError: false });

// Backtick spans outside math are inline code, shown without the backticks; an unmatched backtick stays as text.
const code = (text: string) => {
  const parts = text.split("`");
  return parts.length % 2 ? parts.map((p, j) => (j % 2 ? <code key={j}>{p}</code> : p)) : text;
};

// Splits text on unescaped `$` (the same rule as the content tests): odd parts are math, `\$` is a dollar.
export function MathText({ text }: { text: string }) {
  const parts: string[] = [""];
  for (let i = 0; i < text.length; i++) {
    const inMath = parts.length % 2 === 0;
    if (text[i] === "\\" && text[i + 1] === "$") {
      parts[parts.length - 1] += inMath ? "\\$" : "$";
      i++;
    } else if (text[i] === "$") parts.push("");
    else parts[parts.length - 1] += text[i];
  }
  return (
    <>
      {parts.map((p, k) =>
        k % 2 ? <span key={k} dangerouslySetInnerHTML={{ __html: tex(p, false) }} /> : <Fragment key={k}>{code(p)}</Fragment>,
      )}
    </>
  );
}

// panelWidget is the topic's widget, already live in the widget panel: a block naming it points there
// instead of mounting a second copy with its own state.
export function Lesson({ blocks, panelWidget, onShowWidget }: {
  blocks: Block[]; panelWidget: WidgetId | null; onShowWidget: () => void;
}) {
  const tr = useT();
  return (
    <div className="lesson">
      {blocks.map((b, k) => {
        switch (b.type) {
          case "text":
            return <p key={k}><MathText text={b.body} /></p>;
          case "formula":
            return <div key={k} className="formula" dangerouslySetInnerHTML={{ __html: tex(b.body, true) }} />;
          case "figure":
            return <figure key={k} className="figure"><FigureBlock id={b.body} /></figure>;
          case "widget":
            return b.body === panelWidget ? (
              <p key={k} className="widget-ref">
                <button type="button" onClick={onShowWidget}>▸ {tr.openWidget} {b.body}</button>
              </p>
            ) : (
              <Widget key={k} id={b.body as WidgetId} />
            );
        }
      })}
    </div>
  );
}
