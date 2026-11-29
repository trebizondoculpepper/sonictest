import type { EscapePhase, EscapeSample } from "./escape-movement";
import type { TraitDefinition } from "./host";

/** A pose: a clip the object publishes, held at a tick (60 Hz) into it. */
export interface EscapePose {
  readonly clip: string;
  readonly tick: number;
}

export interface EscapeAnimationSettings {
  /** The pose for each phase of an escape while the animal is visible. */
  readonly poses: Readonly<Record<Exclude<EscapePhase, "gone">, EscapePose>>;
}

/** Chooses the sprite pose for an escape sample, and lists the clips it uses. */
export interface EscapeAnimator {
  pose(sample: EscapeSample): EscapePose;
  readonly clips: readonly string[];
}
export const ESCAPE_ANIMATION = "escape-animation";

/**
 * Escape Animation: picks the configured release, rising-hop or falling-hop pose from the
 * Escape Movement phase. Movement owns the position; this trait owns the sprite during the cue.
 */
export const escapeAnimation: TraitDefinition<EscapeAnimationSettings> = {
  type: "escape-animation",
  mount(settings) {
    const { poses } = settings;
    const animator: EscapeAnimator = {
      pose: (sample) => poses[sample.phase === "gone" ? "falling" : sample.phase],
      clips: escapeAnimationClips(settings),
    };
    return { capabilities: { [ESCAPE_ANIMATION]: animator } };
  },
};

/** The clips an Escape Animation configuration needs, for checking before rehearsal. */
export function escapeAnimationClips({ poses }: EscapeAnimationSettings) {
  return [...new Set(Object.values(poses).map(({ clip }) => clip))];
}
