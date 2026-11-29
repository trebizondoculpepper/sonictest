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
  // Rocky stops directly in front of Robotnik's Right Spot (65%). Robotnik carries him to the
  // loading mark just in front of the Caterkiller (75%), where Rocky drops from his hand.
  marks: { "rocky-stop": 61, "robotnik-loading": 70, "rocky-drop": 74 },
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
    // On "Look!" Robotnik crouches and reaches (his Jump's first frame) and picks Rocky up at
    // frame 204, carrying him at his hand anchor. He walks right to the loading mark in front of
    // the Caterkiller with Rocky held, and only once he has stopped does he turn his back (no
    // rear-facing pose yet, so it's captioned) and tinker at loading Rocky. Rocky cries "Help.",
    // slips free at 324 and bounces off to the right with his ground escape.
    "robotnik-reaches": { start: 198, hold: 18, cycle: "reach" },
    "robotnik-picks-up-rocky": { start: 204, hold: 120, target: "seal" },
    "robotnik-carries-rocky": {
      from: "right-spot",
      to: "robotnik-loading",
      start: 216,
      arrive: 252,
      cycle: "walk",
      arrivalFacing: "right",
    },
    "robotnik-turns-away": {
      pending:
        "Robotnik turns his back to the camera. No rear-facing pose in his sheet; needs a back-view pose.",
      start: 252,
      end: 264,
    },
    "robotnik-fidgets": { start: 252, hold: 72, cycle: "tinkering" },
    "robotnik-loads-rocky": {
      pending: "Robotnik tries to load Rocky into the Caterkiller. Needs a loading pose.",
      start: 252,
      end: 324,
    },
    "rocky-help": { start: 294, hold: 24 },
    "rocky-wriggles-free": { release: "rocky-drop", exit: "stage-right", start: 324 },
  },
};
