import { describe, expect, it } from "vitest";
import { actorBehaviours } from "../objects/actors";
import { evaluateScene } from "../performance/evaluate";
import { PerformanceSession } from "../performance/session";
import { sceneOneBlocking } from "../scenes/scene-one.blocking";
import { sceneOneCast } from "../scenes/scene-one.cast";
import { greenHillDay } from "../sets/green-hill-day";
import { resolveMark } from "../sets/marks";
import { compileSceneOne } from "./scene-one";

const { result, openings } = compileSceneOne();
if (!result.ok) throw new Error(result.diagnostics.map(({ message }) => message).join("\n"));
const cues = result.cues;
const owned = actorBehaviours(sceneOneCast);
const scene = (frame: number) => evaluateScene(cues, openings, frame, owned.behaviours);
const beats = sceneOneBlocking.beats as unknown as Record<string, Record<string, number>>;
const set = { ...greenHillDay, marks: { ...greenHillDay.marks, ...sceneOneBlocking.marks } };
const mark = (name: string) => resolveMark(set, name);

describe('Scene One: Rocky on "Look!"', () => {
  it("brings Caterkiller in behind Robotnik and leaves it settled near 75%", () => {
    const { arrive } = beats["caterkiller-trails"];
    expect(arrive).toBeGreaterThanOrEqual(beats["robotnik-enters"].arrive);
    expect(scene(arrive).actors.get("caterkiller")?.position).toEqual(mark("far-right-spot"));
  });

  it('has Rocky reach Robotnik on the "Look!" closing Sonic\'s line', () => {
    const look = beats["rocky-crosses"].arrive;
    const line = beats["sonic-burrows"];
    expect(look).toBeGreaterThan(line.start);
    expect(line.start + line.hold - look).toBeLessThanOrEqual(24);
    expect(scene(look - 30).actors.get("seal")?.position.x).toBeLessThan(mark("rocky-stop").x);
    expect(scene(look).actors.get("seal")?.position).toEqual(mark("rocky-stop"));
    expect(scene(look).actors.get("robotnik")?.cycle).toBe("reach");
  });

  it("carries Rocky to the Caterkiller, tinkers only after arriving, and lets him flop away right", () => {
    const pickup = beats["robotnik-picks-up-rocky"];
    const carry = beats["robotnik-carries-rocky"];
    const anchor = owned.behaviours.get("robotnik")!.hold!.anchor;
    for (const frame of [
      pickup.start,
      carry.start + 6,
      carry.arrive,
      pickup.start + pickup.hold - 1,
    ]) {
      const { actors } = scene(frame);
      const robotnik = actors.get("robotnik")!;
      const forward = robotnik.facing === "left" ? -anchor.forward : anchor.forward;
      expect(actors.get("seal")!.position.x).toBeCloseTo(robotnik.position.x + forward);
    }
    expect(scene(carry.arrive).actors.get("robotnik")?.position).toEqual(mark("robotnik-loading"));
    expect(beats["robotnik-fidgets"].start).toBeGreaterThanOrEqual(carry.arrive);
    expect(scene(beats["robotnik-fidgets"].start).actors.get("robotnik")?.cycle).toBe("tinkering");
    const help = scene(beats["rocky-help"].start).captions;
    expect(help).toContainEqual(expect.objectContaining({ speaker: "ROCKY", text: "Help." }));
    const free = beats["rocky-wriggles-free"].start;
    expect(free).toBe(pickup.start + pickup.hold);
    expect(scene(free + 40).actors.get("seal")!.position.x).toBeGreaterThan(mark("rocky-drop").x);
  });

  it('returns Robotnik to his spot, facing the others, before "See?!"', () => {
    const back = beats["robotnik-returns"];
    expect(back.arrive).toBeLessThanOrEqual(beats["sonic-see"].start);
    expect(scene(beats["sonic-see"].start).actors.get("robotnik")).toMatchObject({
      position: mark("right-spot"),
      facing: "left",
    });
  });

  it("keeps the old squirrel and mouse cameos out of the scene", () => {
    const ids = cues.map(({ beat }) => beat);
    for (const gone of [
      "squirrel-transformed",
      "squirrel-help",
      "robotnik-turns-to-mouse",
      "mouse-flees",
    ]) {
      expect(ids).not.toContain(gone);
    }
  });

  it("gives the same poses when played through as when scrubbed", () => {
    const session = new PerformanceSession(cues, openings, "wide", owned.behaviours);
    session.seek(beats["rocky-crosses"].arrive - 4);
    session.run("toggle-play");
    session.advance(2);
    expect(session.state()).toEqual(scene(session.frame));
  });
});
