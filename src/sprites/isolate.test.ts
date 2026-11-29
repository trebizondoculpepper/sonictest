import { describe, expect, it } from "vitest";
import { isolateFrame, type Pixels } from "./isolate";

const BG = [0, 0, 255] as const;

/** Build a sheet from rows of characters: "." background, "#" drawn. */
function sheet(rows: string[]): Pixels {
  const width = rows[0].length;
  const data = new Uint8ClampedArray(width * rows.length * 4);
  rows.forEach((row, y) =>
    row.split("").forEach((cell, x) => {
      data.set(cell === "#" ? [200, 50, 50, 255] : [...BG, 255], (y * width + x) * 4);
    }),
  );
  return { width, height: rows.length, data };
}

const drawn = (frame: Pixels) =>
  Array.from({ length: frame.height }, (_, y) =>
    Array.from({ length: frame.width }, (_, x) =>
      frame.data[(y * frame.width + x) * 4 + 3] ? "#" : ".",
    ).join(""),
  );

describe("isolateFrame", () => {
  it("keys out the background and drops a neighbour's sliver at the edge", () => {
    const source = sheet([
      "##..#", //
      "##..#",
      "##...",
    ]);
    expect(drawn(isolateFrame(source, { x: 0, y: 0, width: 5, height: 3 }, BG))).toEqual([
      "##...",
      "##...",
      "##...",
    ]);
  });

  it("keeps the frame's own detached details inside the rectangle", () => {
    const source = sheet([
      "#####", //
      "#...#",
      "#.#.#",
      "#...#",
      "#####",
    ]);
    expect(drawn(isolateFrame(source, { x: 0, y: 0, width: 5, height: 5 }, BG))[2]).toBe("#.#.#");
  });
});
