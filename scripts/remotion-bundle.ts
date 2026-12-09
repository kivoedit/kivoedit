// Builds the Remotion bundle (our compositions plus the fonts) once. The Docker image runs this at build time and the
// worker reads it from REMOTION_BUNDLE; without that setting the worker builds one itself, cached by the sources' hash.
//   npm run remotion:bundle -- <outDir>     (default .remotion-bundle)
import path from "node:path";
import { buildRemotionBundle } from "../engine/remotion-render";

const out = path.resolve(process.argv[2] ?? ".remotion-bundle");
const t0 = performance.now();
await buildRemotionBundle(out);
console.log(`Remotion bundle in ${out} (${((performance.now() - t0) / 1000).toFixed(1)}s)`);
