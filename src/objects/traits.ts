import { animationClips } from "../traits/animation-clips";
import { TraitRegistry } from "../traits/host";
import { screenplayNames } from "../traits/screenplay-names";

/** Every trait an object definition may declare. */
export function objectTraitRegistry() {
  return new TraitRegistry().register(animationClips()).register(screenplayNames);
}
