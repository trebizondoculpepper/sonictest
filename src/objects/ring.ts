import type { Clip, ClipFrame } from "../animation/clip";
import type { SheetSettings } from "../traits/animation-clips";
import type { ObjectDefinition } from "../traits/host";

// The ring from the Sonic 1 Common Objects sheet (private demo asset "common-objects"). Each
// frame sits in its own dark-green 16-pixel-high cell, keyed out; frames are anchored at their
// horizontal centre on one row, so the ring's centre stays put as it turns.

export const commonObjectsSheet: SheetSettings = {
  asset: "common-objects",
  backgroundPixel: [24, 198],
  isolate: false,
};

const BASELINE = 214;

const cell = (x: number, width: number, ticks: number): ClipFrame => ({
  rect: { x, y: 198, width, height: 16 },
  ticks,
});

/** A single keyed-out background pixel: the frame shows nothing. */
const hidden: ClipFrame = { rect: { x: 24, y: 198, width: 1, height: 1 }, ticks: 1, ground: 199 };

export const ringClips: readonly Clip[] = [
  {
    name: "spin",
    label: "Spin",
    // Face on, turning, edge on, turning back.
    frames: [cell(24, 16, 8), cell(48, 16, 8), cell(72, 8, 8), cell(88, 16, 8)],
    loop: true,
    facing: "right",
    baseline: BASELINE,
  },
  {
    name: "despawn",
    label: "Despawn",
    // The four sparkle cells, then nothing: the ring is gone.
    frames: [cell(112, 16, 6), cell(136, 16, 6), cell(160, 16, 6), cell(184, 16, 6), hidden],
    loop: false,
    facing: "right",
    baseline: BASELINE,
  },
];

/** A ring: visual only, with no pickup behaviour. */
export const ring: ObjectDefinition = {
  id: "ring",
  label: "Ring (local)",
  traits: [{ trait: "animation-clips", settings: { sheet: commonObjectsSheet, clips: ringClips } }],
};
