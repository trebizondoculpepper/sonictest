import type { Frame } from "../blocking/types";
import type { GestureCue } from "../screenplay/cues";
import type { TraitDefinition } from "./host";

export const GESTURE = "gesture";

export interface GesturePlayer {
  /** The gesture's pose while it plays, or undefined once it has ended. */
  sample(cue: GestureCue, frame: Frame): { cycle: string; since: Frame } | undefined;
}

/**
 * Plays a timed gesture over whatever the actor's blocking is doing. When it ends, the actor
 * shows their blocking pose again: resting where they stand, or still moving if a move is under
 * way.
 */
export const gesture: TraitDefinition<Record<string, never>> = {
  type: GESTURE,
  mount() {
    const player: GesturePlayer = {
      sample: (cue, frame) =>
        frame >= cue.start && frame < cue.end ? { cycle: cue.cycle, since: cue.start } : undefined,
    };
    return { capabilities: { [GESTURE]: player } };
  },
};
