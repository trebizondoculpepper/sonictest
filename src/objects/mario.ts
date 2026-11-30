import type { Clip, ClipFrame } from "../animation/clip";
import type { SheetSettings } from "../traits/animation-clips";
import type { ObjectDefinition } from "../traits/host";

// Paper Mario from the supplied N64 sheet (see src/sprites/mario-sheet.ts). The sheet's "Common"
// rows hold each action in flat green cells, the top row facing the camera and turned to the
// left. Every cell in that row spans sheet rows 20 to 75 with Mario's feet on row 74, so frames
// keep the sheet's own bounce. Rects are 32 pixels wide, centred on each drawing so frames don't
// slide. Timing is a first pass for the director to adjust.

export const marioSheet: SheetSettings = {
  asset: "mario",
  backgroundPixel: [2, 21],
  isolate: false,
};

const GROUND = 74;

const cell = (x: number, ticks: number): ClipFrame => ({
  rect: { x, y: 20, width: 32, height: 56 },
  ticks,
});

const COLLAPSE_GROUND = 789;

const collapse = (x: number, y: number, height: number, ticks: number): ClipFrame => ({
  rect: { x, y, width: 64, height },
  ticks,
  ground: COLLAPSE_GROUND,
});

export const marioClips: readonly Clip[] = [
  {
    name: "idle",
    label: "Standing (held)",
    frames: [cell(1, 60)],
    loop: false,
    facing: "left",
    baseline: GROUND,
  },
  {
    name: "walk",
    label: "Walk",
    // The sheet's three "Walk / Run" cells.
    frames: [cell(221, 8), cell(263, 8), cell(296, 8)],
    loop: true,
    facing: "left",
    baseline: GROUND,
  },
  {
    name: "hurt",
    label: "Hurt",
    // The sheet's two "Hurt" cells (48 × 56, feet on row 211): the blurred recoil, then the
    // stunned pose, which holds until the next cue.
    frames: [
      { rect: { x: 816, y: 156, width: 48, height: 56 }, ticks: 5, ground: 211 },
      { rect: { x: 865, y: 156, width: 48, height: 56 }, ticks: 30, ground: 211 },
    ],
    loop: false,
    facing: "left",
    baseline: 211,
  },
  {
    name: "fall-over",
    label: "Fall Over",
    // The sheet's five "Collapse" cells (rows 751 to 790): a flop onto the floor, legs kicking,
    // ending flat on the ground. One pass, then the last, fallen frame holds until another cue.
    // Each cell is its own size, so each frame sets the floor row it lies on.
    frames: [
      collapse(345, 759, 32, 6),
      collapse(410, 751, 40, 6),
      collapse(475, 751, 40, 6),
      collapse(540, 759, 32, 8),
      collapse(605, 759, 32, 12),
    ],
    loop: false,
    facing: "left",
    baseline: COLLAPSE_GROUND,
  },
];

/** Mario: the screenplay's MARIO, with a held standing pose, a walk cycle and a Fall Over. */
export const mario: ObjectDefinition = {
  id: "mario",
  label: "Mario",
  traits: [
    { trait: "animation-clips", settings: { sheet: marioSheet, clips: marioClips } },
    // He draws in front of the signpost, and of anything else on the default layer, wherever
    // they overlap on the walking line.
    { trait: "stage-layer", settings: { layer: 1 } },
    // Scenes cue Hurt and Fall Over as gestures, and stars burst from his head when he's struck.
    // The stars' clip already centres them 40 pixels above the cue point, so a small lift lands
    // them on his head.
    { trait: "gesture", settings: {} },
    { trait: "impact", settings: { effect: "impact-stars", above: 0.6 } },
    { trait: "screenplay-names", settings: { names: ["Mario"] } },
  ],
};
