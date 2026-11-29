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
  ],
};
