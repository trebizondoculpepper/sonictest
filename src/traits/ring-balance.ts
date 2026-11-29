import type { TraitDefinition } from "./host";

export const RING_BALANCE = "ring-balance";

/** How many rings an actor holds at the start of a scene. */
export interface RingBalance {
  readonly start: number;
}

/** Ring Balance: an actor that carries rings, which deduction cues take away at their frames. */
export const ringBalance: TraitDefinition<RingBalance> = {
  type: RING_BALANCE,
  mount({ start }) {
    return { capabilities: { [RING_BALANCE]: { start } satisfies RingBalance } };
  },
};
