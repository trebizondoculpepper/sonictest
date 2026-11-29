import { describe, expect, it } from "vitest";
import { greenHillDay } from "../sets/green-hill-day";
import { scrollWater, waterStep, type FallingWaterSettings } from "./falling-water";

const settings: FallingWaterSettings = { regions: [], pixelsPerStep: 2, stepsPerSecond: 12 };

/** A 4×6 region whose red channel holds the row number. */
function region() {
  const data = new Uint8ClampedArray(4 * 6 * 4);
  for (let y = 0; y < 6; y++) for (let x = 0; x < 4; x++) data.set([y, x, 0, 255], (y * 4 + x) * 4);
  return { data };
}
const red = (frame: { data: Uint8ClampedArray }, x: number, y: number) =>
  frame.data[(y * 4 + x) * 4];

describe("Falling Water", () => {
  it("picks the step from the time alone", () => {
    expect(waterStep(settings, 0)).toBe(0);
    expect(waterStep(settings, 1)).toBe(12);
    expect(waterStep(settings, 1)).toBe(waterStep(settings, 1));
  });

  it("scrolls alternating columns down and leaves the gaps still", () => {
    const source = region();
    const frame = region();
    scrollWater(source, frame, 4, 6, 2);
    expect(red(frame, 0, 2)).toBe(0);
    expect(red(frame, 0, 0)).toBe(4);
    expect(red(frame, 1, 2)).toBe(2);
  });

  it("is configured per plane in set data, after the plane's Sprite Plane", () => {
    const valley = greenHillDay.planes.find(({ builder }) => builder === "waterfall-valley")!;
    expect(valley.traits.map(({ trait }) => trait)).toEqual(["sprite-plane", "falling-water"]);
    const animated = greenHillDay.planes.filter(({ traits }) =>
      traits.some(({ trait }) => trait === "falling-water"),
    );
    expect(animated).toHaveLength(1);
  });
});
