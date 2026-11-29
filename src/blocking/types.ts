/** Blocking: where and when each beat of a formal screenplay happens. See doc/screenplay-format.md. */

/** The timeline and Resolve handoff run at 24 fps. Sprite clips sample from it. */
export const TIMELINE_FPS = 24;

/** A frame on the scene timeline, at TIMELINE_FPS. */
export type Frame = number;

/** A named mark that the set (or this scene) resolves to a world-space position. */
export type MarkName = string;

export type Facing = "left" | "right";

/** Caption a line of dialogue. */
export interface DialogueBlocking {
  readonly start: Frame;
  readonly hold: Frame;
  /** Show the line above the visible speaker instead of as a subtitle. */
  readonly placement?: "subtitle" | "above";
}

/** Hold the actor's evaluated pose and position until a later cue changes it. */
export interface FreezeBlocking {
  readonly at: Frame;
}

/** Carry another actor at the hand anchor for a timed interval. */
export interface HoldBlocking {
  readonly start: Frame;
  readonly hold: Frame;
  /** From this frame the carried actor is drawn behind the carrier, such as when he turns away. */
  readonly behindFrom?: Frame;
}

/** Take rings from the actor's balance at a frame. */
export interface DeductBlocking {
  readonly at: Frame;
  readonly amount: number;
}

/** Turn the actor where they stand to face a mark. */
export interface FaceBlocking {
  readonly at: Frame;
  readonly toward: MarkName;
}

/** Play a configured pose or animation on a timed interval. */
export interface GestureBlocking {
  readonly start: Frame;
  readonly hold: Frame;
  readonly cycle: string;
}

/** Walk on from one mark to another. The authored arrival frame sets the speed. */
export interface EntranceBlocking {
  readonly from: MarkName;
  readonly to: MarkName;
  readonly start: Frame;
  readonly arrive: Frame;
  /** A clip the actor's animation trait publishes, such as "walk". */
  readonly cycle: string;
  readonly arrivalFacing?: Facing;
}

/** Walk off from the actor's current mark. */
export interface ExitBlocking {
  readonly to: MarkName;
  readonly start: Frame;
  readonly arrive: Frame;
  readonly cycle: string;
}

/** Release an animal at a mark; its Escape Movement trait sets the path to the exit mark. */
export interface EscapeBlocking {
  readonly release: MarkName;
  readonly exit: MarkName;
  readonly start: Frame;
}

/**
 * A beat that is intentionally not wired yet: rehearsal shows a timed placeholder with this
 * description; the strict compile rejects it.
 */
export interface PendingBlocking {
  readonly pending: string;
  readonly start: Frame;
  readonly end: Frame;
}

/** Any wired cue may name a stand-in: it plays, and rehearsal reports what it stands in for. */
export interface StandIn {
  readonly standIn?: string;
  readonly standInHold?: Frame;
}

export type CueBlocking =
  | ((
      | DialogueBlocking
      | FreezeBlocking
      | HoldBlocking
      | DeductBlocking
      | FaceBlocking
      | GestureBlocking
      | EntranceBlocking
      | ExitBlocking
      | EscapeBlocking
    ) &
      StandIn)
  | PendingBlocking;

/** Where an actor is at frame 0. */
export type OpeningPosition =
  | { readonly mark: MarkName; readonly cycle: string; readonly facing: Facing }
  | "offstage";

export interface SceneBlocking {
  /** The formal screenplay this blocking belongs to, relative to the repository root. */
  readonly screenplay: string;
  readonly set: string;
  readonly camera: string;
  readonly fps: typeof TIMELINE_FPS;
  /** Marks this scene adds to its set's shared marks, as reference-frame percentages. */
  readonly marks?: Readonly<Record<string, number>>;
  readonly opening: Readonly<Record<string, OpeningPosition>>;
  /** Blocking for every executable beat, keyed by the beat's ID in the screenplay. */
  readonly beats: Readonly<Record<string, CueBlocking>>;
}
