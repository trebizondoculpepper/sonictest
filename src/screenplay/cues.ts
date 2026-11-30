import type { Facing, Frame } from "../blocking/types";
import type { MarkPosition } from "../sets/marks";

/** Where a cue came from in the screenplay. */
export interface CueSource {
  readonly file: string;
  readonly line: number;
  /** The source line, exactly as written. */
  readonly text: string;
}

/** Subtitle at the bottom of the frame, or a caption above the speaking actor. */
export type CaptionPlacement = "subtitle" | "above";

/** Typed, frame-indexed instructions for the scene controller. */
export interface DialogueCue {
  readonly type: "dialogue";
  readonly source: CueSource;
  readonly beat: string;
  readonly actor: string;
  readonly start: Frame;
  readonly end: Frame;
  /** The speaker's name as written in the screenplay, without (O.S.). */
  readonly speaker: string;
  readonly text: string;
  readonly offscreen: boolean;
  /** Where to show the line: as a subtitle (default) or above the speaking actor. */
  readonly placement?: CaptionPlacement;
}

export interface FreezeCue {
  readonly type: "freeze";
  readonly source: CueSource;
  readonly beat: string;
  readonly actor: string;
  readonly at: Frame;
}

export interface GestureCue {
  readonly type: "gesture";
  readonly source: CueSource;
  readonly beat: string;
  readonly actor: string;
  readonly start: Frame;
  readonly end: Frame;
  readonly cycle: string;
}

export interface MoveCue {
  readonly type: "entrance" | "exit";
  readonly source: CueSource;
  readonly beat: string;
  readonly actor: string;
  readonly start: Frame;
  readonly arrive: Frame;
  /** Where the move starts: a mark for entrances; for exits, the actor's evaluated position. */
  readonly from: MarkPosition | undefined;
  readonly to: MarkPosition;
  /** Mark names, for diagnostics and display. An exit from a held position has none. */
  readonly fromMark: string | undefined;
  readonly toMark: string;
  readonly cycle: string;
  readonly arrivalFacing?: Facing;
}

/** Release an animal at a mark; its Escape Movement trait carries it out to the exit mark. */
export interface EscapeCue {
  readonly type: "escape";
  readonly source: CueSource;
  readonly beat: string;
  readonly actor: string;
  readonly start: Frame;
  readonly release: MarkPosition;
  readonly exit: MarkPosition;
  readonly releaseMark: string;
  readonly exitMark: string;
}

/** Why a rehearsal shows a placeholder instead of (or alongside) a played cue. */
export type PlaceholderKind = "pending" | "missing-animation" | "stand-in";

/**
 * A timed gap or stand-in in a rehearsal: it keeps the authored frames so everything around it
 * plays on schedule, and says what is missing. Stand-ins mark a cue that still plays.
 */
export interface PlaceholderCue {
  readonly type: "placeholder";
  readonly kind: PlaceholderKind;
  readonly source: CueSource;
  readonly beat: string;
  readonly actor?: string;
  readonly start: Frame;
  readonly end: Frame;
  /** What happens, from the Markdown: the direction (or speaker line) without brackets or ID. */
  readonly action: string;
  /** Why it is a placeholder: what is missing, or what stands in. */
  readonly description: string;
  /** The rehearsal caption: the action for a pending beat, otherwise the description. */
  readonly caption: string;
}

/**
 * Release a burst of a prop (such as rings) at a point; the prop's Scatter trait spreads, bounces
 * and despawns the copies. `actor` is the scattered prop; `emitter` is who releases it.
 */
export interface ScatterCue {
  readonly type: "scatter";
  readonly source: CueSource;
  readonly beat: string;
  readonly actor: string;
  readonly emitter: string;
  readonly start: Frame;
  readonly release: MarkPosition;
}

/** One actor carries another at its hand anchor from `start` until `end`. */
export interface HoldCue {
  readonly type: "hold";
  readonly source: CueSource;
  readonly beat: string;
  /** The carrier. */
  readonly actor: string;
  /** Who is carried. */
  readonly target: string;
  readonly start: Frame;
  readonly end: Frame;
  /** From this frame the carried actor is drawn behind the carrier rather than in front. */
  readonly behindFrom?: Frame;
}

/**
 * A one-shot hit effect (such as impact stars) bursting at a point when an actor is struck.
 * `actor` is the effect object; `target` is who was struck.
 */
export interface BurstCue {
  readonly type: "burst";
  readonly source: CueSource;
  readonly beat: string;
  readonly actor: string;
  readonly target: string;
  readonly start: Frame;
  readonly point: MarkPosition;
}

/** Take rings from an actor's balance at a frame, such as a fine paid. */
export interface DeductCue {
  readonly type: "deduct";
  readonly source: CueSource;
  readonly beat: string;
  readonly actor: string;
  readonly at: Frame;
  readonly amount: number;
}

/** Turn an actor to face a mark where they stand; the facing is resolved when compiled. */
export interface FaceCue {
  readonly type: "face";
  readonly source: CueSource;
  readonly beat: string;
  readonly actor: string;
  readonly at: Frame;
  readonly towardMark: string;
  readonly toward: MarkPosition;
  /** Left or right of the actor's position at `at`; set by the compiler. */
  readonly facing: Facing;
}

export type Cue =
  | BurstCue
  | HoldCue
  | DeductCue
  | FaceCue
  | DialogueCue
  | FreezeCue
  | GestureCue
  | MoveCue
  | EscapeCue
  | PlaceholderCue
  | ScatterCue;
