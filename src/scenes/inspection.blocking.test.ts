import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { inspectionBlocking } from "./inspection.blocking";

const screenplay = readFileSync(inspectionBlocking.screenplay, "utf8");
const lines = screenplay.split("\n");

/** Lines that execute: bracketed directions and bold speaker headers. */
const executable = lines.filter((line) => /^\[.*\]|^\*\*.+\*\*/.test(line.trim()));
const ids = executable.map((line) => /\{#([a-z0-9-]+)\}\s*$/.exec(line)?.[1]);

describe("inspection fixture", () => {
  it("gives every executable beat an ID", () => {
    expect(executable.length).toBeGreaterThan(0);
    expect(ids).not.toContain(undefined);
  });

  it("has no duplicate beat IDs", () => {
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("has blocking for exactly the screenplay's beats, dialogue included", () => {
    expect(new Set(Object.keys(inspectionBlocking.beats))).toEqual(new Set(ids));
    expect(Object.keys(inspectionBlocking.beats)).toHaveLength(ids.length);
  });

  it("keeps the reference screenplay's dialogue verbatim", () => {
    const reference = readFileSync("doc/scripts/sonic-the-hedgemony.md", "utf8");
    for (const line of ["Oi stop right there!", "I'm going to have to ask you not to say that."]) {
      expect(screenplay).toContain(line);
      expect(reference).toContain(line);
    }
  });
});
