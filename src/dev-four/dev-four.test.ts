import { describe, expect, it } from "vitest";
import { actorBehaviours } from "../objects/actors";
import { sceneOneCast } from "../scenes/scene-one.cast";
import { evaluateScene } from "../performance/evaluate";
import { PerformanceSession } from "../performance/session";
import { rooms } from "../rooms";
import { sceneOneBlocking } from "../scenes/scene-one.blocking";
import type { PlaceholderCue } from "../screenplay/cues";
import { compileSceneOne } from "./scene-one";

const { result, openings } = compileSceneOne();
if (!result.ok) throw new Error("Scene One must compile for rehearsal");
const cues = result.cues;
const at = (frame: number) => evaluateScene(cues, openings, frame).captions;
const beats = sceneOneBlocking.beats as unknown as Record<string, Record<string, number>>;

describe("Dev Four", () => {
  it("opens the same room at ?room=dev4 and ?room=rehearsal", () => {
    expect(rooms.get("dev4")).toBeDefined();
    expect(rooms.get("rehearsal")).toBe(rooms.get("dev4"));
  });

  it("captions a missing action at its authored frame and clears it when the cue ends", () => {
    const { start, end } = beats["sonic-bursts"];
    expect(at(start)).toContainEqual(
      expect.objectContaining({
        speaker: "[PENDING]",
        text: expect.stringMatching(/destruction effect pending/i),
      }),
    );
    expect(at(end)).toEqual([]);
  });

  it("starts Sonic offstage, dashes left, and settles at Inspection facing right", () => {
    const { start, arrive } = beats["sonic-dashes-in"];
    const sonicAt = (frame: number) => evaluateScene(cues, openings, frame).actors.get("sonic");
    expect(sonicAt(0)).toBeUndefined();
    expect(sonicAt(start - 1)).toBeUndefined();
    const takeoff = sonicAt(start)!;
    const arrival = sonicAt(arrive)!;
    expect(takeoff).toMatchObject({ cycle: "dash", facing: "left" });
    expect(sonicAt(arrive - 1)).toMatchObject({ cycle: "dash", facing: "left" });
    expect(takeoff.position.x).toBeGreaterThan(arrival.position.x);
    expect(arrival).toMatchObject({ facing: "right" });
    expect(arrival.cycle).not.toBe("dash");
    expect(sonicAt(beats["sonic-safe"].start)?.position).toEqual(arrival.position);
    expect(at(beats["sonic-bursts"].start)[0].text).toMatch(/destruction effect pending/i);
  });

  it("plays the V-sign stand-in during its cue and returns to idle afterward", () => {
    const { start, hold } = beats["sonic-v-sign"];
    const active = evaluateScene(cues, openings, start);
    expect(active.actors.get("sonic")).toMatchObject({ cycle: "v-sign" });
    expect(active.captions[0]).toMatchObject({ speaker: "[STAND-IN]" });
    expect(evaluateScene(cues, openings, start + hold).actors.get("sonic")?.cycle).toBe("idle");
  });

  it("stages the Motobug and rabbit when their local artwork is present", () => {
    const ownedActors = actorBehaviours(sceneOneCast);
    try {
      const actorsAt = (frame: number) =>
        evaluateScene(cues, openings, frame, ownedActors.behaviours).actors;
      const trundle = cues.find(({ beat }) => beat === "badnik-trundles")!;
      if (trundle.type === "entrance") {
        expect(actorsAt(60).get("motobug")).toMatchObject({ cycle: "trundle", facing: "right" });
        expect(actorsAt(85).has("motobug")).toBe(false);
      } else {
        expect(trundle).toMatchObject({ type: "placeholder", kind: "pending" });
      }
      const release = cues.find(({ beat }) => beat === "rabbit-tumbles")!;
      if (release.type === "escape") {
        const takeoff = actorsAt(release.start).get("rabbit")!;
        const lifted = actorsAt(release.start + 8).get("rabbit")!;
        expect(lifted.position.x).toBe(takeoff.position.x);
        expect(lifted.position.y).toBeGreaterThan(takeoff.position.y);
        expect(actorsAt(beats["rabbit-free"].start).has("rabbit")).toBe(true);
      } else {
        expect(release).toMatchObject({ type: "placeholder", kind: "pending" });
      }
    } finally {
      ownedActors.dispose();
    }
  });

  it("captions an offscreen line as a subtitle with its speaker", () => {
    const { start } = beats["officer-calls"];
    expect(at(start)).toEqual([
      expect.objectContaining({
        speaker: "POLICE OFFICER",
        offscreen: true,
        text: "Oi stop right there!",
        placement: "subtitle",
      }),
    ]);
  });

  it("lets blocking put a visible speaker's line above them", () => {
    expect(at(beats["sonic-safe"].start)[0]).toMatchObject({
      speaker: "SONIC",
      placement: "above",
    });
  });

  it("keeps both lines when an action overlaps a speech", () => {
    const line = cues.find(({ beat }) => beat === "sonic-safe")!;
    const overlap: PlaceholderCue = {
      type: "placeholder",
      kind: "stand-in",
      source: line.source,
      beat: "overlap",
      start: beats["sonic-safe"].start,
      end: beats["sonic-safe"].start + 10,
      description: "Raised hand stands in for a wave",
    };
    const captions = evaluateScene(
      [...cues, overlap],
      openings,
      beats["sonic-safe"].start,
    ).captions;
    expect(captions.map(({ speaker }) => speaker)).toEqual(["SONIC", "[STAND-IN]"]);
  });

  it("plays the whole scene, pauses, restarts, and matches direct evaluation", () => {
    const session = new PerformanceSession(cues, openings, sceneOneBlocking.camera);
    expect(session.length).toBeGreaterThanOrEqual(beats["officer-beats-mario"].end);
    session.run("toggle-play");
    for (let i = 0; i < 400; i++) session.advance(1 / 24);
    session.run("toggle-play");
    expect(session.playing).toBe(false);
    expect(session.state().captions).toEqual(at(400));
    session.run("restart");
    expect(session.frame).toBe(0);
  });
});
