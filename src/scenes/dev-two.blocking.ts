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
   * Set for an actor whose artwork is local-only: a checkout without it skips the entry instead
   * of failing the room.
   */
  readonly localArt?: boolean;
  /** Facing to hold on arrival onstage, when it should differ from the travel direction. */
  readonly arrivalFacing?: Facing;
  /** The clip to hold while standing, when it isn't "idle" (such as Caterkiller's compact pose). */
  readonly restCycle?: string;
}

export interface RehearsalBlocking {
  readonly set: string;
  readonly camera: string;
  readonly exits: { readonly left: MarkName; readonly right: MarkName };
  readonly actors: readonly RehearsalActor[];
  /**
   * The visible mark escapes are released from. Any actor whose traits declare Escape Movement
   * and Escape Animation gets Escape Left and Escape Right.
   */
  readonly escapeRelease: MarkName;
  /**
   * Who releases scattered props (such as rings): any prop whose traits declare Scatter gets a
   * Release control that bursts from this actor's current position, or their spot if offstage.
   */
  readonly scatterEmitter: string;
}

/** Dev Two: entrances and exits for the cast. A fourth actor is one more entry. */
export const devTwoBlocking: RehearsalBlocking = {
  set: "green-hill-day",
  camera: "wide",
  exits: { left: "stage-left", right: "stage-right" },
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
    },
    // Caterkiller crawls in behind Robotnik's spot, to check spacing for the Rocky cameo (#47).
    {
      actor: "caterkiller",
      entrance: "stage-right",
      mark: "far-right-spot",
      cycle: "crawl",
      walkFrames: 72,
      restCycle: "compact",
    },
    // Mario shares Sonic's Left Spot, so only one of them can be on at a time.
    {
      actor: "mario",
      entrance: "stage-left",
      mark: "left-spot",
      cycle: "walk",
      walkFrames: 48,
      arrivalFacing: "right",
      localArt: true,
    },
  ],
  escapeRelease: "centre",
  scatterEmitter: "sonic",
};
