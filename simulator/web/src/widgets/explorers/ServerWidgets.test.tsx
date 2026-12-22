import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { LangContext } from "../../i18n";
import { Widget } from "../Widget";
import { SERVER_IDS } from "./ServerWidgets";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

// A body no formula would produce, so the widget can only show it by taking the backend's numbers.
const RESULTS: Record<string, unknown> = {
  minibatch: { batches_per_epoch: 77, last_batch_size: 5, updates: 999, first_epoch: [[3, 1], [2, 0]] },
  "init-lab": { weights: [[0.1], [0.2]], activations: [0.4242, 0.4242], deltas: [0.2, 0.2], symmetric: true },
  normalize: { features: ["radius"], mean: [13.37], std: [2.5], train_mean_after: [0], train_std_after: [1], train_idx: [], val_idx: [], leak: true },
  "split-seed": { train: [0, 1], val: [2, 3], val_malignant: 4 },
};

// R-sim-widgets-05.h
test("server widgets show backend numbers", async () => {
  for (const id of SERVER_IDS) {
    const fn = vi.fn(async (url: string) => (url === `/api/widgets/${id}` ? json(RESULTS[id]) : json({ error: "nope" }, 404)));
    vi.stubGlobal("fetch", fn);
    const { container } = render(<Widget id={id} />);
    const want = { minibatch: /77.*999/, "init-lab": /0\.424/, normalize: /13\.37/, "split-seed": /2 3.*M: 4/ }[id]!;
    await waitFor(() => expect(container.textContent).toMatch(want));
    expect(container.querySelector("[role=img]")?.getAttribute("aria-label")!.length ?? 99).toBeGreaterThan(20);
    cleanup();
  }
});

test("server widget shows the backend error and Thai labels", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => json({ error: "batch_size: must be between 1 and 10" }, 400)));
  render(<LangContext.Provider value="th"><Widget id="minibatch" /></LangContext.Provider>);
  expect(screen.getByLabelText("มินิแบตช์")).toBeTruthy();
  expect((await screen.findByRole("alert")).textContent).toContain("batch_size: must be between");
  fireEvent.change(screen.getAllByRole("slider")[0], { target: { value: "20" } });
});

// R-sim-widgets-05.j
test("init lab says when identical units stay identical", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => json(RESULTS["init-lab"])));
  const en = render(<Widget id="init-lab" />);
  await waitFor(() => expect(en.container.textContent).toContain("only if the weights leaving them are equal too"));
  en.unmount();
  const th = render(<LangContext.Provider value="th"><Widget id="init-lab" /></LangContext.Provider>);
  await waitFor(() => expect(th.container.textContent).toContain("เฉพาะเมื่อค่าน้ำหนักที่ออกจากหน่วยเหล่านั้นเท่ากันด้วย"));
});
