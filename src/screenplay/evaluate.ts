import type { Frame } from "../blocking/types";
import type { MarkPosition } from "../sets/marks";
import type { Cue, EscapeCue, MoveCue } from "./cues";
import type { EscapeTrajectory } from "../traits/escape-movement";

/** A move in progress: where it puts the actor at a frame (undefined is offstage). */
interface Motion {
  sample(frame: Frame): MarkPosition | undefined;
}

/**
 * How one kind of cue affects where an actor is: the frame it takes effect, and the motion it
 * starts from the actor's current position (none means the actor holds still).
 */
interface MotionRule {
  readonly at: (cue: Cue) => Frame;
  readonly begin: (
    cue: Cue,
    from: MarkPosition | undefined,
    behaviours: MotionBehaviours,
  ) => Motion | undefined;
}

function travel(move: MoveCue, from: MarkPosition | undefined, leavesStage: boolean): Motion {
  const start = move.from ?? from;
  return {
    sample(frame) {
      if (leavesStage && frame >= move.arrive) return undefined;
      if (!start) return move.to;
      const t = Math.min(1, Math.max(0, (frame - move.start) / (move.arrive - move.start)));
      // Land exactly on the destination mark on arrival.
      if (t === 1) return move.to;
      return {
        x: start.x + (move.to.x - start.x) * t,
        y: start.y + (move.to.y - start.y) * t,
        z: start.z + (move.to.z - start.z) * t,
      };
    },
  };
}

/** Motion rules by cue type. Cue types without a rule (dialogue) never move an actor. */
/** Actor capabilities that drive motion, such as an escape path. Supplied by the caller. */
export interface MotionBehaviours {
  readonly escape?: EscapeTrajectory;
}

const motionRules: ReadonlyMap<Cue["type"], MotionRule> = new Map<Cue["type"], MotionRule>([
  // An escape follows the actor's own Escape Movement path; it leaves them offstage when done.
  [
    "escape",
    {
      at: (cue) => (cue as EscapeCue).start,
      begin: (cue, _from, { escape }) =>
        escape && {
          sample: (frame) => {
            const sample = escape.sample(cue as EscapeCue, frame);
            return sample.phase === "gone" ? undefined : sample.position;
          },
        },
    },
  ],
  // An entrance walks from its mark to its destination at constant speed.
  [
    "entrance",
    {
      at: (cue) => (cue as MoveCue).start,
      begin: (cue, from) => travel(cue as MoveCue, from, false),
    },
  ],
  // An exit walks from wherever the actor is and leaves them offstage on arrival.
  [
    "exit",
    {
      at: (cue) => (cue as MoveCue).start,
      begin: (cue, from) => travel(cue as MoveCue, from, true),
    },
  ],
  // A freeze holds the actor where they are.
  ["freeze", { at: (cue) => (cue as Extract<Cue, { type: "freeze" }>).at, begin: () => undefined }],
]);

/**
 * Where an actor is at a frame, from their opening position and the cues. It depends only on
 * the cues and the frame (never their order in the list or the screenplay), so scrubbing,
 * playback and the compiler agree. Each cue ends any motion in progress where it has got to.
 */
export function positionAt(
  cues: readonly Cue[],
  actor: string,
  frame: Frame,
  opening: MarkPosition | undefined,
  behaviours: MotionBehaviours = {},
): MarkPosition | undefined {
  const events = cues
    .flatMap((cue) => {
      const rule = motionRules.get(cue.type);
      return cue.actor === actor && rule ? [{ cue, rule, at: rule.at(cue) }] : [];
    })
    .filter(({ at }) => at <= frame)
    .sort((a, b) => a.at - b.at);

  let position = opening;
  let motion: Motion | undefined;
  for (const { cue, rule, at } of events) {
    if (motion) position = motion.sample(at);
    motion = rule.begin(cue, position, behaviours);
  }
  return motion ? motion.sample(frame) : position;
}
