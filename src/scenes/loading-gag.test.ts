import { describe, expect, it } from "vitest";
import { compileRehearsalScene } from "../dev-four/rehearsal-scene";
import { actorBehaviours } from "../objects/actors";
import { evaluateScene } from "../performance/evaluate";
import { PerformanceSession } from "../performance/session";
import { greenHillDay } from "../sets/green-hill-day";
import { resolveMark } from "../sets/marks";
import { loadingGag } from "./loading-gag";
import { loadingGagBlocking } from "./loading-gag.blocking";
import { objectTraitRegistry } from "../objects/traits";
import { ObjectInstance } from "../traits/host";
import { STAGE_LAYER, type StageLayer } from "../traits/stage-layer";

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

  it('lands Rocky in front of Robotnik on the "Look!" that closes Sonic\'s line, where he reaches', () => {
    const look = beats["rocky-crosses"].arrive;
    const line = beats["sonic-burrows"];
    expect(look).toBeGreaterThan(line.start);
    expect(line.start + line.hold - look).toBeLessThanOrEqual(24);
    expect(beats["robotnik-reaches"].start).toBe(look);
    const state = scene(look);
    expect(state.actors.get("seal")).toMatchObject({
      position: mark("rocky-stop"),
      cycle: "freed",
    });
    expect(state.actors.get("robotnik")?.cycle).toBe("reach");
    expect(state.captions).toContainEqual(
      expect.objectContaining({ speaker: "SONIC", offscreen: true }),
    );
    expect(scene(look - 30).actors.get("seal")?.cycle).toBe("hop");
  });

  it("picks Rocky up at Robotnik's hand and keeps him held through the carry and the loading", () => {
    const pickup = beats["robotnik-picks-up-rocky"];
    const carry = beats["robotnik-carries-rocky"];
    const anchor = owned.behaviours.get("robotnik")!.hold!.anchor;
    expect(carry.start).toBeGreaterThan(pickup.start);
    const frames = [pickup.start, carry.start + 10, carry.arrive, pickup.start + pickup.hold - 1];
    for (const frame of frames) {
      const state = scene(frame);
      const robotnik = state.actors.get("robotnik")!;
      const rocky = state.actors.get("seal")!;
      const forward = robotnik.facing === "left" ? -anchor.forward : anchor.forward;
      expect(rocky.position.x).toBeCloseTo(robotnik.position.x + forward);
      expect(rocky.position.y).toBeCloseTo(robotnik.position.y + anchor.up);
      // In front of Robotnik while carried, tucked behind him once he turns his back.
      if (frame < pickup.behindFrom) expect(rocky.position.z).toBeGreaterThan(robotnik.position.z);
      else expect(rocky.position.z).toBeLessThan(robotnik.position.z);
    }
    expect(scene(pickup.start - 1).actors.get("seal")?.position).toEqual(mark("rocky-stop"));
  });

  it("walks Robotnik right to the loading mark in front of the Caterkiller, then tinkers", () => {
    const carry = beats["robotnik-carries-rocky"];
    const walking = scene(carry.start + 10).actors.get("robotnik")!;
    expect(walking).toMatchObject({ cycle: "walk", facing: "right" });
    expect(walking.position.x).toBeGreaterThan(mark("right-spot").x);
    expect(scene(carry.arrive).actors.get("robotnik")?.position).toEqual(mark("robotnik-loading"));
    expect(mark("robotnik-loading").x).toBeLessThan(
      scene(carry.arrive).actors.get("caterkiller")!.position.x,
    );
    expect(beats["robotnik-fidgets"].start).toBeGreaterThanOrEqual(carry.arrive);
    expect(beats["robotnik-turns-away"].start).toBeGreaterThanOrEqual(carry.arrive);
    expect(scene(carry.arrive - 1).actors.get("robotnik")?.cycle).toBe("walk");
    expect(scene(beats["robotnik-fidgets"].start).actors.get("robotnik")?.cycle).toBe("tinkering");
  });

  it("draws Robotnik over the Caterkiller, and over Rocky once he turns his back to load him", () => {
    const layer = (id: string) => {
      const definition = loadingGag.cast.find((member) => member.id === id)!;
      const instance = new ObjectInstance(definition, objectTraitRegistry());
      try {
        return instance.capability<StageLayer>(STAGE_LAYER)?.layer ?? 0;
      } finally {
        instance.dispose();
      }
    };
    expect(layer("robotnik")).toBeGreaterThan(layer("caterkiller"));
    const pickup = beats["robotnik-picks-up-rocky"];
    // Tucked behind from the turn, which starts when he arrives at the loading mark.
    expect(pickup.behindFrom).toBe(beats["robotnik-turns-away"].start);
    expect(pickup.behindFrom).toBe(beats["robotnik-carries-rocky"].arrive);
    const depth = (frame: number) => {
      const { actors } = scene(frame);
      return actors.get("seal")!.position.z - actors.get("robotnik")!.position.z;
    };
    expect(depth(pickup.behindFrom - 1)).toBeGreaterThan(0);
    expect(depth(pickup.behindFrom)).toBeLessThan(0);
    // Free again after the release: back on the walking line in front of the scenery.
    const free = scene(beats["rocky-wriggles-free"].start + 10).actors.get("seal")!;
    expect(free.position.z).toBe(mark("rocky-drop").z);
    // Stepping through the turn agrees with jumping to it.
    const session = new PerformanceSession(cues, openings, "wide", owned.behaviours);
    session.seek(pickup.behindFrom - 2);
    session.run("toggle-play");
    session.advance(4 / 24);
    expect(session.state()).toEqual(scene(session.frame));
  });

  it("rejects a behindFrom outside the hold", () => {
    const { result: outside } = compileRehearsalScene({
      ...loadingGag,
      blocking: {
        ...loadingGagBlocking,
        beats: {
          ...loadingGagBlocking.beats,
          "robotnik-picks-up-rocky": { start: 204, hold: 120, behindFrom: 400 },
        },
      },
    });
    if (outside.ok) throw new Error("a behindFrom after the hold must not compile");
    expect(outside.diagnostics.map(({ message }) => message).join("\n")).toMatch(
      /behindFrom must fall within the hold/,
    );
  });

  it("reports a hold that lasts no frames before playback", () => {
    const { result: held } = compileRehearsalScene({
      ...loadingGag,
      blocking: {
        ...loadingGagBlocking,
        beats: {
          ...loadingGagBlocking.beats,
          "robotnik-picks-up-rocky": { start: 204, hold: 0 },
        },
      },
    });
    if (held.ok) throw new Error("a zero-frame hold must not compile");
    expect(held.diagnostics.map(({ message }) => message).join("\n")).toMatch(/at least 1 frame/);
  });

  it("reports a cue that needs Rocky's footing while he is still held", () => {
    const { result: early } = compileRehearsalScene({
      ...loadingGag,
      screenplayText: `${loadingGag.screenplayText}\n[ROCKY exits.] {#rocky-walks-off}\n`,
      blocking: {
        ...loadingGagBlocking,
        beats: {
          ...loadingGagBlocking.beats,
          "rocky-walks-off": { to: "stage-right", start: 240, arrive: 270, cycle: "hop" },
        },
      },
    });
    if (early.ok) throw new Error("an exit while held must not compile");
    expect(early.diagnostics.map(({ message }) => message).join("\n")).toMatch(
      /seal is being held by robotnik/,
    );
  });

  it("captions the missing turn and loading poses while Robotnik tinkers, and Rocky cries for help", () => {
    const turn = beats["robotnik-turns-away"].start;
    const texts = scene(turn)
      .captions.map(({ text }) => text)
      .join("\n");
    expect(texts).toMatch(/turns his back/);
    expect(texts).toMatch(/ROBOTNIK loads ROCKY into CATERKILLER/);
    expect(scene(turn).actors.get("robotnik")?.cycle).toBe("tinkering");
    expect(scene(beats["rocky-help"].start).captions).toContainEqual(
      expect.objectContaining({ speaker: "ROCKY", text: "Help." }),
    );
  });

  it("lets Rocky go from Robotnik's hand and flop away right", () => {
    const start = beats["rocky-wriggles-free"].start;
    const pickup = beats["robotnik-picks-up-rocky"];
    expect(start).toBe(pickup.start + pickup.hold);
    const dropped = scene(start).actors.get("seal")!;
    expect(dropped.position.x).toBeCloseTo(mark("rocky-drop").x);
    const away = scene(start + 40).actors.get("seal")!;
    expect(away.cycle).toBe("hop");
    expect(away.position.x).toBeGreaterThan(mark("rocky-drop").x);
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
