import { describe, expect, it } from "vitest";
import { marioSheetUrl } from "../sprites/mario-sheet";
import { commonObjectsUrl } from "../sprites/assets";
import { signpostClips } from "../objects/signpost";
import { sampleClip, TICKS_PER_SECOND } from "../animation/clip";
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

/** Dev Two's stage with only its controller traits mounted (no DOM or WebGL needed). */
function session(blocking: RehearsalBlocking = devTwoBlocking) {
  const result = compile(blocking);
  if (!result.ok) throw new Error(result.diagnostics.map(({ message }) => message).join("\n"));
  const stage = new RehearsalStage(result.moves, devTwoBlocking.camera, behaviours);
  const board = new CommandBoard();
  const controller = {
    ...devTwoRoom,
    traits: devTwoRoom.traits.filter(({ trait }) =>
      ["stage-occupancy", "release-control"].includes(trait),
    ),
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

const leftSpot = resolveMark(greenHillDay, "left-spot");
const roomMark = (name: string) =>
  resolveMark({ ...greenHillDay, marks: { ...greenHillDay.marks, ...devTwoBlocking.marks } }, name);
const centre = resolveMark(greenHillDay, "centre");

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
        { actor: "sonic", entrance: "wings", mark: "left-spot", cycle: "walk", walkFrames: 24 },
        {
          actor: "robotnik",
          entrance: "stage-right",
          mark: "right-spot",
          cycle: "moonwalk",
          walkFrames: 24,
        },
      ],
    });
    expect(bad.ok).toBe(false);
    const messages = bad.ok ? [] : bad.diagnostics.map(({ message }) => message);
    expect(messages.some((m) => m.includes('unknown mark "wings"'))).toBe(true);
    expect(messages.some((m) => m.includes('cycle "moonwalk", which robotnik does not have'))).toBe(
      true,
    );
  });

  it("skips a supplied-art actor this checkout lacks, but rejects any other unknown actor", () => {
    const entry = { entrance: "stage-left", mark: "left-spot", cycle: "walk", walkFrames: 24 };
    const skipped = compile({
      ...devTwoBlocking,
      actors: [{ actor: "nobody-local", ...entry, localArt: true }],
    });
    expect(skipped.ok).toBe(true);
    expect(skipped.ok && skipped.moves.has("nobody-local")).toBe(false);
    const unknown = compile({ ...devTwoBlocking, actors: [{ actor: "nobody", ...entry }] });
    expect(unknown.ok).toBe(false);
  });

  it("accepts another actor entry through configuration alone", () => {
    const result = compile({
      ...devTwoBlocking,
      actors: [
        ...devTwoBlocking.actors,
        {
          actor: "robotnik",
          entrance: "stage-left",
          mark: "centre",
          cycle: "idle",
          walkFrames: 10,
        },
      ],
    });
    expect(result.ok).toBe(true);
  });
});

describe("Dev Two rehearsal", () => {
  it("crawls Caterkiller in to the far right spot and holds his compact pose there", () => {
    const rehearsal = session();
    const stop = resolveMark(greenHillDay, "far-right-spot");
    rehearsal.run("bringOn:caterkiller");
    frames(rehearsal, 36);
    expect(rehearsal.state().actors.get("caterkiller")?.cycle).toBe("crawl");
    frames(rehearsal, 36);
    const arrived = rehearsal.state().actors.get("caterkiller")!;
    expect(arrived).toMatchObject({ position: stop, cycle: "compact" });
    // Robotnik's Right Spot is free beside him.
    expect(rehearsal.canStart("robotnik", "bringOn")).toBe(true);
    for (const exit of ["sendOffLeft", "sendOffRight"]) {
      expect(rehearsal.canStart("caterkiller", exit)).toBe(true);
    }
    rehearsal.run("sendOffRight:caterkiller");
    frames(rehearsal, 72);
    expect(rehearsal.state().actors.has("caterkiller")).toBe(false);
  });

  it("puts Release Rings in Sonic's row, usable only while he's on stage", () => {
    const rehearsal = session();
    expect(() => rehearsal.canStart("ring", "release")).toThrow();
    // Offstage: disabled, and the command path refuses too, so no burst at a fallback mark.
    expect(rehearsal.canStart("sonic", "release")).toBe(false);
    rehearsal.run("release:sonic");
    expect(rehearsal.state().effects).toEqual([]);
  });

  it("releases rings from Sonic's position at that frame, mid-move or standing", () => {
    const rehearsal = session();
    rehearsal.run("bringOn:sonic");
    frames(rehearsal, 18);
    expect(rehearsal.canStart("sonic", "release")).toBe(true);
    const walking = rehearsal.state().actors.get("sonic")!.position;
    rehearsal.run("release:sonic");
    const first = rehearsal.state().effects;
    expect(first).toHaveLength(32);
    for (const ring of first) expect(ring.position).toEqual(walking);
    frames(rehearsal, 30);
    const standing = rehearsal.state().actors.get("sonic")!.position;
    expect(standing).toEqual(leftSpot);
    expect(standing).not.toEqual(walking);
    rehearsal.run("release:sonic");
    // The first burst carries on where it started; the second starts at Left Spot.
    const effects = rehearsal.state().effects;
    expect(effects).toHaveLength(64);
    expect(effects.slice(32).every(({ position }) => position.x === standing.x)).toBe(true);
    // Sonic's own moves aren't blocked by a burst.
    expect(rehearsal.canStart("sonic", "sendOffLeft")).toBe(true);
    frames(rehearsal, 96);
    expect(rehearsal.state().effects).toEqual([]);
  });

  it("walks Mario in from Stage Left to his 5% stop and off again, when his sheet is here", () => {
    const rehearsal = session();
    if (!marioSheetUrl) {
      expect(() => rehearsal.canStart("mario", "bringOn")).toThrow();
      return;
    }
    rehearsal.run("bringOn:mario");
    frames(rehearsal, 24);
    expect(rehearsal.state().actors.get("mario")?.cycle).toBe("walk");
    frames(rehearsal, 24);
    expect(rehearsal.state().actors.get("mario")).toMatchObject({
      position: roomMark("mario-stop"),
      facing: "right",
    });
    // His own stop, so Sonic can come on too.
    expect(rehearsal.canStart("sonic", "bringOn")).toBe(true);
    rehearsal.run("sendOffLeft:mario");
    frames(rehearsal, 48);
    expect(rehearsal.state().actors.has("mario")).toBe(false);
  });

  it("brings Sonic from Stage Left to the Left Spot on the authored frame", () => {
    const rehearsal = session();
    rehearsal.run("bringOn:sonic");
    frames(rehearsal, 18);
    const walking = rehearsal.state().actors.get("sonic");
    expect(walking?.cycle).toBe("walk");
    expect(walking?.facing).toBe("right");
    frames(rehearsal, 18);
    const arrived = rehearsal.state().actors.get("sonic");
    expect(arrived?.position).toEqual(leftSpot);
    expect(arrived?.facing).toBe("right");
  });

  it("enters Robotnik from Stage Right, facing left", () => {
    const rehearsal = session();
    rehearsal.run("bringOn:robotnik");
    frames(rehearsal, 10);
    expect(rehearsal.state().actors.get("robotnik")?.facing).toBe("left");
  });

  it("puts each actor on their own spot, so the cast can share the stage", () => {
    const rehearsal = session();
    rehearsal.run("bringOn:sonic");
    rehearsal.run("bringOn:police-officer");
    rehearsal.run("bringOn:robotnik");
    frames(rehearsal, 72);
    const at = (actor: string) => rehearsal.state().actors.get(actor);
    expect(at("sonic")?.position).toEqual(leftSpot);
    expect(at("police-officer")?.position).toEqual(centre);
    expect(at("police-officer")?.facing).toBe("left");
    expect(at("robotnik")?.position).toEqual(resolveMark(greenHillDay, "right-spot"));
  });

  it("allows one actor per spot and only the right moves in each phase", () => {
    const shared = {
      ...devTwoBlocking,
      actors: devTwoBlocking.actors.map((entry) => ({ ...entry, mark: "left-spot" })),
    };
    const rehearsal = session(shared);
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

  it("enters the officer from Stage Right, can be repeated, and exits left face left", () => {
    const rehearsal = session();
    for (let round = 0; round < 2; round++) {
      rehearsal.run("bringOn:police-officer");
      frames(rehearsal, 54);
      expect(rehearsal.state().actors.get("police-officer")?.position).toEqual(centre);
      rehearsal.run("sendOffLeft:police-officer");
      frames(rehearsal, 10);
      expect(rehearsal.state().actors.get("police-officer")?.facing).toBe("left");
      frames(rehearsal, 44);
      expect(rehearsal.state().actors.has("police-officer")).toBe(false);
    }
  });

  it("walks the officer from his spot to the baton mark, facing Mario, and back", () => {
    const batonMark = roomMark("baton-mark");
    // Five points right of Mario's 5% stop, as in Scene One.
    expect(devTwoBlocking.marks?.["baton-mark"]).toBe(10);
    expect(devTwoBlocking.marks?.["mario-stop"]).toBe(5);
    const rehearsal = session();
    expect(rehearsal.canStart("police-officer", "toSecondMark")).toBe(false);
    rehearsal.run("bringOn:police-officer");
    frames(rehearsal, 54);
    expect(rehearsal.canStart("police-officer", "toFirstMark")).toBe(false);
    rehearsal.run("toSecondMark:police-officer");
    frames(rehearsal, 20);
    expect(rehearsal.state().actors.get("police-officer")).toMatchObject({ cycle: "walk" });
    frames(rehearsal, 28);
    expect(rehearsal.state().actors.get("police-officer")).toMatchObject({
      position: batonMark,
      facing: "left",
      cycle: "idle",
    });
    expect(rehearsal.canStart("police-officer", "toSecondMark")).toBe(false);
    rehearsal.run("toFirstMark:police-officer");
    frames(rehearsal, 48);
    expect(rehearsal.state().actors.get("police-officer")).toMatchObject({
      position: centre,
      facing: "left",
      cycle: "idle",
    });
  });

  it("still exits the officer from the baton mark, and agrees when jumped or stepped", () => {
    const stepped = session();
    const jumped = session();
    for (const rehearsal of [stepped, jumped]) {
      rehearsal.run("bringOn:police-officer");
      frames(rehearsal, 54);
      rehearsal.run("toSecondMark:police-officer");
    }
    frames(stepped, 30);
    jumped.advance(30 / 24);
    expect(jumped.stage.frame).toBe(stepped.stage.frame);
    expect(jumped.state()).toEqual(stepped.state());
    frames(stepped, 18);
    stepped.run("sendOffRight:police-officer");
    frames(stepped, 54);
    expect(stepped.state().actors.has("police-officer")).toBe(false);
  });

  it("stands the officer at the baton mark face to face with Mario, when his sheet is here", () => {
    if (!marioSheetUrl) return;
    const rehearsal = session();
    rehearsal.run("bringOn:mario");
    rehearsal.run("bringOn:police-officer");
    frames(rehearsal, 54);
    rehearsal.run("toSecondMark:police-officer");
    frames(rehearsal, 48);
    const mario = rehearsal.state().actors.get("mario")!;
    const officer = rehearsal.state().actors.get("police-officer")!;
    expect(mario.position.x).toBeLessThan(officer.position.x);
    expect([mario.facing, officer.facing]).toEqual(["right", "left"]);
  });

  it("offers the walk to a second mark only to an actor with the Second Mark trait", () => {
    const withoutTrait = {
      ...devTwoBlocking,
      actors: devTwoBlocking.actors.map((entry) =>
        entry.actor === "robotnik"
          ? { ...entry, secondMark: { mark: "baton-mark", walkFrames: 48 } }
          : entry,
      ),
    };
    const result = compile(withoutTrait);
    expect(result.ok ? [] : result.diagnostics.map(({ message }) => message)).toEqual([
      "robotnik has a second mark in blocking but no Second Mark trait.",
    ]);
    const plain = compile(devTwoBlocking);
    expect(plain.ok && plain.moves.get("robotnik")!.moves.has("toSecondMark")).toBe(false);
    expect(plain.ok && plain.moves.get("police-officer")!.moves.has("toSecondMark")).toBe(true);
  });

  it("stands the signpost on its mark showing Eggman, and spins it in place to Sonic's V-sign", () => {
    if (!commonObjectsUrl) return;
    const rehearsal = session();
    const spot = roomMark("signpost-spot");
    expect(rehearsal.state().actors.get("signpost")).toMatchObject({
      position: spot,
      cycle: "eggman",
    });
    expect(rehearsal.canStart("signpost", "act")).toBe(true);
    rehearsal.run("act:signpost");
    expect(rehearsal.canStart("signpost", "act")).toBe(false);
    frames(rehearsal, 20);
    expect(rehearsal.state().actors.get("signpost")).toMatchObject({
      position: spot,
      cycle: "spin",
    });
    frames(rehearsal, 60);
    // Held on the spin's last frame: Sonic's V-sign face, on the same spot.
    const held = rehearsal.state().actors.get("signpost")!;
    expect(held.position).toEqual(spot);
    expect(held.cycle).toBe("spin");
    const clip = signpostClips.find(({ name }) => name === "spin")!;
    expect(sampleClip(clip, held.tick, TICKS_PER_SECOND).index).toBe(clip.frames.length - 1);
    expect(rehearsal.canStart("signpost", "act")).toBe(true);
  });

  it("shows the same signpost when the spin is stepped or jumped, and again after a restart", () => {
    if (!commonObjectsUrl) return;
    const stepped = session();
    const jumped = session();
    for (const rehearsal of [stepped, jumped]) rehearsal.run("act:signpost");
    frames(stepped, 30);
    jumped.advance(30 / 24);
    expect(jumped.state()).toEqual(stepped.state());
    frames(stepped, 30);
    jumped.advance(30 / 24);
    expect(jumped.state()).toEqual(stepped.state());
    // A fresh room starts on Eggman again.
    expect(session().state().actors.get("signpost")?.cycle).toBe("eggman");
  });

  it("takes the signpost's action and its label from its In-Place Action trait", () => {
    if (!commonObjectsUrl) return;
    const result = compile(devTwoBlocking);
    const signpost = result.ok ? result.moves.get("signpost") : undefined;
    expect(signpost && [...signpost.moves.keys()]).toEqual(["act"]);
    expect(signpost?.labels?.get("act")).toBe("Spin");
  });

  it("reports a misspelled prop, and action timing for a prop without the trait", () => {
    const withProps = (props: RehearsalBlocking["props"]) => compile({ ...devTwoBlocking, props });
    const misspelled = withProps([{ actor: "sign-post", mark: "centre", cycle: "eggman" }]);
    expect(misspelled.ok ? [] : misspelled.diagnostics.map(({ message }) => message)).toEqual([
      'Unknown prop "sign-post".',
    ]);
    const untrained = withProps([
      { actor: "caterkiller", mark: "centre", cycle: "compact", actionFrames: 24 },
    ]);
    expect(untrained.ok ? [] : untrained.diagnostics.map(({ message }) => message)).toEqual([
      "caterkiller has actionFrames in blocking but no In-Place Action trait.",
    ]);
  });
});
