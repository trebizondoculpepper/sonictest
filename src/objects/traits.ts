import { impact } from "../traits/impact";
import { inPlaceAction } from "../traits/in-place-action";
import { secondMark } from "../traits/second-mark";
import { stageLayer } from "../traits/stage-layer";
import { tumble } from "../traits/tumble";
import { animationClips } from "../traits/animation-clips";
import { TraitRegistry } from "../traits/host";
import { screenplayNames } from "../traits/screenplay-names";
import { fallingWaterPreview } from "../traits/falling-water-preview";
import { escapeMovement } from "../traits/escape-movement";
import { escapeAnimation } from "../traits/escape-animation";

import { gesture } from "../traits/gesture";
import { turn as turnTrait } from "../traits/turn";
import { scatter } from "../traits/scatter";
import { releases } from "../traits/releases";
import { hold } from "../traits/hold";
import { ringBalance } from "../traits/ring-balance";
import { restPose } from "../traits/rest-pose";
import { particleBurst } from "../traits/particle-burst";
import { sheetSources } from "../sprites/assets";

/** Every trait an object definition may declare. */
export function objectTraitRegistry() {
  return new TraitRegistry()
    .register(animationClips())
    .register(screenplayNames)
    .register(fallingWaterPreview)
    .register(escapeMovement)
    .register(escapeAnimation)
    .register(tumble)
    .register(gesture)
    .register(turnTrait)
    .register(scatter)
    .register(releases)
    .register(hold)
    .register(ringBalance)
    .register(restPose)
    .register(impact)
    .register(inPlaceAction)
    .register(secondMark)
    .register(stageLayer)
    .register(particleBurst((asset) => sheetSources.get(asset)));
}
