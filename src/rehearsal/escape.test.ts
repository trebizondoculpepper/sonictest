import { describe, expect, it } from "vitest";
import { caterkiller } from "../objects/badniks";
import { publicObjectDefinitions } from "../objects";
import { badCop } from "../objects/bad-cop";
import { actorBehaviours, actorCapabilities } from "../objects/actors";
import { rabbit, seal } from "../objects/animals";
import { castFromDefinitions } from "../objects/cast";
import { evaluateScene } from "../performance/evaluate";
import { devTwoBlocking } from "../scenes/dev-two.blocking";
import type { EscapeCue } from "../screenplay/cues";
import { greenHillDay } from "../sets/green-hill-day";
import { resolveMark } from "../sets/marks";
import { ObjectInstance, TraitRegistry } from "../traits/host";
import { compileRehearsal } from "./compile";
import { devTwoRoom } from "./room";
import { CommandBoard, RehearsalStage } from "./session";
import { registerRehearsalTraits, type RehearsalContext } from "./traits";

// The animals' definitions don't depend on the sheet being present, so these run everywhere.
const definitions = [...publicObjectDefinitions, badCop, caterkiller, rabbit, seal];
const behaviours = actorBehaviours(definitions).behaviours;
const compile = () =>
  compileRehearsal(
    devTwoBlocking,
    greenHillDay,
    castFromDefinitions(definitions),
    actorCapabilities(definitions),
    behaviours,
  );

function rehearsal() {
  const result = compile();
  if (!result.ok) throw new Error(result.diagnostics.map(({ message }) => message).join("\n"));
  const stage = new RehearsalStage(result.moves, "wide", behaviours);
  const board = new CommandBoard();
  new ObjectInstance(
    { ...devTwoRoom, traits: devTwoRoom.traits.filter(({ trait }) => trait === "stage-occupancy") },
    registerRehearsalTraits(new TraitRegistry<RehearsalContext>()),
    { root: undefined as never, session: stage, board, set: greenHillDay },
  );
  const step = (count: number) => {
    for (let i = 0; i < count; i++) stage.advance(1 / 24);
  };
  return { stage, board, step, moves: result.moves };
}

const inspection = resolveMark(greenHillDay, "centre");

describe("Dev Two escapes", () => {
  it("compiles Escape Left and Escape Right for the rabbit", () => {
    const result = compile();
    expect(result.ok && [...result.moves.get("rabbit")!.moves.keys()]).toEqual([
      "escapeLeft",
      "escapeRight",
    ]);
  });

  it("releases from the configured mark, tumbles through the pop and lands before hopping", () => {
    const { stage, board, step } = rehearsal();
    expect(board.get("escapeRight:rabbit")!.enabled()).toBe(true);
    board.get("escapeRight:rabbit")!.run();
    step(4);
    const rising = stage.state().actors.get("rabbit")!;
    expect(rising.position.x).toBe(inspection.x);
    expect(rising.position.y).toBeGreaterThan(inspection.y);
    expect([rising.cycle, rising.tick, rising.facing]).toEqual(["freed", 0, "right"]);
    // Rolling toward the right is clockwise.
    expect(rising.rotation).toBeLessThan(0);
    step(16);
    const hopping = stage.state().actors.get("rabbit")!;
    expect(hopping.cycle).toBe("hop");
    expect(hopping.rotation).toBeUndefined();
  });

  it("lets Rocky flop away to either side from the release mark in his own poses", () => {
    const { moves, stage, board, step } = rehearsal();
    expect([...moves.get("seal")!.moves.keys()]).toEqual(["escapeLeft", "escapeRight"]);
    for (const [move, direction] of [
      ["escapeLeft", -1],
      ["escapeRight", 1],
    ] as const) {
      board.get(`${move}:seal`)!.run();
      step(1);
      const start = stage.state().actors.get("seal")!;
      expect(start.position.x).toBe(inspection.x);
      step(40);
      const away = stage.state().actors.get("seal")!;
      expect(away.cycle).toBe("hop");
      expect(Math.sign(away.position.x - inspection.x)).toBe(direction);
      expect(away.facing).toBe(direction < 0 ? "left" : "right");
      step(400);
      expect(stage.state().actors.has("seal")).toBe(false);
    }
  });

  it("gives Rocky lower, shorter flops than Pocky's hops", () => {
    const { moves } = rehearsal();
    const peak = (actor: string) => {
      const cue = moves.get(actor)!.moves.get("escapeRight") as EscapeCue;
      const escape = behaviours.get(actor)!.escape!;
      const heights = Array.from(
        { length: 40 },
        (_, f) => escape.sample(cue, cue.start + 20 + f).position.y,
      );
      return Math.max(...heights) - inspection.y;
    };
    expect(peak("seal")).toBeLessThan(peak("rabbit"));
  });

  it("holds the release spot for one actor at a time, then leaves the rabbit offstage", () => {
    const { stage, board, step } = rehearsal();
    board.get("escapeLeft:rabbit")!.run();
    // The rabbit is released at Centre, the officer's spot; Sonic's Left Spot stays free.
    expect(board.get("bringOn:police-officer")!.enabled()).toBe(false);
    expect(board.get("bringOn:sonic")!.enabled()).toBe(true);
    expect(board.get("escapeRight:rabbit")!.enabled()).toBe(false);
    step(200);
    expect(stage.state().actors.has("rabbit")).toBe(false);
    expect(board.get("bringOn:police-officer")!.enabled()).toBe(true);
    expect(board.get("escapeRight:rabbit")!.enabled()).toBe(true);
  });

  it("starts a repeated escape at the same release mark", () => {
    const { stage, board, step } = rehearsal();
    board.get("escapeLeft:rabbit")!.run();
    step(200);
    board.get("escapeRight:rabbit")!.run();
    step(1);
    expect(stage.state().actors.get("rabbit")!.position.x).toBe(inspection.x);
  });

  it("gives the same pose when scrubbed as when played", () => {
    const { moves } = rehearsal();
    const cue = { ...(moves.get("rabbit")!.moves.get("escapeRight") as EscapeCue), start: 10 };
    const openings = new Map([
      ["rabbit", { position: undefined, cycle: "idle", facing: "right" as const }],
    ]);
    const direct = evaluateScene([cue], openings, 40, behaviours);
    let played;
    for (let frame = 0; frame <= 40; frame++)
      played = evaluateScene([cue], openings, frame, behaviours);
    expect(played).toEqual(direct);
  });

  it("rejects an Escape Animation that names clips the animal lacks", () => {
    const broken = {
      ...rabbit,
      traits: rabbit.traits.map((trait) =>
        trait.trait === "escape-animation"
          ? {
              ...trait,
              settings: {
                poses: {
                  waiting: { clip: "freed", tick: 0 },
                  rising: { clip: "leap", tick: 0 },
                  falling: { clip: "hop", tick: 8 },
                },
              },
            }
          : trait,
      ),
    };
    const defs = [...publicObjectDefinitions, badCop, caterkiller, broken];
    const result = compileRehearsal(
      devTwoBlocking,
      greenHillDay,
      castFromDefinitions(defs),
      actorCapabilities(defs),
      actorBehaviours(defs).behaviours,
    );
    expect(result.ok ? [] : result.diagnostics.map(({ message }) => message)).toEqual([
      "rabbit's Escape Animation names clips it does not have: leap.",
    ]);
  });

  it("holds the escape pose when a freeze interrupts it", () => {
    const { moves } = rehearsal();
    const cue = { ...(moves.get("rabbit")!.moves.get("escapeRight") as EscapeCue), start: 10 };
    const freeze = {
      type: "freeze" as const,
      source: cue.source,
      beat: "hold",
      actor: "rabbit",
      at: 18,
    };
    const openings = new Map([
      ["rabbit", { position: undefined, cycle: "idle", facing: "right" as const }],
    ]);
    const atFreeze = evaluateScene([cue, freeze], openings, 18, behaviours).actors.get("rabbit");
    const later = evaluateScene([cue, freeze], openings, 60, behaviours).actors.get("rabbit");
    expect(atFreeze).toBeDefined();
    expect(later).toEqual(atFreeze);
  });

  it("gives a Performance session the full length of an escape", async () => {
    const { PerformanceSession } = await import("../performance/session");
    const { moves } = rehearsal();
    const cue = moves.get("rabbit")!.moves.get("escapeLeft") as EscapeCue;
    const openings = new Map([
      ["rabbit", { position: undefined, cycle: "idle", facing: "right" as const }],
    ]);
    const session = new PerformanceSession([cue], openings, "wide", behaviours);
    expect(session.length).toBe(behaviours.get("rabbit")!.escape!.end(cue));
    expect(session.length).toBeGreaterThan(0);
  });

  it("hands back an owner that disposes the trait instances behind the behaviours", () => {
    const owned = actorBehaviours(definitions);
    expect(owned.behaviours.get("rabbit")?.escape).toBeDefined();
    expect(() => owned.dispose()).not.toThrow();
  });

  it("starts a later exit from where the escape has got to, in playback and compilation", async () => {
    const { compileScene } = await import("../screenplay/compile");
    const { parseScreenplay } = await import("../screenplay/parse");
    const { Cast, defaultSteps } = await import("../screenplay/steps");
    const { positionAt } = await import("../screenplay/evaluate");
    const cast = new Cast(castFromDefinitions(definitions));
    const result = compileScene({
      screenplay: parseScreenplay(
        "[RABBIT escapes.] {#run}\n[RABBIT exits.] {#out}",
        "t.md",
        defaultSteps(),
        cast,
      ),
      blocking: {
        screenplay: "t.md",
        set: "green-hill-day",
        camera: "wide",
        fps: 24,
        opening: { rabbit: { mark: "centre", cycle: "freed", facing: "right" } },
        beats: {
          run: { release: "centre", exit: "stage-right", start: 0 },
          out: { to: "stage-left", start: 32, arrive: 80, cycle: "hop" },
        },
      },
      blockingFile: "t.blocking.ts",
      set: greenHillDay,
      actors: actorCapabilities(definitions),
      behaviours,
    });
    if (!result.ok) throw new Error(result.diagnostics.map(({ message }) => message).join("; "));
    const rabbitBehaviour = behaviours.get("rabbit")!;
    const escapeAt32 = positionAt(
      result.cues.slice(0, 1),
      "rabbit",
      32,
      inspection,
      rabbitBehaviour,
    )!;
    const exit = result.cues.find(({ type }) => type === "exit");
    expect(exit && "from" in exit && exit.from?.x).toBeCloseTo(escapeAt32.x, 6);
    expect(escapeAt32.x).toBeGreaterThan(inspection.x);
    // And no jump in playback across the hand-over.
    const openings = new Map([
      ["rabbit", { position: inspection, cycle: "freed", facing: "right" as const }],
    ]);
    const before = evaluateScene(result.cues, openings, 31, behaviours).actors.get("rabbit")!;
    const after = evaluateScene(result.cues, openings, 32, behaviours).actors.get("rabbit")!;
    expect(Math.abs(after.position.x - before.position.x)).toBeLessThan(0.5);
  });
});
