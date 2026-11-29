import type { Clip, ClipFrame } from "../animation/clip";
import type { SheetSettings } from "../traits/animation-clips";
import type { EscapeMovementSettings } from "../traits/escape-movement";
import type { ObjectDefinition } from "../traits/host";

// Animal Friends from the original Mega Drive sheet (see src/sprites/animals-sheet.ts). Each
// animal has three cells in the sheet's "Sprites" column: a front-facing freed pose, then two
// side-on movement frames facing right. Cells are dark green and keyed out; each frame sets its
// ground row to the bottom of its drawing (the bird's flight frames share one so the wings flap).
// The sheet has no mouse, so Picky the pig, which scampers on four legs, stands in for the
// director to review.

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

/** Flicky the bluebird: perched pose, then a two-frame flight sharing one anchor so the wings flap. */
export const birdClips = animalClips(
  frame(142, 253, 16, 24, 277, 60),
  [frame(166, 257, 16, 16, 273, 6), frame(190, 257, 16, 16, 273, 6)],
  "fly",
  "Fly",
);

/** Cucky the chicken: freed pose, then a two-frame flapping run. */
export const chickenClips = animalClips(
  frame(142, 297, 16, 24, 321, 60),
  [frame(166, 301, 16, 16, 317, 6), frame(190, 301, 16, 16, 317, 6)],
  "run",
  "Run",
);

/** Pecky the penguin: freed pose, then a two-frame waddle. */
export const penguinClips = animalClips(
  frame(138, 429, 16, 24, 453, 60),
  [frame(162, 429, 16, 24, 453, 8), frame(186, 429, 16, 24, 453, 8)],
  "waddle",
  "Waddle",
);

/** Rocky the seal: freed pose, then a two-frame hop. */
export const sealClips = animalClips(
  frame(141, 473, 16, 24, 497, 60),
  [frame(165, 477, 16, 16, 493, 8), frame(189, 477, 16, 16, 493, 8)],
  "hop",
  "Hop",
);

/**
 * A ground animal's escape: a pop of about a body height and a half, then short hops. Tuned for
 * the wide shot; world units, 24 fps frames.
 */
export const groundEscape: EscapeMovementSettings = {
  pop: { height: 1.6, frames: 16 },
  hop: { height: 0.5, frames: 8, distance: 0.9 },
};

const animal = (id: string, label: string, clips: readonly Clip[]): ObjectDefinition => ({
  id,
  label,
  traits: [{ trait: "animation-clips", settings: { sheet: animalsSheet, clips } }],
});

/** The rabbit: its clips, a ground escape, and the poses that escape uses. */
export const rabbit: ObjectDefinition = {
  id: "rabbit",
  label: "Rabbit: Pocky (local)",
  traits: [
    { trait: "animation-clips", settings: { sheet: animalsSheet, clips: rabbitClips } },
    { trait: "escape-movement", settings: groundEscape },
    // Released in the freed pose; the hop's first frame rising, its second falling.
    {
      trait: "escape-animation",
      settings: {
        poses: {
          waiting: { clip: "freed", tick: 0 },
          rising: { clip: "hop", tick: 0 },
          falling: { clip: "hop", tick: 8 },
        },
      },
    },
    // He tumbles once in his freed pose through the release pop, then hops away.
    { trait: "tumble", settings: { clip: "freed", frames: 16, turns: 1 } },
    { trait: "screenplay-names", settings: { names: ["Rabbit", "Pocky"] } },
  ],
};
export const squirrel = animal("squirrel", "Squirrel: Ricky (local)", squirrelClips);
/** A bird's escape: the same release pop, then a flapping, climbing flight to the exit. */
export const flightEscape: EscapeMovementSettings = {
  pattern: "flight",
  pop: { height: 1.2, frames: 14 },
  hop: { height: 0.4, frames: 16, distance: 2.2 },
  flight: { climb: 0.05, ceiling: 3.5, flapFrames: 4 },
};

/** Flicky the bluebird: its clips, a flight escape, and the poses that escape uses. */
export const bird: ObjectDefinition = {
  id: "bird",
  label: "Bluebird: Flicky (local)",
  traits: [
    { trait: "animation-clips", settings: { sheet: animalsSheet, clips: birdClips } },
    { trait: "escape-movement", settings: flightEscape },
    // Released perched; the two flight frames alternate as the wings beat.
    {
      trait: "escape-animation",
      settings: {
        poses: {
          waiting: { clip: "freed", tick: 0 },
          rising: { clip: "fly", tick: 0 },
          falling: { clip: "fly", tick: 6 },
        },
      },
    },
    { trait: "screenplay-names", settings: { names: ["Bluebird", "Bird", "Flicky"] } },
  ],
};
export const chicken = animal("chicken", "Chicken: Cucky (local)", chickenClips);
export const penguin = animal("penguin", "Penguin: Pecky (local)", penguinClips);
/** Rocky's escape: the same release pop, then low, shorter flops, the way a seal humps along. */
export const sealEscape: EscapeMovementSettings = {
  pop: { height: 1.2, frames: 14 },
  hop: { height: 0.25, frames: 8, distance: 0.6 },
};

/** Rocky the seal: his clips, a ground escape, and the poses that escape uses. */
export const seal: ObjectDefinition = {
  id: "seal",
  label: "Seal: Rocky (local)",
  traits: [
    { trait: "animation-clips", settings: { sheet: animalsSheet, clips: sealClips } },
    { trait: "escape-movement", settings: sealEscape },
    // Released in the freed pose; the hop's first frame rising, its second landing.
    {
      trait: "escape-animation",
      settings: {
        poses: {
          waiting: { clip: "freed", tick: 0 },
          rising: { clip: "hop", tick: 0 },
          falling: { clip: "hop", tick: 8 },
        },
      },
    },
    { trait: "rest-pose", settings: { cycle: "freed" } },
    { trait: "screenplay-names", settings: { names: ["Seal", "Rocky"] } },
  ],
};
export const mouseStandIn = animal("mouse-stand-in", "Picky the Pig (local)", mouseStandInClips);
