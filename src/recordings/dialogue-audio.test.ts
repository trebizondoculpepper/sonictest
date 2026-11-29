import { describe, expect, it } from "vitest";
import { compileInspection } from "../performance/inspection";
import { PerformanceSession } from "../performance/session";
import { inspectionRecordings } from "../scenes/inspection.recordings";
import { ObjectInstance, TraitRegistry } from "../traits/host";
import type { AudioOutput, TakeStatus, Voice } from "./audio-output";
import {
  DIALOGUE_AUDIO,
  dialogueAudio,
  type DialogueAudio,
  type DialogueAudioContext,
} from "./dialogue-audio";
import { bindRecordings, type RecordingManifest } from "./manifest";
import { voicesAt } from "./playback";

const { result, openings } = compileInspection();
if (!result.ok) throw new Error("The inspection must compile");
const cues = result.cues;

/** Fake audio with a clock the test moves; records every voice it starts. */
class FakeAudio implements AudioOutput {
  now = 0;
  resumed = 0;
  readonly started: { asset: string; offset: number; out: number; stopped: boolean }[] = [];
  constructor(readonly statuses: Record<string, TakeStatus> = {}) {}
  load(asset: string) {
    return Promise.resolve(this.status(asset));
  }
  status(asset: string): TakeStatus {
    return this.statuses[asset] ?? { state: "ready", duration: 60 };
  }
  start(asset: string, offset: number, out: number): Voice | undefined {
    if (this.status(asset).state !== "ready") return undefined;
    const record = { asset, offset, out, stopped: false };
    this.started.push(record);
    const startedAt = this.now;
    return {
      position: () => offset + (this.now - startedAt),
      stop: () => (record.stopped = true),
    };
  }
  resume() {
    this.resumed += 1;
  }
  dispose() {}
  sounding() {
    return this.started.filter(({ stopped }) => !stopped);
  }
}

function mount(manifest: RecordingManifest = inspectionRecordings, audio = new FakeAudio()) {
  const binding = bindRecordings(cues, manifest, "test");
  if (!binding.ok) throw new Error("manifest must bind");
  const session = new PerformanceSession(cues, openings, "wide");
  const room = new ObjectInstance(
    {
      id: "room",
      label: "Room",
      traits: [{ trait: "dialogue-audio", settings: { driftSeconds: 0.1 } }],
    },
    new TraitRegistry<DialogueAudioContext>().register(dialogueAudio),
    { session, takes: binding.takes, audio },
  );
  /** Play for `seconds`, moving the audio clock with the playhead. */
  const play = (seconds: number) => {
    for (let t = 0; t < seconds - 1e-9; t += 1 / 60) {
      audio.now += 1 / 60;
      session.advance(1 / 60);
    }
  };
  return { session, room, audio, play };
}

describe("voicesAt", () => {
  const binding = bindRecordings(cues, inspectionRecordings, "test");
  const takes = binding.ok ? binding.takes : [];

  it("maps a frame inside a line to the take's source offset, and is silent when paused", () => {
    expect(voicesAt(takes, 12, true)).toEqual([
      { beat: "officer-calls", asset: "test-takes/officer-calls.wav", offset: 1, out: 2 },
    ]);
    expect(voicesAt(takes, 12, false)).toEqual([]);
    expect(voicesAt(takes, 36, true)).toEqual([]);
  });
});

describe("dialogue audio", () => {
  it("starts the offscreen line at its in point when playback starts", () => {
    const { session, audio } = mount();
    session.run("toggle-play");
    expect(audio.resumed).toBeGreaterThan(0);
    expect(audio.sounding()).toEqual([
      { asset: "test-takes/officer-calls.wav", offset: 0.5, out: 2, stopped: false },
    ]);
  });

  it("plays through a line without restarting it, then stops it at the cue's end", () => {
    const { session, audio, play } = mount();
    session.run("toggle-play");
    play(1);
    expect(audio.started).toHaveLength(1);
    play(1);
    expect(audio.sounding()).toEqual([]);
  });

  it("silences on pause and resumes at the matching source offset", () => {
    const { session, audio, play } = mount();
    session.run("toggle-play");
    play(0.5);
    session.run("toggle-play");
    expect(audio.sounding()).toEqual([]);
    audio.now += 5; // time passes while paused
    session.run("toggle-play");
    expect(audio.sounding()).toEqual([expect.objectContaining({ offset: 0.5 + 12 / 24 })]);
  });

  it("stays silent when seeking while paused, then starts at the seek offset on play", () => {
    const { session, audio } = mount();
    session.seek(90); // 10 frames into the officer's first line (starts at 80)
    expect(audio.sounding()).toEqual([]);
    session.run("toggle-play");
    expect(audio.sounding()).toEqual([
      expect.objectContaining({
        asset: "test-takes/officer-first-line.wav",
        offset: 0.25 + 10 / 24,
      }),
    ]);
  });

  it("restarts at the new offset when seeking within a playing line, with one voice", () => {
    const { session, audio, play } = mount();
    session.run("toggle-play");
    play(0.25);
    session.seek(24);
    expect(audio.sounding()).toEqual([expect.objectContaining({ offset: 0.5 + 1 })]);
    session.run("restart");
    expect(audio.sounding()).toEqual([expect.objectContaining({ offset: 0.5 })]);
  });

  it("restarts from the in point on restart or a short seek, even within the drift tolerance", () => {
    const { session, audio, play } = mount();
    session.run("toggle-play");
    play(2 / 24);
    session.run("restart");
    expect(audio.sounding()).toEqual([expect.objectContaining({ offset: 0.5 })]);
    expect(audio.started).toHaveLength(2);
    play(6 / 24);
    const target = session.frame - 2;
    session.seek(target);
    expect(audio.sounding()).toEqual([expect.objectContaining({ offset: 0.5 + target / 24 })]);
    expect(audio.started).toHaveLength(3);
  });

  it("reports, and never plays, a take whose out point is past the end of its file", async () => {
    const audio = new FakeAudio({
      "test-takes/officer-calls.wav": { state: "ready", duration: 1.5 },
    });
    const { room, session, play } = mount(inspectionRecordings, audio);
    await Promise.resolve();
    expect(room.capability<DialogueAudio>(DIALOGUE_AUDIO)!.unavailable()).toEqual([
      {
        beat: "officer-calls",
        asset: "test-takes/officer-calls.wav",
        reason: "Out point 2 s is past the end of the file (1.50 s)",
      },
    ]);
    session.run("toggle-play");
    play(4);
    expect(audio.started.map(({ asset }) => asset)).toEqual(["test-takes/officer-first-line.wav"]);
  });

  it("plays the visible line after the offscreen one, never both at once", () => {
    const { session, audio, play } = mount();
    session.run("toggle-play");
    for (let i = 0; i < 6 * 60; i += 1) {
      play(1 / 60);
      expect(audio.sounding().length).toBeLessThanOrEqual(1);
    }
    expect(audio.started.map(({ asset }) => asset)).toEqual([
      "test-takes/officer-calls.wav",
      "test-takes/officer-first-line.wav",
    ]);
  });

  it("leaves nothing sounding after unmounting", () => {
    const { session, audio, room } = mount();
    session.run("toggle-play");
    room.dispose();
    expect(audio.sounding()).toEqual([]);
    session.seek(90);
    session.run("toggle-play");
    expect(audio.sounding()).toEqual([]);
  });

  it("reports an unavailable take and keeps the scene playing", async () => {
    const audio = new FakeAudio({
      "test-takes/officer-calls.wav": { state: "unavailable", reason: "not in this build" },
    });
    const { session, room, play } = mount(inspectionRecordings, audio);
    await Promise.resolve();
    const capability = room.capability<DialogueAudio>(DIALOGUE_AUDIO)!;
    expect(capability.unavailable()).toEqual([
      { beat: "officer-calls", asset: "test-takes/officer-calls.wav", reason: "not in this build" },
    ]);
    session.run("toggle-play");
    play(4);
    expect(session.frame).toBe(96);
    expect(audio.started.map(({ asset }) => asset)).toEqual(["test-takes/officer-first-line.wav"]);
  });
});
