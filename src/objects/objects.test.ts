import { describe, expect, it } from "vitest";
import { sampleClip, TICKS_PER_SECOND } from "../animation/clip";
import { PreviewSession } from "../preview/session";
import { fallingWaterStrip } from "../sprites/falling-water";
import { animationClips } from "../traits/animation-clips";
import { TraitRegistry } from "../traits/host";
import { falls } from "../waterfall";
import { objectDefinitions } from ".";
import { robotnikClips } from "./robotnik";

const session = () =>
  new PreviewSession(objectDefinitions, new TraitRegistry().register(animationClips()));

describe("Dev One objects", () => {
  it("offers Sonic, Robotnik and the waterfall, each with its configured actions", () => {
    const preview = session();
    const listed = objectDefinitions.map((_, index) => {
      preview.selectObject(index);
      return preview.actions().map(({ label }) => label);
    });
    expect(objectDefinitions.map(({ label }) => label)).toEqual(["Sonic", "Robotnik", "Waterfall"]);
    expect(listed).toEqual([
      ["Idle", "Walk", "Run", "Spinning ball"],
      ["Idle", "Walk"],
      ["Flow", "Still"],
    ]);
  });

  it("gives every action of every object playable frames", () => {
    const preview = session();
    objectDefinitions.forEach((_, index) => {
      preview.selectObject(index);
      for (const { name } of preview.actions()) {
        preview.selectAction(name);
        expect(preview.playhead?.sample().frame).toBeDefined();
        expect(preview.sheet).toBeDefined();
      }
    });
  });

  it("keeps Robotnik's feet on the ground, including the lower passing pose", () => {
    for (const clip of robotnikClips) {
      clip.frames.forEach((frame, index) => {
        const { anchor } = sampleClip(
          clip,
          clip.frames.slice(0, index).reduce((sum, f) => sum + f.ticks, 0),
          TICKS_PER_SECOND,
        );
        expect(frame.rect.y + frame.rect.height).toBe(anchor.y);
      });
    }
  });
});

describe("falling water strip", () => {
  const { left, width, height } = falls[0];
  // Synthetic sheets: each pixel's red channel encodes its row, green its column.
  const sheet = (rows: number) => {
    const w = left + width;
    const data = new Uint8ClampedArray(w * rows * 4);
    for (let y = 0; y < rows; y += 1)
      for (let x = 0; x < w; x += 1) data.set([y % 256, x % 256, 7, 255], (y * w + x) * 4);
    return { width: w, height: rows, data };
  };
  const strip = fallingWaterStrip(sheet(400), sheet(260));
  const frames = height / 2;
  const at = (frame: number, x: number, y: number) =>
    Array.from(
      strip.data.subarray(
        (y * strip.width + frame * width + x) * 4,
        (y * strip.width + frame * width + x) * 4 + 4,
      ),
    );

  it("has one frame per scroll step until the pattern repeats", () => {
    expect(strip.width).toBe(width * frames);
    expect(strip.height).toBe(height + 12);
  });

  it("scrolls the alternating columns and leaves the gaps and foam still", () => {
    expect(at(1, 0, 2)).toEqual(at(0, 0, 0));
    expect(at(1, 1, 2)).toEqual(at(0, 1, 2));
    expect(at(5, 0, height + 3)).toEqual(at(0, 0, height + 3));
  });

  it("joins the loop seam: one more step returns to the first frame", () => {
    expect(at(frames - 1, 0, 0)).toEqual(at(0, 0, 2));
  });
});
