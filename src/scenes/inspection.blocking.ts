import { TIMELINE_FPS, type SceneBlocking } from "../blocking/types";

/** Blocking for doc/scripts/inspection.fixture.md, the officer's entrance. */
export const inspectionBlocking: SceneBlocking = {
  screenplay: "doc/scripts/inspection.fixture.md",
  set: "green-hill-day",
  camera: "wide",
  fps: TIMELINE_FPS,
  // The officer stops just left of Sonic, who stands at Inspection (50%).
  marks: { "officer-stop": 42 },
  opening: {
    sonic: { mark: "inspection", cycle: "idle", facing: "right" },
    "police-officer": "offstage",
  },
  beats: {
    "officer-calls": { start: 0, hold: 36 },
    "sonic-freezes": { at: 12 },
    "officer-enters": {
      from: "stage-left",
      to: "officer-stop",
      start: 24,
      arrive: 72,
      cycle: "walk",
      arrivalFacing: "right",
    },
    "officer-first-line": { start: 80, hold: 72 },
  },
};
