import { scatterAt, type ScatteredProp, type ScatterSettings } from "../effects/scatter";
import type { ScatterCue } from "../screenplay/cues";
import type { Frame } from "../blocking/types";
import type { TraitDefinition } from "./host";

/** What a prop's Scatter trait offers scene evaluation. */
export interface Scatterer {
  readonly settings: ScatterSettings;
  /** The props of a release at a frame, positioned in the world. */
  sample(cue: ScatterCue, frame: Frame): (ScatteredProp & { position: ScatterCue["release"] })[];
  /** The frame the last prop is hidden. */
  end(cue: ScatterCue): Frame;
}

export const SCATTER = "scatter";

/**
 * Scatter: lets a prop be released as a burst of copies that fan out, bounce and despawn.
 * Each attachment carries its own count, speeds, bounce and lifetime.
 */
export const scatter: TraitDefinition<ScatterSettings> = {
  type: SCATTER,
  mount(settings) {
    const scatterer: Scatterer = {
      settings,
      sample: (cue, frame) =>
        scatterAt(settings, frame - cue.start).map((prop) => ({
          ...prop,
          position: {
            x: cue.release.x + prop.x,
            y: cue.release.y + prop.y,
            z: cue.release.z,
          },
        })),
      end: (cue) => cue.start + settings.lifetime,
    };
    return { capabilities: { [SCATTER]: scatterer } };
  },
};
