import { TIMELINE_FPS, type SceneBlocking } from "../blocking/types";

/**
 * Blocking for doc/scripts/loading-gag.md: Robotnik walks in with Caterkiller trailing, Rocky
 * crosses to Robotnik in time for Sonic's line, Robotnik turns away and fidgets, tries to load
 * Rocky into the Caterkiller, and Rocky wriggles free. Every offset and mark is here, so the
 * timing can be retuned without touching the room. A first pass at 24 fps.
 */
export const loadingGagBlocking: SceneBlocking = {
  screenplay: "doc/scripts/loading-gag.md",
  set: "green-hill-day",
  camera: "wide",
  fps: TIMELINE_FPS,
  // Rocky stops just in front of Robotnik's Right Spot (65%).
  marks: { "rocky-stop": 57 },
  opening: { robotnik: "offstage", caterkiller: "offstage", seal: "offstage", sonic: "offstage" },
  // Caterkiller holds his compact pose and Rocky his freed pose when standing.
  rest: { caterkiller: "compact", seal: "freed" },
  beats: {
    "robotnik-enters": {
      from: "stage-right",
      to: "right-spot",
      start: 0,
      arrive: 72,
      cycle: "walk",
      arrivalFacing: "left",
    },
    "caterkiller-trails": {
      from: "stage-right",
      to: "far-right-spot",
      start: 18,
      arrive: 96,
      cycle: "crawl",
    },
    "rocky-crosses": {
      from: "stage-left",
      to: "rocky-stop",
      start: 60,
      arrive: 132,
      cycle: "hop",
      arrivalFacing: "right",
    },
    // Rocky arrives at Robotnik on Sonic's line.
    "sonic-burrows": { start: 132, hold: 132 },
    "robotnik-turns-away": {
      pending: "Robotnik turns away from the camera. Needs a back-view turn pose.",
      start: 270,
      end: 282,
    },
    "robotnik-fidgets": { start: 282, hold: 48, cycle: "tinkering" },
    "robotnik-loads-rocky": {
      pending: "Robotnik tries to load Rocky into the Caterkiller. Needs a loading pose.",
      start: 330,
      end: 366,
    },
    "rocky-wriggles-free": { release: "rocky-stop", exit: "stage-left", start: 366 },
  },
};
