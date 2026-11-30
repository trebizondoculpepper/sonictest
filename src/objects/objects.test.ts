import { describe, expect, it } from "vitest";
import { sampleClip, TICKS_PER_SECOND } from "../animation/clip";
import { PreviewSession } from "../preview/session";
import { fallingWaterStrip, waterCycleSteps } from "../traits/falling-water-preview";
import { devOneCatalogue, objectDefinitions, publicObjectDefinitions } from ".";
import { badCop, badCopClips } from "./bad-cop";
import { hasBadCopPack } from "../sprites/bad-cop-pack";
import { castFromDefinitions } from "./cast";
import { robotnikClips } from "./robotnik";
import { objectTraitRegistry } from "./traits";
import { ObjectInstance } from "../traits/host";

const session = () => new PreviewSession(devOneCatalogue, objectTraitRegistry());
const publicSession = () => new PreviewSession(publicObjectDefinitions, objectTraitRegistry());

describe("Dev One objects", () => {
  it("offers Sonic, Robotnik and the waterfall, each with its configured actions", () => {
    const preview = publicSession();
    const listed = publicObjectDefinitions.map((_, index) => {
      preview.selectObject(index);
      return preview.actions().map(({ label }) => label);
    });
    expect(publicObjectDefinitions.map(({ label }) => label)).toEqual([
      "Sonic",
      "Robotnik",
      "Waterfall",
    ]);
    expect(listed).toEqual([
      [
        "Idle",
        "Walk",
        "Run",
        "Spinning ball",
        "Look up",
        "Crouch",
        "Head-first dash",
        "Airborne",
        "Tumble",
        "V-sign (raised hand)",
        "Glance at camera",
        "Foot tap (impatient)",
        "Shout (held)",
        "Protest (held)",
        "Stopped",
      ],
      [
        "Idle",
        "Idle 2",
        "Stopped",
        "Walk",
        "Run",
        "Laugh",
        "Smile (held)",
        "Shocked",
        "Angry",
        "Tinkering",
        "Jump",
        "Reach (held)",
      ],
      ["Flow", "Still"],
    ]);
  });

  it("gives every action of every object playable frames", () => {
    const preview = session();
    devOneCatalogue.forEach((_, index) => {
      preview.selectObject(index);
      for (const { name } of preview.actions()) {
        preview.selectAction(name);
        expect(preview.playhead?.sample().frame).toBeDefined();
        expect(preview.sheet).toBeDefined();
      }
    });
  });

  it("keeps Robotnik's feet on the ground, except the run's airborne stride", () => {
    for (const clip of robotnikClips) {
      clip.frames.forEach((frame, index) => {
        // The run's first frame is mid-air: its head lines up with the others instead.
        if (clip.name === "run" && index === 0) return;
        const { anchor } = sampleClip(
          clip,
          clip.frames.slice(0, index).reduce((sum, f) => sum + f.ticks, 0),
          TICKS_PER_SECOND,
        );
        expect(frame.rect.y + frame.rect.height).toBe(anchor.y);
      });
    }
  });
});

describe("falling water strip", () => {
  const width = 6;
  const height = 10;
  // A synthetic crop: red holds the row, green the column.
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) data.set([y, x, 7, 255], (y * width + x) * 4);
  const settings = {
    regions: [{ left: 0, top: 0, width, height: 8 }],
    pixelsPerStep: 2,
    stepsPerSecond: 12,
  };
  const strip = fallingWaterStrip({ width, height, data }, settings);
  const frames = waterCycleSteps(settings);
  const at = (frame: number, x: number, y: number) => {
    const offset = (y * strip.width + frame * width + x) * 4;
    return Array.from(strip.data.subarray(offset, offset + 4));
  };

  it("has one frame per scroll step until the pattern repeats", () => {
    expect(frames).toBe(4);
    expect(strip.width).toBe(width * frames);
    expect(strip.height).toBe(height);
  });

  it("scrolls the alternating columns and leaves the gaps and rows below still", () => {
    expect(at(1, 0, 2)).toEqual(at(0, 0, 0));
    expect(at(1, 1, 2)).toEqual(at(0, 1, 2));
    expect(at(3, 0, 9)).toEqual(at(0, 0, 9));
  });

  it("joins the loop seam: one more step returns to the first frame", () => {
    expect(at(frames - 1, 0, 0)).toEqual(at(0, 0, 2));
  });

  it("uses the regions and speed configured on the prop", () => {
    expect(
      waterCycleSteps({ ...settings, regions: [{ left: 0, top: 0, width: 2, height: 6 }] }),
    ).toBe(3);
  });
});

describe("cast", () => {
  it("names the cast through their screenplay-names traits", () => {
    expect(castFromDefinitions([...publicObjectDefinitions, badCop])).toEqual([
      { id: "sonic", names: ["Sonic"] },
      { id: "robotnik", names: ["Robotnik", "Dr. Robotnik", "Eggman"] },
      { id: "police-officer", names: ["Police Officer", "Officer"] },
    ]);
  });
});

describe("Robotnik's expanded catalogue", () => {
  const clip = (name: string) => robotnikClips.find((c) => c.name === name)!;

  it("loops idles, movement and expressions, and holds Stopped, Shocked, the jump and the reach", () => {
    expect(robotnikClips.map(({ name, loop }) => [name, loop])).toEqual([
      ["idle", true],
      ["idle-2", true],
      ["stopped", false],
      ["walk", true],
      ["run", true],
      ["laugh", true],
      ["smile", false],
      ["shocked", false],
      ["angry", true],
      ["tinkering", true],
      ["jump", false],
      ["reach", false],
    ]);
  });

  it("keeps the run's heads level across frames", () => {
    expect(new Set(clip("run").frames.map(({ rect }) => rect.y)).size).toBe(1);
  });

  it("loops both idles over two frames and holds Stopped on one", () => {
    const preview = session();
    preview.selectObject(devOneCatalogue.findIndex(({ id }) => id === "robotnik"));
    const steps = (action: string) => {
      preview.selectAction(action);
      return [0, 1, 2].map(() => {
        const { index } = preview.playhead!.sample();
        preview.run("next-frame");
        return index;
      });
    };
    expect(steps("idle")).toEqual([0, 1, 0]);
    expect(steps("idle-2")).toEqual([0, 1, 0]);
    expect(steps("stopped")).toEqual([0, 0, 0]);
  });

  it("holds the last jump frame after one pass", () => {
    const jump = clip("jump");
    const end = sampleClip(jump, 600, TICKS_PER_SECOND);
    expect(end.index).toBe(jump.frames.length - 1);
    expect(end.finished).toBe(true);
  });
});

describe("Bad Cop (supplied pack)", () => {
  it("uses the same officer definition for the cast regardless of supplied artwork", () => {
    expect(objectDefinitions.filter(({ id }) => id === "police-officer")).toEqual([badCop]);
    expect(publicObjectDefinitions.includes(badCop)).toBe(false);
  });

  it.skipIf(!hasBadCopPack)(
    "offers idle, the full 12-frame walk loop, a one-shot Baton Smack, run and a held settled pose",
    () => {
      expect(badCopClips.find(({ name }) => name === "settled")?.frames[0].rect).toEqual(
        badCopClips[0].frames[0].rect,
      );
      // The held waiting pose reuses Walk's third frame.
      const walk = badCopClips.find(({ name }) => name === "walk")!;
      expect(badCopClips.find(({ name }) => name === "waiting")?.frames[0].rect).toEqual(
        walk.frames[2].rect,
      );
      expect(badCopClips.map(({ name, frames, loop }) => [name, frames.length, loop])).toEqual([
        ["idle", 7, true],
        ["walk", 12, true],
        ["baton-smack", 12, false],
        ["run", 8, true],
        ["settled", 1, false],
        ["waiting", 1, false],
      ]);
    },
  );

  it.skipIf(!hasBadCopPack)("gives every frame its own slot on the strip", () => {
    // The held settled pose reuses Idle's first slot rather than adding one.
    const xs = badCopClips
      .filter(({ name }) => !["settled", "waiting"].includes(name))
      .flatMap(({ frames }) => frames.map(({ rect }) => rect.x / 128));
    expect(new Set(xs).size).toBe(xs.length);
    expect(Math.min(...xs)).toBe(0);
    expect(Math.max(...xs)).toBe(xs.length - 1);
  });
});

describe("Badniks (supplied sheet)", async () => {
  const { badniksSheetUrl } = await import("../sprites/badniks-sheet");
  const { motobug, buzzBomber, caterkiller, motobugClips, buzzBomberClips, caterkillerClips } =
    await import("./badniks");
  const { sampleClip, TICKS_PER_SECOND } = await import("../animation/clip");

  it("lists Motobug, Buzz Bomber and Caterkiller only when the sheet is present", () => {
    for (const badnik of [motobug, buzzBomber, caterkiller]) {
      expect(objectDefinitions.includes(badnik)).toBe(Boolean(badniksSheetUrl));
      expect(devOneCatalogue.includes(badnik)).toBe(Boolean(badniksSheetUrl));
    }
    expect(publicObjectDefinitions.includes(motobug)).toBe(false);
  });

  it("gives each a movement loop and a held pose", () => {
    expect(motobugClips.map(({ name, loop, frames }) => [name, loop, frames.length])).toEqual([
      ["trundle", true, 4],
      ["hold", false, 1],
    ]);
    expect(buzzBomberClips.map(({ name, loop, frames }) => [name, loop, frames.length])).toEqual([
      ["fly", true, 4],
      ["aim", false, 1],
    ]);
    expect(caterkillerClips.map(({ name, loop, frames }) => [name, loop, frames.length])).toEqual([
      ["compact", false, 1],
      ["crawl", true, 2],
    ]);
  });

  it("anchors every frame on the bottom of its drawing", () => {
    for (const clip of [...motobugClips, ...buzzBomberClips, ...caterkillerClips]) {
      clip.frames.forEach((frame, index) => {
        const tick = clip.frames.slice(0, index).reduce((sum, f) => sum + f.ticks, 0);
        const { anchor } = sampleClip(clip, tick, TICKS_PER_SECOND);
        expect(anchor.y).toBe(frame.ground);
        expect(frame.ground! - frame.rect.y).toBeLessThanOrEqual(frame.rect.height);
      });
    }
  });
});

describe("Animal Friends (supplied sheet)", async () => {
  const { animalsSheetUrl } = await import("../sprites/animals-sheet");
  const animals = await import("./animals");

  it("lists the rabbit, squirrel and mouse stand-in only when the sheet is present", () => {
    for (const animal of [
      animals.rabbit,
      animals.squirrel,
      animals.mouseStandIn,
      animals.bird,
      animals.chicken,
      animals.penguin,
      animals.seal,
    ]) {
      expect(objectDefinitions.includes(animal)).toBe(Boolean(animalsSheetUrl));
      expect(publicObjectDefinitions.includes(animal)).toBe(false);
    }
  });

  it("gives each a held freed pose and a two-frame movement loop", () => {
    for (const clips of [
      animals.rabbitClips,
      animals.squirrelClips,
      animals.mouseStandInClips,
      animals.birdClips,
      animals.chickenClips,
      animals.penguinClips,
      animals.sealClips,
    ]) {
      expect(clips.map(({ loop, frames }) => [loop, frames.length])).toEqual([
        [false, 1],
        [true, 2],
      ]);
    }
  });

  it("lists Picky under his own name", () => {
    expect(animals.mouseStandIn.label).toBe("Picky the Pig");
  });
});

describe("Paper Mario (supplied sheet)", async () => {
  const { marioSheetUrl } = await import("../sprites/mario-sheet");
  const { mario, marioClips } = await import("./mario");
  const { sceneOneCast } = await import("../scenes/scene-one.cast");

  it("is the screenplay's mario, listed only when the sheet is present", () => {
    expect(mario.id).toBe("mario");
    expect(objectDefinitions.includes(mario)).toBe(Boolean(marioSheetUrl));
    const cast = sceneOneCast.find(({ id }) => id === "mario")!;
    expect(cast === mario).toBe(Boolean(marioSheetUrl));
  });

  it("offers a held standing pose and a looping three-frame walk through its clips", () => {
    const actions = new ObjectInstance(mario, objectTraitRegistry()).actions();
    expect(actions.map(({ name }) => name)).toEqual(["idle", "walk", "hurt", "fall-over"]);
    const [idle, walk] = marioClips;
    expect([idle.loop, idle.frames.length]).toEqual([false, 1]);
    expect([walk.loop, walk.frames.length]).toEqual([true, 3]);
  });

  it("is in Dev One's gallery only with the sheet, with Standing and Walk to play and step", () => {
    expect(devOneCatalogue.includes(mario)).toBe(Boolean(marioSheetUrl));
    if (!marioSheetUrl) return;
    const preview = session();
    preview.selectObject(devOneCatalogue.indexOf(mario));
    expect(preview.actions().map(({ label }) => label)).toEqual([
      "Standing (held)",
      "Walk",
      "Hurt",
      "Fall Over",
    ]);
    preview.selectAction("walk");
    const frames = [0, 1, 2, 3].map(() => {
      const { index } = preview.playhead!.sample();
      preview.run("next-frame");
      return index;
    });
    expect(frames).toEqual([0, 1, 2, 0]);
  });

  it("recoils once with Hurt and holds the stunned pose, independently of Fall Over", () => {
    const hurt = marioClips.find(({ name }) => name === "hurt")!;
    expect(hurt.loop).toBe(false);
    const ticks = hurt.frames.reduce((sum, { ticks }) => sum + ticks, 0);
    expect(sampleClip(hurt, 0, TICKS_PER_SECOND).index).toBe(0);
    expect(sampleClip(hurt, ticks * 5, TICKS_PER_SECOND).index).toBe(1);
    for (const frame of hurt.frames) expect(frame.ground).toBe(211);
    const preview = session();
    preview.selectObject(devOneCatalogue.indexOf(mario));
    preview.selectAction("hurt");
    preview.run("next-frame");
    expect(preview.playhead!.sample().index).toBe(1);
    preview.run("next-frame");
    expect(preview.playhead!.sample().index).toBe(1);
  });

  it("falls over once and holds the fallen frame on the floor until another cue", () => {
    const fall = marioClips.find(({ name }) => name === "fall-over")!;
    expect(fall.loop).toBe(false);
    const last = fall.frames.length - 1;
    const ticks = fall.frames.reduce((sum, { ticks }) => sum + ticks, 0);
    for (const tick of [ticks, ticks * 10]) {
      const { index, anchor } = sampleClip(fall, tick, TICKS_PER_SECOND);
      expect(index).toBe(last);
      expect(anchor.y).toBe(fall.frames[last].ground);
    }
  });

  it("keeps the standing and walk frames the same size on the same ground, so the walk doesn't slide", () => {
    for (const clip of marioClips.filter(({ name }) => name === "idle" || name === "walk")) {
      expect(clip.baseline).toBe(74);
      for (const { rect } of clip.frames)
        expect([rect.y, rect.width, rect.height]).toEqual([20, 32, 56]);
    }
  });
});

describe("Ring (supplied sheet)", async () => {
  const { commonObjectsUrl } = await import("../sprites/assets");
  const { ring, ringClips } = await import("./ring");

  it("is in Dev One only with the sheet, with Spin and Despawn", () => {
    expect(devOneCatalogue.includes(ring)).toBe(Boolean(commonObjectsUrl));
    const actions = new ObjectInstance(ring, objectTraitRegistry()).actions();
    expect(actions.map(({ label }) => label)).toEqual(["Spin", "Despawn"]);
  });

  it("spins in a loop about a steady centre", () => {
    const spin = ringClips[0];
    expect(spin.loop).toBe(true);
    const ticks = spin.frames.reduce((sum, { ticks }) => sum + ticks, 0);
    expect(sampleClip(spin, ticks, TICKS_PER_SECOND).index).toBe(0);
    const centres = spin.frames.map(({ rect }) => [
      rect.x + rect.width / 2,
      rect.y + rect.height / 2,
    ]);
    // Each frame is anchored at its own horizontal centre on one baseline, so only y matters.
    expect(new Set(centres.map(([, y]) => y)).size).toBe(1);
  });

  it("ends Despawn hidden and holds it there; replaying starts from the first sparkle", () => {
    const despawn = ringClips[1];
    expect(despawn.loop).toBe(false);
    const last = despawn.frames.length - 1;
    const ticks = despawn.frames.reduce((sum, { ticks }) => sum + ticks, 0);
    expect(sampleClip(despawn, ticks * 5, TICKS_PER_SECOND).index).toBe(last);
    expect(despawn.frames[last].rect).toMatchObject({ width: 1, height: 1 });
    if (!commonObjectsUrl) return;
    const preview = session();
    preview.selectObject(devOneCatalogue.indexOf(ring));
    preview.selectAction("despawn");
    preview.advance(10);
    expect(preview.playhead!.sample().index).toBe(last);
    preview.selectAction("despawn");
    expect(preview.playhead!.sample().index).toBe(0);
  });
});

describe("Goal signpost", async () => {
  const { commonObjectsUrl } = await import("../sprites/assets");
  const { signpost, signpostClips } = await import("./signpost");
  const clip = (name: string) => signpostClips.find((candidate) => candidate.name === name)!;

  it("is in Dev One with the sheet, with both faces and the spin", () => {
    expect(devOneCatalogue.includes(signpost)).toBe(Boolean(commonObjectsUrl));
    const actions = new ObjectInstance(signpost, objectTraitRegistry()).actions();
    expect(actions.map(({ name }) => name)).toEqual(["eggman", "sonic", "spin"]);
  });

  it("starts the spin on Eggman and holds Sonic's V-sign at the end", () => {
    const spin = clip("spin");
    expect(spin.loop).toBe(false);
    expect(spin.frames[0].rect).toEqual(clip("eggman").frames[0].rect);
    const ticks = spin.frames.reduce((sum, { ticks }) => sum + ticks, 0);
    const end = sampleClip(spin, ticks * 3, TICKS_PER_SECOND);
    expect(end.frame.rect).toEqual(clip("sonic").frames[0].rect);
  });

  it("keeps the post anchored: every frame's foot sits on its ground at the post's centre", () => {
    // The post is centred in every cell (measured at x 268, 316, 344 and 372).
    const postCentres = new Set([268, 316, 344, 372]);
    for (const { frames } of signpostClips) {
      for (const { rect, ground } of frames) {
        expect(postCentres.has(rect.x + rect.width / 2)).toBe(true);
        expect(ground).toBe(rect.y + rect.height - 1);
      }
    }
  });
});

describe("Motobug destruction", async () => {
  const { motobug } = await import("./badniks");
  const { destructionClip } = await import("./destruction");

  it("offers Destruction in Dev One beside Motobug's own clips, playing from the other sheet", () => {
    const preview = session();
    preview.selectObject(devOneCatalogue.indexOf(motobug));
    expect(preview.actions().map(({ name }) => name)).toEqual(["trundle", "hold", "destruction"]);
    preview.selectAction("destruction");
    expect(preview.sheet?.asset).toBe("common-objects");
    expect(preview.playhead!.sample().index).toBe(0);
    preview.selectAction("trundle");
    expect(preview.sheet?.asset).toBe("badniks");
  });

  it("plays once, keeps the blast centred on the robot, and ends hidden", () => {
    expect(destructionClip.loop).toBe(false);
    const centres = destructionClip.frames
      .slice(0, -1)
      .map(({ rect, ground }) => ground! - (rect.y + rect.height / 2));
    expect(new Set(centres)).toEqual(new Set([16]));
    const ticks = destructionClip.frames.reduce((sum, { ticks }) => sum + ticks, 0);
    const end = sampleClip(destructionClip, ticks * 4, TICKS_PER_SECOND);
    expect(end.frame.rect).toMatchObject({ width: 1, height: 1 });
  });
});

describe("Dev One audition catalogue", async () => {
  const { auditionCatalogue, devOneCatalogue } = await import(".");
  const { sonic } = await import("./sonic");
  const officers = (list: readonly { id: string }[]) =>
    list.filter(({ id }) => id === "police-officer");

  it("lists one officer, Bad Cop, when the supplied pack is present", () => {
    const withPack = auditionCatalogue([
      { definition: sonic, available: true },
      { definition: badCop, available: true },
    ]);
    expect(officers(withPack)).toEqual([badCop]);
    expect(badCop.label).toBe("Police officer (Bad Cop)");
  });

  it("omits the officer without the pack and keeps the rest selectable", () => {
    const withoutPack = auditionCatalogue([
      { definition: sonic, available: true },
      { definition: badCop, available: false },
    ]);
    expect(officers(withoutPack)).toEqual([]);
    expect(withoutPack).toEqual([sonic]);
  });

  it("matches this checkout's assets", () => {
    expect(officers(devOneCatalogue)).toEqual(hasBadCopPack ? [badCop] : []);
  });
});
