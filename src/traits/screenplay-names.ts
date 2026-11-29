import type { TraitDefinition } from "./host";

export const SCREENPLAY_NAMES = "screenplay-names";

/** The names and aliases a screenplay may use for this actor, matched ignoring case. */
export const screenplayNames: TraitDefinition<{ names: readonly string[] }> = {
  type: "screenplay-names",
  mount({ names }) {
    return { capabilities: { [SCREENPLAY_NAMES]: names } };
  },
};
