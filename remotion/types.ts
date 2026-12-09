import type { DesignData } from "../engine/design";
import type { GraphicSpec } from "./graphics/spec";

/** What a layer draws: a designed look's page with its data (engine/design-page.ts), or one of our motion graphics. */
export type LayerContent = { comp: "design"; look: string; data: DesignData } | { comp: "graphic"; spec: GraphicSpec };

/** A drawing in a batch: what it draws (at the edit's full size), and the first of the rows the batch captures. */
export type BatchJob = { content: LayerContent; width: number; height: number; y: number };

export type BatchProps = {
  jobs: BatchJob[];
  /** Each captured frame, in order: which drawing, at which moment (seconds since that drawing starts). */
  frames: Array<[job: number, t: number]>;
};

/** A look drawing to measure before it's rendered: the rows it uses, and which of its frames differ from the one before. */
export type MeasureJob = { look: string; data: DesignData; width: number; height: number; fps: number; frames: number; band: boolean };

export type MeasureResult = { y: number; h: number; changing: number[] };

export type MeasureProps = { jobs: MeasureJob[]; results?: MeasureResult[] };
