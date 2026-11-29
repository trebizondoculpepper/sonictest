import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { actorCapabilities } from "../objects/actors";
import { castFromDefinitions } from "../objects/cast";
import { greenHillDay } from "../sets/green-hill-day";
import { parseScreenplay } from "../screenplay/parse";
import { compileRehearsal } from "../screenplay/rehearsal";
import { Cast, defaultSteps } from "../screenplay/steps";
import { sceneOneCast } from "./scene-one.cast";
import { sceneOneBlocking } from "./scene-one.blocking";

const file = sceneOneBlocking.screenplay;
const text = readFileSync(file, "utf8");
const reference = readFileSync("doc/scripts/sonic-the-hedgemony.md", "utf8");
const screenplay = parseScreenplay(
  text,
  file,
  defaultSteps(),
  new Cast(castFromDefinitions(sceneOneCast)),
);
const result = compileRehearsal({
  screenplay,
  blocking: sceneOneBlocking,
  blockingFile: "src/scenes/scene-one.blocking.ts",
  set: greenHillDay,
  actors: actorCapabilities(sceneOneCast),
});

/** Executable beat IDs in screenplay order: directions and speaker headers. */
const ids = text
  .split("\n")
  .map((line) => /^(?:\[.*\]|\*\*.+\*\*)\s*\{#([^}]+)\}\s*$/.exec(line.trim())?.[1])
  .filter((id): id is string => id !== undefined);

describe("Scene One rehearsal mapping", () => {
  it("compiles for rehearsal with no errors", () => {
    expect(
      result.ok ? [] : result.diagnostics.map(({ line, message }) => `${line}: ${message}`),
    ).toEqual([]);
  });

  it("represents every beat, in screenplay order, as a cue or placeholder", () => {
    if (!result.ok) throw new Error("Scene One must compile");
    const covered = result.cues.map(({ beat }) => beat);
    expect(new Set(covered)).toEqual(new Set(ids));
    const order = [...new Set(covered)];
    expect(order).toEqual(ids);
  });

  it("runs from the opening Badnik beat to the final scripted beat", () => {
    expect(ids[0]).toBe("badnik-trundles");
    expect(ids.at(-1)).toBe("officer-beats-mario");
  });

  it("keeps every speech verbatim from the reference screenplay, offscreen speakers included", () => {
    const dialogue = screenplay.beats.filter(({ dialogue }) => dialogue !== undefined);
    // Every speaker block in the reference screenplay appears once.
    expect(dialogue).toHaveLength(
      reference.split("\n").filter((line) => line.startsWith("**")).length,
    );
    for (const beat of dialogue) expect(reference).toContain(beat.dialogue!.text);
    expect(dialogue.filter(({ dialogue }) => dialogue!.offscreen).map(({ id }) => id)).toEqual([
      "officer-calls",
      "robotnik-calls",
    ]);
  });

  it("never overlaps beats: each starts after the previous ends", () => {
    const starts = Object.values(sceneOneBlocking.beats).map(
      (entry) => (entry as { start?: number; at?: number }).start ?? (entry as { at: number }).at,
    );
    expect([...starts].sort((a, b) => a - b)).toEqual(starts);
  });
});
