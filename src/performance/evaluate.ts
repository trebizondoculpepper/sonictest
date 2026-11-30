import type { Burster } from "../traits/particle-burst";
import type { InPlaceAction } from "../traits/in-place-action";
import { TICKS_PER_SECOND } from "../animation/clip";
import { TIMELINE_FPS, type Facing, type Frame } from "../blocking/types";
import type { MarkPosition } from "../sets/marks";
import type {
  BurstCue,
  CaptionPlacement,
  Cue,
  DeductCue,
  DialogueCue,
  EscapeCue,
  FreezeCue,
  GestureCue,
  MoveCue,
  PlaceholderCue,
  ScatterCue,
  HoldCue,
  FaceCue,
} from "../screenplay/cues";
import { positionAt } from "../screenplay/evaluate";
import type { EscapeAnimator } from "../traits/escape-animation";
import type { EscapeTrajectory } from "../traits/escape-movement";
import type { Tumbler } from "../traits/tumble";

import type { GesturePlayer } from "../traits/gesture";
import type { Scatterer } from "../traits/scatter";
import type { Releases } from "../traits/releases";
import type { Hold } from "../traits/hold";
import type { RingBalance } from "../traits/ring-balance";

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
  /** Radians counter-clockwise about the sprite's centre, while a trait spins it. */
  readonly rotation?: number;
}

export interface Caption {
  readonly speaker: string;
  readonly offscreen: boolean;
  readonly text: string;
  /** The speaking actor, for above-actor placement. */
  readonly actor: string;
  readonly placement: CaptionPlacement;
}

/** One copy of a prop shown by an effect (such as a scattered ring), drawn like an actor. */
export interface EffectSprite {
  /** The prop's object ID, whose clips draw it. */
  readonly object: string;
  readonly position: MarkPosition;
  readonly cycle: string;
  readonly tick: number;
}

export interface SceneState {
  readonly frame: Frame;
  /** Actors on stage; offstage actors are absent. */
  readonly actors: ReadonlyMap<string, ActorPose>;
  /** Prop copies released by effects, such as scattered rings. */
  readonly effects: readonly EffectSprite[];
  /** Each ring-carrying actor's balance at the frame. */
  readonly balances: ReadonlyMap<string, number>;
  readonly captions: readonly Caption[];
}

interface PoseState {
  /** The blocking cycle: what the actor does when no gesture or freeze is showing. */
  cycle: string;
  /** Frame the cycle started on. */
  since: Frame;
  /** Set while frozen: the tick the pose is held at. */
  heldTick: number | undefined;
  /** Set while frozen: the cycle the pose is held in, when it isn't the blocking cycle. */
  heldCycle?: string;
  /** A gesture playing over the blocking, until it ends. */
  overlay?: { cycle: string; since: Frame };
  facing: Facing;
  /** The frame the facing was last set by the blocking (a move starting or arriving). */
  facingSince: Frame;
}

const ticksSince = (since: Frame, frame: Frame) =>
  ((frame - since) * TICKS_PER_SECOND) / TIMELINE_FPS;

/** What shows at a frame: a held pose, else a playing gesture, else the blocking cycle. */
function shown(state: PoseState, frame: Frame) {
  if (state.heldTick !== undefined) {
    return { cycle: state.heldCycle ?? state.cycle, tick: state.heldTick };
  }
  if (state.overlay) {
    return { cycle: state.overlay.cycle, tick: ticksSince(state.overlay.since, frame) };
  }
  return { cycle: state.cycle, tick: ticksSince(state.since, frame) };
}

/** What an actor's traits contribute to evaluation, looked up by capability by the caller. */
export interface ActorBehaviours {
  readonly gesture?: GesturePlayer;
  /** The clip the actor holds while standing, when it isn't the scene's default. */
  readonly rest?: string;
  /** For a prop that can be released as a burst of copies. */
  readonly scatter?: Scatterer;
  /** For an actor that can carry another: where it holds them. */
  readonly hold?: Hold;
  /** For an actor that carries rings: the balance it starts the scene with. */
  readonly ringBalance?: RingBalance;
  /** For an actor that can release a prop, such as Sonic dropping rings. */
  readonly releases?: Releases;
  readonly escape?: EscapeTrajectory;
  readonly escapePose?: EscapeAnimator;
  /** For an object that can play an action where it stands, such as the signpost's spin. */
  readonly inPlaceAction?: InPlaceAction;
  /** For a one-shot effect, such as impact stars, cued at a point. */
  readonly burst?: Burster;
  /** For an object that spins as it is released. */
  readonly tumble?: Tumbler;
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
    state.heldCycle = undefined;
    state.facing = travelFacing(move) ?? state.facing;
    state.facingSince = move.start;
  },
  settle: (cue, state, frame, rest) => {
    const move = cue as MoveCue;
    if (frame < move.arrive) return;
    // On arrival: rest, holding the travel facing unless blocking overrides it.
    state.cycle = rest;
    state.since = move.arrive;
    state.facing = move.arrivalFacing ?? state.facing;
    state.facingSince = move.arrive;
  },
};

/**
 * An escape: the actor's Escape Movement places it and its Escape Animation poses it. An actor
 * with a Tumble trait spins in its tumble pose for the first frames of the release.
 */
const escapeRule: PoseRule = {
  at: (cue) => (cue as EscapeCue).start,
  begin: () => {},
  pose: (cue, frame, { escape, escapePose, tumble }) => {
    if (!escape || !escapePose) return undefined;
    const escapeCue = cue as EscapeCue;
    const sample = escape.sample(escapeCue, frame);
    if (sample.phase === "gone") return null;
    const { position, facing } = sample;
    const rotation = tumble?.sample(frame - escapeCue.start, facing);
    if (rotation !== undefined) return { position, facing, cycle: tumble!.clip, tick: 0, rotation };
    const { clip, tick } = escapePose.pose(sample);
    return { position, facing, cycle: clip, tick };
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
      // Hold the pose showing at the freeze frame, a gesture included, until a later cue
      // changes it.
      begin: (cue, state) => {
        const held = shown(state, (cue as FreezeCue).at);
        state.heldCycle = held.cycle;
        state.heldTick = held.tick;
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
  // The actor's own rest pose, when it declares one, replaces the default resting clip.
  const rest = behaviours.rest ?? opening.cycle;
  const state: PoseState = {
    cycle: opening.position ? opening.cycle : rest,
    since: 0,
    heldTick: undefined,
    facing: opening.facing,
    facingSince: 0,
  };
  const started = cues
    .flatMap((cue) => {
      const rule = poseRules.get(cue.type);
      return cue.actor === actor && rule ? [{ cue, rule, at: rule.at(cue) }] : [];
    })
    .filter(({ at }) => at <= frame);
  // Gestures play over the blocking as their own start and end steps; everything else is a
  // blocking step. On one frame a gesture ends, then starts, then blocking steps apply, so a
  // freeze on a gesture's first frame holds that gesture.
  type Step =
    | { kind: "end" | "start"; at: Frame; cue: Cue; rule: PoseRule }
    | { kind: "blocking"; at: Frame; cue: Cue; rule: PoseRule };
  const rank = { end: 0, start: 1, blocking: 2 };
  const steps: Step[] = started
    .flatMap(({ cue, rule, at }): Step[] => {
      if (!rule.overlay) return [{ kind: "blocking", at, cue, rule }];
      const end = rule.ends?.(cue) ?? Infinity;
      return [
        { kind: "start", at, cue, rule },
        ...(end <= frame ? [{ kind: "end" as const, at: end, cue, rule }] : []),
      ];
    })
    .sort((a, b) => a.at - b.at || rank[a.kind] - rank[b.kind]);
  const blocking = steps.filter(({ kind }) => kind === "blocking");
  // A cue that decides the whole pose (an escape) is evaluated up to the next blocking cue,
  // which then either holds that pose (a freeze) or takes over from the usual state.
  let decided: ActorPose | null | undefined;
  for (const step of steps) {
    const { cue, rule, at } = step;
    if (step.kind === "start") {
      // A gesture is a later cue that changes the pose: it releases any freeze, and plays.
      const playing = rule.overlay!(cue, at, behaviours);
      if (!playing) continue;
      state.overlay = playing;
      state.heldTick = undefined;
      state.heldCycle = undefined;
      continue;
    }
    if (step.kind === "end") {
      // The blocking pose shows again, animating from the gesture's end.
      if (state.overlay?.since !== rule.at(cue)) continue;
      state.overlay = undefined;
      state.since = Math.max(state.since, at);
      continue;
    }
    const next = blocking[blocking.indexOf(step) + 1];
    const until = Math.min(next ? next.at : frame, frame);
    const pose = rule.pose?.(cue, until, behaviours);
    if (pose !== undefined) {
      decided = pose;
      continue;
    }
    if (decided !== undefined && rule.holdsDecidedPose) continue;
    decided = undefined;
    rule.begin(cue, state);
    rule.settle?.(cue, state, until, rest, behaviours);
  }
  if (decided !== undefined) return decided ?? undefined;
  const position = positionAt(cues, actor, frame, opening.position, behaviours);
  if (!position) return undefined;
  // Turns change only facing and never interrupt a move: each applies unless the blocking set
  // the facing later (a move starting or arriving after the turn).
  const turns = cues
    .filter((cue): cue is FaceCue => cue.type === "face" && cue.actor === actor && cue.at <= frame)
    .sort((a, b) => a.at - b.at);
  for (const turn of turns) {
    if (turn.at >= state.facingSince) state.facing = turn.facing;
  }
  return { position, facing: state.facing, ...shown(state, frame) };
}

/** The label a rehearsal caption gives each kind of placeholder. */
const placeholderLabels: Record<PlaceholderCue["kind"], string> = {
  pending: "[PENDING]",
  "missing-animation": "[MISSING ANIMATION]",
  "stand-in": "[STAND-IN]",
};

/** The effect sprites a kind of cue draws at a frame, from its prop's own trait. */
type EffectRule = (
  cue: Cue,
  frame: Frame,
  behaviours: ReadonlyMap<string, ActorBehaviours>,
) => EffectSprite[];

const effectRules: ReadonlyMap<Cue["type"], EffectRule> = new Map<Cue["type"], EffectRule>([
  // A scattered prop's Scatter trait places each copy.
  [
    "scatter",
    (cue, frame, behaviours) => {
      const release = cue as ScatterCue;
      if (frame < release.start) return [];
      return (behaviours.get(release.actor)?.scatter?.sample(release, frame) ?? []).map(
        ({ position, cycle, tick }) => ({ object: release.actor, position, cycle, tick }),
      );
    },
  ],
  // A burst effect's Particle Burst draws it at the cue's point.
  [
    "burst",
    (cue, frame, behaviours) => {
      const burst = cue as BurstCue;
      const shown = behaviours.get(burst.actor)?.burst?.sample(burst, frame);
      return shown ? [{ object: burst.actor, ...shown }] : [];
    },
  ],
]);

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
  ["hold", { span: (cue) => [(cue as HoldCue).start, (cue as HoldCue).end] }],
  ["face", { span: (cue) => [(cue as FaceCue).at, (cue as FaceCue).at] }],
  ["deduct", { span: (cue) => [(cue as DeductCue).at, (cue as DeductCue).at] }],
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
  // A scatter runs until its prop's last copy is hidden.
  [
    "burst",
    {
      span: (cue, behaviours) => {
        const burst = cue as BurstCue;
        return [burst.start, behaviours.get(burst.actor)?.burst?.end(burst) ?? burst.start];
      },
    },
  ],
  [
    "scatter",
    {
      span: (cue, behaviours) => {
        const release = cue as ScatterCue;
        return [
          release.start,
          behaviours.get(release.actor)?.scatter?.end(release) ?? release.start,
        ];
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
        const { kind, caption, actor } = cue as PlaceholderCue;
        return {
          speaker: placeholderLabels[kind],
          offscreen: false,
          text: caption,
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
  // A carried actor goes where its carrier's Hold trait puts it.
  for (const cue of cues) {
    if (cue.type !== "hold") continue;
    const carrier = actors.get(cue.actor);
    const carried = actors.get(cue.target);
    if (!carrier || !carried) continue;
    const position = behaviours.get(cue.actor)?.hold?.sample(cue, frame, carrier);
    if (position) actors.set(cue.target, { ...carried, position });
  }
  const captions = cues.flatMap((cue) => {
    const rule = timingRules.get(cue.type);
    const [start, end] = rule?.span(cue, behaviours) ?? [0, 0];
    return rule?.caption && start <= frame && frame < end ? [rule.caption(cue)] : [];
  });
  // Effects draw copies of a prop, or a one-shot burst, through their registered rules; a prop
  // without the behaviour shows none.
  const effects = cues.flatMap((cue) => effectRules.get(cue.type)?.(cue, frame, behaviours) ?? []);
  // Each ring-carrying actor's Ring Balance samples its own deductions at the frame.
  const balances = new Map<string, number>();
  for (const [actor, { ringBalance }] of behaviours) {
    if (!ringBalance) continue;
    const deductions = cues.filter(
      (cue): cue is DeductCue => cue.type === "deduct" && cue.actor === actor,
    );
    balances.set(actor, ringBalance.sample(deductions, frame));
  }
  return { frame, actors, captions, effects, balances };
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
