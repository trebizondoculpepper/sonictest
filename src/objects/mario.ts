import type { Clip, ClipFrame } from "../animation/clip";
import type { SheetSettings } from "../traits/animation-clips";
import type { ObjectDefinition } from "../traits/host";

// Paper Mario from the local N64 sheet (see src/sprites/mario-sheet.ts). The sheet's "Common"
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
];

/** Mario: the screenplay's MARIO, with a held standing pose and a walk cycle. */
export const mario: ObjectDefinition = {
  id: "mario",
  label: "Mario (local)",
  traits: [
    { trait: "animation-clips", settings: { sheet: marioSheet, clips: marioClips } },
    { trait: "screenplay-names", settings: { names: ["Mario"] } },
  ],
};
