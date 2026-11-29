import { describe, expect, it } from "vitest";
import { compileRehearsalScene } from "../dev-four/rehearsal-scene";
import { actorBehaviours } from "../objects/actors";
import { evaluateScene } from "../performance/evaluate";
import { PerformanceSession } from "../performance/session";
import { greenHillDay } from "../sets/green-hill-day";
import { resolveMark } from "../sets/marks";
import { loadingGag } from "./loading-gag";
import { loadingGagBlocking } from "./loading-gag.blocking";

const { result, openings } = compileRehearsalScene(loadingGag);
if (!result.ok) throw new Error(result.diagnostics.map(({ message }) => message).join("\n"));
const cues = result.cues;
const owned = actorBehaviours(loadingGag.cast);
const scene = (frame: number) => evaluateScene(cues, openings, frame, owned.behaviours);
const beats = loadingGagBlocking.beats as unknown as Record<string, Record<string, number>>;
const mark = (name: string) =>
  resolveMark(
    { ...greenHillDay, marks: { ...greenHillDay.marks, ...loadingGagBlocking.marks } },
    name,
  );

describe("the loading gag", () => {
  it("brings Robotnik in with Caterkiller trailing, settling compact behind him", () => {
    expect(scene(beats["robotnik-enters"].arrive).actors.get("robotnik")).toMatchObject({
      position: mark("right-spot"),
      facing: "left",
    });
    const trailing = scene(beats["robotnik-enters"].arrive).actors.get("caterkiller")!;
    expect(trailing.cycle).toBe("crawl");
    expect(trailing.position.x).toBeGreaterThan(mark("right-spot").x);
    expect(scene(beats["caterkiller-trails"].arrive).actors.get("caterkiller")).toMatchObject({
      position: mark("far-right-spot"),
      cycle: "compact",
    });
  });

  it('lands Rocky at Robotnik on the "Look!" that closes Sonic\'s line, and turns Robotnik there', () => {
    const look = beats["rocky-crosses"].arrive;
    const line = beats["sonic-burrows"];
    expect(look).toBeGreaterThan(line.start);
    expect(line.start + line.hold - look).toBeLessThanOrEqual(24);
    expect(beats["robotnik-turns-away"].start).toBe(look);
    expect(beats["robotnik-loads-rocky"].start).toBe(look);
    expect(beats["robotnik-fidgets"].start).toBe(look);
    const state = scene(look);
    expect(state.actors.get("seal")).toMatchObject({
      position: mark("rocky-stop"),
      cycle: "freed",
    });
    expect(state.captions).toContainEqual(
      expect.objectContaining({ speaker: "SONIC", offscreen: true }),
    );
    expect(scene(look - 30).actors.get("seal")?.cycle).toBe("hop");
  });

  it("captions the missing turn and loading poses while Robotnik tinkers at Rocky", () => {
    const look = beats["robotnik-turns-away"].start;
    const texts = scene(look)
      .captions.map(({ text }) => text)
      .join("\n");
    expect(texts).toMatch(/turns away/);
    expect(texts).toMatch(/load Rocky/);
    expect(scene(look).actors.get("robotnik")?.cycle).toBe("tinkering");
  });

  it("lets Rocky wriggle free and flop away left", () => {
    const start = beats["rocky-wriggles-free"].start;
    const away = scene(start + 40).actors.get("seal")!;
    expect(away.cycle).toBe("hop");
    expect(away.position.x).toBeLessThan(mark("rocky-stop").x);
    expect(scene(start + 600).actors.has("seal")).toBe(false);
  });

  it("gives the same poses when played through as when scrubbed", () => {
    const session = new PerformanceSession(cues, openings, "wide", owned.behaviours);
    session.run("toggle-play");
    for (let i = 0; i < 11; i++) session.advance(1);
    expect(session.frame).toBe(264);
    expect(session.state()).toEqual(scene(264));
  });
});
