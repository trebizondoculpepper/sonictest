import { describe, expect, it } from "vitest";
import type { Cue } from "../screenplay/cues";
import { gesture, type GesturePlayer } from "../traits/gesture";
import { actorPoseAt, sceneLength } from "./evaluate";

const source = { file: "scene.md", line: 1, text: "" };
const opening = { position: { x: 0, y: 0, z: 0 }, cycle: "idle", facing: "right" as const };
const player = gesture.mount({}, undefined).capabilities!.gesture as GesturePlayer;
const behaviours = { gesture: player };

const spin: Cue = {
  type: "gesture",
  source,
  beat: "spin",
  actor: "sonic",
  start: 10,
  end: 30,
  cycle: "spin",
};
const freeze: Cue = { type: "freeze", source, beat: "freeze", actor: "sonic", at: 20 };
const pose = (cues: Cue[], frame: number) =>
  actorPoseAt(cues, "sonic", frame, opening, behaviours)!;

describe("gestures over the blocking", () => {
  it("show the gesture while it plays, then the blocking pose again", () => {
    expect(pose([spin], 9).cycle).toBe("idle");
    expect(pose([spin], 10).cycle).toBe("spin");
    expect(pose([spin], 29).cycle).toBe("spin");
    expect(pose([spin], 30).cycle).toBe("idle");
  });

  it("let a freeze during a gesture hold the gesture's pose at the freeze frame", () => {
    const atFreeze = pose([spin, freeze], 20);
    expect(atFreeze.cycle).toBe("spin");
    expect(pose([spin, freeze], 19).cycle).toBe("spin");
    for (const frame of [25, 30, 60]) expect(pose([spin, freeze], frame)).toEqual(atFreeze);
  });

  it("release an earlier freeze, so the actor animates again after the gesture", () => {
    const early: Cue = { ...freeze, at: 5 };
    expect(pose([early, spin], 7).tick).toBe(pose([early, spin], 5).tick);
    expect(pose([early, spin], 20).cycle).toBe("spin");
    const after = pose([early, spin], 40);
    expect(after.cycle).toBe("idle");
    // Animated from the gesture's end, not held at the freeze.
    expect(after.tick).toBeGreaterThan(pose([early, spin], 30).tick);
  });

  it("return to the blocking cycle when a later gesture releases a freeze that held a gesture", () => {
    const wave: Cue = { ...spin, beat: "wave", start: 40, end: 50, cycle: "wave" };
    expect(pose([spin, freeze, wave], 35).cycle).toBe("spin");
    expect(pose([spin, freeze, wave], 45).cycle).toBe("wave");
    expect(pose([spin, freeze, wave], 60).cycle).toBe("idle");
  });

  it("let a freeze after a released one capture the pose actually showing", () => {
    const first: Cue = { ...freeze, at: 5 };
    const second: Cue = { ...freeze, beat: "freeze-2", at: 40 };
    const cues = [first, spin, second];
    const before = pose(cues, 39);
    expect(before.cycle).toBe("idle");
    // Idle resumed at the gesture's end (30): 10 frames on at the second freeze.
    expect(pose(cues, 40)).toEqual({ ...before, tick: 25 });
    expect(pose(cues, 60)).toEqual(pose(cues, 40));
  });

  it("let a freeze on a gesture's first frame hold that frame throughout", () => {
    const together: Cue = { ...freeze, at: 10 };
    const held = pose([spin, together], 10);
    expect(held.cycle).toBe("spin");
    for (const frame of [11, 20, 30, 60]) expect(pose([spin, together], frame)).toEqual(held);
  });
});

describe("turns", () => {
  const move = (start: number, arrive: number, arrivalFacing?: "left" | "right"): Cue => ({
    type: "entrance",
    source,
    beat: "walk",
    actor: "sonic",
    start,
    arrive,
    from: { x: -5, y: 0, z: 0 },
    to: { x: 0, y: 0, z: 0 },
    fromMark: "a",
    toMark: "b",
    cycle: "walk",
    ...(arrivalFacing ? { arrivalFacing } : {}),
  });
  const face = (at: number, facing: "left" | "right"): Cue => ({
    type: "face",
    source,
    beat: `face-${at}`,
    actor: "sonic",
    at,
    towardMark: "m",
    toward: { x: 0, y: 0, z: 0 },
    facing,
  });

  it("don't interrupt a move: it still arrives and rests, and a later arrival facing wins", () => {
    const cues = [move(0, 20, "right"), face(10, "left")];
    expect(pose(cues, 15).facing).toBe("left");
    expect(pose(cues, 30)).toMatchObject({ cycle: "idle", facing: "right" });
  });

  it("count toward the scene's length, so playback reaches a final turn", () => {
    expect(sceneLength([face(100, "left")])).toBe(100);
  });

  it("apply after the move has arrived", () => {
    expect(pose([move(0, 20), face(25, "left")], 30).facing).toBe("left");
  });
});
