import { describe, expect, it } from "vitest";
import { compileSceneOne } from "../dev-four/scene-one";
import type { DialogueCue, PlaceholderCue } from "../screenplay/cues";
import { sceneOneRecordings } from "../scenes/scene-one.recordings";
import {
  bindRecordings,
  dialogueHandoff,
  handoffCsv,
  timecode,
  type RecordingManifest,
} from "./manifest";

const { result } = compileSceneOne();
if (!result.ok) throw new Error("Scene One must compile for rehearsal");
const cues = result.cues;
const FILE = "src/scenes/test.recordings.ts";

const manifest: RecordingManifest = {
  takes: {
    // Offscreen speaker.
    "officer-calls": { asset: "recordings/officer-calls-1.wav", in: 1.25, out: 3.75 },
    // Visible speaker.
    "sonic-say-what": { asset: "recordings/sonic-say-what-3.wav", in: 0.5, out: 2.25 },
  },
};

const bind = (takes: RecordingManifest["takes"]) => bindRecordings(cues, { takes }, FILE);
const ok = (takes: RecordingManifest["takes"]) => {
  const binding = bind(takes);
  if (!binding.ok) throw new Error(binding.diagnostics.map((d) => d.message).join("\n"));
  return binding;
};

describe("recording manifest", () => {
  it("binds takes for offscreen and visible speakers at their authored frames and offsets", () => {
    const { takes } = ok(manifest.takes);
    expect(
      takes.map(({ cue, take }) => [
        cue.beat,
        cue.offscreen,
        cue.start,
        cue.end,
        take.in,
        take.out,
      ]),
    ).toEqual([
      ["officer-calls", true, 327, 387, 1.25, 3.75],
      ["sonic-say-what", false, 582, 624, 0.5, 2.25],
    ]);
  });

  it("lists dialogue with no take as missing, which is not an error", () => {
    const { missing } = ok(manifest.takes);
    const dialogue = cues.filter(({ type }) => type === "dialogue");
    expect(missing).toHaveLength(dialogue.length - 2);
    expect(missing.map(({ cue }) => cue.beat)).toContain("officer-ask");
    expect(missing.map(({ cue }) => cue.beat)).not.toContain("officer-calls");
  });

  it("swaps in an alternate take without moving that beat or any later one", () => {
    const first = dialogueHandoff(ok(manifest.takes));
    const alternate = dialogueHandoff(
      ok({
        ...manifest.takes,
        "officer-calls": { asset: "recordings/officer-calls-2.wav", in: 0.2, out: 4.9 },
      }),
    );
    expect(alternate.map(({ beat, recordIn, recordOut }) => [beat, recordIn, recordOut])).toEqual(
      first.map(({ beat, recordIn, recordOut }) => [beat, recordIn, recordOut]),
    );
    expect(alternate[3]).toMatchObject({
      beat: "officer-calls",
      asset: "recordings/officer-calls-2.wav",
      sourceIn: "0.200",
      sourceOut: "4.900",
    });
  });

  it("tells an unknown beat, a non-dialogue beat and invalid points apart", () => {
    const binding = bind({
      "no-such-beat": { asset: "a.wav", in: 0, out: 1 },
      "sonic-freezes": { asset: "b.wav", in: 0, out: 1 },
      "officer-ask": { asset: "", in: 2, out: 1 },
    });
    expect(binding.ok).toBe(false);
    if (binding.ok) return;
    expect(binding.diagnostics.map(({ code, entry }) => [code, entry])).toEqual([
      ["unknown-beat", `${FILE}#no-such-beat`],
      ["not-dialogue", `${FILE}#sonic-freezes`],
      ["invalid-take", `${FILE}#officer-ask`],
      ["invalid-take", `${FILE}#officer-ask`],
    ]);
    expect(binding.diagnostics[1].source?.file).toBe("doc/scripts/scene-one.md");
  });

  it("binds a line that also has a rehearsal stand-in note under the same beat", () => {
    const line = cues.find((cue): cue is DialogueCue => cue.type === "dialogue")!;
    const note: PlaceholderCue = {
      type: "placeholder",
      kind: "stand-in",
      source: line.source,
      beat: line.beat,
      actor: line.actor,
      start: line.start,
      end: line.end,
      action: "stand-in",
      description: "stand-in",
      caption: "stand-in",
    };
    const binding = bindRecordings(
      [line, note],
      { takes: { [line.beat]: { asset: "a.wav", in: 0, out: 1 } } },
      FILE,
    );
    expect(binding.ok && binding.takes.map(({ cue }) => cue)).toEqual([line]);
  });

  it("treats only the manifest's own entries as takes", () => {
    const line = { ...cues.find(({ type }) => type === "dialogue")!, beat: "constructor" };
    const binding = bindRecordings([line], { takes: {} }, FILE);
    expect(binding.ok && [binding.takes.length, binding.missing.length]).toEqual([0, 1]);
  });

  it("binds Scene One's committed manifest", () => {
    expect(bindRecordings(cues, sceneOneRecordings, FILE).ok).toBe(true);
  });
});

describe("Resolve handoff", () => {
  it("writes record timecode at 24 fps", () => {
    expect(timecode(0)).toBe("00:00:00:00");
    expect(timecode(327)).toBe("00:00:13:15");
    expect(timecode(24 * 3661 + 5)).toBe("01:01:01:05");
  });

  it("lists every line in timeline order, with unrecorded lines left blank, as CSV", () => {
    const rows = dialogueHandoff(ok(manifest.takes));
    expect(rows.map(({ recordIn }) => recordIn)).toEqual(
      rows.map(({ recordIn }) => recordIn).sort((a, b) => a - b),
    );
    const csv = handoffCsv(rows).split("\n");
    expect(csv[0]).toBe(
      "beat,speaker,offscreen,recordIn,recordOut,recordInTimecode,recordOutTimecode,asset,sourceIn,sourceOut,screenplay,text",
    );
    expect(csv).toContain(
      "officer-calls,POLICE OFFICER,true,327,387,00:00:13:15,00:00:16:03,recordings/officer-calls-1.wav,1.250,3.750,doc/scripts/scene-one.md:33,Oi stop right there!",
    );
    expect(csv.find((line) => line.startsWith("officer-ask,"))).toMatch(/,,,doc\/scripts/);
  });
});
