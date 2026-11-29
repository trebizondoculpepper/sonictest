import { describe, expect, it } from "vitest";
import { groundEscape, rabbit } from "../objects/animals";
import { objectTraitRegistry } from "../objects/traits";
import type { EscapeCue } from "../screenplay/cues";
import { greenHillDay } from "../sets/green-hill-day";
import { percentToWorldX, resolveMark } from "../sets/marks";
import { ESCAPE_MOVEMENT, escapeEnd, sampleEscape, type EscapeTrajectory } from "./escape-movement";
import { ObjectInstance } from "./host";

const source = { file: "t", line: 1, text: "" };
const cue = (exitMark: "stage-left" | "stage-right"): EscapeCue => ({
  type: "escape",
  source,
  beat: "b",
  actor: "rabbit",
  start: 10,
  releaseMark: "inspection",
  exitMark,
  release: resolveMark(greenHillDay, "inspection"),
  exit: resolveMark(greenHillDay, exitMark),
});
const sample = (c: EscapeCue, frame: number) => sampleEscape(groundEscape, c, frame);
const ground = resolveMark(greenHillDay, "inspection").y;

describe("Escape Movement", () => {
  it("waits at the release mark until its start frame", () => {
    expect(sample(cue("stage-right"), 5)).toMatchObject({
      phase: "waiting",
      position: cue("stage-right").release,
    });
  });

  it("pops straight up and lands before moving sideways", () => {
    const right = cue("stage-right");
    const { frames, height } = groundEscape.pop;
    const apex = sample(right, right.start + frames / 2);
    expect(apex.position.x).toBe(right.release.x);
    expect(apex.position.y).toBeCloseTo(ground + height, 6);
    const landed = sample(right, right.start + frames);
    expect(landed.position.x).toBeCloseTo(right.release.x, 6);
    expect(landed.position.y).toBeCloseTo(ground, 6);
    expect(sample(right, right.start + frames + 1).position.x).toBeGreaterThan(right.release.x);
  });

  it("hops toward either exit, facing the way it goes", () => {
    for (const [exit, facing, sign] of [
      ["stage-right", "right", 1],
      ["stage-left", "left", -1],
    ] as const) {
      const c = cue(exit);
      const mid = sample(c, c.start + groundEscape.pop.frames + groundEscape.hop.frames * 2.5);
      expect(mid.facing).toBe(facing);
      expect(Math.sign(mid.position.x - c.release.x)).toBe(sign);
      expect(mid.hop).toBe(3);
    }
  });

  it("ends at the exit mark, clear of the reference framing, on a predictable frame", () => {
    for (const exit of ["stage-right", "stage-left"] as const) {
      const c = cue(exit);
      const end = escapeEnd(groundEscape, c);
      const done = sample(c, end);
      expect(done.phase).toBe("gone");
      expect(done.position.x).toBe(c.exit.x);
      const edge = percentToWorldX(greenHillDay, exit === "stage-right" ? 100 : 0);
      expect(Math.abs(done.position.x)).toBeGreaterThan(Math.abs(edge));
      expect(sample(c, end - 1).phase).not.toBe("gone");
    }
  });

  it("gives the same sample whether played through or sampled directly", () => {
    const c = cue("stage-right");
    let played;
    for (let frame = 0; frame <= 37; frame++) played = sample(c, frame);
    expect(sample(c, 37)).toEqual(played);
  });

  it("is declared by the rabbit and cued through its capability", () => {
    const instance = new ObjectInstance(rabbit, objectTraitRegistry());
    const trajectory = instance.capability<EscapeTrajectory>(ESCAPE_MOVEMENT);
    expect(trajectory?.sample(cue("stage-left"), 40)).toEqual(sample(cue("stage-left"), 40));
    expect(trajectory?.end(cue("stage-left"))).toBe(escapeEnd(groundEscape, cue("stage-left")));
  });
});
