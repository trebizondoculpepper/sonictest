import { describe, expect, it } from "vitest";
import { compileRehearsalScene } from "../dev-four/rehearsal-scene";
import { compileSceneOne, sceneOne } from "../dev-four/scene-one";
import { actorBehaviours } from "../objects/actors";
import { evaluateScene, sceneLength } from "../performance/evaluate";
import type { DeductCue } from "../screenplay/cues";
import { PerformanceSession } from "../performance/session";
import { sceneOneBlocking } from "../scenes/scene-one.blocking";
import { sceneOneCast } from "../scenes/scene-one.cast";

const { result, openings } = compileSceneOne();
if (!result.ok) throw new Error("Scene One must compile for rehearsal");
const cues = result.cues;
const owned = actorBehaviours(sceneOneCast);
const beats = sceneOneBlocking.beats as unknown as Record<string, Record<string, number>>;
const rings = (frame: number) =>
  evaluateScene(cues, openings, frame, owned.behaviours).balances.get("sonic");

describe("Sonic's ring balance", () => {
  it("starts at 65 and drops by 32 on each fine's frame: 65, 33, then 1", () => {
    const first = beats["sonic-pays-first-fine"].at;
    const second = beats["sonic-pays-second-fine"].at;
    expect(rings(0)).toBe(65);
    expect(rings(first - 1)).toBe(65);
    expect(rings(first)).toBe(33);
    expect(rings(second - 1)).toBe(33);
    expect(rings(second)).toBe(1);
    expect(rings(5300)).toBe(1);
  });

  it("gives the same balance when scrubbed as when played, backwards too", () => {
    const session = new PerformanceSession(cues, openings, "wide", owned.behaviours);
    session.seek(5200);
    expect(session.state().balances.get("sonic")).toBe(1);
    session.seek(4700);
    expect(session.state().balances.get("sonic")).toBe(33);
    session.seek(4600);
    session.run("toggle-play");
    for (let i = 0; i < 5; i++) session.advance(1);
    expect(session.frame).toBe(4720);
    expect(session.state().balances).toEqual(
      evaluateScene(cues, openings, 4720, owned.behaviours).balances,
    );
  });

  it("only tracks actors that carry rings", () => {
    expect([...evaluateScene(cues, openings, 0, owned.behaviours).balances.keys()]).toEqual([
      "sonic",
    ]);
  });

  it("reaches a payment made after every other cue, in playback and seeking", () => {
    const fine: DeductCue = {
      type: "deduct",
      source: { file: "test.md", line: 1, text: "[SONIC pays.]" },
      beat: "late-fine",
      actor: "sonic",
      at: 100,
      amount: 32,
    };
    expect(sceneLength([fine], owned.behaviours)).toBe(100);
    const session = new PerformanceSession([fine], openings, "wide", owned.behaviours);
    session.seek(100);
    expect(session.frame).toBe(100);
    expect(session.state().balances.get("sonic")).toBe(33);
  });

  it("drops a burst of rings from where Sonic stands on each fine's frame, gone after four seconds", () => {
    const state = (frame: number) => evaluateScene(cues, openings, frame, owned.behaviours);
    for (const [drop, fine] of [
      ["sonic-hands-rings", "sonic-pays-first-fine"],
      ["sonic-drops-second-fine", "sonic-pays-second-fine"],
    ]) {
      const at = beats[fine].at;
      expect(beats[drop].at).toBe(at);
      const release = cues.find(({ beat }) => beat === drop);
      expect(release).toMatchObject({
        type: "scatter",
        actor: "ring",
        emitter: "sonic",
        start: at,
      });
      expect(release).toMatchObject({ release: state(at).actors.get("sonic")!.position });
      const rings = (frame: number) =>
        state(frame).effects.filter(({ object }) => object === "ring");
      expect(rings(at - 1)).toEqual([]);
      expect(rings(at + 1).length).toBeGreaterThan(0);
      // They bounce and despawn after four seconds; nobody collects them.
      expect(rings(at + 4 * 24)).toEqual([]);
    }
  });

  it("gives the same rings when scrubbed as when played", () => {
    const at = beats["sonic-pays-first-fine"].at;
    const session = new PerformanceSession(cues, openings, "wide", owned.behaviours);
    session.seek(at - 3);
    session.run("toggle-play");
    session.advance(0.5);
    expect(session.state()).toEqual(evaluateScene(cues, openings, session.frame, owned.behaviours));
  });

  it("takes the released prop from Sonic's Releases trait, and reports a prop without Scatter", () => {
    const withoutRingArt = compileRehearsalScene({
      ...sceneOne,
      cast: sceneOneCast.map((member) =>
        member.id === "ring"
          ? { ...member, traits: member.traits.filter(({ trait }) => trait !== "scatter") }
          : member,
      ),
    }).result;
    if (withoutRingArt.ok) throw new Error("a release of a prop without Scatter must not compile");
    expect(withoutRingArt.diagnostics.map(({ message }) => message).join("\n")).toMatch(
      /sonic releases "ring", which isn't in the cast with a Scatter trait/,
    );
  });

  it("has Robotnik pocket the rings just after the first payment, captioned as a stand-in", () => {
    const pockets = beats["robotnik-pockets"];
    const paid = beats["sonic-pays-first-fine"].at;
    expect(pockets.start).toBeGreaterThan(paid);
    expect(pockets.start - paid).toBeLessThanOrEqual(12);
    const during = evaluateScene(cues, openings, pockets.start + 4, owned.behaviours);
    expect(during.actors.get("robotnik")?.cycle).toBe("tinkering");
    expect(during.captions).toContainEqual(
      expect.objectContaining({
        speaker: "[STAND-IN]",
        text: expect.stringMatching(/pocketing pose/),
      }),
    );
    const after = evaluateScene(cues, openings, pockets.start + pockets.hold, owned.behaviours);
    expect(after.actors.get("robotnik")?.cycle).toBe("idle");
  });
});
