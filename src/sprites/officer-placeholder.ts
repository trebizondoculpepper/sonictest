import type { Pixels } from "./isolate";

/** Frame size of the placeholder officer, in pixels. */
export const OFFICER_FRAME = { width: 24, height: 44 } as const;

/** Leg offsets (left, right) for the standing frame and the four walk frames. */
const POSES: readonly (readonly [number, number])[] = [
  [0, 0],
  [-3, 3],
  [0, 0],
  [3, -3],
  [0, 0],
];

const NAVY = [28, 40, 92, 255];
const DARK = [14, 18, 40, 255];
const SKIN = [232, 190, 150, 255];
const BADGE = [240, 200, 60, 255];

/**
 * An original, deliberately plain police-officer silhouette: a navy figure with a peaked cap
 * and a badge, five frames in a row (stand, then a four-frame walk). It stands in for the
 * licensed artwork until that is cleared, using the same actor definition and traits.
 */
export function officerPlaceholderSheet(): Pixels {
  const { width, height } = OFFICER_FRAME;
  const sheetWidth = width * POSES.length;
  const data = new Uint8ClampedArray(sheetWidth * height * 4);
  const fill = (frame: number, x0: number, y0: number, w: number, h: number, colour: number[]) => {
    for (let y = Math.max(0, y0); y < Math.min(height, y0 + h); y++) {
      for (let x = Math.max(0, x0); x < Math.min(width, x0 + w); x++) {
        data.set(colour, (y * sheetWidth + frame * width + x) * 4);
      }
    }
  };
  POSES.forEach(([left, right], frame) => {
    fill(frame, 7, 0, 10, 3, DARK); // cap crown
    fill(frame, 6, 3, 13, 2, DARK); // cap peak
    fill(frame, 8, 5, 8, 7, SKIN); // face
    fill(frame, 6, 12, 12, 16, NAVY); // body
    fill(frame, 4, 13, 2, 12, NAVY); // arms
    fill(frame, 18, 13, 2, 12, NAVY);
    fill(frame, 13, 15, 3, 3, BADGE);
    fill(frame, 7 + left, 28, 4, 14, DARK); // legs
    fill(frame, 13 + right, 28, 4, 14, DARK);
    fill(frame, 6 + left, 42, 6, 2, DARK); // shoes
    fill(frame, 12 + right, 42, 6, 2, DARK);
  });
  return { width: sheetWidth, height, data };
}
