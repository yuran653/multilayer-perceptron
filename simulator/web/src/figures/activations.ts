export type ActivationName = "sigmoid" | "tanh" | "relu";

export const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));
export const sigmoidPrime = (x: number) => sigmoid(x) * (1 - sigmoid(x));
export const tanh = Math.tanh;
export const tanhPrime = (x: number) => 1 - Math.tanh(x) ** 2;
export const relu = (x: number) => Math.max(0, x);
// ReLU is not differentiable at 0; use 0 there, the usual convention.
export const reluPrime = (x: number) => (x > 0 ? 1 : 0);

export const ACTIVATIONS: Record<
  ActivationName,
  { label: string; f: (x: number) => number; df: (x: number) => number; y: [number, number]}
> = {
  sigmoid: {
    label: "Sigmoid",
    f: sigmoid,
    df: sigmoidPrime,
    y: [-0.2, 1.2],
  },
  tanh: {
    label: "Tanh",
    f: tanh,
    df: tanhPrime,
    y: [-1.2, 1.2],
  },
  relu: {
    label: "ReLU",
    f: relu,
    df: reluPrime,
    y: [-0.5, 5],
  },
};
