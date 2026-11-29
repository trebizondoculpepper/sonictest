import type { Clip, ClipFrame } from "../animation/clip";
import type { ObjectDefinition } from "../traits/host";
import { commonObjectsSheet } from "./ring";

// The end-of-act goal signpost from the Sonic 1 Common Objects sheet's Goal Post panel. Each
// frame is anchored at its post's foot (the bottom of its cell, with the post centred), so the
// post stays put while the board turns.

const face = (y: number, ticks: number): ClipFrame => ({
  rect: { x: 244, y, width: 48, height: 48 },
  ticks,
  ground: y + 47,
});

/** Eggman's face and Sonic's V-sign face, each a 48-pixel board on its post. */
const eggman = (ticks: number) => face(678, ticks);
const sonic = (ticks: number) => face(734, ticks);

/** The board turning: three-quarter, edge on, and three-quarter the other way, on 48-high cells. */
const turning = (ticks: number): ClipFrame[] =>
  [
    { x: 300, width: 32 },
    { x: 340, width: 8 },
    { x: 356, width: 32 },
  ].map(({ x, width }) => ({ rect: { x, y: 706, width, height: 48 }, ticks, ground: 753 }));

const SPIN_TICKS = 3;
const turns = (show: (ticks: number) => ClipFrame, count: number) =>
  Array.from({ length: count }, () => [show(SPIN_TICKS), ...turning(SPIN_TICKS)]).flat();

export const signpostClips: readonly Clip[] = [
  {
    name: "eggman",
    label: "Eggman face (held)",
    frames: [eggman(60)],
    loop: false,
    facing: "right",
    baseline: 725,
  },
  {
    name: "sonic",
    label: "Sonic V-sign face (held)",
    frames: [sonic(60)],
    loop: false,
    facing: "right",
    baseline: 781,
  },
  {
    name: "spin",
    label: "Spin to Sonic",
    // Starts on Eggman, spins through his side and then Sonic's, and holds Sonic's V-sign.
    frames: [...turns(eggman, 4), ...turns(sonic, 4), sonic(60)],
    loop: false,
    facing: "right",
    baseline: 781,
  },
];

/** The goal signpost: a prop that can show either face and spin from Eggman to Sonic. */
export const signpost: ObjectDefinition = {
  id: "signpost",
  label: "Goal signpost",
  traits: [
    { trait: "animation-clips", settings: { sheet: commonObjectsSheet, clips: signpostClips } },
    // Scenes cue the spin as a gesture.
    { trait: "gesture", settings: {} },
    // Rehearsal rooms offer the spin as an action it plays in place.
    { trait: "in-place-action", settings: { cycle: "spin", label: "Spin" } },
    // It stands on the rearmost layer, so the cast and badniks pass in front of it.
    { trait: "stage-layer", settings: { layer: -1 } },
    { trait: "screenplay-names", settings: { names: ["Signpost", "Goal post", "Sign"] } },
  ],
};
