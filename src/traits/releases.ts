import type { TraitDefinition } from "./host";

export const RELEASES = "releases";

/** A prop an actor can release as a burst, such as Sonic dropping his rings. */
export interface Releases {
  /** The released prop's object ID; its own Scatter trait spreads the copies. */
  readonly prop: string;
}

/**
 * Releases: an actor that can drop a prop declares it here. The actor owns the trigger; the
 * prop's Scatter trait owns how the copies fly.
 */
export const releases: TraitDefinition<Releases> = {
  type: RELEASES,
  mount({ prop }) {
    return { capabilities: { [RELEASES]: { prop } satisfies Releases } };
  },
};
