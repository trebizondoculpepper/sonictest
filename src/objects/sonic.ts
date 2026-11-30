import type { Clip, ClipFrame } from "../animation/clip";
import type { SheetSettings } from "../traits/animation-clips";
import type { ObjectDefinition } from "../traits/host";

// Frame rectangles were measured on src/assets/modgen-sonic.png (747 × 615) by finding each
// drawing's connected pixels against the sheet background. The sheet draws Sonic facing right.
// Timing is a first pass for review; ticks are 60 Hz.

function frames(ticks: number, ...rects: [number, number, number, number][]): ClipFrame[] {
  return rects.map(([x, y, width, height]) => ({ rect: { x, y, width, height }, ticks }));
}

/** The Mod.Gen mini-sheet; the pixel at (15, 90) is its background colour. */
export const sonicSheet: SheetSettings = { asset: "modgen-sonic", backgroundPixel: [15, 90] };

export const sonicClips: readonly Clip[] = [
  {
    name: "idle",
    label: "Idle",
    // Hold the standing pose, then blink and tap before returning to the start.
    frames: [
      ...frames(90, [23, 92, 29, 39]),
      ...frames(5, [54, 92, 29, 39], [86, 92, 31, 39]),
      ...frames(10, [118, 92, 31, 39]),
      ...frames(7, [150, 92, 31, 39], [182, 92, 31, 39], [150, 92, 31, 39], [182, 92, 31, 39]),
    ],
    loop: true,
    facing: "right",
    baseline: 131,
  },
  {
    name: "walk",
    label: "Walk",
    // The six-frame row marked REPEAT. Frames 1 and 2 overlap by a few columns on the sheet.
    frames: frames(
      6,
      [27, 136, 39, 37],
      [62, 134, 39, 39],
      [102, 136, 25, 37],
      [132, 135, 37, 38],
      [173, 134, 29, 39],
      [205, 135, 32, 38],
    ),
    loop: true,
    facing: "right",
    baseline: 173,
  },
  {
    name: "run",
    label: "Run",
    // The four-frame figure-eight run marked REPEAT.
    frames: frames(4, [32, 186, 31, 36], [65, 186, 30, 36], [99, 186, 31, 36], [133, 186, 31, 36]),
    loop: true,
    facing: "right",
    baseline: 222,
  },
  {
    name: "spin",
    label: "Spinning ball",
    // The four rolling-ball frames. Frames 2 and 4 are drawn smaller around the same centre,
    // so anchoring on the baseline keeps the ball's centre steady.
    frames: frames(4, [29, 235, 25, 31], [56, 237, 31, 25], [89, 235, 25, 31], [116, 237, 31, 25]),
    loop: true,
    facing: "right",
    baseline: 266,
  },
  {
    name: "look-up",
    label: "Look up",
    // From standing into the two look-up poses in the first row; holds the last.
    frames: frames(8, [23, 92, 29, 39], [217, 93, 29, 38], [247, 93, 29, 38]),
    loop: false,
    facing: "right",
    baseline: 131,
  },
  {
    name: "crouch",
    label: "Crouch",
    // From standing down through the two crouch poses at the end of the first row; holds the
    // last. All frames share the standing pose's ground row.
    frames: frames(6, [23, 92, 29, 39], [280, 99, 27, 32], [313, 105, 28, 26]),
    loop: false,
    facing: "right",
    baseline: 131,
  },
  {
    name: "dash",
    label: "Head-first dash",
    // The two low, head-first frames after the walk in the second row, marked REPEAT.
    frames: frames(4, [250, 149, 54, 24], [305, 149, 53, 24]),
    loop: true,
    facing: "right",
    baseline: 173,
  },
  {
    name: "airborne",
    label: "Airborne",
    // The sheet's one airborne body pose that reads on its own: the arms-up spring pose after
    // the run in the third row. Held; height and flight paths belong in blocking.
    frames: frames(60, [174, 182, 30, 43]),
    loop: false,
    facing: "right",
    baseline: 225,
  },
  {
    name: "tumble",
    label: "Tumble",
    // The five rotating horizontal frames at the end of the third row, played once. Separate
    // from the spinning ball.
    frames: frames(
      5,
      [237, 198, 39, 26],
      [276, 200, 44, 23],
      [321, 200, 43, 22],
      [365, 200, 44, 23],
      [409, 198, 39, 26],
    ),
    loop: false,
    facing: "right",
    baseline: 224,
  },
  {
    name: "v-sign",
    label: "V-sign (raised hand)",
    // The sheet's only V-sign is on the end-of-act signpost (x 114, y 404), which is not a
    // playable-size body pose, so the V-sign beats use the two raised-hand frames at the bottom
    // left, marked REPEAT. A dedicated full-body V-sign is a follow-up only if this doesn't read.
    frames: frames(10, [33, 407, 33, 44], [67, 407, 34, 44]),
    loop: true,
    facing: "right",
    baseline: 451,
  },
  // Acting poses for dialogue (#181), measured on the sheet. The idle row's own pieces can now
  // be cued on demand, plus two upright reaction poses from further down.
  {
    name: "glance",
    label: "Glance at camera",
    // Idle frames 2 and 3: he turns his head to look out at the viewer, and holds it.
    frames: frames(6, [23, 92, 29, 39], [54, 92, 29, 39], [86, 92, 31, 39]),
    loop: false,
    facing: "right",
    baseline: 131,
  },
  {
    name: "foot-tap",
    label: "Foot tap (impatient)",
    // Idle frames 5 and 6, arms folded: the foot taps, looped.
    frames: frames(7, [150, 92, 31, 39], [182, 92, 31, 39]),
    loop: true,
    facing: "right",
    baseline: 131,
  },
  {
    name: "shout",
    label: "Shout (held)",
    // Head thrown back, mouth wide open: the upright pose before the scared run, third row.
    frames: frames(60, [369, 142, 23, 41]),
    loop: false,
    facing: "right",
    baseline: 183,
  },
  {
    name: "protest",
    label: "Protest (held)",
    // Arms flung out, mouth open, from the upright arms-out row: emphasis on a point.
    frames: frames(60, [353, 290, 31, 38]),
    loop: false,
    facing: "right",
    baseline: 328,
  },
  {
    name: "stopped",
    label: "Stopped",
    frames: frames(60, [23, 92, 29, 39]),
    loop: true,
    facing: "right",
    baseline: 131,
  },
];

export const sonic: ObjectDefinition = {
  id: "sonic",
  label: "Sonic",
  traits: [
    {
      trait: "animation-clips",
      settings: {
        sheet: sonicSheet,
        clips: sonicClips,
      },
    },
    { trait: "gesture", settings: {} },
    { trait: "turn", settings: {} },
    // Sonic drops rings when fined; the ring prop's Scatter trait spreads them.
    { trait: "releases", settings: { prop: "ring" } },
    // Sonic starts Scene One with 65 rings; fines deduct from them.
    { trait: "ring-balance", settings: { start: 65 } },
    { trait: "screenplay-names", settings: { names: ["Sonic"] } },
  ],
};
