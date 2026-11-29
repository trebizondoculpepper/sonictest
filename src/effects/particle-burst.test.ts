import { describe, expect, it } from "vitest";
import { impactStars, impactStarsSettings } from "../objects/effects";
import { devOneCatalogue, objectDefinitions } from "../objects";
import { objectTraitRegistry } from "../objects/traits";
import { paperMarioExtrasUrl } from "../sprites/assets";
import { CLIP_PLAYER, type ClipPlayer } from "../traits/animation-clips";
import { ObjectInstance } from "../traits/host";
import { burstStrip } from "../traits/particle-burst";
import { burstAt, type BurstSettings } from "./particle-burst";
import { sampleClip } from "../animation/clip";
import { Playhead } from "../preview/playhead";

const ring: BurstSettings = {
  count: 4,
  spreadDegrees: 360,
  speed: 2,
  speedJitter: 0,
  gravity: 0,
  duration: 10,
};

describe("particle burst", () => {
  it("starts every particle at the cue point and clears at the end", () => {
    for (const { x, y } of burstAt(ring, 0)) expect([x + 0, y + 0]).toEqual([0, 0]);
    expect(burstAt(ring, 0)).toHaveLength(4);
    expect(burstAt(ring, -1)).toEqual([]);
    expect(burstAt(ring, 10)).toEqual([]);
    expect(burstAt(ring, 9)).toHaveLength(4);
  });

  it("fans particles evenly out from the point, with gravity pulling them down", () => {
    const [up, left, down, right] = burstAt(ring, 5);
    expect(up.y).toBeCloseTo(10);
    expect(left.x).toBeCloseTo(-10);
    expect(down.y).toBeCloseTo(-10);
    expect(right.x).toBeCloseTo(10);
    const falling = burstAt({ ...ring, gravity: 0.4 }, 5);
    expect(falling[0].y).toBeCloseTo(10 - 5);
  });

  it("depends only on the settings and the frame", () => {
    const settings = { ...ring, speedJitter: 0.3, gravity: 0.2 };
    expect(burstAt(settings, 7)).toEqual(burstAt(settings, 7));
    const speeds = burstAt(settings, 1).map(({ x, y }) => Math.hypot(x, y + 0.1));
    expect(new Set(speeds.map((s) => s.toFixed(3))).size).toBeGreaterThan(1);
  });

  it("draws one frame per timeline frame and ends on an empty frame", () => {
    // A 2 × 2 opaque particle at (0, 0) of a 2 × 2 sheet.
    const sprite = { width: 2, height: 2, data: new Uint8ClampedArray(16).fill(255) };
    const settings = {
      ...impactStarsSettings,
      particle: { ...impactStarsSettings.particle, rect: { x: 0, y: 0, width: 2, height: 2 } },
      burst: { ...ring, count: 1, spreadDegrees: 0 },
      box: { width: 10, height: 10 },
    };
    const strip = burstStrip(sprite, settings);
    expect([strip.width, strip.height]).toEqual([10 * 11, 10]);
    const opaque = (frame: number) => {
      const found: [number, number][] = [];
      for (let y = 0; y < 10; y++)
        for (let x = 0; x < 10; x++)
          if (strip.data[(y * strip.width + frame * 10 + x) * 4 + 3] > 0) found.push([x, y]);
      return found;
    };
    // Frame 0 at the centre; frame 1 two pixels higher; the last frame empty.
    expect(opaque(0)).toEqual([
      [4, 4],
      [5, 4],
      [4, 5],
      [5, 5],
    ]);
    expect(opaque(1)).toEqual([
      [4, 2],
      [5, 2],
      [4, 3],
      [5, 3],
    ]);
    expect(opaque(10)).toEqual([]);
  });
});

describe("impact stars", () => {
  it("is in Dev One only with its supplied sheet", () => {
    expect(objectDefinitions.includes(impactStars)).toBe(Boolean(paperMarioExtrasUrl));
    expect(devOneCatalogue.includes(impactStars)).toBe(Boolean(paperMarioExtrasUrl));
  });

  it("steps and plays through every burst frame at 24 fps, in order, with no skips", () => {
    const instance = new ObjectInstance(impactStars, objectTraitRegistry());
    instance.invoke("burst");
    const clip = instance.capability<ClipPlayer>(CLIP_PLAYER)!.active()!;
    const frames = impactStarsSettings.burst.duration + 1;
    const playhead = new Playhead(clip);
    const stepped = Array.from({ length: frames }, () => {
      const { index } = playhead.sample();
      playhead.step(1);
      return index;
    });
    expect(stepped).toEqual(Array.from({ length: frames }, (_, i) => i));
    const sampled = Array.from({ length: frames + 3 }, (_, f) => sampleClip(clip, f, 24).index);
    expect(sampled).toEqual([...stepped, frames - 1, frames - 1, frames - 1]);
    instance.dispose();
  });

  it("plays its burst once, frame by frame, and holds the cleared frame", () => {
    const instance = new ObjectInstance(impactStars, objectTraitRegistry());
    instance.invoke("burst");
    const clip = instance.capability<ClipPlayer>(CLIP_PLAYER)!.active()!;
    expect(clip.loop).toBe(false);
    expect(clip.frames).toHaveLength(impactStarsSettings.burst.duration + 1);
    instance.dispose();
  });
});
