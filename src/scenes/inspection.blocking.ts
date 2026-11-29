import { TIMELINE_FPS, type SceneBlocking } from "../blocking/types";

/** Blocking for doc/scripts/inspection.fixture.md, the officer's entrance. */
export const inspectionBlocking: SceneBlocking = {
  screenplay: "doc/scripts/inspection.fixture.md",
  set: "green-hill-day",
  camera: "wide",
  fps: TIMELINE_FPS,
  // Sonic stands on the Left Spot; the officer comes in from the right to Centre.
  opening: {
    sonic: { mark: "left-spot", cycle: "stopped", facing: "right" },
    "police-officer": "offstage",
  },
  beats: {
    "officer-calls": { start: 0, hold: 36 },
    "sonic-freezes": { at: 12 },
    "officer-enters": {
      from: "stage-right",
      to: "centre",
      start: 24,
      arrive: 72,
      cycle: "walk",
      arrivalFacing: "left",
    },
    "officer-first-line": { start: 80, hold: 72 },
  },
};
