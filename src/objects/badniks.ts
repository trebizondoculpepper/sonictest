import type { Clip, ClipFrame } from "../animation/clip";
import type { SheetSettings } from "../traits/animation-clips";
import type { ObjectDefinition } from "../traits/host";

// Badniks from the original Mega Drive sheet (see src/sprites/badniks-sheet.ts). Each frame sits
// in a dark-green cell, keyed out. Cells don't overlap, so frames aren't isolated. Each frame
// sets its own ground row (the bottom of its drawing) so the robot stays on the ground line.
// Both face left on the sheet. Timing is a first pass.

export const badniksSheet: SheetSettings = {
  asset: "badniks",
  backgroundPixel: [173, 275],
  isolate: false,
};

const frame = (
  x: number,
  y: number,
  width: number,
  height: number,
  ground: number,
  ticks: number,
): ClipFrame => ({
  rect: { x, y, width, height },
  ticks,
  ground,
});

/** Motobug / Motora: the four trundle frames; the 8 × 8 exhaust marker beside each is cropped out. */
export const motobugClips: readonly Clip[] = [
  {
    name: "trundle",
    label: "Trundle",
    frames: [
      frame(173, 275, 40, 32, 305, 8),
      frame(229, 275, 40, 32, 305, 8),
      frame(173, 315, 40, 32, 344, 8),
      frame(229, 315, 40, 32, 344, 8),
    ],
    loop: true,
    facing: "left",
    baseline: 305,
  },
  {
    name: "hold",
    label: "Held pose",
    frames: [frame(173, 275, 40, 32, 305, 60)],
    loop: false,
    facing: "left",
    baseline: 305,
  },
];

/** Buzz Bomber / Beeton: flying with wings flapping and the jet flickering, and its aiming pose. */
export const buzzBomberClips: readonly Clip[] = [
  {
    name: "fly",
    label: "Fly",
    frames: [
      frame(24, 347, 48, 32, 377, 4),
      frame(80, 387, 48, 24, 409, 4),
      frame(80, 347, 48, 32, 377, 4),
      frame(24, 387, 48, 24, 409, 4),
    ],
    loop: true,
    facing: "left",
    baseline: 377,
  },
  {
    name: "aim",
    label: "Aim (held)",
    frames: [frame(80, 275, 40, 32, 307, 60)],
    loop: false,
    facing: "left",
    baseline: 307,
  },
];

export const motobug: ObjectDefinition = {
  id: "motobug",
  label: "Motobug (local)",
  traits: [
    { trait: "animation-clips", settings: { sheet: badniksSheet, clips: motobugClips } },
    { trait: "screenplay-names", settings: { names: ["Motobug", "Badnik"] } },
  ],
};

export const buzzBomber: ObjectDefinition = {
  id: "buzz-bomber",
  label: "Buzz Bomber (local)",
  traits: [{ trait: "animation-clips", settings: { sheet: badniksSheet, clips: buzzBomberClips } }],
};
