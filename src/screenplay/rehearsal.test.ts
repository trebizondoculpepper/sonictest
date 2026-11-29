import { describe, expect, it } from "vitest";
import type { SceneBlocking } from "../blocking/types";
import { objectDefinitions } from "../objects";
import { actorCapabilities } from "../objects/actors";
import { castFromDefinitions } from "../objects/cast";
import { evaluateScene } from "../performance/evaluate";
import { inspectionBlocking } from "../scenes/inspection.blocking";
import { greenHillDay } from "../sets/green-hill-day";
import { compileScene, formatDiagnostic } from "./compile";
import { parseScreenplay } from "./parse";
import { compileRehearsal } from "./rehearsal";
import { Cast, defaultSteps } from "./steps";

const cast = new Cast(castFromDefinitions(objectDefinitions));
const actors = actorCapabilities(objectDefinitions);

const screenplay = [
  "**SONIC** {#line}",
  "",
  "Gotta go fast!",
  "",
  "[SONIC throws a V-sign.] {#v-sign}",
  "[POLICE OFFICER enters.] {#cop-in}",
  "[SONIC freezes.] {#freeze}",
].join("\n");

const beats = (extra: Partial<Record<string, unknown>> = {}) =>
  ({
    line: { start: 0, hold: 24 },
    "v-sign": { pending: "Sonic's V-sign gesture", start: 24, end: 48 },
    "cop-in": { from: "stage-left", to: "centre", start: 30, arrive: 78, cycle: "walk" },
    freeze: { at: 60 },
    ...extra,
  }) as unknown as SceneBlocking["beats"];

const input = (b: SceneBlocking["beats"]) => ({
  screenplay: parseScreenplay(screenplay, "scene.md", defaultSteps(), cast),
  blocking: {
    ...inspectionBlocking,
    opening: {
      sonic: { mark: "centre", cycle: "idle", facing: "right" as const },
      "police-officer": "offstage" as const,
    },
    beats: b,
  },
  blockingFile: "scene.blocking.ts",
  set: greenHillDay,
  actors,
});

describe("rehearsal compile", () => {
  it("turns an unmatched, pending direction into a timed placeholder and compiles the rest", () => {
    const result = compileRehearsal(input(beats()));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.cues.map(({ type, beat }) => `${type}:${beat}`)).toEqual([
      "dialogue:line",
      "placeholder:v-sign",
      "entrance:cop-in",
      "freeze:freeze",
    ]);
    expect(result.notes).toEqual([
      {
        type: "placeholder",
        kind: "pending",
        source: { file: "scene.md", line: 5, text: "[SONIC throws a V-sign.] {#v-sign}" },
        beat: "v-sign",
        start: 24,
        end: 48,
        // The caption says what the screenplay says happens; the reason is kept apart.
        action: "SONIC throws a V-sign.",
        description: "Sonic's V-sign gesture",
        caption: "SONIC throws a V-sign.",
      },
    ]);
  });

  describe("an actor with no artwork in this checkout", () => {
    // The officer as if his supplied pack were absent: a cast member with no cycles at all.
    const withoutArt = (b: SceneBlocking["beats"]) => ({
      ...input(b),
      actors: new Map([
        ...actors,
        ["police-officer", { ...actors.get("police-officer")!, cycles: new Set<string>() }],
      ]),
    });

    it("shows the cue only as a placeholder over its frames", () => {
      const result = compileRehearsal(withoutArt(beats()));
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.cues.some(({ type }) => type === "entrance")).toBe(false);
      expect(result.notes?.find(({ beat }) => beat === "cop-in")).toMatchObject({
        kind: "missing-animation",
        start: 30,
        end: 78,
      });
    });

    it("still reports bad marks and timing", () => {
      const result = compileRehearsal(
        withoutArt(
          beats({
            "cop-in": { from: "nowhere", to: "centre", start: 80, arrive: 40, cycle: "walk" },
          }),
        ),
      );
      expect(result.ok).toBe(false);
      const messages = result.ok ? [] : result.diagnostics.map(formatDiagnostic).join("\n");
      expect(messages).toMatch(/nowhere/);
    });
  });

  it("keeps a missing animation's authored frames as a placeholder without moving later cues", () => {
    const result = compileRehearsal(
      input(
        beats({
          "cop-in": {
            from: "stage-left",
            to: "centre",
            start: 30,
            arrive: 78,
            cycle: "salute",
          },
        }),
      ),
    );
    if (!result.ok) throw new Error("expected a rehearsal compile");
    const gap = result.notes!.find(({ beat }) => beat === "cop-in")!;
    expect(gap).toMatchObject({
      kind: "missing-animation",
      actor: "police-officer",
      start: 30,
      end: 78,
      source: { line: 6 },
    });
    expect(result.cues.find(({ beat }) => beat === "freeze")).toMatchObject({ at: 60 });
    // The evaluator plays dialogue and the freeze around the placeholder.
    const openings = new Map([
      ["sonic", { position: undefined, cycle: "idle", facing: "right" as const }],
    ]);
    expect(evaluateScene(result.cues, openings, 10).captions).toHaveLength(1);
  });

  it("plays a configured stand-in and reports it", () => {
    const result = compileRehearsal(
      input(
        beats({ freeze: { at: 60, standIn: "Held idle pose stands in for a freeze animation" } }),
      ),
    );
    if (!result.ok) throw new Error("expected a rehearsal compile");
    expect(result.cues.some(({ type, beat }) => type === "freeze" && beat === "freeze")).toBe(true);
    expect(result.notes!.find(({ kind }) => kind === "stand-in")).toMatchObject({
      beat: "freeze",
      actor: "sonic",
      start: 60,
      end: 61,
    });
  });

  it("still rejects unresolved marks, unknown actors and contradictory timing", () => {
    const bad = compileRehearsal(
      input(
        beats({
          "cop-in": { from: "nowhere", to: "centre", start: 80, arrive: 40, cycle: "walk" },
        }),
      ),
    );
    expect(bad.ok).toBe(false);
    const messages = bad.ok ? [] : bad.diagnostics.map(formatDiagnostic);
    expect(messages.some((m) => m.includes('unknown mark "nowhere"'))).toBe(true);
  });

  it("leaves the strict compiler rejecting pending beats", () => {
    const strict = compileScene(input(beats()));
    expect(strict.ok).toBe(false);
  });

  it("still validates the rest of a cue whose animation is missing", () => {
    const bad = compileRehearsal(
      input(
        beats({
          "cop-in": { from: "nowhere", to: "centre", start: 80, arrive: 40, cycle: "salute" },
        }),
      ),
    );
    expect(bad.ok).toBe(false);
    const messages = bad.ok ? [] : bad.diagnostics.map(formatDiagnostic);
    expect(messages.some((m) => m.includes('unknown mark "nowhere"'))).toBe(true);
  });

  it("rejects a pending beat with an invalid frame range", () => {
    const bad = compileRehearsal(
      input(beats({ "v-sign": { pending: "V-sign", start: 48, end: 24 } })),
    );
    expect(bad.ok).toBe(false);
    expect(bad.ok ? [] : bad.diagnostics.map(({ message }) => message)).toContain(
      'Pending beat "v-sign" needs whole frames with end after start.',
    );
  });

  it("keeps unknown actors as errors even when the beat is marked pending", () => {
    const text = "[KNUCKLES enters.] {#k}";
    const result = compileRehearsal({
      ...input(beats()),
      screenplay: parseScreenplay(text, "scene.md", defaultSteps(), cast),
      blocking: {
        ...inspectionBlocking,
        opening: {},
        beats: {
          k: { pending: "Knuckles", start: 0, end: 10 },
        } as unknown as SceneBlocking["beats"],
      },
    });
    expect(result.ok).toBe(false);
  });

  it("counts placeholder frames in the scene length", async () => {
    const { sceneLength } = await import("../performance/evaluate");
    const result = compileRehearsal(
      input(beats({ freeze: { pending: "Freeze pose", start: 60, end: 120 } })),
    );
    expect(result.ok && sceneLength(result.cues)).toBe(120);
  });
});
