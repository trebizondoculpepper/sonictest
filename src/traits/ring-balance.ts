import type { Frame } from "../blocking/types";
import type { DeductCue } from "../screenplay/cues";
import type { TraitDefinition } from "./host";

export const RING_BALANCE = "ring-balance";

/** How many rings an actor holds at the start of a scene. */
export interface RingBalanceSettings {
  readonly start: number;
}

/** An actor's ring count, sampled at a frame from its deduction cues. */
export interface RingBalance {
  readonly start: number;
  /** The balance at `frame`: the start less every deduction made by then. */
  sample(deductions: readonly DeductCue[], frame: Frame): number;
}

/** Ring Balance: an actor that carries rings, which deduction cues take away at their frames. */
export const ringBalance: TraitDefinition<RingBalanceSettings> = {
  type: RING_BALANCE,
  mount({ start }) {
    const balance: RingBalance = {
      start,
      sample: (deductions, frame) =>
        deductions.reduce((rings, { at, amount }) => (at <= frame ? rings - amount : rings), start),
    };
    return { capabilities: { [RING_BALANCE]: balance } };
  },
};
