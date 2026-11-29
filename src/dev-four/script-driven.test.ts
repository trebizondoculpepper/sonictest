import { describe, expect, it } from "vitest";
import { reportRows } from "../report/report";
import { sceneOneBlocking } from "../scenes/scene-one.blocking";
import type { Cue, HoldCue, PlaceholderCue } from "../screenplay/cues";
import { compileRehearsalScene } from "./rehearsal-scene";
import { sceneOne } from "./scene-one";

/**
 * Rocky's loading beat on Sonic's "Look!" as the end-to-end proof of script-driven compilation:
 * the Markdown says what happens and to whom, the TypeScript blocking says when.
 */
const compile = (edit: { markdown?: (text: string) => string; beats?: Record<string, unknown> }) =>
  compileRehearsalScene({
    ...sceneOne,
    screenplayText: (edit.markdown ?? ((text) => text))(sceneOne.screenplayText),
    blocking: {
      ...sceneOneBlocking,
      beats: { ...sceneOneBlocking.beats, ...edit.beats } as typeof sceneOneBlocking.beats,
    },
  }).result;

const cue = (result: ReturnType<typeof compile>, beat: string) => {
  if (!result.ok) throw new Error(result.diagnostics.map(({ message }) => message).join("\n"));
  return result.cues.find((candidate: Cue) => candidate.beat === beat);
};

const pickup = "[ROBOTNIK holds ROCKY.] {#robotnik-picks-up-rocky}";
const loading = "[ROBOTNIK loads ROCKY into CATERKILLER.] {#robotnik-loads-rocky}";
const hold = sceneOneBlocking.beats["robotnik-picks-up-rocky"] as { start: number; hold: number };

describe("script-driven compilation: Rocky's loading beat", () => {
  it("compiles the Markdown as written into who is carried and the captioned loading attempt", () => {
    const result = compile({});
    expect(cue(result, "robotnik-picks-up-rocky")).toMatchObject({
      type: "hold",
      actor: "robotnik",
      target: "seal",
      start: hold.start,
    });
    const gap = cue(result, "robotnik-loads-rocky") as PlaceholderCue;
    expect(gap).toMatchObject({
      kind: "pending",
      caption: "ROBOTNIK loads ROCKY into CATERKILLER.",
    });
    // The report keeps the technical reason apart from the Markdown action.
    const row = reportRows(result.ok ? (result.notes ?? []) : []).find(
      ({ beat }) => beat === "robotnik-loads-rocky",
    );
    expect(row).toMatchObject({
      action: "ROBOTNIK loads ROCKY into CATERKILLER.",
      description: "Needs a loading pose.",
    });
  });

  it("changes who is involved when the Markdown target is edited, and nothing else", () => {
    const result = compile({
      markdown: (text) =>
        text
          .replace(pickup, "[ROBOTNIK holds POCKY.] {#robotnik-picks-up-rocky}")
          .replace(loading, "[ROBOTNIK loads POCKY into CATERKILLER.] {#robotnik-loads-rocky}"),
    });
    expect(cue(result, "robotnik-picks-up-rocky")).toMatchObject({
      target: "rabbit",
      start: hold.start,
      end: hold.start + hold.hold,
    });
    expect(cue(result, "robotnik-loads-rocky")).toMatchObject({
      caption: "ROBOTNIK loads POCKY into CATERKILLER.",
    });
  });

  it("reports an edited target outside the cast with its Markdown line", () => {
    const result = compile({
      markdown: (text) =>
        text.replace(pickup, "[ROBOTNIK holds KNUCKLES.] {#robotnik-picks-up-rocky}"),
    });
    const line = sceneOne.screenplayText.split("\n").indexOf(pickup) + 1;
    expect(result.ok).toBe(false);
    expect(result.ok ? [] : result.diagnostics).toContainEqual(
      expect.objectContaining({
        line,
        message: expect.stringContaining('Unknown target "KNUCKLES"'),
      }),
    );
  });

  it("moves the frame when the TypeScript timing is edited, keeping the action", () => {
    const result = compile({
      beats: { "robotnik-picks-up-rocky": { start: hold.start + 2, hold: hold.hold - 2 } },
    });
    const moved = cue(result, "robotnik-picks-up-rocky") as HoldCue;
    expect(moved).toMatchObject({ actor: "robotnik", target: "seal", start: hold.start + 2 });
    expect(moved.end).toBe(hold.start + hold.hold);
  });
});
