import type { TraitDefinition } from "./host";

export const TURN = "turn";

/**
 * Turn: an actor that can turn on the spot to face somewhere. The sprite is mirrored to face
 * left or right, so this trait only declares the capability the turn step requires.
 */
export const turn: TraitDefinition<Record<string, never>> = {
  type: TURN,
  mount() {
    return { capabilities: { [TURN]: true } };
  },
};
