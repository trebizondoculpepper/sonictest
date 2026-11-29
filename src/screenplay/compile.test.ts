import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { SceneBlocking } from "../blocking/types";
import { actorCapabilities } from "../objects/actors";
import { castFromDefinitions } from "../objects/cast";
import { objectDefinitions } from "../objects";
import { inspectionBlocking } from "../scenes/inspection.blocking";
import { greenHillDay } from "../sets/green-hill-day";
import { resolveMark } from "../sets/marks";
import { compileScene, formatDiagnostic } from "./compile";
import { parseScreenplay } from "./parse";
import { Cast, defaultSteps } from "./steps";

const cast = new Cast(castFromDefinitions(objectDefinitions));
const actors = actorCapabilities(objectDefinitions);
const BLOCKING_FILE = "src/scenes/inspection.blocking.ts";

function compile(text: string, blocking: SceneBlocking, file = "test.md") {
  return compileScene({
    screenplay: parseScreenplay(text, file, defaultSteps(), cast),
    blocking,
    blockingFile: BLOCKING_FILE,
    set: greenHillDay,
    actors,
  });
}

const scene = (beats: SceneBlocking["beats"], opening: SceneBlocking["opening"] = {}) => ({
  ...inspectionBlocking,
  opening,
  beats,
});

const errors = (result: ReturnType<typeof compile>) =>
  result.ok ? [] : result.diagnostics.map(formatDiagnostic);

describe("committed fixtures", () => {
  it("compiles the inspection scene with no diagnostics", () => {
    const file = inspectionBlocking.screenplay;
    const result = compile(readFileSync(file, "utf8"), inspectionBlocking, file);
    expect(errors(result)).toEqual([]);
    expect(result.ok && result.cues.map(({ type, beat }) => `${type}:${beat}`)).toEqual([
      "dialogue:officer-calls",
      "freeze:sonic-freezes",
      "entrance:officer-enters",
      "dialogue:officer-first-line",
    ]);
  });
});

describe("blocking compiler", () => {
  const entrance = "[POLICE OFFICER enters.] {#in}";
  const walkIn = { from: "stage-left", to: "centre", start: 0, arrive: 48, cycle: "walk" };

  it("emits frame-indexed cues with resolved mark positions", () => {
    const result = compile(entrance, scene({ in: walkIn }));
    expect(result.ok && result.cues[0]).toEqual({
      type: "entrance",
      source: { file: "test.md", line: 1, text: entrance },
      beat: "in",
      actor: "police-officer",
      start: 0,
      arrive: 48,
      fromMark: "stage-left",
      toMark: "centre",
      from: resolveMark(greenHillDay, "stage-left"),
      to: resolveMark(greenHillDay, "centre"),
      cycle: "walk",
    });
  });

  it("lets two actors share the entrance definition with different marks, timing and cycles", () => {
    const result = compile(
      `${entrance}\n[ROBOTNIK enters.] {#rob}`,
      scene({
        in: walkIn,
        rob: {
          from: "stage-right",
          to: "centre",
          start: 10,
          arrive: 90,
          cycle: "walk",
          arrivalFacing: "left",
        },
      }),
    );
    expect(errors(result)).toEqual([]);
    expect(result.ok && result.cues.map(({ type }) => type)).toEqual(["entrance", "entrance"]);
  });

  it("fails on missing blocking, naming the screenplay line", () => {
    expect(errors(compile(`\n${entrance}`, scene({})))).toEqual([
      'test.md:2: Beat "in" has no blocking.',
    ]);
  });

  it("fails on an unknown mark, citing the blocking entry", () => {
    expect(errors(compile(entrance, scene({ in: { ...walkIn, to: "nowhere" } })))).toEqual([
      `test.md:1: Blocking for "in" (entrance) to names unknown mark "nowhere". [${BLOCKING_FILE}#in]`,
    ]);
  });

  it("fails on a cycle the actor does not have, and never falls back", () => {
    expect(errors(compile(entrance, scene({ in: { ...walkIn, cycle: "spin" } })))).toEqual([
      `test.md:1: Blocking for "in" (entrance) cycle names cycle "spin", which police-officer does not have. [${BLOCKING_FILE}#in]`,
    ]);
  });

  it("fails on invalid timing and wrong argument types", () => {
    expect(errors(compile(entrance, scene({ in: { ...walkIn, arrive: 0 } })))).toEqual([
      `test.md:1: Blocking for "in" (entrance) arrive must be after start. [${BLOCKING_FILE}#in]`,
    ]);
    expect(errors(compile(entrance, scene({ in: { ...walkIn, start: "soon" } as never })))).toEqual(
      [
        `test.md:1: Blocking for "in" (entrance) start must be a whole frame number ≥ 0. [${BLOCKING_FILE}#in]`,
      ],
    );
  });

  it("fails on an unknown actor and on blocking for a beat that does not exist", () => {
    const result = compile(
      "[SONIC freezes.] {#f}",
      scene({ f: { at: 3 }, ghost: { at: 1 } }, { knuckles: "offstage" }),
    );
    expect(errors(result)).toEqual([
      `test.md:1: Opening names unknown actor "knuckles". [${BLOCKING_FILE}#opening.knuckles]`,
      `test.md:1: Blocking for "ghost" matches no beat in the screenplay. [${BLOCKING_FILE}#ghost]`,
    ]);
  });

  it("includes parse problems and refuses to emit any cues", () => {
    const result = compile("[SONIC dances.] {#d}\n[SONIC freezes.] {#f}", scene({ f: { at: 3 } }));
    expect(result.ok).toBe(false);
    expect(errors(result)).toEqual(['test.md:1: No step definition matches "[SONIC dances.]".']);
  });

  it("refuses an exit for an actor who is offstage", () => {
    expect(
      errors(
        compile(
          "[SONIC exits.] {#out}",
          scene(
            { out: { to: "stage-right", start: 0, arrive: 24, cycle: "walk" } },
            { sonic: "offstage" },
          ),
        ),
      ),
    ).toEqual([`test.md:1: Beat "out": sonic cannot exit while offstage. [${BLOCKING_FILE}#out]`]);
  });

  it("starts an exit from where a freeze held the actor, not the entrance's destination", () => {
    const result = compile(
      `${entrance}\n[POLICE OFFICER freezes.] {#hold}\n[POLICE OFFICER exits.] {#out}`,
      scene({
        in: walkIn,
        hold: { at: 24 },
        out: { to: "stage-right", start: 72, arrive: 120, cycle: "walk" },
      }),
    );
    expect(errors(result)).toEqual([]);
    const exit = result.ok ? result.cues[2] : undefined;
    const left = resolveMark(greenHillDay, "stage-left").x;
    const middle = resolveMark(greenHillDay, "centre").x;
    expect(exit?.type === "exit" && exit.from?.x).toBeCloseTo((left + middle) / 2, 6);
    expect(exit?.type === "exit" && exit.fromMark).toBeUndefined();
  });

  it("keeps each cue's screenplay source", () => {
    const result = compile(`\n${entrance}`, scene({ in: walkIn }));
    expect(result.ok && result.cues[0].source).toEqual({
      file: "test.md",
      line: 2,
      text: entrance,
    });
  });

  it("resolves exits in timeline order even when the screenplay order differs", () => {
    const result = compile(
      `${entrance}\n[POLICE OFFICER exits.] {#out}\n[POLICE OFFICER freezes.] {#hold}`,
      scene({
        in: walkIn,
        out: { to: "stage-right", start: 72, arrive: 120, cycle: "walk" },
        hold: { at: 24 },
      }),
    );
    expect(errors(result)).toEqual([]);
    const exit = result.ok ? result.cues.find(({ type }) => type === "exit") : undefined;
    const left = resolveMark(greenHillDay, "stage-left").x;
    const middle = resolveMark(greenHillDay, "centre").x;
    expect(exit?.type === "exit" && exit.from?.x).toBeCloseTo((left + middle) / 2, 6);
  });
});

describe("escape cue", () => {
  const rabbitCast = new Cast([
    ...castFromDefinitions(objectDefinitions),
    { id: "rabbit", names: ["Rabbit"] },
  ]);
  const withRabbit = new Map([
    ...actors,
    [
      "rabbit",
      {
        cycles: new Set(["freed", "hop"]),
        capabilities: new Set(["clip-player", "escape-movement"]),
      },
    ],
  ]);
  const compileEscape = (line: string) =>
    compileScene({
      screenplay: parseScreenplay(line, "test.md", defaultSteps(), rabbitCast),
      blocking: {
        ...inspectionBlocking,
        opening: {},
        beats: { run: { release: "centre", exit: "stage-left", start: 12 } },
      },
      blockingFile: BLOCKING_FILE,
      set: greenHillDay,
      actors: withRabbit,
    });

  it("compiles a release mark, start frame and exit mark into a typed cue", () => {
    const result = compileEscape("[RABBIT escapes.] {#run}");
    expect(errors(result)).toEqual([]);
    expect(result.ok && result.cues[0]).toMatchObject({
      type: "escape",
      start: 12,
      releaseMark: "centre",
      exitMark: "stage-left",
      exit: resolveMark(greenHillDay, "stage-left"),
    });
  });

  it("rejects an escape for an actor without Escape Movement", () => {
    expect(errors(compileEscape("[ROBOTNIK escapes.] {#run}"))).toEqual([
      `test.md:1: Beat "run" needs robotnik to have escape-movement, which it does not declare. [${BLOCKING_FILE}#run]`,
    ]);
  });
});

describe("turn cue", () => {
  const screenplay = ["[SONIC turns.] {#look}"].join("\n");
  const turnInput = (opening: SceneBlocking["opening"], toward: string) => ({
    screenplay: parseScreenplay(screenplay, "scene.md", defaultSteps(), cast),
    blocking: {
      ...inspectionBlocking,
      opening,
      beats: { look: { at: 10, toward } } as unknown as SceneBlocking["beats"],
    },
    blockingFile: "scene.blocking.ts",
    set: greenHillDay,
    actors,
  });

  it("faces the actor toward the mark from where they stand", () => {
    const standing = { sonic: { mark: "centre", cycle: "idle", facing: "right" as const } };
    const left = compileScene(turnInput(standing, "stage-left"));
    expect(left.ok && left.cues[0]).toMatchObject({ type: "face", at: 10, facing: "left" });
    const right = compileScene(turnInput(standing, "stage-right"));
    expect(right.ok && right.cues[0]).toMatchObject({ facing: "right" });
  });

  it("refuses a turn while the actor is offstage", () => {
    const result = compileScene(turnInput({ sonic: "offstage" }, "stage-left"));
    expect(result.ok).toBe(false);
  });
});

describe("instructions joined to blocking by beat ID", () => {
  const pickup = (direction: string) => `${direction} {#pickup}`;
  const blocking = (start: number) =>
    scene(
      { pickup: { start, hold: 24 } },
      { robotnik: { mark: "right-spot", cycle: "idle", facing: "left" } },
    );

  it("takes who is involved from the Markdown and when from the blocking", () => {
    const rocky = compile(pickup("[ROBOTNIK holds ROCKY.]"), blocking(10));
    expect(errors(rocky)).toEqual([]);
    expect(rocky.ok && rocky.cues[0]).toMatchObject({
      type: "hold",
      actor: "robotnik",
      target: "seal",
      start: 10,
      end: 34,
      source: { file: "test.md", line: 1 },
    });
    // Editing the Markdown target changes who is carried, not when.
    const pocky = compile(pickup("[Eggman holds Pocky.]"), blocking(10));
    expect(pocky.ok && pocky.cues[0]).toMatchObject({ target: "rabbit", start: 10, end: 34 });
    // Editing the blocking moves the frames, not who is carried.
    const later = compile(pickup("[ROBOTNIK holds ROCKY.]"), blocking(40));
    expect(later.ok && later.cues[0]).toMatchObject({ target: "seal", start: 40, end: 64 });
  });

  it("rejects a hold whose blocking still names the target", () => {
    const result = compile(
      pickup("[ROBOTNIK holds ROCKY.]"),
      scene({ pickup: { start: 0, hold: 24, target: "seal" } as never }),
    );
    expect(errors(result)).toEqual([
      'test.md:1: Blocking for "pickup" (hold) has unexpected field target. [src/scenes/inspection.blocking.ts#pickup]',
    ]);
  });

  it("reports a reference outside the scene's cast, or one lacking a needed capability", () => {
    const steps = defaultSteps().register({
      name: "hold",
      pattern: "{actor} hands {target} to {receiver}",
      requires: "hold",
      referenceRequires: { receiver: "hold" },
      meaning: "Test step: pass a carried actor to someone who can hold it.",
      blocking: { start: "frame", hold: "frame" },
    });
    const run = (text: string, scenery = actors) =>
      compileScene({
        screenplay: parseScreenplay(text, "test.md", steps, cast),
        blocking: blocking(0),
        blockingFile: BLOCKING_FILE,
        set: greenHillDay,
        actors: scenery,
      });
    const noReceiver = run(pickup("[ROBOTNIK hands ROCKY to SONIC.]"));
    expect(
      noReceiver.ok ? [] : noReceiver.diagnostics.map(({ line, message }) => [line, message]),
    ).toEqual([[1, 'Beat "pickup" needs receiver sonic to have hold, which it does not declare.']]);
    const withoutRocky = new Map([...actors].filter(([id]) => id !== "seal"));
    const missing = run(pickup("[ROBOTNIK holds ROCKY.]"), withoutRocky);
    expect(missing.ok ? [] : missing.diagnostics.map(({ message }) => message)).toEqual([
      'Beat "pickup" names target "seal", who isn\'t in the cast.',
    ]);
  });
});
