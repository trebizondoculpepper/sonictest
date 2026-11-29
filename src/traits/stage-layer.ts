import type { TraitDefinition } from "./host";

export const STAGE_LAYER = "stage-layer";

/**
 * Where an object draws among others standing at the same depth on the walking line: higher
 * layers draw in front. Objects without the trait are on layer 0.
 */
export interface StageLayer {
  readonly layer: number;
}

/** Stage Layer: configures an object's draw order on the stage, such as a prop kept behind the cast. */
export const stageLayer: TraitDefinition<StageLayer> = {
  type: STAGE_LAYER,
  mount({ layer }) {
    return { capabilities: { [STAGE_LAYER]: { layer } satisfies StageLayer } };
  },
};
