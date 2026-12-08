// BiRefNet_lite on one frame, in its own process (engine/cutout.ts starts it). The model holds about 6 GB while it runs
// and blocks the thread it runs on, so it never runs inside the worker: this process does one frame and exits, which
// hands the memory straight back.
//
//   node engine/subject-child.mjs <model.onnx> <in.rgb: 1024x1024 rgb24> <out.gray: 1024x1024 grey>
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";

const [model, inFile, outFile] = process.argv.slice(2);
if (!model || !inFile || !outFile) {
  console.error("usage: subject-child.mjs <model.onnx> <in.rgb> <out.gray>");
  process.exit(2);
}
const SIDE = 1024;
const MEAN = [0.485, 0.456, 0.406];
const STD = [0.229, 0.224, 0.225];

const ort = createRequire(import.meta.url)("onnxruntime-node");
const threads = Number(process.env.SUBJECT_THREADS) || Math.max(2, Math.min(8, os.cpus().length));
const t0 = performance.now();
// Measured on one frame (16-thread PC): the arena adds 1.2 GB (7.3 GB peak, against 6.0 GB without it) and the
// optimisation level makes no difference to memory, so the arena stays off unless SUBJECT_ARENA=on.
const session = await ort.InferenceSession.create(model, {
  intraOpNumThreads: threads,
  executionMode: "sequential",
  graphOptimizationLevel: "all",
  enableCpuMemArena: process.env.SUBJECT_ARENA === "on",
  enableMemPattern: false,
});
const t1 = performance.now();

const rgb = readFileSync(inFile);
const plane = SIDE * SIDE;
if (rgb.length !== plane * 3) {
  console.error(`expected ${plane * 3} bytes of rgb24, got ${rgb.length}`);
  process.exit(2);
}
const input = new Float32Array(3 * plane);
for (let i = 0; i < plane; i++) {
  for (let c = 0; c < 3; c++) input[c * plane + i] = (rgb[i * 3 + c] / 255 - MEAN[c]) / STD[c];
}
const res = await session.run({ [session.inputNames[0]]: new ort.Tensor("float32", input, [1, 3, SIDE, SIDE]) });
const out = res[session.outputNames[0]].data;
// The ONNX build returns logits; a build that already applies the sigmoid stays within 0..1.
let logits = false;
for (let i = 0; i < plane; i += 101) {
  if (out[i] < -0.01 || out[i] > 1.01) {
    logits = true;
    break;
  }
}
const alpha = new Uint8Array(plane);
for (let i = 0; i < plane; i++) {
  const p = logits ? 1 / (1 + Math.exp(-out[i])) : out[i];
  alpha[i] = p <= 0 ? 0 : p >= 1 ? 255 : Math.round(p * 255);
}
writeFileSync(outFile, alpha);
if (process.env.SUBJECT_DEBUG) {
  const ms = (a, b) => Math.round(b - a);
  console.error(`load ${ms(t0, t1)} ms, run ${ms(t1, performance.now())} ms, peak ${Math.round(process.resourceUsage().maxRSS / 1024)} MB`);
}
