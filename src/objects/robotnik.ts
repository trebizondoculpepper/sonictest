import type { Clip, ClipFrame } from "../animation/clip";
import type { SheetSettings } from "../traits/animation-clips";
import type { ObjectDefinition } from "../traits/host";

// Frames from src/assets/dr-eggman-classic-expanded.png (954 × 3112), sprites by Dolphman.
// Each frame sits in its own magenta cell, measured as the cell's bounds. The sheet draws
// Robotnik facing right.

export const robotnikSheet: SheetSettings = {
  asset: "robotnik-classic",
  backgroundPixel: [19, 45],
  // Every frame has its own magenta cell, so there are no neighbours to strip. Isolation would
  // drop detached details that touch a cell edge, such as a foot in the run's passing pose.
  isolate: false,
};

/** Frames from magenta cells, each shown for `ticks` 60 Hz ticks. */
const cells = (ticks: number, ...rects: [number, number, number, number][]): ClipFrame[] =>
  rects.map(([x, y, width, height]) => ({ rect: { x, y, width, height }, ticks }));

export const robotnikClips: readonly Clip[] = [
  {
    name: "idle",
    label: "Idle",
    // The two IDLE frames, a slow breathing loop.
    frames: cells(30, [17, 38, 36, 54], [55, 38, 36, 54]),
    loop: true,
    facing: "right",
    baseline: 92,
  },
  {
    name: "idle-2",
    label: "Idle 2",
    // The two IDLE 2 frames, a second breathing loop.
    frames: cells(30, [103, 117, 38, 51], [144, 117, 38, 51]),
    loop: true,
    facing: "right",
    baseline: 168,
  },
  {
    name: "stopped",
    label: "Stopped",
    // The first IDLE frame, held.
    frames: cells(60, [17, 38, 36, 54]),
    loop: false,
    facing: "right",
    baseline: 92,
  },
  {
    name: "walk",
    label: "Walk",
    // The three WALK (CLASSIC) frames, played step, pass, step, pass. The passing pose is
    // drawn with its foot three rows lower in its cell, so it sets its own ground row.
    frames: [
      { rect: { x: 17, y: 192, width: 43, height: 52 }, ticks: 8 },
      { rect: { x: 62, y: 192, width: 36, height: 55 }, ticks: 8, ground: 247 },
      { rect: { x: 100, y: 192, width: 37, height: 52 }, ticks: 8 },
      { rect: { x: 62, y: 192, width: 36, height: 55 }, ticks: 8, ground: 247 },
    ],
    loop: true,
    facing: "right",
    baseline: 244,
  },
  {
    name: "run",
    label: "Run",
    // RUN (CLASSIC), three frames. Heads align at row 192: the first frame is the airborne
    // stride, and the second (like the walk's passing pose) is drawn three rows lower.
    frames: [
      ...cells(5, [139, 192, 58, 43]),
      { rect: { x: 199, y: 192, width: 46, height: 55 }, ticks: 5, ground: 247 },
      ...cells(5, [247, 192, 51, 52]),
    ],
    loop: true,
    facing: "right",
    baseline: 244,
  },
  {
    name: "laugh",
    label: "Laugh",
    // LAUGH, two frames.
    frames: cells(8, [97, 38, 36, 54], [135, 38, 36, 54]),
    loop: true,
    facing: "right",
    baseline: 92,
  },
  {
    name: "smile",
    label: "Smile (held)",
    // Laugh's first frame, held: a warm, closed smile.
    frames: cells(8, [97, 38, 36, 54]),
    loop: false,
    facing: "right",
    baseline: 92,
  },
  {
    name: "shocked",
    label: "Shocked",
    // SHOCKED: a single held pose.
    frames: cells(60, [221, 38, 36, 54]),
    loop: false,
    facing: "right",
    baseline: 92,
  },
  {
    name: "angry",
    label: "Angry",
    // ANGRY, two frames.
    frames: cells(6, [656, 39, 40, 53], [698, 37, 40, 55]),
    loop: true,
    facing: "right",
    baseline: 92,
  },
  {
    name: "tinkering",
    label: "Tinkering",
    // TINKERING, two frames.
    frames: cells(10, [570, 38, 41, 54], [613, 38, 41, 54]),
    loop: true,
    facing: "right",
    baseline: 92,
  },
  {
    name: "jump",
    label: "Jump",
    // JUMP, five frames played once: crouch, spring, airborne, and landing. The pose stays
    // anchored on the ground line; any height in the air belongs to blocking.
    frames: cells(
      6,
      [594, 633, 38, 48],
      [634, 635, 40, 46],
      [676, 633, 38, 48],
      [716, 631, 40, 50],
      [758, 631, 39, 50],
    ),
    loop: false,
    facing: "right",
    baseline: 681,
  },
  {
    name: "reach",
    label: "Reach (held)",
    // The Jump's first frame, a crouch with arms out, held as a reach to pick something up.
    frames: cells(60, [594, 633, 38, 48]),
    loop: false,
    facing: "right",
    baseline: 681,
  },
];

export const robotnik: ObjectDefinition = {
  id: "robotnik",
  label: "Robotnik",
  traits: [
    { trait: "animation-clips", settings: { sheet: robotnikSheet, clips: robotnikClips } },
    { trait: "gesture", settings: {} },
    // He carries what he picks up in front of him at chest height.
    { trait: "hold", settings: { anchor: { forward: 0.9, up: 1.2 } } },
    { trait: "turn", settings: {} },
    // He draws in front of props and badniks he stands among, such as the Caterkiller.
    { trait: "stage-layer", settings: { layer: 1 } },
    { trait: "screenplay-names", settings: { names: ["Robotnik", "Dr. Robotnik", "Eggman"] } },
  ],
};
