import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { castFromDefinitions } from "../objects/cast";
import { objectDefinitions } from "../objects";
import { inspectionBlocking } from "../scenes/inspection.blocking";
import { parseScreenplay } from "./parse";
import { Cast, defaultSteps, StepRegistry, dialogue, entrance } from "./steps";

const cast = new Cast(castFromDefinitions(objectDefinitions));
const parse = (text: string) => parseScreenplay(text, "test.md", defaultSteps(), cast);

describe("screenplay parser", () => {
  it("parses the inspection fixture with no diagnostics", () => {
    const file = inspectionBlocking.screenplay;
    const result = parseScreenplay(readFileSync(file, "utf8"), file, defaultSteps(), cast);
    expect(result.diagnostics).toEqual([]);
    expect(result.beats.map(({ id, step, actor }) => [id, step.name, actor])).toEqual([
      ["officer-calls", "dialogue", "police-officer"],
      ["sonic-freezes", "freeze", "sonic"],
      ["officer-enters", "entrance", "police-officer"],
      ["officer-first-line", "dialogue", "police-officer"],
    ]);
    expect(Object.keys(inspectionBlocking.beats)).toEqual(result.beats.map(({ id }) => id));
  });

  it("keeps dialogue verbatim and marks offscreen speakers", () => {
    const { beats } = parse("**POLICE OFFICER (O.S.)** {#calls}\n\nOi stop right there!\n");
    expect(beats[0].dialogue).toEqual({
      speaker: "POLICE OFFICER",
      text: "Oi stop right there!",
      offscreen: true,
    });
  });

  it("uses the same definition for every actor, by name or alias, ignoring case", () => {
    const { beats, diagnostics } = parse(
      "[POLICE OFFICER enters.] {#a}\n[robotnik ENTERS] {#b}\n[Eggman enters.] {#c}\n",
    );
    expect(diagnostics).toEqual([]);
    expect(beats.map(({ step, actor }) => [step, actor])).toEqual([
      [entrance, "police-officer"],
      [entrance, "robotnik"],
      [entrance, "robotnik"],
    ]);
  });

  it("keeps unbracketed description as prose", () => {
    const { beats, prose } = parse("Sonic freezes. A POLICE OFFICER approaches.\n");
    expect(beats).toEqual([]);
    expect(prose).toEqual([{ line: 1, text: "Sonic freezes. A POLICE OFFICER approaches." }]);
  });

  it("reports unmatched directions, unknown actors and ID problems with their lines", () => {
    const { diagnostics } = parse(
      [
        "[SONIC dances.] {#dance}",
        "[KNUCKLES enters.] {#knuckles}",
        "[SONIC freezes.]",
        "[SONIC exits.] {#dance}",
        "**AMY** {#amy}",
        "",
        "Hi!",
      ].join("\n"),
    );
    expect(diagnostics).toEqual([
      {
        file: "test.md",
        line: 1,
        message: 'No step definition matches "[SONIC dances.]".',
        beat: "dance",
        code: "unmatched",
        source: "[SONIC dances.] {#dance}",
      },
      {
        file: "test.md",
        line: 2,
        message: 'Unknown actor "KNUCKLES" in "[KNUCKLES enters.]".',
        beat: "knuckles",
        code: "unknown-actor",
        source: "[KNUCKLES enters.] {#knuckles}",
      },
      { file: "test.md", line: 3, message: 'Executable beat "[SONIC freezes.]" has no {#id}.' },
      { file: "test.md", line: 4, message: 'Beat ID "dance" is already used on line 1.' },
      { file: "test.md", line: 5, message: 'Unknown speaker "AMY".' },
    ]);
  });

  it("reports a direction that matches more than one definition", () => {
    const steps = new StepRegistry(dialogue)
      .register(entrance)
      .register({ ...entrance, name: "arrival" });
    const result = parseScreenplay("[SONIC enters.] {#x}", "test.md", steps, cast);
    expect(result.diagnostics[0].message).toBe(
      '"[SONIC enters.]" is ambiguous: it matches entrance, arrival.',
    );
  });

  it("rejects a name shared by two actors", () => {
    expect(
      () =>
        new Cast([
          { id: "a", names: ["Doc"] },
          { id: "b", names: ["doc"] },
        ]),
    ).toThrow(/belongs to both/);
  });

  it("never reads a following direction as dialogue", () => {
    const { beats, diagnostics } = parse("**SONIC** {#line}\n\n[SONIC exits.] {#exit}\n");
    expect(diagnostics).toEqual([
      { file: "test.md", line: 1, message: 'Speaker "SONIC" has no line of dialogue.' },
    ]);
    expect(beats.map(({ id }) => id)).toEqual(["exit"]);
  });

  it("keeps a dialogue paragraph wrapped over several lines, verbatim", () => {
    const { beats, prose } = parse(
      "**SONIC** {#line}\n\nIt's a slogan\nabout running.\n\nProse.\n",
    );
    expect(beats[0].dialogue?.text).toBe("It's a slogan\nabout running.");
    expect(prose.map(({ text }) => text)).toEqual(["Prose."]);
  });

  it("reports overlapping patterns as ambiguous even when only one actor name resolves", () => {
    const steps = new StepRegistry(dialogue)
      .register(entrance)
      .register({ ...entrance, name: "doctor-entrance", pattern: "Doctor {actor} enters" });
    const result = parseScreenplay("[Doctor Sonic enters.] {#x}", "test.md", steps, cast);
    expect(result.diagnostics[0].message).toBe(
      '"[Doctor Sonic enters.]" is ambiguous: it matches entrance, doctor-entrance.',
    );
  });

  it("does not read a heading as dialogue", () => {
    const { beats, diagnostics } = parse("**SONIC** {#line}\n\nShot: Wide\n");
    expect(beats).toEqual([]);
    expect(diagnostics[0].message).toBe('Speaker "SONIC" has no line of dialogue.');
  });

  it("stops dialogue at a direction on the very next line", () => {
    const { beats } = parse("**SONIC** {#line}\nSay what?\n[SONIC exits.] {#exit}\n");
    expect(beats.map(({ id }) => id)).toEqual(["line", "exit"]);
    expect(beats[0].dialogue?.text).toBe("Say what?");
  });
});
