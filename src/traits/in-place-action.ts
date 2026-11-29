import type { TraitDefinition } from "./host";

export const IN_PLACE_ACTION = "in-place-action";

/** An action an object plays where it stands, then holds on its last frame. */
export interface InPlaceAction {
  /** The clip to play, one the object publishes. */
  readonly cycle: string;
  /** What a rehearsal control calls it, such as "Spin". */
  readonly label: string;
}

/**
 * In-Place Action: an object, such as the goal signpost, that can play one configured clip on the
 * spot and hold its final frame. Rooms discover it and offer a control; their blocking supplies
 * where the object stands and how long the action lasts.
 */
export const inPlaceAction: TraitDefinition<InPlaceAction> = {
  type: IN_PLACE_ACTION,
  mount({ cycle, label }) {
    return { capabilities: { [IN_PLACE_ACTION]: { cycle, label } satisfies InPlaceAction } };
  },
};
