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

export type Cue = DialogueCue | FreezeCue | MoveCue;
