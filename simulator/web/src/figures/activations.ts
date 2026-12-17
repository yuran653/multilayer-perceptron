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
  { label: string; f: (x: number) => number; df: (x: number) => number; y: [number, number]; desc: string }
> = {
  sigmoid: {
    label: "Sigmoid",
    f: sigmoid,
    df: sigmoidPrime,
    y: [-0.2, 1.2],
    desc: "Sigmoid squashes any input into (0, 1). Its derivative peaks at 0.25 at x = 0 and falls towards 0 for large |x|, which is why deep sigmoid nets suffer vanishing gradients.",
  },
  tanh: {
    label: "Tanh",
    f: tanh,
    df: tanhPrime,
    y: [-1.2, 1.2],
    desc: "Tanh squashes any input into (-1, 1) and is centred on 0. Its derivative peaks at 1 at x = 0 and falls towards 0 for large |x|.",
  },
  relu: {
    label: "ReLU",
    f: relu,
    df: reluPrime,
    y: [-0.5, 5],
    desc: "ReLU outputs 0 for negative inputs and x otherwise. Its derivative is 0 for x < 0 and 1 for x > 0, so gradients do not shrink for active units.",
  },
};
