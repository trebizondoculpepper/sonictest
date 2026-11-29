import { TIMELINE_FPS, type SceneBlocking } from "../blocking/types";

/**
 * Blocking for doc/scripts/loading-gag.md: Robotnik walks in with Caterkiller trailing, Rocky
 * reaches Robotnik on the "Look!" closing Sonic's line, Robotnik turns away and fidgets, tries to load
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
    // Sonic's line runs 84 to 216; "Look!" closes it at about frame 198 in the scratch read.
    // Rocky reaches Robotnik on that word, and Robotnik's turn and loading attempt start there.
    // Realign these to the recorded word when a take is chosen.
    "rocky-crosses": {
      from: "stage-left",
      to: "rocky-stop",
      start: 126,
      arrive: 198,
      cycle: "hop",
      arrivalFacing: "right",
    },
    "sonic-burrows": { start: 84, hold: 132 },
    "robotnik-turns-away": {
      pending: "Robotnik turns away from the camera. Needs a back-view turn pose.",
      start: 198,
      end: 210,
    },
    "robotnik-fidgets": { start: 210, hold: 48, cycle: "tinkering" },
    "robotnik-loads-rocky": {
      pending: "Robotnik tries to load Rocky into the Caterkiller. Needs a loading pose.",
      start: 258,
      end: 294,
    },
    "rocky-wriggles-free": { release: "rocky-stop", exit: "stage-left", start: 294 },
  },
};
