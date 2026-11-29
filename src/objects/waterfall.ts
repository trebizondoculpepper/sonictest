import type { Clip, ClipFrame } from "../animation/clip";
import { fallingWaterFrameCount } from "../sprites/falling-water";
import type { SheetSettings } from "../traits/animation-clips";
import type { ObjectDefinition } from "../traits/host";
import { falls, stepsPerSecond } from "../waterfall";

// The hillside's first waterfall as a prop. Its frames come from a generated strip of the
// same falling-water motion the hillside plays (src/sprites/falling-water.ts).

const { width, height } = falls[0];
const rows = height + 12;
const ticksPerStep = 60 / stepsPerSecond;

export const waterfallSheet: SheetSettings = { asset: "green-hill-waterfall", isolate: false };

const frame = (index: number): ClipFrame => ({
  rect: { x: index * width, y: 0, width, height: rows },
  ticks: ticksPerStep,
});

export const waterfallClips: readonly Clip[] = [
  {
    name: "flow",
    label: "Flow",
    frames: Array.from({ length: fallingWaterFrameCount(height) }, (_, index) => frame(index)),
    loop: true,
    facing: "right",
    baseline: rows,
  },
  {
    name: "still",
    label: "Still",
    frames: [frame(0)],
    loop: true,
    facing: "right",
    baseline: rows,
  },
];

export const waterfall: ObjectDefinition = {
  id: "waterfall",
  label: "Waterfall",
  traits: [
    { trait: "animation-clips", settings: { sheet: waterfallSheet, clips: waterfallClips } },
  ],
};
