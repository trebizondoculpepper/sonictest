import { TICKS_PER_SECOND } from "../animation/clip";
import { TIMELINE_FPS, type Facing, type Frame } from "../blocking/types";
import type { MarkPosition } from "../sets/marks";
import type {
  CaptionPlacement,
  Cue,
  DialogueCue,
  EscapeCue,
  FreezeCue,
  GestureCue,
  MoveCue,
  PlaceholderCue,
} from "../screenplay/cues";
import { positionAt } from "../screenplay/evaluate";
import type { EscapeAnimator } from "../traits/escape-animation";
import type { EscapeTrajectory } from "../traits/escape-movement";

import type { GesturePlayer } from "../traits/gesture";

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
  /** The speaking actor, for above-actor placement. */
  readonly actor: string;
  readonly placement: CaptionPlacement;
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
  readonly gesture?: GesturePlayer;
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
  /** A later cue of this kind holds a pose decided by an earlier cue (a freeze) instead of ending it. */
  readonly holdsDecidedPose?: boolean;
  /** Apply the cue at its frame. */
  readonly begin: (cue: Cue, state: PoseState) => void;
  /**
   * For a cue that plays over whatever the blocking is doing (a gesture), the pose it shows at a
   * frame while active, or undefined once it has finished. Such cues don't interrupt the cues
   * around them: a move keeps moving and still arrives underneath a gesture.
   */
  readonly overlay?: (
    cue: Cue,
    frame: Frame,
    behaviours: ActorBehaviours,
  ) => { cycle: string; since: Frame } | undefined;
  /** For an overlay: the frame it ends, after which the blocking pose shows again. */
  readonly ends?: (cue: Cue) => Frame;
  /** Apply anything that happens later in the cue (such as arriving), up to a frame. */
  readonly settle?: (
    cue: Cue,
    state: PoseState,
    frame: Frame,
    rest: string,
    behaviours: ActorBehaviours,
  ) => void;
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
    "gesture",
    {
      at: (cue) => (cue as GestureCue).start,
      begin: () => {},
      overlay: (cue, frame, { gesture }) => gesture?.sample(cue as GestureCue, frame),
      ends: (cue) => (cue as GestureCue).end,
    },
  ],
  [
    "freeze",
    {
      at: (cue) => (cue as FreezeCue).at,
      holdsDecidedPose: true,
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
  const started = cues
    .flatMap((cue) => {
      const rule = poseRules.get(cue.type);
      return cue.actor === actor && rule ? [{ cue, rule, at: rule.at(cue) }] : [];
    })
    .filter(({ at }) => at <= frame)
    .sort((a, b) => a.at - b.at);
  const events = started.filter(({ rule }) => !rule.overlay);
  const overlays = started.filter(({ rule }) => rule.overlay);
  // The latest overlay (a gesture) started by `at` that is still showing then, if any, shown
  // over the state. Overlays started at or before `heldAt` are already part of a held pose.
  const showOverlay = (at: Frame, heldAt: Frame) => {
    for (const overlay of overlays.toReversed()) {
      if (overlay.at > at) continue;
      if (overlay.at <= heldAt) return;
      const shown = overlay.rule.overlay!(overlay.cue, at, behaviours);
      if (!shown) continue;
      Object.assign(state, shown);
      state.heldTick = undefined;
      return;
    }
  };
  // A cue that decides the whole pose (an escape) is evaluated up to the next cue, which then
  // either holds that pose (a freeze) or takes over from the usual state.
  let decided: ActorPose | null | undefined;
  let lastHold = -Infinity;
  events.forEach(({ cue, rule, at }, index) => {
    const until = Math.min(index + 1 < events.length ? events[index + 1].at : frame, frame);
    const pose = rule.pose?.(cue, until, behaviours);
    if (pose !== undefined) {
      decided = pose;
      return;
    }
    if (decided !== undefined && rule.holdsDecidedPose) return;
    decided = undefined;
    // A held pose (a freeze) holds whatever is showing at its frame, including a gesture.
    if (rule.holdsDecidedPose) {
      showOverlay(at, lastHold);
      lastHold = at;
    }
    rule.begin(cue, state);
    rule.settle?.(cue, state, until, opening.cycle, behaviours);
  });
  if (decided !== undefined) return decided ?? undefined;
  // An overlay that starts after a held pose (a freeze) is a later cue that changes the pose, so
  // it releases the hold; once it ends, the blocking pose animates again from its end.
  const release = overlays.findLast(({ at }) => at > lastHold);
  if (release && state.heldTick !== undefined) {
    const end = release.rule.ends?.(release.cue) ?? release.at;
    state.heldTick = undefined;
    state.since = Math.max(state.since, end);
  }
  // The latest active overlay shows its pose, unless a held pose (a freeze) began with or after it.
  showOverlay(frame, lastHold);
  const position = positionAt(cues, actor, frame, opening.position, behaviours);
  if (!position) return undefined;
  return { position, facing: state.facing, cycle: state.cycle, tick: ticksAt(state, frame) };
}

/** The label a rehearsal caption gives each kind of placeholder. */
const placeholderLabels: Record<PlaceholderCue["kind"], string> = {
  pending: "[PENDING]",
  "missing-animation": "[MISSING ANIMATION]",
  "stand-in": "[STAND-IN]",
};

/** When each kind of cue is active, and the caption it shows, by cue type. */
interface TimingRule {
  readonly span: (
    cue: Cue,
    behaviours: ReadonlyMap<string, ActorBehaviours>,
  ) => readonly [Frame, Frame];
  readonly caption?: (cue: Cue) => Caption;
}

const timingRules: ReadonlyMap<Cue["type"], TimingRule> = new Map<Cue["type"], TimingRule>([
  [
    "dialogue",
    {
      span: (cue) => [(cue as DialogueCue).start, (cue as DialogueCue).end],
      caption: (cue) => {
        const { speaker, offscreen, text, actor, placement } = cue as DialogueCue;
        return { speaker, offscreen, text, actor, placement: placement ?? "subtitle" };
      },
    },
  ],
  ["gesture", { span: (cue) => [(cue as GestureCue).start, (cue as GestureCue).end] }],
  ["freeze", { span: (cue) => [(cue as FreezeCue).at, (cue as FreezeCue).at] }],
  ["entrance", { span: (cue) => [(cue as MoveCue).start, (cue as MoveCue).arrive] }],
  ["exit", { span: (cue) => [(cue as MoveCue).start, (cue as MoveCue).arrive] }],
  // An escape lasts until the actor's Escape Movement says it finishes.
  [
    "escape",
    {
      span: (cue, behaviours) => {
        const escape = cue as EscapeCue;
        return [escape.start, behaviours.get(escape.actor)?.escape?.end(escape) ?? escape.start];
      },
    },
  ],
  // Placeholders keep their authored frames, so the scene runs through them, and caption what
  // is missing or standing in for the length of the beat.
  [
    "placeholder",
    {
      span: (cue) => [(cue as PlaceholderCue).start, (cue as PlaceholderCue).end],
      caption: (cue) => {
        const { kind, description, actor } = cue as PlaceholderCue;
        return {
          speaker: placeholderLabels[kind],
          offscreen: false,
          text: description,
          actor: actor ?? "",
          placement: "subtitle",
        };
      },
    },
  ],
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
    const [start, end] = rule?.span(cue, behaviours) ?? [0, 0];
    return rule?.caption && start <= frame && frame < end ? [rule.caption(cue)] : [];
  });
  return { frame, actors, captions };
}

/** The last frame any cue uses, so a shot knows its length. */
export function sceneLength(
  cues: readonly Cue[],
  behaviours: ReadonlyMap<string, ActorBehaviours> = new Map(),
): Frame {
  return cues.reduce(
    (last, cue) => Math.max(last, timingRules.get(cue.type)?.span(cue, behaviours)[1] ?? 0),
    0,
  );
}
