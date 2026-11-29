import type { Facing, Frame, MarkName } from "../blocking/types";

/** One actor's rehearsal blocking: where they enter, how they walk, and how long it takes. */
export interface RehearsalActor {
  readonly actor: string;
  /** The mark they enter from. */
  readonly entrance: MarkName;
  /** Their onstage spot. Only one actor may hold a spot at a time. */
  readonly mark: MarkName;
  readonly cycle: string;
  /** Frames to walk between their spot and an exit mark. */
  readonly walkFrames: Frame;
  /**
   * Set for an actor whose artwork is a supplied asset: a checkout without it skips the entry instead
   * of failing the room.
   */
  readonly localArt?: boolean;
  /** Facing to hold on arrival onstage, when it should differ from the travel direction. */
  readonly arrivalFacing?: Facing;
  /** A second named mark the actor can walk to from their spot, and back (needs Second Mark). */
  readonly secondMark?: SecondMark;
}

/** A second mark for an actor: where it is, how long the walk takes, and the facing there. */
export interface SecondMark {
  readonly mark: MarkName;
  readonly walkFrames: Frame;
  readonly arrivalFacing?: Facing;
}

export interface RehearsalBlocking {
  readonly set: string;
  readonly camera: string;
  readonly exits: { readonly left: MarkName; readonly right: MarkName };
  /** Marks this room adds to its set's shared marks, as reference-frame percentages. */
  readonly marks?: Readonly<Record<string, number>>;
  readonly actors: readonly RehearsalActor[];
  /**
   * The visible mark escapes are released from. Any actor whose traits declare Escape Movement
   * and Escape Animation gets Escape Left and Escape Right.
   */
  readonly escapeRelease: MarkName;
  /** Props standing in place from the start, each optionally with an action it plays there. */
  readonly props?: readonly RehearsalProp[];
}

/** A prop placed on a mark, holding a pose, that may play one configured action in place. */
export interface RehearsalProp {
  readonly actor: string;
  readonly mark: MarkName;
  /** The pose it holds while standing. */
  readonly cycle: string;
  readonly facing?: Facing;
  /** How long its In-Place Action trait's action plays, when it has one. */
  readonly actionFrames?: Frame;
  /** Set when its artwork is a supplied asset: a checkout without it skips the prop. */
  readonly localArt?: boolean;
}

/** Dev Two: entrances and exits for the cast. A fourth actor is one more entry. */
export const devTwoBlocking: RehearsalBlocking = {
  set: "green-hill-day",
  camera: "wide",
  exits: { left: "stage-left", right: "stage-right" },
  // The officer's baton mark matches Scene One's walk-up (#131): 10%, five points right of
  // Mario's 5% stop.
  marks: { "mario-stop": 5, "baton-mark": 10, "signpost-spot": 25 },
  actors: [
    { actor: "sonic", entrance: "stage-left", mark: "left-spot", cycle: "walk", walkFrames: 36 },
    {
      actor: "robotnik",
      entrance: "stage-right",
      mark: "right-spot",
      cycle: "walk",
      walkFrames: 72,
      arrivalFacing: "left",
    },
    {
      actor: "police-officer",
      entrance: "stage-right",
      mark: "centre",
      cycle: "walk",
      walkFrames: 54,
      arrivalFacing: "left",
      // He walks up to the baton mark facing left toward Mario, and can walk back.
      secondMark: { mark: "baton-mark", walkFrames: 48, arrivalFacing: "left" },
    },
    // Caterkiller crawls in behind Robotnik's spot, to check spacing for the Rocky cameo (#47).
    {
      actor: "caterkiller",
      entrance: "stage-right",
      mark: "far-right-spot",
      cycle: "crawl",
      walkFrames: 72,
    },
    // Mario stops at 5%, as in Scene One, facing right toward the officer's baton mark.
    {
      actor: "mario",
      entrance: "stage-left",
      mark: "mario-stop",
      cycle: "walk",
      walkFrames: 48,
      arrivalFacing: "right",
      localArt: true,
    },
  ],
  escapeRelease: "centre",
  // The goal signpost stands where it does in Scene One, showing Eggman, and spins to Sonic's
  // V-sign in place (its In-Place Action): the turns take about 39 frames, then it holds.
  props: [
    {
      actor: "signpost",
      mark: "signpost-spot",
      cycle: "eggman",
      actionFrames: 45,
      localArt: true,
    },
  ],
};
