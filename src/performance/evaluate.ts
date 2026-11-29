import { TICKS_PER_SECOND } from "../animation/clip";
import { TIMELINE_FPS, type Facing, type Frame } from "../blocking/types";
import type { MarkPosition } from "../sets/marks";
import type { Cue, DialogueCue, EscapeCue, FreezeCue, MoveCue } from "../screenplay/cues";
import { positionAt } from "../screenplay/evaluate";
import type { EscapeAnimator } from "../traits/escape-animation";
import type { EscapeTrajectory } from "../traits/escape-movement";

/** An actor at frame 0: where they stand and what they are doing, or offstage. */
export interface OpeningPose {
  readonly position: MarkPosition | undefined;
  readonly cycle: string;
  readonly facing: Facing;
}

/** What to draw for one actor at a frame. */
export interface ActorPose {
  readonly position: MarkPosition;
  readonly facing: Facing;
  readonly cycle: string;
  /** Ticks (60 Hz) into the cycle, for sampleClip. */
  readonly tick: number;
}

export interface Caption {
  readonly speaker: string;
  readonly offscreen: boolean;
  readonly text: string;
}

export interface SceneState {
  readonly frame: Frame;
  /** Actors on stage; offstage actors are absent. */
  readonly actors: ReadonlyMap<string, ActorPose>;
  readonly captions: readonly Caption[];
}

interface PoseState {
  cycle: string;
  /** Frame the cycle started on. */
  since: Frame;
  /** Set while frozen: the tick the pose is held at. */
  heldTick: number | undefined;
  facing: Facing;
}

const ticksAt = (state: PoseState, frame: Frame) =>
  state.heldTick ?? ((frame - state.since) * TICKS_PER_SECOND) / TIMELINE_FPS;

/** What an actor's traits contribute to evaluation, looked up by capability by the caller. */
export interface ActorBehaviours {
  readonly escape?: EscapeTrajectory;
  readonly escapePose?: EscapeAnimator;
}

/** How each kind of cue changes an actor's pose, by cue type. Dialogue has no pose rule. */
interface PoseRule {
  readonly at: (cue: Cue) => Frame;
  /**
   * While this is the actor's latest cue, decide the whole pose from the actor's behaviours
   * (null for offstage). Undefined means the actor lacks the behaviour; evaluate as usual.
   */
  readonly pose?: (
    cue: Cue,
    frame: Frame,
    behaviours: ActorBehaviours,
  ) => ActorPose | null | undefined;
  /** Apply the cue at its frame. */
  readonly begin: (cue: Cue, state: PoseState) => void;
  /** Apply anything that happens later in the cue (such as arriving), up to a frame. */
  readonly settle?: (cue: Cue, state: PoseState, frame: Frame, rest: string) => void;
}

const travelFacing = (move: MoveCue): Facing | undefined =>
  !move.from || move.to.x === move.from.x ? undefined : move.to.x > move.from.x ? "right" : "left";

const moveRule: PoseRule = {
  at: (cue) => (cue as MoveCue).start,
  begin: (cue, state) => {
    const move = cue as MoveCue;
    state.cycle = move.cycle;
    state.since = move.start;
    state.heldTick = undefined;
    state.facing = travelFacing(move) ?? state.facing;
  },
  settle: (cue, state, frame, rest) => {
    const move = cue as MoveCue;
    if (frame < move.arrive) return;
    // On arrival: rest, holding the travel facing unless blocking overrides it.
    state.cycle = rest;
    state.since = move.arrive;
    state.facing = move.arrivalFacing ?? state.facing;
  },
};

/** An escape: the actor's Escape Movement places it and its Escape Animation poses it. */
const escapeRule: PoseRule = {
  at: (cue) => (cue as EscapeCue).start,
  begin: () => {},
  pose: (cue, frame, { escape, escapePose }) => {
    if (!escape || !escapePose) return undefined;
    const sample = escape.sample(cue as EscapeCue, frame);
    if (sample.phase === "gone") return null;
    const { clip, tick } = escapePose.pose(sample);
    return { position: sample.position, facing: sample.facing, cycle: clip, tick };
  },
};

const poseRules: ReadonlyMap<Cue["type"], PoseRule> = new Map<Cue["type"], PoseRule>([
  ["escape", escapeRule],
  ["entrance", moveRule],
  ["exit", moveRule],
  [
    "freeze",
    {
      at: (cue) => (cue as FreezeCue).at,
      // Hold the pose evaluated at the freeze frame until a later cue changes it.
      begin: (cue, state) => {
        state.heldTick = ticksAt(state, (cue as FreezeCue).at);
      },
    },
  ],
]);

/** One actor's pose at a frame, or undefined when offstage. */
export function actorPoseAt(
  cues: readonly Cue[],
  actor: string,
  frame: Frame,
  opening: OpeningPose,
  behaviours: ActorBehaviours = {},
): ActorPose | undefined {
  const state: PoseState = {
    cycle: opening.cycle,
    since: 0,
    heldTick: undefined,
    facing: opening.facing,
  };
  const events = cues
    .flatMap((cue) => {
      const rule = poseRules.get(cue.type);
      return cue.actor === actor && rule ? [{ cue, rule, at: rule.at(cue) }] : [];
    })
    .filter(({ at }) => at <= frame)
    .sort((a, b) => a.at - b.at);
  const latest = events.at(-1);
  const decided = latest?.rule.pose?.(latest.cue, frame, behaviours);
  if (decided !== undefined) return decided ?? undefined;
  const position = positionAt(cues, actor, frame, opening.position);
  if (!position) return undefined;
  events.forEach(({ cue, rule }, index) => {
    rule.begin(cue, state);
    // Settle up to the next cue (which interrupts this one) or the frame being evaluated.
    const until = index + 1 < events.length ? events[index + 1].at : frame;
    rule.settle?.(cue, state, Math.min(until, frame), opening.cycle);
  });
  return { position, facing: state.facing, cycle: state.cycle, tick: ticksAt(state, frame) };
}

/** When each kind of cue is active, and the caption it shows, by cue type. */
interface TimingRule {
  readonly span: (cue: Cue) => readonly [Frame, Frame];
  readonly caption?: (cue: Cue) => Caption;
}

const timingRules: ReadonlyMap<Cue["type"], TimingRule> = new Map<Cue["type"], TimingRule>([
  [
    "dialogue",
    {
      span: (cue) => [(cue as DialogueCue).start, (cue as DialogueCue).end],
      caption: (cue) => {
        const { speaker, offscreen, text } = cue as DialogueCue;
        return { speaker, offscreen, text };
      },
    },
  ],
  ["freeze", { span: (cue) => [(cue as FreezeCue).at, (cue as FreezeCue).at] }],
  ["entrance", { span: (cue) => [(cue as MoveCue).start, (cue as MoveCue).arrive] }],
  ["exit", { span: (cue) => [(cue as MoveCue).start, (cue as MoveCue).arrive] }],
]);

/** Everything on stage at a frame. Depends only on the cues and the frame. */
export function evaluateScene(
  cues: readonly Cue[],
  openings: ReadonlyMap<string, OpeningPose>,
  frame: Frame,
  behaviours: ReadonlyMap<string, ActorBehaviours> = new Map(),
): SceneState {
  const actors = new Map<string, ActorPose>();
  for (const [actor, opening] of openings) {
    const pose = actorPoseAt(cues, actor, frame, opening, behaviours.get(actor));
    if (pose) actors.set(actor, pose);
  }
  const captions = cues.flatMap((cue) => {
    const rule = timingRules.get(cue.type);
    const [start, end] = rule?.span(cue) ?? [0, 0];
    return rule?.caption && start <= frame && frame < end ? [rule.caption(cue)] : [];
  });
  return { frame, actors, captions };
}

/** The last frame any cue uses, so a shot knows its length. */
export function sceneLength(cues: readonly Cue[]): Frame {
  return cues.reduce(
    (last, cue) => Math.max(last, timingRules.get(cue.type)?.span(cue)[1] ?? 0),
    0,
  );
}
