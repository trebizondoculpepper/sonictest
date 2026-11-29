import { describe, expect, it } from "vitest";
import { resolveMark } from "../sets/marks";
import { greenHillDay } from "../sets/green-hill-day";
import { inspectionBlocking } from "../scenes/inspection.blocking";
import { evaluateScene } from "./evaluate";
import { compileInspection } from "./inspection";
import { PerformanceSession } from "./session";

const { result, openings } = compileInspection();
if (!result.ok) throw new Error("The inspection fixture must compile.");
const cues = result.cues;
const at = (frame: number) => evaluateScene(cues, openings, frame);
const beats = inspectionBlocking.beats as unknown as Record<string, Record<string, number>>;
const officerStop = resolveMark(
  { ...greenHillDay, marks: { ...greenHillDay.marks, ...inspectionBlocking.marks } },
  "officer-stop",
);

describe("the officer's entrance", () => {
  it("keeps the officer offstage during the opening line, with an (O.S.) caption", () => {
    const frame = beats["officer-calls"].start;
    const state = at(frame);
    expect(state.actors.has("police-officer")).toBe(false);
    expect(state.captions).toEqual([
      {
        speaker: "POLICE OFFICER",
        offscreen: true,
        text: "Oi stop right there!",
        actor: "police-officer",
        placement: "subtitle",
      },
    ]);
  });

  it("starts with Sonic standing at Inspection", () => {
    expect(at(0).actors.get("sonic")?.position).toEqual(resolveMark(greenHillDay, "inspection"));
    expect(at(0).actors.get("sonic")?.cycle).toBe("idle");
  });

  it("freezes Sonic's pose from the freeze frame", () => {
    const freeze = beats["sonic-freezes"].at;
    expect(at(freeze + 40).actors.get("sonic")).toEqual(at(freeze).actors.get("sonic"));
  });

  it("brings the officer to Officer Stop on the authored arrival frame, then rests", () => {
    const { arrive } = beats["officer-enters"];
    const officer = at(arrive).actors.get("police-officer");
    expect(officer?.position).toEqual(officerStop);
    expect(officer?.facing).toBe("right");
    expect(officer?.cycle).toBe("idle");
    expect(at(arrive - 1).actors.get("police-officer")?.cycle).toBe("walk");
  });

  it("gives the same arrival frame by playing through as by jumping straight to it", () => {
    const { arrive } = beats["officer-enters"];
    const session = new PerformanceSession(cues, openings, "wide");
    session.run("toggle-play");
    for (let i = 0; i < arrive * 3; i++) session.advance(1 / 72);
    expect(session.frame).toBe(arrive);
    const played = session.state();
    expect(played).toEqual(at(arrive));
  });

  it("shows the next dialogue cue at its authored frame and ends after it holds", () => {
    const { start, hold } = beats["officer-first-line"];
    expect(at(start).captions.map(({ text }) => text)).toEqual([
      "I'm going to have to ask you not to say that.",
    ]);
    expect(at(start + hold).captions).toEqual([]);
    expect(new PerformanceSession(cues, openings, "wide").length).toBe(start + hold);
  });
});

describe("performance session", () => {
  it("steps, pauses, restarts and stops on the last frame", () => {
    const session = new PerformanceSession(cues, openings, "wide");
    session.run("next-frame");
    expect(session.frame).toBe(1);
    expect(session.playing).toBe(false);
    session.run("toggle-play");
    session.advance(100);
    expect(session.frame).toBe(session.length);
    expect(session.playing).toBe(false);
    session.run("restart");
    expect(session.frame).toBe(0);
  });
});

describe("camera rig", () => {
  it("frames the shot with the rig the blocking selects", async () => {
    const { mountRig } = await import("../cameras/rigs");
    const mounted = mountRig(inspectionBlocking.camera);
    expect(mounted?.controller(0)).toEqual({ truck: 0, dolly: 18, orbit: 0 });
    expect(mountRig("crane")).toBeUndefined();
  });
});
