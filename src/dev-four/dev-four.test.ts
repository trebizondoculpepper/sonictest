import { describe, expect, it } from "vitest";
import { badCop, badCopSheet } from "../objects/bad-cop";
import { objectTraitRegistry } from "../objects/traits";
import { sceneOneCast } from "../scenes/scene-one.cast";
import { hasBadCopPack } from "../sprites/bad-cop-pack";
import { CLIP_PLAYER, type ClipPlayer } from "../traits/animation-clips";
import { ObjectInstance } from "../traits/host";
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
    const { start, end } = beats["badnik-trundles"];
    expect(at(start).map(({ speaker }) => speaker)).toEqual(["[PENDING]"]);
    expect(at(start)[0].text).toMatch(/Motobug trundles/);
    expect(at(end)).toEqual([]);
  });

  it("uses Bad Cop for the officer’s entrance and keeps the rehearsal playable without the pack", () => {
    const definition = sceneOneCast.find(({ id }) => id === "police-officer");
    expect(definition).toBe(badCop);
    const officer = new ObjectInstance(badCop, objectTraitRegistry());
    try {
      const player = officer.capability<ClipPlayer>(CLIP_PLAYER);
      expect(player?.sheet).toEqual(hasBadCopPack ? badCopSheet : undefined);
      expect(player?.clip("walk")?.frames.length).toBe(hasBadCopPack ? 12 : undefined);
      const state = evaluateScene(cues, openings, beats["officer-enters"].start);
      expect(state.actors.get("police-officer")?.cycle).toBe("walk");
    } finally {
      officer.dispose();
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
