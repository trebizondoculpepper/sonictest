import type { BurstCue } from "../screenplay/cues";
import { marioClips } from "../objects/mario";
import { STAGE_LAYER, type StageLayer } from "../traits/stage-layer";
import { describe, expect, it } from "vitest";
import { actorBehaviours } from "../objects/actors";
import { badCop, badCopClips, badCopSheet } from "../objects/bad-cop";
import { objectTraitRegistry } from "../objects/traits";
import { sceneOneCast } from "../scenes/scene-one.cast";
import { hasBadCopPack } from "../sprites/bad-cop-pack";
import { CLIP_PLAYER, type ClipPlayer } from "../traits/animation-clips";
import { ObjectInstance } from "../traits/host";
import { evaluateScene } from "../performance/evaluate";
import { PerformanceSession } from "../performance/session";
import { rooms } from "../rooms";
import { sceneOneBlocking } from "../scenes/scene-one.blocking";
import type { PlaceholderCue } from "../screenplay/cues";
import { compileSceneOne } from "./scene-one";
import { signpostClips } from "../objects/signpost";
import { sampleClip, TICKS_PER_SECOND } from "../animation/clip";
import { marioSheetUrl } from "../sprites/mario-sheet";
import { resolveMark } from "../sets/marks";
import { greenHillDay } from "../sets/green-hill-day";

const { result, openings } = compileSceneOne();
if (!result.ok) throw new Error("Scene One must compile for rehearsal");
const cues = result.cues;
const at = (frame: number) => evaluateScene(cues, openings, frame).captions;
const beats = sceneOneBlocking.beats as unknown as Record<string, Record<string, number>>;

describe("Dev Four", () => {
  it("opens the same room at ?room=dev4 and ?room=rehearsal", () => {
    expect(rooms.get("dev4")).toBeDefined();
    expect(rooms.get("rehearsal")).toBe(rooms.get("dev4"));
  });

  it("captions a missing action at its authored frame and clears it when the cue ends", () => {
    const { start, end } = beats["robotnik-turns-away"];
    expect(at(start)).toContainEqual(
      expect.objectContaining({
        speaker: "[PENDING]",
        text: expect.stringMatching(/turns his back/i),
      }),
    );
    expect(
      at(end)
        .map(({ text }) => text)
        .join("\n"),
    ).not.toMatch(/turns his back/i);
  });

  it("curls Sonic into his spinning ball through the Motobug, then uncurls him at Left Spot", () => {
    const owned = actorBehaviours(sceneOneCast);
    const scene = (frame: number) => evaluateScene(cues, openings, frame, owned.behaviours);
    const sonicAt = (frame: number) => scene(frame).actors.get("sonic");
    const curl = beats["sonic-bursts"].start;
    const { arrive } = beats["sonic-dashes-in"];
    const impact = beats["motobug-destroyed"].start;
    expect(sonicAt(curl - 1)?.cycle).toBe("dash");
    expect(sonicAt(curl)?.cycle).toBe("spin");
    // Spinning on the impact frame, right where Motobug is.
    const atImpact = sonicAt(impact)!;
    expect(atImpact.cycle).toBe("spin");
    const mark = resolveMark(
      { ...greenHillDay, marks: { ...greenHillDay.marks, ...sceneOneBlocking.marks } },
      "badnik-impact",
    );
    expect(atImpact.position.x).toBeCloseTo(mark.x);
    // Motobug is destroyed on the same frame.
    expect(scene(impact).actors.get("motobug")?.cycle ?? "destruction").toBe("destruction");
    // Still rolling until he reaches Left Spot, then upright in his idle facing the rabbit.
    expect(sonicAt(arrive - 1)?.cycle).toBe("spin");
    expect(sonicAt(arrive)).toMatchObject({ cycle: "idle", facing: "right" });
    expect(sonicAt(beats["rabbit-free"].start)?.cycle).toBe("idle");
    // Scrubbing and playing through agree.
    const session = new PerformanceSession(
      cues,
      openings,
      sceneOneBlocking.camera,
      owned.behaviours,
    );
    session.run("toggle-play");
    for (let i = 0; i < 4; i++) session.advance(impact / 24 / 4);
    expect(session.frame).toBe(impact);
    expect(session.state().actors.get("sonic")).toEqual(atImpact);
    owned.dispose();
  });

  it("starts Sonic offstage, dashes left, and settles at Left Spot facing right", () => {
    const { start, arrive } = beats["sonic-dashes-in"];
    const sonicAt = (frame: number) => evaluateScene(cues, openings, frame).actors.get("sonic");
    expect(sonicAt(0)).toBeUndefined();
    expect(sonicAt(start - 1)).toBeUndefined();
    const takeoff = sonicAt(start)!;
    const arrival = sonicAt(arrive)!;
    expect(takeoff).toMatchObject({ cycle: "dash", facing: "left" });
    expect(sonicAt(arrive - 1)).toMatchObject({ facing: "left" });
    expect(takeoff.position.x).toBeGreaterThan(arrival.position.x);
    expect(arrival).toMatchObject({ facing: "right" });
    expect(arrival.cycle).not.toBe("dash");
    expect(sonicAt(beats["sonic-safe"].start)?.position).toEqual(arrival.position);
  });

  it("raises Sonic's hand on both V-sign beats, with no stand-in caption, then returns to idle", () => {
    const ownedActors = actorBehaviours(sceneOneCast);
    try {
      const at = (frame: number) => evaluateScene(cues, openings, frame, ownedActors.behaviours);
      for (const beat of ["sonic-v-sign", "sonic-holds-v-sign"]) {
        const { start, hold } = beats[beat];
        expect(at(start).actors.get("sonic")).toMatchObject({ cycle: "v-sign" });
        expect(at(start).captions.map(({ speaker }) => speaker)).not.toContain("[STAND-IN]");
        expect(at(start + hold).actors.get("sonic")?.cycle).toBe("idle");
      }
    } finally {
      ownedActors.dispose();
    }
  });

  it("stages the Motobug and rabbit when their supplied artwork is present", () => {
    const ownedActors = actorBehaviours(sceneOneCast);
    try {
      const actorsAt = (frame: number) =>
        evaluateScene(cues, openings, frame, ownedActors.behaviours).actors;
      const trundle = cues.find(({ beat }) => beat === "badnik-trundles")!;
      const release = cues.find(({ beat }) => beat === "rabbit-tumbles")!;
      if (trundle.type === "entrance") {
        expect(actorsAt(60).get("motobug")).toMatchObject({ cycle: "trundle", facing: "right" });
        const impact = actorsAt(84);
        expect(impact.get("sonic")?.position.x).toBeCloseTo(impact.get("motobug")!.position.x);
        // At the impact Motobug is replaced by its destruction, which ends with nothing shown,
        // and it has left the stage before Pocky pops free.
        expect(impact.get("motobug")?.cycle).toBe("destruction");
        const { start, hold } = beats["motobug-destroyed"];
        // Destroyed on every frame until it leaves; never intact in between.
        for (let frame = start; frame < start + hold; frame++) {
          expect(actorsAt(frame).get("motobug")?.cycle).toBe("destruction");
        }
        expect(actorsAt(start + hold).has("motobug")).toBe(false);
        expect(actorsAt(beats["motobug-disappears"].arrive).has("motobug")).toBe(false);
        expect(beats["motobug-disappears"].arrive).toBeLessThanOrEqual(
          beats["rabbit-tumbles"].start,
        );
      } else {
        expect(trundle).toMatchObject({ type: "placeholder", kind: "pending" });
      }
      if (release.type === "escape") {
        const takeoff = actorsAt(release.start).get("rabbit")!;
        const lifted = actorsAt(release.start + 8).get("rabbit")!;
        expect(lifted.position.x).toBe(takeoff.position.x);
        expect(lifted.position.y).toBeGreaterThan(takeoff.position.y);
        // Pocky tumbles in his freed pose through the pop, then hops in the usual way.
        expect(lifted).toMatchObject({ cycle: "freed" });
        expect(lifted.rotation).toBeLessThan(0);
        expect(actorsAt(release.start + 16).get("rabbit")?.rotation).toBeUndefined();
        expect(at(release.start + 12).map(({ speaker }) => speaker)).not.toContain("[STAND-IN]");
        const session = new PerformanceSession(cues, openings, "wide", ownedActors.behaviours);
        session.seek(release.start + 2);
        session.run("toggle-play");
        session.advance(0.25);
        expect(session.state()).toEqual(
          evaluateScene(cues, openings, session.frame, ownedActors.behaviours),
        );
        expect(actorsAt(beats["rabbit-free"].start).has("rabbit")).toBe(true);
      } else {
        expect(release).toMatchObject({ type: "placeholder", kind: "pending" });
      }
    } finally {
      ownedActors.dispose();
    }
  });

  it("uses Bad Cop for the officer’s entrance and keeps the rehearsal playable without the pack", () => {
    const definition = sceneOneCast.find(({ id }) => id === "police-officer");
    expect(definition).toBe(badCop);
    const officer = new ObjectInstance(badCop, objectTraitRegistry());
    try {
      const player = officer.capability<ClipPlayer>(CLIP_PLAYER);
      expect(player?.sheet).toEqual(hasBadCopPack ? badCopSheet : undefined);
      expect(player?.clip("walk")?.frames.length).toBe(hasBadCopPack ? 12 : undefined);
      const state = evaluateScene(cues, openings, beats["officer-enters"].start);
      expect(state.actors.get("police-officer")?.cycle).toBe("walk");
    } finally {
      officer.dispose();
    }
  });

  it("walks Mario in from Stage Left to Mario Stop, or captions his missing art, on schedule", () => {
    const { start, arrive } = beats["mario-enters"];
    const scene = (frame: number) => evaluateScene(cues, openings, frame);
    const line = beats["mario-its-a-me"].start;
    expect(at(line).map(({ text }) => text)).toEqual(["It’s-a me, Mario!"]);
    if (marioSheetUrl) {
      expect(scene(start + 12).actors.get("mario")?.cycle).toBe("walk");
      const landed = scene(arrive).actors.get("mario");
      const mark = resolveMark(
        { ...greenHillDay, marks: { ...greenHillDay.marks, ...sceneOneBlocking.marks } },
        "mario-stop",
      );
      expect(landed).toMatchObject({ position: mark, facing: "right", cycle: "idle" });
      // About 5% from the left edge of the reference wide shot.
      expect(sceneOneBlocking.marks?.["mario-stop"]).toBe(5);
      expect(result.ok && result.notes?.some(({ beat }) => beat === "mario-enters")).toBe(false);
      // Played through, the entrance lands on the same pose as jumping straight to it.
      const session = new PerformanceSession(cues, openings, sceneOneBlocking.camera);
      session.seek(start - 24);
      session.run("toggle-play");
      for (let i = 0; i < 6; i++) session.advance(0.5);
      expect(session.frame).toBe(arrive);
      expect(session.state().actors.get("mario")).toEqual(landed);
    } else {
      expect(scene(arrive).actors.has("mario")).toBe(false);
      expect(at(start)).toEqual([
        expect.objectContaining({
          speaker: "[MISSING ANIMATION]",
          text: expect.stringMatching(/no artwork/),
        }),
      ]);
    }
  });

  it("stands the goal signpost just left of Sonic on Eggman's face", () => {
    const set = { ...greenHillDay, marks: { ...greenHillDay.marks, ...sceneOneBlocking.marks } };
    const signpost = evaluateScene(cues, openings, 0).actors.get("signpost");
    expect(signpost).toMatchObject({
      position: resolveMark(set, "signpost-stop"),
      cycle: "eggman",
    });
    const sonicSpot = resolveMark(set, "left-spot").x;
    expect(signpost!.position.x).toBeLessThan(sonicSpot);
    expect(signpost!.position.x).toBeGreaterThan(resolveMark(set, "mario-stop").x);
  });

  it("draws Mario in front of the signpost wherever they overlap", () => {
    const layer = (id: string) => {
      const definition = sceneOneCast.find((member) => member.id === id)!;
      const instance = new ObjectInstance(definition, objectTraitRegistry());
      try {
        return instance.capability<StageLayer>(STAGE_LAYER)?.layer ?? 0;
      } finally {
        instance.dispose();
      }
    };
    expect(layer("mario")).toBeGreaterThan(layer("signpost"));
  });

  it("keeps the signpost on the rearmost layer, behind the cast and Motobug", () => {
    const layer = (id: string) => {
      const definition = sceneOneCast.find((member) => member.id === id)!;
      const instance = new ObjectInstance(definition, objectTraitRegistry());
      try {
        return instance.capability<StageLayer>(STAGE_LAYER)?.layer ?? 0;
      } finally {
        instance.dispose();
      }
    };
    const others = sceneOneCast.filter(({ id }) => id !== "signpost").map(({ id }) => layer(id));
    expect(layer("signpost")).toBeLessThan(Math.min(...others));
  });

  it("turns Sonic and the officer toward Robotnik's voice, then the officer follows the argument", () => {
    const facing = (actor: string, frame: number) =>
      evaluateScene(cues, openings, frame).actors.get(actor);
    // The officer turns as Robotnik's offstage voice speaks; Sonic turns after it.
    const turns = {
      "police-officer": beats["officer-turns-to-voice"].at,
      sonic: beats["all-turn"].at,
    };
    expect(turns["police-officer"]).toBe(beats["robotnik-calls"].start);
    expect(facing("police-officer", turns["police-officer"] - 1)?.facing).toBe("left");
    for (const [actor, voice] of Object.entries(turns)) {
      const before = facing(actor, voice - 1)!;
      const after = facing(actor, voice)!;
      expect(after.facing).toBe("right");
      // They turn where they stand, in the same clip.
      expect(after.position).toEqual(before.position);
      expect(after.cycle).toBe(before.cycle);
    }
    expect(facing("police-officer", beats["officer-turns-to-sonic"].at)?.facing).toBe("left");
    expect(facing("police-officer", beats["officer-turns-to-robotnik"].at)?.facing).toBe("right");
  });

  it("faces the officer toward whoever speaks, and toward Sonic as he addresses him", () => {
    const officerFacing = (frame: number) =>
      evaluateScene(cues, openings, frame).actors.get("police-officer")?.facing;
    // Who each line is spoken toward: the speaker's side for others' lines, the addressee for his.
    const expected: Record<string, "left" | "right"> = {
      "officer-ask": "left",
      "sonic-say-what": "left",
      "sonic-protest": "left",
      "officer-sign": "left",
      "sonic-peace": "left",
      "robotnik-calls": "right",
      "officer-ah": "right",
      "robotnik-thanks": "right",
      "sonic-torturers": "left",
      "robotnik-framing": "right",
      "sonic-trapped": "left",
      "robotnik-hurtful": "right",
      "sonic-burrows": "left",
      "rocky-help": "right",
      "sonic-see": "left",
      "officer-opinion": "left",
      "sonic-displaced": "left",
      "officer-promised": "left",
      "robotnik-rhetoric": "right",
      "officer-not-charging": "left",
      "sonic-what": "left",
      "robotnik-compensation": "right",
      "officer-fifty": "left",
      "robotnik-come-here": "right",
      "sonic-good-luck": "left",
      "officer-another-fifty": "left",
      "mario-its-a-me": "left",
      "officer-pipe-diving": "left",
    };
    for (const [line, side] of Object.entries(expected)) {
      const { start, hold } = beats[line];
      // By the first word, and held through the line.
      for (const frame of [start, start + Math.floor(hold / 2), start + hold - 1]) {
        expect([line, frame, officerFacing(frame)]).toEqual([line, frame, side]);
      }
    }
    // Stepping through frame by frame agrees with jumping to each frame.
    const { start, hold } = beats["officer-not-charging"];
    const session = new PerformanceSession(cues, openings, "wide");
    session.seek(start - 2);
    session.run("toggle-play");
    for (let i = 0; i < 4; i++) session.advance(1 / 24);
    expect(session.state().actors.get("police-officer")?.facing).toBe(officerFacing(session.frame));
    expect(officerFacing(start + hold - 1)).toBe("left");
  });

  it('spins the signpost to Sonic\'s V-sign before "this?" and holds it through the line', () => {
    const owned = actorBehaviours(sceneOneCast);
    try {
      const sign = (frame: number) =>
        evaluateScene(cues, openings, frame, owned.behaviours).actors.get("signpost")!;
      const line = beats["sonic-this"].start;
      const spin = beats["signpost-spins"].start;
      expect(sign(spin - 1).cycle).toBe("eggman");
      expect(sign(spin).cycle).toBe("spin");
      const clip = signpostClips.find(({ name }) => name === "spin")!;
      const sonicFace = signpostClips.find(({ name }) => name === "sonic")!.frames[0].rect;
      const shown = (frame: number) => {
        const { cycle, tick } = sign(frame);
        const source = signpostClips.find(({ name }) => name === cycle)!;
        return sampleClip(source, tick, TICKS_PER_SECOND).frame.rect;
      };
      // The V-sign is up on the line's first frame and stays for the rest of the scene.
      for (const frame of [line, line + 20, line + 400, 5000])
        expect(shown(frame)).toEqual(sonicFace);
      const eggmanFace = signpostClips.find(({ name }) => name === "eggman")!.frames[0].rect;
      expect(shown(spin)).toEqual(eggmanFace);
      expect(clip.loop).toBe(false);
      // The officer stands at 55%.
      const set = { ...greenHillDay, marks: { ...greenHillDay.marks, ...sceneOneBlocking.marks } };
      expect(
        evaluateScene(cues, openings, line, owned.behaviours).actors.get("police-officer")
          ?.position,
      ).toEqual(resolveMark(set, "officer-stop"));
    } finally {
      owned.dispose();
    }
  });

  it("captions an offscreen line as a subtitle with its speaker", () => {
    const { start } = beats["officer-calls"];
    expect(at(start)).toEqual([
      expect.objectContaining({
        speaker: "POLICE OFFICER",
        offscreen: true,
        text: "Oi stop right there!",
        placement: "subtitle",
      }),
    ]);
  });

  it("lets blocking put a visible speaker's line above them", () => {
    expect(at(beats["sonic-safe"].start)[0]).toMatchObject({
      speaker: "SONIC",
      placement: "above",
    });
  });

  it("keeps both lines when an action overlaps a speech", () => {
    const line = cues.find(({ beat }) => beat === "sonic-safe")!;
    const overlap: PlaceholderCue = {
      type: "placeholder",
      kind: "stand-in",
      source: line.source,
      beat: "overlap",
      start: beats["sonic-safe"].start,
      end: beats["sonic-safe"].start + 10,
      action: "SONIC waves.",
      description: "Raised hand stands in for a wave",
      caption: "Raised hand stands in for a wave",
    };
    const captions = evaluateScene(
      [...cues, overlap],
      openings,
      beats["sonic-safe"].start,
    ).captions;
    expect(captions.map(({ speaker }) => speaker)).toEqual(["SONIC", "[STAND-IN]"]);
  });

  it("has Robotnik smile and the officer settle together on his arrival, then return to idle", () => {
    const owned = actorBehaviours(sceneOneCast);
    const scene = (frame: number) => evaluateScene(cues, openings, frame, owned.behaviours);
    const smile = beats["robotnik-smiles"];
    const relax = beats["officer-relaxes"];
    expect(relax.start).toBe(smile.start);
    expect(smile.start).toBeGreaterThanOrEqual(beats["robotnik-enters"].arrive);
    expect(smile.start + smile.hold).toBeLessThanOrEqual(beats["officer-ah"].start);
    const during = scene(smile.start + 10);
    expect(during.actors.get("robotnik")?.cycle).toBe("smile");
    expect(during.actors.get("police-officer")?.cycle).toBe("settled");
    expect(during.captions.map(({ speaker }) => speaker)).not.toContain("[PENDING]");
    // The officer's held Idle frame doesn't read as relaxing yet, so the gap stays visible.
    expect(during.captions.map(({ text }) => text).join("\n")).toMatch(/Needs a relaxed pose/);
    const after = scene(smile.start + smile.hold);
    expect(after.actors.get("robotnik")?.cycle).toBe("idle");
    expect(after.actors.get("police-officer")?.cycle).toBe("idle");
    const session = new PerformanceSession(cues, openings, "wide", owned.behaviours);
    session.seek(smile.start - 2);
    session.run("toggle-play");
    session.advance(1);
    expect(session.state()).toEqual(scene(session.frame));
  });

  it("sinks Sonic into his Crouch on Mario's line, holds it low, and returns him to Idle on his mark", () => {
    const owned = actorBehaviours(sceneOneCast);
    const sonicAt = (frame: number) =>
      evaluateScene(cues, openings, frame, owned.behaviours).actors.get("sonic")!;
    const { start, hold } = beats["sonic-face-palms"];
    const line = beats["mario-its-a-me"];
    expect(start).toBeGreaterThan(line.start);
    expect(start).toBeLessThanOrEqual(line.start + line.hold);
    expect(start + hold).toBeLessThanOrEqual(beats["officer-pipe-diving"].start);
    const mark = sonicAt(start - 1).position;
    expect(sonicAt(start - 1).cycle).toBe("idle");
    expect(sonicAt(start)).toMatchObject({ cycle: "crouch", tick: 0, position: mark });
    expect(sonicAt(start + hold - 1)).toMatchObject({ cycle: "crouch", position: mark });
    expect(sonicAt(start + hold)).toMatchObject({ cycle: "idle", position: mark });
    expect(
      evaluateScene(cues, openings, start, owned.behaviours).captions.map(({ speaker }) => speaker),
    ).not.toContain("[PENDING]");
    const session = new PerformanceSession(cues, openings, "wide", owned.behaviours);
    session.seek(start - 4);
    session.run("toggle-play");
    for (let i = 0; i < 2; i++) session.advance(1);
    expect(session.state()).toEqual(evaluateScene(cues, openings, session.frame, owned.behaviours));
  });

  it("gives Robotnik a few readable accents on his lines, each returning to Idle", () => {
    const owned = actorBehaviours(sceneOneCast);
    const robotnik = (frame: number) =>
      evaluateScene(cues, openings, frame, owned.behaviours).actors.get("robotnik")!;
    const set = { ...greenHillDay, marks: { ...greenHillDay.marks, ...sceneOneBlocking.marks } };
    for (const [accent, line, cycle] of [
      ["robotnik-thanks-smile", "robotnik-thanks", "smile"],
      ["robotnik-hurt", "robotnik-hurtful", "shocked"],
      ["robotnik-accepts", "robotnik-compensation", "smile"],
    ] as const) {
      const { start, hold } = beats[accent];
      const spoken = beats[line];
      expect(start).toBeGreaterThanOrEqual(spoken.start);
      expect(start + hold).toBeLessThanOrEqual(spoken.start + spoken.hold);
      expect(robotnik(start).cycle).toBe(cycle);
      expect(robotnik(start + hold).cycle).toBe("idle");
    }
    // He steps in toward the officer during the rhetoric line and is back on his spot after it.
    const rhetoric = beats["robotnik-rhetoric"];
    const stepIn = beats["robotnik-steps-in"];
    const stepBack = beats["robotnik-steps-back"];
    expect(stepIn.start).toBeGreaterThan(rhetoric.start);
    expect(stepBack.arrive).toBeLessThanOrEqual(rhetoric.start + rhetoric.hold);
    expect(robotnik(stepIn.arrive)).toMatchObject({
      position: resolveMark(set, "robotnik-point"),
      facing: "left",
      cycle: "idle",
    });
    expect(resolveMark(set, "robotnik-point").x).toBeGreaterThan(
      resolveMark(set, "officer-stop").x,
    );
    // He turns to walk the short step back (a walk cycle played backwards would read as a
    // moonwalk), then faces the officer again on arrival.
    expect(robotnik(stepBack.start + 6)).toMatchObject({ cycle: "walk", facing: "right" });
    expect(robotnik(stepBack.arrive)).toMatchObject({
      position: resolveMark(set, "right-spot"),
      facing: "left",
    });
    const session = new PerformanceSession(cues, openings, "wide", owned.behaviours);
    session.seek(stepIn.start - 2);
    session.run("toggle-play");
    session.advance(1);
    expect(session.state()).toEqual(evaluateScene(cues, openings, session.frame, owned.behaviours));
  });

  it('walks Sonic over to tap the signpost, spins it on arrival, and has him back before "this?"', () => {
    const owned = actorBehaviours(sceneOneCast);
    const scene = (frame: number) => evaluateScene(cues, openings, frame, owned.behaviours);
    const set = { ...greenHillDay, marks: { ...greenHillDay.marks, ...sceneOneBlocking.marks } };
    const there = beats["sonic-steps-to-signpost"];
    const back = beats["sonic-steps-back"];
    const line = beats["sonic-this"];
    // One walk cycle (36 ticks, 15 frames) each way.
    expect(there.arrive - there.start).toBe(15);
    expect(back.arrive - back.start).toBe(15);
    expect(scene(there.start + 7).actors.get("sonic")).toMatchObject({
      cycle: "walk",
      facing: "left",
    });
    expect(scene(there.arrive).actors.get("sonic")).toMatchObject({
      position: resolveMark(set, "signpost-tap"),
      facing: "left",
    });
    expect(resolveMark(set, "signpost-tap").x).toBeGreaterThan(resolveMark(set, "signpost-stop").x);
    // The spin starts on the arrival frame and has finished turning by the line.
    expect(beats["signpost-spins"].start).toBe(there.arrive);
    expect(scene(there.arrive).actors.get("signpost")).toMatchObject({ cycle: "spin", tick: 0 });
    const spin = signpostClips.find(({ name }) => name === "spin")!;
    const atLine = scene(line.start).actors.get("signpost")!;
    expect(sampleClip(spin, atLine.tick, TICKS_PER_SECOND).index).toBe(spin.frames.length - 1);
    // Back on his mark, facing the officer, settled before he speaks.
    expect(back.arrive).toBeLessThan(line.start);
    expect(scene(line.start).actors.get("sonic")).toMatchObject({
      position: resolveMark(set, "left-spot"),
      facing: "right",
      cycle: "idle",
    });
    const session = new PerformanceSession(cues, openings, "wide", owned.behaviours);
    session.seek(there.start - 3);
    session.run("toggle-play");
    session.advance(1);
    expect(session.state()).toEqual(scene(session.frame));
  });

  it("gives Sonic a few readable accents on his lines, each returning to his usual pose", () => {
    const owned = actorBehaviours(sceneOneCast);
    const sonic = (frame: number) =>
      evaluateScene(cues, openings, frame, owned.behaviours).actors.get("sonic")!;
    for (const [accent, line, cycle] of [
      ["sonic-protests", "sonic-protest", "protest"],
      ["sonic-shouts", "sonic-torturers", "shout"],
      ["sonic-points", "sonic-burrows", "v-sign"],
      ["sonic-looks-up", "sonic-thank-god", "look-up"],
      ["sonic-glances", "sonic-what", "glance"],
    ] as const) {
      const { start, hold } = beats[accent];
      const spoken = beats[line];
      expect([accent, start >= spoken.start]).toEqual([accent, true]);
      expect([accent, start + hold <= spoken.start + spoken.hold]).toEqual([accent, true]);
      const before = sonic(start - 1);
      const during = sonic(start);
      expect(during.cycle).toBe(cycle);
      // He stays on his mark for the accent.
      expect(during.position).toEqual(before.position);
      expect(sonic(start + hold).cycle).not.toBe(cycle);
    }
    // The raised hand lands on "Look!", as Rocky reaches Robotnik.
    const look = beats["sonic-points"];
    expect(look.start + look.hold).toBeGreaterThanOrEqual(beats["rocky-crosses"].arrive);
    // The signpost and Mario beats are untouched.
    expect(beats["sonic-face-palms"]).toMatchObject({ cycle: "crouch" });
    expect(beats["sonic-holds-v-sign"]).toMatchObject({ cycle: "v-sign" });
    const session = new PerformanceSession(cues, openings, "wide", owned.behaviours);
    session.seek(beats["sonic-shouts"].start - 2);
    session.run("toggle-play");
    session.advance(0.25);
    expect(session.state()).toEqual(evaluateScene(cues, openings, session.frame, owned.behaviours));
  });

  it("walks the officer past Sonic to the baton mark beside Mario before the first swing", () => {
    const owned = actorBehaviours(sceneOneCast);
    const scene = (frame: number) => evaluateScene(cues, openings, frame, owned.behaviours);
    const set = { ...greenHillDay, marks: { ...greenHillDay.marks, ...sceneOneBlocking.marks } };
    const walk = beats["officer-walks-to-mario"];
    const swing = beats["officer-smacks-mario"];
    const baton = resolveMark(set, "baton-mark");
    // Five points to the right of Mario's 5% stop.
    expect(sceneOneBlocking.marks?.["baton-mark"]).toBe(10);
    expect(walk.arrive).toBeLessThanOrEqual(swing.start);
    expect(scene(walk.start - 1).actors.get("police-officer")?.position).toEqual(
      resolveMark(set, "officer-stop"),
    );
    // Past Sonic mid-walk, without stopping beside him.
    const sonic = scene(walk.start).actors.get("sonic")!.position.x;
    const xs = Array.from(
      { length: walk.arrive - walk.start },
      (_, i) => scene(walk.start + i).actors.get("police-officer")!.position.x,
    );
    expect(xs.some((x) => x < sonic)).toBe(true);
    for (let i = 1; i < xs.length; i++) expect(xs[i]).toBeLessThan(xs[i - 1]);
    const there = scene(walk.arrive).actors.get("police-officer")!;
    expect(there).toMatchObject({ position: baton, facing: "left", cycle: "idle" });
    expect(baton.x).toBeGreaterThan(resolveMark(set, "mario-stop").x);
    const session = new PerformanceSession(cues, openings, "wide", owned.behaviours);
    session.seek(walk.start + 10);
    session.run("toggle-play");
    session.advance(0.5);
    expect(session.state()).toEqual(scene(session.frame));
  });

  it("stages two Baton Smacks: stars from Mario's head on each, Hurt, then a held Fall Over", () => {
    const owned = actorBehaviours(sceneOneCast);
    const scene = (frame: number) => evaluateScene(cues, openings, frame, owned.behaviours);
    const bursts = cues.filter((cue): cue is BurstCue => cue.type === "burst");
    expect(bursts.map(({ beat }) => beat)).toEqual(["mario-struck", "mario-struck-again"]);
    const smack = badCopClips.find(({ name }) => name === "baton-smack")!;
    for (const [swing, burst] of [
      ["officer-smacks-mario", bursts[0]],
      ["officer-beats-mario", bursts[1]],
    ] as const) {
      const { start } = beats[swing];
      // Contact: the swing's fifth frame, the swoosh, on the burst's frame.
      const officer = scene(burst.start).actors.get("police-officer")!;
      expect(officer.cycle).toBe("baton-smack");
      expect(sampleClip(smack, officer.tick, TICKS_PER_SECOND).index).toBe(4);
      expect(burst.start).toBeGreaterThan(start);
      // The stars burst above Mario, in front of him, and clear.
      const mario = scene(burst.start).actors.get("mario")!;
      expect(burst.point.x).toBe(mario.position.x);
      expect(burst.point.y).toBeGreaterThan(mario.position.y);
      expect(scene(burst.start + 1).effects).toContainEqual(
        expect.objectContaining({ object: "impact-stars" }),
      );
      expect(
        scene(burst.start + 20).effects.filter(({ object }) => object === "impact-stars"),
      ).toEqual([]);
    }
    // Upright and reeling after the first, flat after the second, and held there.
    expect(scene(bursts[0].start + 5).actors.get("mario")?.cycle).toBe("hurt");
    expect(scene(bursts[1].start - 1).actors.get("mario")?.cycle).not.toBe("fall-over");
    const fall = marioClips.find(({ name }) => name === "fall-over")!;
    const end = scene(beats["mario-stays-down"].at + 30).actors.get("mario")!;
    expect(end.cycle).toBe("fall-over");
    expect(sampleClip(fall, end.tick, TICKS_PER_SECOND).index).toBe(fall.frames.length - 1);
    const session = new PerformanceSession(cues, openings, "wide", owned.behaviours);
    session.seek(bursts[0].start - 3);
    session.run("toggle-play");
    session.advance(1);
    expect(session.state()).toEqual(scene(session.frame));
  });

  it("plays the whole scene, pauses, restarts, and matches direct evaluation", () => {
    const session = new PerformanceSession(cues, openings, sceneOneBlocking.camera);
    expect(session.length).toBeGreaterThanOrEqual(beats["mario-stays-down"].at);
    session.run("toggle-play");
    for (let i = 0; i < 400; i++) session.advance(1 / 24);
    session.run("toggle-play");
    expect(session.playing).toBe(false);
    expect(session.state().captions).toEqual(at(400));
    session.run("restart");
    expect(session.frame).toBe(0);
  });
});
