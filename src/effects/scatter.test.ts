import { describe, expect, it } from "vitest";
import { ringScatter } from "../objects/ring";
import { scatterAt } from "./scatter";

describe("scatter", () => {
  it("starts every prop at the release point, spinning", () => {
    const first = scatterAt(ringScatter, 0);
    expect(first).toHaveLength(32);
    for (const prop of first) expect(prop).toEqual({ x: 0, y: 0, cycle: "spin", tick: 0 });
  });

  it("fans the props out to both sides", () => {
    const xs = scatterAt(ringScatter, 10).map(({ x }) => x);
    expect(xs.filter((x) => x < 0)).toHaveLength(16);
    expect(xs.filter((x) => x > 0)).toHaveLength(16);
  });

  it("bounces off the floor instead of falling through it", () => {
    const heights = Array.from({ length: 86 }, (_, f) => scatterAt(ringScatter, f)[0].y);
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(0);
    // Rising again after its first landing: a bounce.
    const landing = heights.findIndex((y, f) => f > 0 && y < heights[f - 1] && heights[f + 1] > y);
    expect(landing).toBeGreaterThan(0);
  });

  it("despawns at the end and is entirely gone four seconds after release", () => {
    expect(scatterAt(ringScatter, 85)[0].cycle).toBe("spin");
    expect(scatterAt(ringScatter, 86)[0]).toMatchObject({ cycle: "despawn", tick: 0 });
    expect(scatterAt(ringScatter, 95)).toHaveLength(32);
    expect(scatterAt(ringScatter, 96)).toEqual([]);
  });

  it("depends only on the settings and the frame", () => {
    expect(scatterAt(ringScatter, 40)).toEqual(scatterAt(ringScatter, 40));
  });
});
