import type { Facing, Frame, MarkName } from "../blocking/types";

/** One actor's rehearsal blocking: where they enter, how they walk, and how long it takes. */
export interface RehearsalActor {
  readonly actor: string;
  /** The mark they enter from. */
  readonly entrance: MarkName;
  readonly cycle: string;
  /** Frames to walk between the onstage mark and an exit mark. */
  readonly walkFrames: Frame;
  /** Facing to hold on arrival onstage, when it should differ from the travel direction. */
  readonly arrivalFacing?: Facing;
}

/** An animal Dev Two can release and send off left or right with its Escape Movement. */
export interface RehearsalEscape {
  readonly actor: string;
  /** The visible mark it is released from. */
  readonly release: MarkName;
}

export interface RehearsalBlocking {
  readonly set: string;
  readonly camera: string;
  /** The one onstage mark actors are brought to; only one actor may hold it at a time. */
  readonly onstage: MarkName;
  readonly exits: { readonly left: MarkName; readonly right: MarkName };
  readonly actors: readonly RehearsalActor[];
  /** Animals to rehearse escapes for; listed only when the actor is available. */
  readonly escapes?: readonly RehearsalEscape[];
}

/** Dev Two: entrances and exits for the cast. A fourth actor is one more entry. */
export const devTwoBlocking: RehearsalBlocking = {
  set: "green-hill-day",
  camera: "wide",
  onstage: "inspection",
  exits: { left: "stage-left", right: "stage-right" },
  actors: [
    { actor: "sonic", entrance: "stage-left", cycle: "walk", walkFrames: 36 },
    { actor: "robotnik", entrance: "stage-right", cycle: "walk", walkFrames: 72 },
    { actor: "police-officer", entrance: "stage-left", cycle: "walk", walkFrames: 54 },
  ],
  escapes: [{ actor: "rabbit", release: "inspection" }],
};
