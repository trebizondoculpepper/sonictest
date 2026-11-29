import type { Clip, ClipFrame } from "../animation/clip";
import { commonObjectsSheet } from "./ring";

// A Badnik's destruction from the Sonic 1 Common Objects sheet's Explosions panel: a flash, the
// burst, the fireball, then smoke that disperses and is gone. Each frame is centred 16 pixels
// above the ground, about the middle of a Badnik, so the blast stays on the robot's body.

const CENTRE_ABOVE_GROUND = 16;

const blast = (x: number, y: number, size: number, ticks: number): ClipFrame => ({
  rect: { x, y, width: size, height: size },
  ticks,
  ground: y + size / 2 + CENTRE_ABOVE_GROUND,
});

/** One shot: the clip ends on an empty frame, so the Badnik stays hidden afterwards. */
export const destructionClip: Clip = {
  name: "destruction",
  label: "Destruction",
  frames: [
    { rect: { x: 24, y: 706, width: 24, height: 16 }, ticks: 3, ground: 714 + CENTRE_ABOVE_GROUND },
    blast(56, 718, 32, 3),
    blast(96, 718, 32, 3),
    blast(96, 678, 32, 5),
    blast(136, 694, 40, 5),
    blast(184, 694, 40, 5),
    // One keyed-out background pixel: nothing shows.
    { rect: { x: 24, y: 198, width: 1, height: 1 }, ticks: 1, ground: 199 },
  ],
  loop: false,
  facing: "right",
  baseline: 714 + CENTRE_ABOVE_GROUND,
};

/**
 * The reusable destruction a Badnik declares: one more animation-clips attachment, on the
 * common objects sheet, alongside the Badnik's own clips on its own sheet.
 */
export const destructionSettings = { sheet: commonObjectsSheet, clips: [destructionClip] };
