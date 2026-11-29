import type { Clip } from "../animation/clip";
import {
  BAD_COP_FRAME,
  BAD_COP_GROUND,
  badCopGroups,
  hasBadCopPack,
} from "../sprites/bad-cop-pack";
import type { SheetSettings } from "../traits/animation-clips";
import type { ObjectDefinition } from "../traits/host";

// Bad Cop from River City Girls, the police officer across scenes and preview rooms. Frames come
// from the supplied pack (see src/sprites/bad-cop-pack.ts), laid out in group order as one strip.
// The sprites face right. Timing is a first pass for the director to adjust.

/** Strip offsets: each group starts after the previous groups' frames. */
const groups = [...badCopGroups.entries()];
const offset = (group: string) =>
  groups
    .slice(
      0,
      groups.findIndex(([name]) => name === group),
    )
    .reduce((sum, [, urls]) => sum + urls.length, 0);

function clip(name: string, label: string, group: string, ticks: number, loop: boolean): Clip {
  const count = badCopGroups.get(group)?.length ?? 0;
  return {
    name,
    label,
    frames: Array.from({ length: count }, (_, index) => ({
      rect: {
        x: (offset(group) + index) * BAD_COP_FRAME,
        y: 0,
        width: BAD_COP_FRAME,
        height: BAD_COP_FRAME,
      },
      ticks,
    })),
    loop,
    facing: "right",
    baseline: BAD_COP_GROUND,
  };
}

export const badCopSheet: SheetSettings = { asset: "bad-cop", isolate: false };

export const badCopClips: readonly Clip[] = [
  clip("idle", "Idle", "Idle", 6, true),
  clip("walk", "Walk", "Walk", 5, true),
  clip("baton-smack", "Baton Smack", "Attack_BatonSmack", 4, false),
  clip("run", "Run", "Run", 4, true),
];

/** Keep the officer’s screenplay cues available even when supplied artwork is absent. */
export const badCop: ObjectDefinition = {
  id: "police-officer",
  label: "Police officer (Bad Cop)",
  traits: [
    {
      trait: "animation-clips",
      settings: { ...(hasBadCopPack ? { sheet: badCopSheet } : {}), clips: badCopClips },
    },
    { trait: "turn", settings: {} },
    { trait: "screenplay-names", settings: { names: ["Police Officer", "Officer"] } },
  ],
};
