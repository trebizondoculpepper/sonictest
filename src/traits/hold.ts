import type { Facing, Frame } from "../blocking/types";
import type { HoldCue } from "../screenplay/cues";
import type { MarkPosition } from "../sets/marks";
import type { TraitDefinition } from "./host";

export const HOLD = "hold";

/** Where an actor's hand is, relative to where it stands, when facing right. */
export interface HoldSettings {
  readonly anchor: { readonly forward: number; readonly up: number };
}

/** What a carrier's Hold trait offers scene evaluation. */
export interface Hold extends HoldSettings {
  /**
   * Where the carried actor is at `frame`, given the carrier's pose then: at the hand anchor,
   * mirrored to the way the carrier faces and drawn just in front. Undefined outside the hold.
   */
  sample(
    cue: HoldCue,
    frame: Frame,
    carrier: { readonly position: MarkPosition; readonly facing: Facing },
  ): MarkPosition | undefined;
}

/** Hold: lets an actor carry another at a configured hand anchor for a cued frame range. */
export const hold: TraitDefinition<HoldSettings> = {
  type: HOLD,
  mount({ anchor }) {
    const holder: Hold = {
      anchor,
      sample: (cue, frame, { position, facing }) =>
        frame < cue.start || frame >= cue.end
          ? undefined
          : {
              x: position.x + (facing === "left" ? -anchor.forward : anchor.forward),
              y: position.y + anchor.up,
              z: position.z + 0.01,
            },
    };
    return { capabilities: { [HOLD]: holder } };
  },
};
