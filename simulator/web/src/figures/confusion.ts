// M (malignant) is the positive class.
export type Counts = { tp: number; fp: number; fn: number; tn: number };
export type Metrics = { accuracy: number | null; precision: number | null; recall: number | null; f1: number | null };

const ratio = (a: number, b: number) => (b === 0 ? null : a / b);

/** null where the formula divides by zero. */
export function metrics({ tp, fp, fn, tn }: Counts): Metrics {
  const precision = ratio(tp, tp + fp);
  const recall = ratio(tp, tp + fn);
  const f1 = precision === null || recall === null ? null : ratio(2 * precision * recall, precision + recall);
  return { accuracy: ratio(tp + tn, tp + fp + fn + tn), precision, recall, f1 };
}
