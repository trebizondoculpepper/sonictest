import type { Clip, ClipFrame } from "../animation/clip";
import type { SheetSettings } from "../traits/animation-clips";
import type { ObjectDefinition } from "../traits/host";

// Animal Friends from the original Mega Drive sheet (see src/sprites/animals-sheet.ts). Each
// animal has three cells in the sheet's "Sprites" column: a front-facing freed pose, then two
// side-on movement frames facing right. Cells are dark green and keyed out; each frame sets its
// ground row to the bottom of its drawing. The sheet has no mouse, so Picky the pig, which
// scampers on four legs, stands in for the director to review.

export const animalsSheet: SheetSettings = {
  asset: "animals",
  backgroundPixel: [141, 341],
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

function animalClips(
  freed: ClipFrame,
  move: readonly [ClipFrame, ClipFrame],
  moveName: string,
  moveLabel: string,
): Clip[] {
  return [
    {
      name: "freed",
      label: "Freed (held)",
      frames: [freed],
      loop: false,
      facing: "right",
      baseline: freed.ground!,
    },
    {
      name: moveName,
      label: moveLabel,
      frames: [...move],
      loop: true,
      facing: "right",
      baseline: move[0].ground!,
    },
  ];
}

/** Pocky the rabbit: freed pose, then a two-frame hop. */
export const rabbitClips = animalClips(
  frame(141, 341, 16, 24, 365, 60),
  [frame(165, 341, 16, 24, 365, 8), frame(189, 341, 16, 24, 365, 8)],
  "hop",
  "Hop",
);

/** Ricky the squirrel: freed pose, then a two-frame run. */
export const squirrelClips = animalClips(
  frame(133, 385, 16, 24, 409, 60),
  [frame(157, 389, 24, 16, 405, 6), frame(189, 389, 24, 16, 405, 6)],
  "run",
  "Run",
);

/** Picky the pig, standing in for the mouse: freed pose, then a two-frame scamper. */
export const mouseStandInClips = animalClips(
  frame(133, 517, 16, 24, 541, 60),
  [frame(157, 521, 24, 16, 537, 6), frame(189, 521, 24, 16, 537, 6)],
  "scamper",
  "Scamper",
);

const animal = (id: string, label: string, clips: readonly Clip[]): ObjectDefinition => ({
  id,
  label,
  traits: [{ trait: "animation-clips", settings: { sheet: animalsSheet, clips } }],
});

export const rabbit = animal("rabbit", "Rabbit: Pocky (local)", rabbitClips);
export const squirrel = animal("squirrel", "Squirrel: Ricky (local)", squirrelClips);
export const mouseStandIn = animal(
  "mouse-stand-in",
  "Mouse stand-in: Picky the pig (local)",
  mouseStandInClips,
);
