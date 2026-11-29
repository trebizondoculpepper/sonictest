import { describe, expect, it } from "vitest";
import { compileSceneOne } from "../dev-four/scene-one";
import { evaluateScene, sceneLength } from "../performance/evaluate";
import type { PlaceholderCue } from "../screenplay/cues";
import { reportRows } from "./report";

const { result, openings } = compileSceneOne();
if (!result.ok) throw new Error("Scene One must compile for rehearsal");
const notes = result.notes ?? [];

const note = (line: number, kind: PlaceholderCue["kind"], start: number): PlaceholderCue => ({
  type: "placeholder",
  kind,
  source: { file: "scene.md", line, text: `line ${line}` },
  beat: `beat-${line}`,
  start,
  end: start + 24,
  action: `action at ${line}`,
  description: `gap at ${line}`,
  caption: kind === "pending" ? `action at ${line}` : `gap at ${line}`,
});

describe("rehearsal report", () => {
  it("lists rows in screenplay order with a file:line reference and frame range", () => {
    const rows = reportRows([note(9, "stand-in", 0), note(3, "pending", 48)]);
    expect(rows.map(({ beat }) => beat)).toEqual(["beat-3", "beat-9"]);
    expect(rows[0]).toMatchObject({
      kind: "Pending action",
      reference: "scene.md:3",
      source: "line 3",
      frames: "48–72 (2.0–3.0 s)",
      actor: "—",
    });
  });

  it("lists every Scene One gap, including ones the playhead never reaches", () => {
    expect(notes.length).toBeGreaterThan(0);
    expect(reportRows(notes)).toHaveLength(notes.length);
  });

  it("agrees with the captions at each gap's first frame", () => {
    const length = sceneLength(result.cues);
    for (const row of reportRows(notes)) {
      const gap = notes.find(({ beat }) => beat === row.beat)!;
      if (gap.start > length) continue;
      const texts = evaluateScene(result.cues, openings, gap.start).captions.map((c) => c.text);
      expect(texts).toContain(gap.caption);
    }
  });
});
