import { describe, expect, it } from "vitest";
import { clipTicks, frameCount, sampleClip, TICKS_PER_SECOND } from "../animation/clip";
import { ObjectInstance } from "../traits/host";
import { sonic, sonicClips } from "./sonic";
import { objectTraitRegistry } from "./traits";

const clip = (name: string) => sonicClips.find((c) => c.name === name)!;

describe("Sonic's preview actions", () => {
  it("publishes Sonic's actions through the animation-clips trait", () => {
    const registry = objectTraitRegistry();
    const actions = new ObjectInstance(sonic, registry).actions().map(({ name }) => name);
    expect(actions).toEqual([
      "idle",
      "walk",
      "run",
      "spin",
      "look-up",
      "crouch",
      "dash",
      "airborne",
      "tumble",
      "v-sign",
      "glance",
      "foot-tap",
      "shout",
      "protest",
      "stopped",
    ]);
  });

  it("has a reviewed frame list for each action", () => {
    expect(sonicClips.map((c) => [c.name, frameCount(c)])).toEqual([
      ["idle", 8],
      ["walk", 6],
      ["run", 4],
      ["spin", 4],
      ["look-up", 3],
      ["crouch", 3],
      ["dash", 2],
      ["airborne", 1],
      ["tumble", 5],
      ["v-sign", 2],
      ["glance", 3],
      ["foot-tap", 2],
      ["shout", 1],
      ["protest", 1],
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
    for (const name of [
      "idle",
      "stopped",
      "walk",
      "run",
      "look-up",
      "crouch",
      "dash",
      "v-sign",
      "glance",
      "foot-tap",
      "shout",
      "protest",
    ]) {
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

describe("Sonic's reaction poses", () => {
  it("plays look up, crouch, airborne and tumble once, holding the last frame", () => {
    for (const name of ["look-up", "crouch", "airborne", "tumble"]) {
      const pose = clip(name);
      const end = sampleClip(pose, clipTicks(pose) * 2, TICKS_PER_SECOND);
      expect([name, pose.loop, end.index]).toEqual([name, false, pose.frames.length - 1]);
    }
  });

  it("starts look up and crouch from the standing frame", () => {
    const standing = clip("idle").frames[0].rect;
    expect(clip("look-up").frames[0].rect).toEqual(standing);
    expect(clip("crouch").frames[0].rect).toEqual(standing);
  });

  it("labels the V-sign as the raised hand it uses", () => {
    expect(clip("v-sign").label).toBe("V-sign (raised hand)");
  });

  it("cues the idle's glance and foot tap on demand, and holds the reaction poses", () => {
    const idle = clip("idle");
    const rects = (name: string) => clip(name).frames.map(({ rect }) => rect);
    // Built from the idle's own frames, so they match it exactly.
    const idleRects = idle.frames.map(({ rect }) => JSON.stringify(rect));
    for (const name of ["glance", "foot-tap"]) {
      for (const rect of rects(name)) expect(idleRects).toContain(JSON.stringify(rect));
    }
    const glance = clip("glance");
    expect(sampleClip(glance, 600, TICKS_PER_SECOND).index).toBe(glance.frames.length - 1);
    const tap = clip("foot-tap");
    expect(sampleClip(tap, clipTicks(tap), TICKS_PER_SECOND).index).toBe(0);
    for (const name of ["shout", "protest"]) {
      const held = clip(name);
      expect(held.loop).toBe(false);
      expect(sampleClip(held, 600, TICKS_PER_SECOND).frame).toEqual(held.frames[0]);
    }
  });
});
