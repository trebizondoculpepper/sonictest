import { describe, expect, it } from "vitest";
import { PerformanceSession } from "../performance/session";
import { recordingAvailability } from "../recordings/availability";
import { dialogueAudio, type DialogueAudioContext } from "../recordings/dialogue-audio";
import { FakeAudio } from "../recordings/fake-audio";
import { bindRecordings, type RecordingManifest } from "../recordings/manifest";
import { recordingRows } from "../report/report";
import { sceneOneRecordings } from "../scenes/scene-one.recordings";
import { ObjectInstance, TraitRegistry } from "../traits/host";
import { compileSceneOne } from "./scene-one";

const { result, openings } = compileSceneOne();
if (!result.ok) throw new Error("Scene One must compile for rehearsal");
const cues = result.cues;
const FILE = "src/scenes/scene-one.recordings.ts";

function bound(manifest: RecordingManifest) {
  const binding = bindRecordings(cues, manifest, FILE);
  if (!binding.ok) throw new Error("manifest must bind");
  return binding;
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("Dev Four with recorded and unrecorded lines", () => {
  it("plays a recorded line, then a caption-only line, then the next cue, on schedule", () => {
    const binding = bound(sceneOneRecordings);
    const audio = new FakeAudio();
    const session = new PerformanceSession(cues, openings, "wide");
    new ObjectInstance(
      {
        id: "room",
        label: "Room",
        traits: [{ trait: "dialogue-audio", settings: { driftSeconds: 0.1 } }],
      },
      new TraitRegistry<DialogueAudioContext>().register(dialogueAudio),
      { session, takes: binding.takes, audio },
    );
    const sounding = () => audio.sounding().map(({ asset }) => asset);
    const captions = () =>
      session.state().captions.map(({ speaker, text }) => `${speaker}: ${text}`);

    session.seek(327);
    session.run("toggle-play");
    expect(captions()).toEqual(["POLICE OFFICER: Oi stop right there!"]);
    expect(session.state().captions[0]).toMatchObject({ offscreen: true, placement: "subtitle" });
    expect(sounding()).toEqual(["test-takes/officer-calls.wav"]);

    session.seek(453);
    expect(captions()).toEqual(["POLICE OFFICER: I'm going to have to ask you not to say that."]);
    expect(sounding()).toEqual([]);

    // The officer's entrance and the next line keep their authored frames.
    expect(session.state().actors.get("police-officer")?.position).toBeDefined();
    session.seek(582);
    expect(captions()).toEqual(["SONIC: Say what?"]);
  });

  it("binds takes to the compiled cues themselves, so a take can't retime a line", () => {
    const officer = cues.find(({ beat }) => beat === "officer-calls");
    expect(bound(sceneOneRecordings).takes[0].cue).toBe(officer);
  });
});

describe("missing recordings", () => {
  it("lists every line without a take, in timeline order, including ones not yet reached", () => {
    const rows = recordingRows(
      recordingAvailability(bound(sceneOneRecordings), new FakeAudio()).missing(),
    );
    const dialogue = cues.filter(({ type }) => type === "dialogue");
    expect(rows).toHaveLength(dialogue.length - 1);
    expect(rows[0]).toMatchObject({
      beat: "rabbit-free",
      speaker: "RABBIT",
      frames: "126–177 (5.3–7.4 s)",
      reference: "doc/scripts/scene-one.md:15",
      reason: "No take chosen in the recording manifest",
    });
    expect(rows.map(({ beat }) => beat)).not.toContain("officer-calls");
    expect(rows.at(-1)?.beat).toBe("officer-pipe-diving");
  });

  it("lists a bound take whose file is unavailable, with the reason", async () => {
    const audio = new FakeAudio({
      "test-takes/officer-calls.wav": { state: "unavailable", reason: "not in this build" },
    });
    const availability = recordingAvailability(bound(sceneOneRecordings), audio);
    let changes = 0;
    availability.onChange(() => (changes += 1));
    await flush();
    expect(changes).toBe(1);
    expect(availability.missing().find(({ beat }) => beat === "officer-calls")?.reason).toBe(
      "Take test-takes/officer-calls.wav unavailable: not in this build",
    );
  });

  it("drops a line's entry when a take is swapped in, keeping its frame range", () => {
    const take = { asset: "test-takes/officer-first-line.wav", in: 0.25, out: 3.25 };
    const before = bound(sceneOneRecordings);
    const after = bound({ takes: { ...sceneOneRecordings.takes, "officer-ask": take } });
    const beats = (b: typeof before) =>
      recordingAvailability(b, new FakeAudio())
        .missing()
        .map(({ beat }) => beat);
    expect(beats(before)).toContain("officer-ask");
    expect(beats(after)).not.toContain("officer-ask");
    const cue = after.takes.find(({ cue }) => cue.beat === "officer-ask")!.cue;
    expect([cue.start, cue.end]).toEqual([453, 576]);
  });
});
