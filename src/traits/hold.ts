import type { TraitDefinition } from "./host";

export const HOLD = "hold";

/** Where an actor carries what it picks up, relative to its own position (world units). */
export interface Hold {
  /** Forward of the actor (in the direction it faces) and up from its feet. */
  readonly anchor: { readonly forward: number; readonly up: number };
}

/** Hold: an actor that can pick another up and carry it at a configured hand anchor. */
export const hold: TraitDefinition<Hold> = {
  type: HOLD,
  mount({ anchor }) {
    return { capabilities: { [HOLD]: { anchor } satisfies Hold } };
  },
};
