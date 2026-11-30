import { describe, expect, it } from "vitest";
import { sampleClip, TICKS_PER_SECOND } from "../animation/clip";
import { actorBehaviours } from "../objects/actors";
import { marioClips } from "../objects/mario";
import { evaluateScene, type SceneState } from "../performance/evaluate";
import { PerformanceSession } from "../performance/session";
import { sceneOneBlocking } from "../scenes/scene-one.blocking";
import { sceneOneCast } from "../scenes/scene-one.cast";
import type { BurstCue } from "../screenplay/cues";
import { greenHillDay } from "../sets/green-hill-day";
import { resolveMark } from "../sets/marks";
import { compileSceneOne } from "./scene-one";

/**
 * The whole Mario finale (#87), rehearsed as Dev Four plays it: from Mario's entrance, through the
 * officer's walk-up and both Baton Smacks, to the held fall.
 */
const { result, openings } = compileSceneOne();
if (!result.ok) throw new Error(result.diagnostics.map(({ message }) => message).join("\n"));
const cues = result.cues;
const owned = actorBehaviours(sceneOneCast);
const beats = sceneOneBlocking.beats as unknown as Record<string, Record<string, number>>;
const set = { ...greenHillDay, marks: { ...greenHillDay.marks, ...sceneOneBlocking.marks } };
const scene = (frame: number) => evaluateScene(cues, openings, frame, owned.behaviours);

describe("the Mario finale, played through", () => {
  const from = beats["mario-enters"].start;
  // Played in real time from Mario's entrance, one rendered frame at a time, to the scene's end.
  const played: SceneState[] = [];
  const session = new PerformanceSession(cues, openings, "wide", owned.behaviours);
  const to = session.length;
  session.seek(from);
  session.run("toggle-play");
  for (let guard = 0; session.frame < to && guard < 1000; guard++) {
    played.push(session.state());
    session.advance(1 / 24);
  }
  const at = (frame: number) => played.find((state) => state.frame === frame) ?? scene(frame);

  it("plays the same frames as jumping to each of them", () => {
    for (const state of played) expect(state).toEqual(scene(state.frame));
  });

  it("has the officer in reach of Mario before the first swing", () => {
    const swing = beats["officer-smacks-mario"].start;
    const { actors } = at(swing);
    const officer = actors.get("police-officer")!;
    const mario = actors.get("mario")!;
    expect(officer.position).toEqual(resolveMark(set, "baton-mark"));
    expect(officer.facing).toBe("left");
    // Five points of the wide shot apart: close enough for the baton to land.
    expect(officer.position.x - mario.position.x).toBeCloseTo(
      resolveMark(set, "baton-mark").x - resolveMark(set, "mario-stop").x,
    );
  });

  it("bursts stars at Mario's head exactly twice, and keeps him upright until the second hit", () => {
    const bursts = cues.filter((cue): cue is BurstCue => cue.type === "burst");
    expect(bursts).toHaveLength(2);
    const starFrames = played.filter((state) =>
      state.effects.some(({ object }) => object === "impact-stars"),
    );
    // Two separate runs of frames with stars on screen.
    const runs = starFrames.filter(
      (state, i) => i === 0 || state.frame !== starFrames[i - 1].frame + 1,
    );
    expect(runs.map(({ frame }) => frame)).toEqual(bursts.map(({ start }) => start));
    for (const burst of bursts) {
      const mario = at(burst.start).actors.get("mario")!;
      expect(burst.point.x).toBe(mario.position.x);
      expect(burst.point.y).toBeGreaterThan(mario.position.y);
    }
    for (const state of played.filter((s) => s.frame < bursts[1].start)) {
      expect(state.actors.get("mario")?.cycle).not.toBe("fall-over");
    }
  });

  it("ends with Mario held flat on the ground", () => {
    const fall = marioClips.find(({ name }) => name === "fall-over")!;
    const down = beats["mario-stays-down"].at;
    const held = played.filter((state) => state.frame >= down);
    expect(held.length).toBeGreaterThan(0);
    for (const state of held) {
      const mario = state.actors.get("mario")!;
      expect(mario.cycle).toBe("fall-over");
      expect(sampleClip(fall, mario.tick, TICKS_PER_SECOND).index).toBe(fall.frames.length - 1);
    }
  });
});
