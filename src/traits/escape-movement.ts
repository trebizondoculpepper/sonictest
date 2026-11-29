import type { Facing, Frame } from "../blocking/types";
import type { EscapeCue } from "../screenplay/cues";
import type { MarkPosition } from "../sets/marks";
import type { TraitDefinition } from "./host";

/** One ballistic arc: how high it goes (world units) and how many frames it takes. */
export interface Arc {
  readonly height: number;
  readonly frames: Frame;
}

export interface EscapeMovementSettings {
  /** The vertical pop from the release point, landing where it started. */
  readonly pop: Arc;
  /** Each short hop toward the exit, and how far along the ground it carries the animal. */
  readonly hop: Arc & { readonly distance: number };
}

/** Where an escape has got to. "gone" means the animal has reached its exit mark. */
export type EscapePhase = "waiting" | "rising" | "falling" | "gone";

export interface EscapeSample {
  readonly position: MarkPosition;
  readonly facing: Facing;
  readonly phase: EscapePhase;
  /** 0 during the pop, then 1, 2, … for each hop. */
  readonly hop: number;
  /** Progress through the current arc, 0 to 1. */
  readonly progress: number;
}

/**
 * An object's escape path: where it is at a frame, and the frame it finishes. Other traits on
 * the object (such as Escape Animation) and the scene controller use it.
 */
export interface EscapeTrajectory {
  sample(cue: EscapeCue, frame: Frame): EscapeSample;
  end(cue: EscapeCue): Frame;
}
export const ESCAPE_MOVEMENT = "escape-movement";

/** Height of a ballistic arc at progress t (0 to 1). */
const arcHeight = (height: number, t: number) => 4 * height * t * (1 - t);

/**
 * The escape path at a frame, from the cue and settings alone: so playback, scrubbing and export
 * agree. Like the Mega Drive animals, the animal pops straight up from the release point and
 * lands, then hops toward the exit; sideways movement starts only after that first landing.
 */
export function sampleEscape(
  settings: EscapeMovementSettings,
  cue: EscapeCue,
  frame: Frame,
): EscapeSample {
  const direction = cue.exit.x >= cue.release.x ? 1 : -1;
  const facing: Facing = direction > 0 ? "right" : "left";
  const elapsed = frame - cue.start;
  const at = (x: number, height: number): MarkPosition => ({
    x,
    y: cue.release.y + height,
    z: cue.release.z,
  });
  const phaseOf = (t: number): EscapePhase => (t < 0.5 ? "rising" : "falling");

  if (elapsed < 0) return { position: cue.release, facing, phase: "waiting", hop: 0, progress: 0 };
  if (elapsed < settings.pop.frames) {
    const t = elapsed / settings.pop.frames;
    return {
      position: at(cue.release.x, arcHeight(settings.pop.height, t)),
      facing,
      phase: phaseOf(t),
      hop: 0,
      progress: t,
    };
  }

  const { hop } = settings;
  const distance = Math.abs(cue.exit.x - cue.release.x);
  const hops = Math.ceil(distance / hop.distance);
  const hopping = elapsed - settings.pop.frames;
  const index = Math.floor(hopping / hop.frames);
  if (index >= hops)
    return {
      position: { ...cue.exit, y: cue.release.y },
      facing,
      phase: "gone",
      hop: hops,
      progress: 1,
    };
  const t = (hopping - index * hop.frames) / hop.frames;
  const travelled = Math.min(distance, (index + t) * hop.distance);
  return {
    position: at(cue.release.x + direction * travelled, arcHeight(hop.height, t)),
    facing,
    phase: phaseOf(t),
    hop: index + 1,
    progress: t,
  };
}

/** The frame an escape finishes: after the pop and every hop needed to reach the exit. */
export function escapeEnd(settings: EscapeMovementSettings, cue: EscapeCue): Frame {
  const hops = Math.ceil(Math.abs(cue.exit.x - cue.release.x) / settings.hop.distance);
  return cue.start + settings.pop.frames + hops * settings.hop.frames;
}

/** Escape Movement: a configured ground escape the scene controller can cue on this animal. */
export const escapeMovement: TraitDefinition<EscapeMovementSettings> = {
  type: "escape-movement",
  mount(settings) {
    const trajectory: EscapeTrajectory = {
      sample: (cue, frame) => sampleEscape(settings, cue, frame),
      end: (cue) => escapeEnd(settings, cue),
    };
    return { capabilities: { [ESCAPE_MOVEMENT]: trajectory } };
  },
};
