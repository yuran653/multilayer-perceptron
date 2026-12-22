import type { Step, Trace } from "../api/widgets";

import type { ExplorerId } from "./explorers/Explorers";
import type { ServerId } from "./explorers/ServerWidgets";

export type WidgetId = "forward-pass" | "backward-pass" | "weight-update" | ExplorerId | ServerId;
export type NetworkWidgetId = "forward-pass" | "backward-pass" | "weight-update";

// One stop of the step-through. Every number comes from the backend's trace; this file only formats.
export type Phase = {
  title: string;
  tex: string;
  layer: "x" | "h" | "o" | "all";
  edges?: "W1" | "W2";
  dir?: "fwd" | "bwd";
  hidden?: number[];
  out?: number[];
  weights?: { W1: number[][]; W2: number[][] };
};

export const fmt = (v: number) => v.toFixed(4);
const vec = (v: number[]) => `\\begin{bmatrix}${v.map(fmt).join(" & ")}\\end{bmatrix}`;
const mat = (m: number[][]) => `\\begin{bmatrix}${m.map((r) => r.map(fmt).join(" & ")).join(" \\\\ ")}\\end{bmatrix}`;

export function phases(id: NetworkWidgetId, s: Step, t: Trace): Phase[] {
  const { forward: f, backward: b, update: u } = t;
  const y = s.label === "B" ? "\\begin{bmatrix}1 & 0\\end{bmatrix}" : "\\begin{bmatrix}0 & 1\\end{bmatrix}";
  const list: Phase[] = [
    { title: "Input", tex: `x = ${vec(s.net.x)}`, layer: "x" },
    { title: "Hidden pre-activation", tex: `z_1 = x W_1 + b_1 = ${vec(f.z1)}`, layer: "h", edges: "W1", dir: "fwd", hidden: f.z1 },
    { title: "Hidden activation", tex: `a_1 = \\sigma(z_1) = ${vec(f.a1)}`, layer: "h", hidden: f.a1 },
    { title: "Output pre-activation", tex: `z_2 = a_1 W_2 + b_2 = ${vec(f.z2)}`, layer: "o", edges: "W2", dir: "fwd", hidden: f.a1, out: f.z2 },
    { title: "Softmax", tex: `p = \\operatorname{softmax}(z_2) = ${vec(f.p)}`, layer: "o", out: f.p },
    { title: "Loss", tex: `y = ${y},\\quad L = -\\textstyle\\sum y \\log p = ${fmt(f.loss)}`, layer: "o", out: f.p },
  ];
  if (id === "forward-pass") return list;
  list.push(
    { title: "Output error", tex: `\\delta_2 = p - y = ${vec(b.delta2)}`, layer: "o", out: b.delta2 },
    {
      title: "Output-layer gradients",
      tex: `\\frac{\\partial L}{\\partial W_2} = a_1^\\top \\delta_2 = ${mat(b.dW2)},\\quad \\frac{\\partial L}{\\partial b_2} = ${vec(b.db2)}`,
      layer: "o", edges: "W2", dir: "bwd", out: b.delta2,
    },
    {
      title: "Hidden error",
      tex: `\\delta_1 = (\\delta_2 W_2^\\top) \\odot a_1 (1 - a_1) = ${vec(b.delta1)}`,
      layer: "h", edges: "W2", dir: "bwd", hidden: b.delta1,
    },
    {
      title: "Hidden-layer gradients",
      tex: `\\frac{\\partial L}{\\partial W_1} = x^\\top \\delta_1 = ${mat(b.dW1)},\\quad \\frac{\\partial L}{\\partial b_1} = ${vec(b.db1)}`,
      layer: "x", edges: "W1", dir: "bwd", hidden: b.delta1,
    },
  );
  if (id === "backward-pass") return list;
  const w = { W1: u.W1, W2: u.W2 };
  list.push(
    {
      title: "Weight update",
      tex: `\\eta = ${s.lr},\\quad W_1 \\leftarrow W_1 - \\eta \\frac{\\partial L}{\\partial W_1} = ${mat(u.W1)},\\quad W_2 \\leftarrow ${mat(u.W2)},\\quad b_1 \\leftarrow ${vec(u.b1)},\\quad b_2 \\leftarrow ${vec(u.b2)}`,
      layer: "all", weights: w,
    },
    { title: "Loss after the update", tex: `L = ${fmt(f.loss)} \\rightarrow ${fmt(t.loss_after)}`, layer: "o", weights: w },
  );
  return list;
}
