import { describe, expect, it } from "vitest";
import { caterkiller } from "../objects/badniks";
import { bird, flightEscape, rabbit } from "../objects/animals";
import { publicObjectDefinitions } from "../objects";
import { badCop } from "../objects/bad-cop";
import { actorBehaviours, actorCapabilities } from "../objects/actors";
import { castFromDefinitions } from "../objects/cast";
import { evaluateScene } from "../performance/evaluate";
import { compileRehearsal } from "../rehearsal/compile";
import { devTwoBlocking } from "../scenes/dev-two.blocking";
import type { EscapeCue } from "../screenplay/cues";
import { greenHillDay } from "../sets/green-hill-day";
import { percentToWorldX, referenceHalfWidth, resolveMark } from "../sets/marks";
import { escapeEnd, sampleEscape } from "./escape-movement";

const source = { file: "t", line: 1, text: "" };
const cue = (exitMark: "stage-left" | "stage-right"): EscapeCue => ({
  type: "escape",
  source,
  beat: "b",
  actor: "bird",
  start: 0,
  releaseMark: "centre",
  exitMark,
  release: resolveMark(greenHillDay, "centre"),
  exit: resolveMark(greenHillDay, exitMark),
});
const ground = resolveMark(greenHillDay, "centre").y;
const sample = (c: EscapeCue, frame: number) => sampleEscape(flightEscape, c, frame);

describe("flight escape", () => {
  it("keeps the vertical release and first landing", () => {
    const c = cue("stage-right");
    expect(sample(c, flightEscape.pop.frames / 2).position.x).toBe(c.release.x);
    const landed = sample(c, flightEscape.pop.frames);
    expect(landed.position.y).toBeCloseTo(ground, 6);
    expect(landed.position.x).toBeCloseTo(c.release.x, 6);
  });

  it("then flies off diagonally, climbing, and stays airborne until it clears the shot", () => {
    const c = cue("stage-right");
    const end = escapeEnd(flightEscape, c);
    let previousX = c.release.x;
    for (let frame = flightEscape.pop.frames + 2; frame < end; frame++) {
      const { position } = sample(c, frame);
      expect(position.y).toBeGreaterThan(ground);
      expect(position.x).toBeGreaterThanOrEqual(previousX);
      previousX = position.x;
    }
    expect(sample(c, flightEscape.pop.frames + 40).position.y).toBeGreaterThan(ground + 1);
  });

  it("clears the frame toward either exit and faces the way it flies", () => {
    for (const [exit, facing] of [
      ["stage-left", "left"],
      ["stage-right", "right"],
    ] as const) {
      const c = cue(exit);
      const done = sample(c, escapeEnd(flightEscape, c));
      expect(done.phase).toBe("gone");
      const edge = Math.abs(percentToWorldX(greenHillDay, 0));
      expect(Math.abs(done.position.x)).toBeGreaterThan(edge);
      expect(referenceHalfWidth(greenHillDay, greenHillDay.walkingLine.z)).toBeCloseTo(edge, 6);
      expect(sample(c, 30).facing).toBe(facing);
    }
  });

  it("alternates rising and falling poses as the wings beat", () => {
    const c = cue("stage-right");
    const after = flightEscape.pop.frames;
    const { flapFrames } = flightEscape.flight!;
    expect(sample(c, after + 1).phase).toBe("rising");
    expect(sample(c, after + flapFrames + 1).phase).toBe("falling");
    expect(sample(c, after + flapFrames * 2 + 1).phase).toBe("rising");
  });

  it("comes up in Dev Two beside the rabbit, with the same Escape Left and Right controls", () => {
    const definitions = [...publicObjectDefinitions, badCop, caterkiller, rabbit, bird];
    const owned = actorBehaviours(definitions);
    const { behaviours } = owned;
    const result = compileRehearsal(
      devTwoBlocking,
      greenHillDay,
      castFromDefinitions(definitions),
      actorCapabilities(definitions),
      behaviours,
    );
    expect(result.ok && [...result.moves.get("bird")!.moves.keys()]).toEqual([
      "escapeLeft",
      "escapeRight",
    ]);
    expect(result.ok && [...result.moves.get("rabbit")!.moves.keys()]).toEqual([
      "escapeLeft",
      "escapeRight",
    ]);
    // Played and sampled directly agree.
    if (!result.ok) return;
    const escape = result.moves.get("bird")!.moves.get("escapeRight") as EscapeCue;
    const openings = new Map([
      ["bird", { position: undefined, cycle: "idle", facing: "right" as const }],
    ]);
    let played;
    for (let frame = 0; frame <= 50; frame++)
      played = evaluateScene([escape], openings, frame, behaviours);
    expect(played).toEqual(evaluateScene([escape], openings, 50, behaviours));
    expect(played!.actors.get("bird")!.cycle).toBe("fly");
    owned.dispose();
  });
});
