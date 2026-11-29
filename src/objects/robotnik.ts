import type { Clip } from "../animation/clip";
import type { SheetSettings } from "../traits/animation-clips";
import type { ObjectDefinition } from "../traits/host";

// Frames from src/assets/dr-eggman-classic-expanded.png (954 × 3112), sprites by Dolphman.
// Each frame sits in its own magenta cell, measured as the cell's bounds. The sheet draws
// Robotnik facing right.

export const robotnikSheet: SheetSettings = {
  asset: "robotnik-classic",
  backgroundPixel: [19, 45],
};

export const robotnikClips: readonly Clip[] = [
  {
    name: "idle",
    label: "Idle",
    // The first standing frame under IDLE.
    frames: [{ rect: { x: 17, y: 38, width: 36, height: 54 }, ticks: 60 }],
    loop: true,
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
];

export const robotnik: ObjectDefinition = {
  id: "robotnik",
  label: "Robotnik",
  traits: [
    { trait: "animation-clips", settings: { sheet: robotnikSheet, clips: robotnikClips } },
    { trait: "screenplay-names", settings: { names: ["Robotnik", "Dr. Robotnik", "Eggman"] } },
  ],
};
