import type { TraitDefinition } from "./host";

export const SECOND_MARK = "second-mark";

/**
 * Second Mark: an actor that can walk from their spot to a second named mark and back, such as
 * the officer stepping up to Mario with his baton. The trait declares the capability; a room's
 * blocking supplies the mark, the timing and the facing there.
 */
export const secondMark: TraitDefinition<Record<string, never>> = {
  type: SECOND_MARK,
  mount() {
    return { capabilities: { [SECOND_MARK]: true } };
  },
};
