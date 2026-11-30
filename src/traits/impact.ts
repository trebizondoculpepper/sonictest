import type { TraitDefinition } from "./host";

export const IMPACT = "impact";

/** Which effect plays when an actor is struck, and how far above their feet it bursts. */
export interface Impact {
  /** The effect's object ID, such as "impact-stars"; it needs the Particle Burst trait. */
  readonly effect: string;
  /** World units above the actor's anchor (their feet) where the burst is centred. */
  readonly above: number;
}

/**
 * Impact: an actor that shows a hit effect when a direction says they're struck, such as stars
 * from Mario's head. The effect object owns how the burst looks; this trait says where it goes.
 */
export const impact: TraitDefinition<Impact> = {
  type: IMPACT,
  mount({ effect, above }) {
    return { capabilities: { [IMPACT]: { effect, above } satisfies Impact } };
  },
};
