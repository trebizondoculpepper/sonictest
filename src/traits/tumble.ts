import type { Facing, Frame } from "../blocking/types";
import type { TraitDefinition } from "./host";

export const TUMBLE = "tumble";

/** A short spin when an object is released: which pose it shows, for how long, how many turns. */
export interface TumbleSettings {
  /** A clip the object publishes, held while it tumbles. */
  readonly clip: string;
  /** How many frames the tumble lasts from the release. */
  readonly frames: Frame;
  /** Full turns over those frames. */
  readonly turns: number;
}

/** What a Tumble trait offers scene evaluation. */
export interface Tumbler {
  readonly clip: string;
  /**
   * The rotation (radians, counter-clockwise, about the sprite's centre) `elapsed` frames after
   * the release, rolling toward `facing`. Undefined before the release and once the tumble ends.
   */
  sample(elapsed: Frame, facing: Facing): number | undefined;
}

/**
 * Tumble: a frame-driven spin about the sprite's centre for the first frames of a release, such
 * as an animal's pop free. It depends only on the frames since the release, so scrubbing and
 * playback agree.
 */
export const tumble: TraitDefinition<TumbleSettings> = {
  type: TUMBLE,
  mount({ clip, frames, turns }) {
    const tumbler: Tumbler = {
      clip,
      sample: (elapsed, facing) =>
        elapsed < 0 || elapsed >= frames
          ? undefined
          : (facing === "right" ? -1 : 1) * 2 * Math.PI * turns * (elapsed / frames),
    };
    return { capabilities: { [TUMBLE]: tumbler } };
  },
};
