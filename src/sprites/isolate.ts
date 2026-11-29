import type { SheetRect } from "../animation/clip";

/** RGBA pixels, the same shape as the DOM's ImageData. */
export interface Pixels {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8ClampedArray;
}

/**
 * Crop a frame from a sheet and keep only its own drawing. Background-coloured pixels become
 * transparent. Neighbouring drawings can overlap a frame's rectangle, so pixel islands that
 * touch the rectangle's edge are dropped unless they are the frame's largest island.
 */
export function isolateFrame(
  sheet: Pixels,
  rect: SheetRect,
  background: readonly [number, number, number] | undefined,
  isolate = true,
): Pixels {
  const { width, height } = rect;
  const data = new Uint8ClampedArray(width * height * 4);
  const solid = new Uint8Array(width * height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const from = ((rect.y + y) * sheet.width + rect.x + x) * 4;
      const to = (y * width + x) * 4;
      const isBackground =
        sheet.data[from + 3] === 0 ||
        (background !== undefined &&
          sheet.data[from] === background[0] &&
          sheet.data[from + 1] === background[1] &&
          sheet.data[from + 2] === background[2]);
      if (isBackground) continue;
      data.set(sheet.data.subarray(from, from + 4), to);
      solid[y * width + x] = 1;
    }
  }

  if (!isolate) return { width, height, data };

  const island = new Int32Array(width * height).fill(-1);
  const islands: { pixels: number[]; touchesEdge: boolean }[] = [];
  for (let start = 0; start < solid.length; start += 1) {
    if (!solid[start] || island[start] >= 0) continue;
    const current = { pixels: [] as number[], touchesEdge: false };
    const stack = [start];
    island[start] = islands.length;
    while (stack.length > 0) {
      const index = stack.pop()!;
      current.pixels.push(index);
      const x = index % width;
      const y = Math.floor(index / width);
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) current.touchesEdge = true;
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          const next = ny * width + nx;
          if (solid[next] && island[next] < 0) {
            island[next] = islands.length;
            stack.push(next);
          }
        }
      }
    }
    islands.push(current);
  }

  const largest = islands.reduce(
    (best, candidate) => (candidate.pixels.length > best.pixels.length ? candidate : best),
    islands[0],
  );
  for (const candidate of islands) {
    if (candidate === largest || !candidate.touchesEdge) continue;
    for (const index of candidate.pixels) data.fill(0, index * 4, index * 4 + 4);
  }
  return { width, height, data };
}
