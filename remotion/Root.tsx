import { Composition } from "remotion";
import { Layers } from "./Layers";
import { measureLooks } from "./measure";
import type { BatchProps, MeasureProps } from "./types";

const Nothing = () => null;

/**
 * KivoEdit's Remotion compositions. Only our own components are registered: users and agents choose a template and
 * fill in its fields, they never send code (Remotion's licence, and the server's safety).
 *
 * Sizes and lengths here are placeholders: the worker passes each batch's real size and length (engine/remotion-render.ts).
 */
export function Root() {
  return (
    <>
      <Composition id="Layers" component={Layers} width={1080} height={1920} fps={30} durationInFrames={1} defaultProps={{ jobs: [], frames: [] } satisfies BatchProps} />
      <Composition id="Measure" component={Nothing} width={2} height={2} fps={1} durationInFrames={1} defaultProps={{ jobs: [] } satisfies MeasureProps} calculateMetadata={measureLooks} />
    </>
  );
}
