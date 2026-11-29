import type { Facing, Frame } from "../blocking/types";
import type { MarkPosition } from "../sets/marks";

/** Typed, frame-indexed instructions for the scene controller. */
export interface DialogueCue {
  readonly type: "dialogue";
  readonly beat: string;
  readonly actor: string;
  readonly start: Frame;
  readonly end: Frame;
  readonly text: string;
  readonly offscreen: boolean;
}

export interface FreezeCue {
  readonly type: "freeze";
  readonly beat: string;
  readonly actor: string;
  readonly at: Frame;
}

export interface MoveCue {
  readonly type: "entrance" | "exit";
  readonly beat: string;
  readonly actor: string;
  readonly start: Frame;
  readonly arrive: Frame;
  readonly from: MarkPosition;
  readonly to: MarkPosition;
  /** Mark names, for diagnostics and display. */
  readonly fromMark: string;
  readonly toMark: string;
  readonly cycle: string;
  readonly arrivalFacing?: Facing;
}

export type Cue = DialogueCue | FreezeCue | MoveCue;
