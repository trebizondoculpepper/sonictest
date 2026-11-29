// Sprite clips as plain data, and the one evaluator that samples them by frame.
// Preview, scrubbing, and Performance Mode all call sampleClip, so the same clip and frame
// always give the same sprite frame.

/** Timing is counted in ticks of a fixed 60 Hz clock, independent of the output frame rate. */
export const TICKS_PER_SECOND = 60;

/** A rectangle on a sprite sheet, in sheet pixels. */
export interface SheetRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface ClipFrame {
  readonly rect: SheetRect;
  /** How long this frame shows, in 60 Hz ticks. */
  readonly ticks: number;
  /**
   * The sheet row where this frame's feet touch the ground, when it differs from the clip's
   * baseline (for example a passing pose drawn with its foot lower in the cell).
   */
  readonly ground?: number;
}

export type Facing = "left" | "right";

export interface Clip {
  readonly name: string;
  readonly label: string;
  readonly frames: readonly ClipFrame[];
  /** Loop back to the first frame, or hold the last frame after one pass. */
  readonly loop: boolean;
  /** The direction the sheet's drawings face. */
  readonly facing: Facing;
  /**
   * The sheet row where the feet (or the bottom of the ball) touch the ground. Each frame is
   * anchored at its horizontal centre on this line, so frames with different heights stay on
   * the same ground.
   */
  readonly baseline: number;
}

/** The displayed frame count, derived from the clip's own frame list. */
export function frameCount(clip: Clip) {
  return clip.frames.length;
}

/** Total length of one pass, in ticks. */
export function clipTicks(clip: Clip) {
  return clip.frames.reduce((sum, frame) => sum + frame.ticks, 0);
}

export interface ClipSample {
  /** Index into clip.frames. */
  readonly index: number;
  readonly frame: ClipFrame;
  /** Anchor point on the sheet: horizontal centre of the frame, on the clip baseline. */
  readonly anchor: { readonly x: number; readonly y: number };
  /** True once a play-once clip has reached and is holding its last frame. */
  readonly finished: boolean;
}

/**
 * Sample a clip at a time given in output frames at the given frame rate. The result depends
 * only on the arguments, so playing through a frame and jumping straight to it agree.
 */
export function sampleClip(clip: Clip, frame: number, fps: number): ClipSample {
  if (clip.frames.length === 0) throw new Error(`Clip "${clip.name}" has no frames.`);
  if (!(fps > 0)) throw new Error(`Frame rate must be positive, got ${fps}.`);
  const total = clipTicks(clip);
  // Ticks may be fractional (a 24 fps frame lasts 2.5 ticks), so frame boundaries are compared
  // exactly; the small epsilon only absorbs floating-point error at a boundary.
  const elapsed = Math.max(0, (frame * TICKS_PER_SECOND) / fps + 1e-9);
  const finished = !clip.loop && elapsed >= total;
  let tick = clip.loop ? elapsed % total : elapsed;
  let index = 0;
  while (index < clip.frames.length - 1 && tick >= clip.frames[index].ticks) {
    tick -= clip.frames[index].ticks;
    index += 1;
  }
  const { rect } = clip.frames[index];
  return {
    index,
    frame: clip.frames[index],
    anchor: { x: rect.x + rect.width / 2, y: clip.frames[index].ground ?? clip.baseline },
    finished,
  };
}
