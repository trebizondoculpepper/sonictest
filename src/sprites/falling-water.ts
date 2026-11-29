import { falls, pixelsPerStep, scrollFalls } from "../waterfall";
import type { Pixels } from "./isolate";

/** Rows of still foam kept under the falling water, for context. */
const FOAM_ROWS = 12;

/** Valley rows above this come from the clifftops sheet; the rest from the landscape sheet. */
const CLIFFTOP_ROWS = 96;

/** One frame per scroll step until the water pattern repeats. */
export function fallingWaterFrameCount(height = falls[0].height) {
  return height / pixelsPerStep;
}

/**
 * The first waterfall in the hillside valley, rendered as a horizontal strip of frames: one
 * per scroll step of the same alternating-column motion the hillside uses. Frame i is at
 * x = i × width. The strip is a generated sprite sheet, so the waterfall prop can use the
 * ordinary animation-clips trait.
 */
export function fallingWaterStrip(landscape: Pixels, clifftops: Pixels): Pixels {
  const { left, top, width, height } = falls[0];
  const rows = height + FOAM_ROWS;
  const region = new Uint8ClampedArray(width * rows * 4);
  for (let y = 0; y < rows; y += 1) {
    const valleyY = top + y;
    const [sheet, sheetY] =
      valleyY < CLIFFTOP_ROWS
        ? [clifftops, valleyY + 160]
        : [landscape, valleyY - CLIFFTOP_ROWS + 256];
    const from = (sheetY * sheet.width + left) * 4;
    region.set(sheet.data.subarray(from, from + width * 4), y * width * 4);
  }

  const frames = fallingWaterFrameCount(height);
  const strip = new Uint8ClampedArray(width * frames * rows * 4);
  const water = { data: region.slice(0, width * height * 4) };
  const frame = { data: new Uint8ClampedArray(water.data) };
  for (let step = 0; step < frames; step += 1) {
    scrollFalls(water, frame, width, height, step);
    for (let y = 0; y < rows; y += 1) {
      const row = y < height ? frame.data : region;
      strip.set(
        row.subarray(y * width * 4, (y + 1) * width * 4),
        (y * width * frames + step * width) * 4,
      );
    }
  }
  return { width: width * frames, height: rows, data: strip };
}
