import type { TraitDefinition } from "./host";

export const REST_POSE = "rest-pose";

/** The clip an actor holds while standing between cues. */
export interface RestPose {
  readonly cycle: string;
}

/**
 * Rest Pose: an actor that doesn't stand in an "idle" clip declares the clip it holds while
 * standing (Caterkiller's compact pose, Rocky's freed pose), wherever it appears.
 */
export const restPose: TraitDefinition<RestPose> = {
  type: REST_POSE,
  mount(settings) {
    return { capabilities: { [REST_POSE]: { cycle: settings.cycle } satisfies RestPose } };
  },
};
