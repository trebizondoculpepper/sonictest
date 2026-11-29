import { describe, expect, it } from "vitest";
import { objectDefinitions } from "../objects";
import { actorBehaviours, actorCapabilities } from "../objects/actors";
import { castFromDefinitions } from "../objects/cast";
import { devTwoBlocking, type RehearsalBlocking } from "../scenes/dev-two.blocking";
import { greenHillDay } from "../sets/green-hill-day";
import { resolveMark } from "../sets/marks";
import { compileRehearsal } from "./compile";
import { devTwoRoom } from "./room";
import { CommandBoard, RehearsalStage } from "./session";
import { registerRehearsalTraits, type RehearsalContext } from "./traits";
import { ObjectInstance, TraitRegistry } from "../traits/host";

const compile = (blocking: RehearsalBlocking) =>
  compileRehearsal(
    blocking,
    greenHillDay,
    castFromDefinitions(objectDefinitions),
    actorCapabilities(objectDefinitions),
    behaviours,
  );
const behaviours = actorBehaviours(objectDefinitions).behaviours;

/** Dev Two's stage with only its controller trait mounted (no DOM or WebGL needed). */
function session() {
  const result = compile(devTwoBlocking);
  if (!result.ok) throw new Error(result.diagnostics.map(({ message }) => message).join("\n"));
  const stage = new RehearsalStage(result.moves, devTwoBlocking.camera, behaviours);
  const board = new CommandBoard();
  const controller = {
    ...devTwoRoom,
    traits: devTwoRoom.traits.filter(({ trait }) => trait === "stage-occupancy"),
  };
  new ObjectInstance(controller, registerRehearsalTraits(new TraitRegistry<RehearsalContext>()), {
    root: undefined as never,
    session: stage,
    board,
    set: greenHillDay,
  });
  return {
    stage,
    run: (command: string) => board.get(command)!.run(),
    canStart: (actor: string, move: string) => board.get(`${move}:${actor}`)!.enabled(),
    state: () => stage.state(),
    advance: (seconds: number) => stage.advance(seconds),
  };
}
type Rehearsal = ReturnType<typeof session>;

/** Advance the clock by whole frames. */
const frames = (rehearsal: Rehearsal, count: number) => {
  for (let i = 0; i < count; i++) rehearsal.advance(1 / 24);
};

const inspection = resolveMark(greenHillDay, "inspection");

describe("Dev Two compile", () => {
  it("compiles entrances and both exits for Sonic, Robotnik and the officer", () => {
    const result = compile(devTwoBlocking);
    expect(result.ok && [...result.moves.keys()].slice(0, 3)).toEqual([
      "sonic",
      "robotnik",
      "police-officer",
    ]);
  });

  it("fails before rehearsal on an unknown mark or an unavailable cycle", () => {
    const bad = compile({
      ...devTwoBlocking,
      actors: [
        { actor: "sonic", entrance: "wings", cycle: "walk", walkFrames: 24 },
        { actor: "robotnik", entrance: "stage-right", cycle: "moonwalk", walkFrames: 24 },
      ],
    });
    expect(bad.ok).toBe(false);
    const messages = bad.ok ? [] : bad.diagnostics.map(({ message }) => message);
    expect(messages.some((m) => m.includes('unknown mark "wings"'))).toBe(true);
    expect(messages.some((m) => m.includes('cycle "moonwalk", which robotnik does not have'))).toBe(
      true,
    );
  });

  it("accepts another actor entry through configuration alone", () => {
    const result = compile({
      ...devTwoBlocking,
      actors: [
        ...devTwoBlocking.actors,
        { actor: "robotnik", entrance: "stage-left", cycle: "idle", walkFrames: 10 },
      ],
    });
    expect(result.ok).toBe(true);
  });
});

describe("Dev Two rehearsal", () => {
  it("brings an actor to Inspection on the authored frame, facing their travel", () => {
    const rehearsal = session();
    rehearsal.run("bringOn:sonic");
    frames(rehearsal, 18);
    const walking = rehearsal.state().actors.get("sonic");
    expect(walking?.cycle).toBe("walk");
    expect(walking?.facing).toBe("right");
    frames(rehearsal, 18);
    const arrived = rehearsal.state().actors.get("sonic");
    expect(arrived?.position).toEqual(inspection);
    expect(arrived?.facing).toBe("right");
  });

  it("enters Robotnik from Stage Right, facing left", () => {
    const rehearsal = session();
    rehearsal.run("bringOn:robotnik");
    frames(rehearsal, 10);
    expect(rehearsal.state().actors.get("robotnik")?.facing).toBe("left");
  });

  it("allows one actor at a time and only the right moves in each phase", () => {
    const rehearsal = session();
    expect(rehearsal.canStart("sonic", "sendOffLeft")).toBe(false);
    rehearsal.run("bringOn:sonic");
    expect(rehearsal.canStart("robotnik", "bringOn")).toBe(false);
    expect(rehearsal.canStart("sonic", "sendOffRight")).toBe(false);
    frames(rehearsal, 36);
    expect(rehearsal.canStart("sonic", "sendOffRight")).toBe(true);
    expect(rehearsal.canStart("robotnik", "bringOn")).toBe(false);
    rehearsal.run("sendOffRight:sonic");
    frames(rehearsal, 18);
    expect(rehearsal.state().actors.get("sonic")?.facing).toBe("right");
    frames(rehearsal, 18);
    expect(rehearsal.state().actors.has("sonic")).toBe(false);
    expect(rehearsal.canStart("robotnik", "bringOn")).toBe(true);
  });

  it("can be repeated, and exits left face left", () => {
    const rehearsal = session();
    for (let round = 0; round < 2; round++) {
      rehearsal.run("bringOn:police-officer");
      frames(rehearsal, 54);
      expect(rehearsal.state().actors.get("police-officer")?.position).toEqual(inspection);
      rehearsal.run("sendOffLeft:police-officer");
      frames(rehearsal, 10);
      expect(rehearsal.state().actors.get("police-officer")?.facing).toBe("left");
      frames(rehearsal, 44);
      expect(rehearsal.state().actors.has("police-officer")).toBe(false);
    }
  });
});
