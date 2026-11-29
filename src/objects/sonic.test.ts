import { describe, expect, it } from "vitest";
import { clipTicks, frameCount, sampleClip, TICKS_PER_SECOND } from "../animation/clip";
import { animationClips } from "../traits/animation-clips";
import { ObjectInstance, TraitRegistry } from "../traits/host";
import { sonic, sonicClips } from "./sonic";

const clip = (name: string) => sonicClips.find((c) => c.name === name)!;

describe("Sonic's preview actions", () => {
  it("publishes idle, stopped, walk, run and spin through the animation-clips trait", () => {
    const registry = new TraitRegistry().register(animationClips());
    const actions = new ObjectInstance(sonic, registry).actions().map(({ name }) => name);
    expect(actions).toEqual(["idle", "walk", "run", "spin", "stopped"]);
  });

  it("has a reviewed frame list for each action", () => {
    expect(sonicClips.map((c) => [c.name, frameCount(c)])).toEqual([
      ["idle", 8],
      ["walk", 6],
      ["run", 4],
      ["spin", 4],
      ["stopped", 1],
    ]);
  });

  it("loops the animated idle and keeps the stopped pose still", () => {
    const idle = clip("idle");
    const stopped = clip("stopped");
    expect(sampleClip(idle, 100, TICKS_PER_SECOND).index).toBeGreaterThan(0);
    expect(sampleClip(idle, clipTicks(idle), TICKS_PER_SECOND).index).toBe(0);
    expect(sampleClip(stopped, 100, TICKS_PER_SECOND).frame).toEqual(
      sampleClip(stopped, 0, TICKS_PER_SECOND).frame,
    );
  });

  it("keeps feet on the baseline in standing and locomotion frames", () => {
    for (const name of ["idle", "stopped", "walk", "run"]) {
      const { baseline, frames } = clip(name);
      for (const { rect } of frames) expect(rect.y + rect.height).toBe(baseline);
    }
  });

  it("keeps every frame inside the 747 × 615 sheet", () => {
    for (const { frames } of sonicClips) {
      for (const { rect } of frames) {
        expect(rect.x).toBeGreaterThanOrEqual(0);
        expect(rect.y).toBeGreaterThanOrEqual(0);
        expect(rect.x + rect.width).toBeLessThanOrEqual(747);
        expect(rect.y + rect.height).toBeLessThanOrEqual(615);
      }
    }
  });
});

describe("sampleClip", () => {
  const walk = clip("walk");

  it("returns the first and last frames and wraps at the loop boundary", () => {
    const fps = TICKS_PER_SECOND;
    expect(sampleClip(walk, 0, fps).index).toBe(0);
    expect(sampleClip(walk, clipTicks(walk) - 1, fps).index).toBe(5);
    expect(sampleClip(walk, clipTicks(walk), fps).index).toBe(0);
  });

  it("gives the same sample when scrubbed as when played through", () => {
    const fps = 24;
    let played = sampleClip(walk, 0, fps);
    for (let frame = 1; frame <= 37; frame += 1) played = sampleClip(walk, frame, fps);
    expect(sampleClip(walk, 37, fps)).toEqual(played);
  });

  it("holds the last frame of a play-once clip", () => {
    const once = { ...walk, loop: false };
    const end = sampleClip(once, clipTicks(once) * 3, TICKS_PER_SECOND);
    expect(end.index).toBe(5);
    expect(end.finished).toBe(true);
    expect(sampleClip(once, 0, TICKS_PER_SECOND).finished).toBe(false);
  });

  it("anchors each frame at its centre on the clip baseline", () => {
    const spin = clip("spin");
    expect(sampleClip(spin, 4, TICKS_PER_SECOND).anchor).toEqual({ x: 71.5, y: 266 });
  });
});
