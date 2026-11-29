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
  // Rocky stops directly in front of Robotnik's Right Spot (65%), and drops back to the ground
  // under Robotnik's hand when he wriggles free.
  marks: { "rocky-stop": 61, "rocky-drop": 61 },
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
    // Rocky reaches Robotnik on that word, and Robotnik's turn and loading attempt start on it.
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
    // On "Look!" Robotnik crouches and reaches (his Jump's first frame), picks Rocky up at
    // frame 204 and carries him at his hand anchor. He turns away (no back-view pose yet, so it's
    // captioned) and tinkers at loading Rocky into the Caterkiller. Rocky cries "Help.", is let
    // go at 276 and flops off to the right with his ground escape.
    "robotnik-reaches": { start: 198, hold: 18, cycle: "reach" },
    "robotnik-picks-up-rocky": { start: 204, hold: 72, target: "seal" },
    "robotnik-turns-away": {
      pending: "Robotnik turns his back to the camera. Needs a back-view pose.",
      start: 216,
      end: 228,
    },
    "robotnik-fidgets": { start: 216, hold: 60, cycle: "tinkering" },
    "robotnik-loads-rocky": {
      pending: "Robotnik tries to load Rocky into the Caterkiller. Needs a loading pose.",
      start: 216,
      end: 276,
    },
    "rocky-help": { start: 246, hold: 24 },
    "rocky-wriggles-free": { release: "rocky-drop", exit: "stage-right", start: 276 },
  },
};
