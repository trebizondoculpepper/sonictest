import type { Clip } from "../animation/clip";
import { OFFICER_FRAME } from "../sprites/officer-placeholder";
import type { SheetSettings } from "../traits/animation-clips";
import type { ObjectDefinition } from "../traits/host";

const { width, height } = OFFICER_FRAME;
const rect = (index: number) => ({ x: index * width, y: 0, width, height });

/** The placeholder sheet is generated, transparent, and has one drawing per frame. */
export const officerSheet: SheetSettings = { asset: "officer-placeholder", isolate: false };

export const officerClips: readonly Clip[] = [
  {
    name: "idle",
    label: "Idle",
    frames: [{ rect: rect(0), ticks: 60 }],
    loop: true,
    facing: "right",
    baseline: height,
  },
  {
    name: "walk",
    label: "Walk",
    frames: [1, 2, 3, 4].map((index) => ({ rect: rect(index), ticks: 8 })),
    loop: true,
    facing: "right",
    baseline: height,
  },
];

/** The police officer, drawn with the placeholder until the licensed sprites are cleared. */
export const policeOfficer: ObjectDefinition = {
  id: "police-officer",
  label: "Police officer (placeholder)",
  traits: [
    { trait: "animation-clips", settings: { sheet: officerSheet, clips: officerClips } },
    { trait: "screenplay-names", settings: { names: ["Police Officer", "Officer"] } },
  ],
};
