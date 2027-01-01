// MediaPipe's WASM runtime prints harmless "INFO:" status lines through console.error, which dev tooling shows as errors.
const NOISE = /^INFO: Created TensorFlow Lite XNNPACK delegate/;
const MARK = "__mediapipeLogsQuieted";

export function quietMediapipeLogs() {
  if (typeof window === "undefined") return;
  const scope = window as unknown as Record<string, unknown>;
  if (scope[MARK]) return;
  scope[MARK] = true;
  const original = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    if (typeof args[0] === "string" && NOISE.test(args[0])) return;
    original(...args);
  };
}
