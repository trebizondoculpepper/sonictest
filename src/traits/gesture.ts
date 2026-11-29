import type { Frame } from "../blocking/types";
import type { GestureCue } from "../screenplay/cues";
import type { TraitDefinition } from "./host";

export const GESTURE = "gesture";

export interface GesturePlayer {
  sample(cue: GestureCue, frame: Frame, openingCycle: string): { cycle: string; since: Frame };
}

/** Plays a timed gesture and returns to the actor's configured rest cycle. */
export const gesture: TraitDefinition<{ restCycle?: string }> = {
  type: GESTURE,
  mount({ restCycle }) {
    const player: GesturePlayer = {
      sample: (cue, frame, openingCycle) =>
        frame < cue.end
          ? { cycle: cue.cycle, since: cue.start }
          : { cycle: restCycle ?? openingCycle, since: cue.end },
    };
    return { capabilities: { [GESTURE]: player } };
  },
};
