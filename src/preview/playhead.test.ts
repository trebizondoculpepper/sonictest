import { describe, expect, it } from "vitest";
import type { Clip } from "../animation/clip";
import { sonicClips } from "../objects/sonic";
import { Playhead } from "./playhead";

const walk = sonicClips.find((clip) => clip.name === "walk")!;
const spin = sonicClips.find((clip) => clip.name === "spin")!;
const once: Clip = { ...walk, name: "once", loop: false };

describe("preview playhead", () => {
  it("pauses mid-walk, steps both ways and restarts at the first frame", () => {
    const playhead = new Playhead(walk);
    playhead.advance(13 / 60);
    expect(playhead.sample().index).toBe(2);
    playhead.togglePlay();
    expect(playhead.playing).toBe(false);
    playhead.advance(1);
    expect(playhead.sample().index).toBe(2);
    playhead.step(1);
    expect(playhead.sample().index).toBe(3);
    playhead.step(-1);
    playhead.step(-1);
    expect(playhead.sample().index).toBe(1);
    playhead.restart();
    expect(playhead.sample().index).toBe(0);
    expect(playhead.playing).toBe(true);
  });

  it("pauses when stepping and wraps at the loop seam", () => {
    const playhead = new Playhead(walk);
    playhead.step(-1);
    expect(playhead.playing).toBe(false);
    expect(playhead.sample().index).toBe(5);
    playhead.step(1);
    expect(playhead.sample().index).toBe(0);
  });

  it("stops a one-shot on its last frame and replays from the start", () => {
    const playhead = new Playhead(once);
    playhead.advance(10);
    expect(playhead.playing).toBe(false);
    expect(playhead.sample().index).toBe(5);
    playhead.togglePlay();
    expect(playhead.sample().index).toBe(0);
    expect(playhead.playing).toBe(true);
  });

  it("overrides the loop setting for preview only", () => {
    const playhead = new Playhead(walk);
    playhead.cycleOverride();
    expect(playhead.override).toBe("once");
    playhead.advance(10);
    expect(playhead.playing).toBe(false);
    expect(walk.loop).toBe(true);
    playhead.cycleOverride();
    playhead.restart();
    playhead.advance(10);
    expect(playhead.playing).toBe(true);
  });

  it("resets the playhead and override when switching actions", () => {
    const playhead = new Playhead(walk);
    playhead.cycleOverride();
    playhead.advance(0.3);
    playhead.load(spin);
    expect(playhead.tick).toBe(0);
    expect(playhead.override).toBe("configured");
    expect(playhead.effectiveClip.loop).toBe(spin.loop);
  });
});
