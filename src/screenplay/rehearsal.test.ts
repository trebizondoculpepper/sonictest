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
    "cop-in": { from: "stage-left", to: "officer-stop", start: 30, arrive: 78, cycle: "walk" },
    freeze: { at: 60 },
    ...extra,
  }) as unknown as SceneBlocking["beats"];

const input = (b: SceneBlocking["beats"]) => ({
  screenplay: parseScreenplay(screenplay, "scene.md", defaultSteps(), cast),
  blocking: {
    ...inspectionBlocking,
    opening: {
      sonic: { mark: "inspection", cycle: "idle", facing: "right" as const },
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
        source: { file: "scene.md", line: 5, text: "" },
        beat: "v-sign",
        start: 24,
        end: 48,
        description: "Sonic's V-sign gesture",
      },
    ]);
  });

  it("keeps a missing animation's authored frames as a placeholder without moving later cues", () => {
    const result = compileRehearsal(
      input(
        beats({
          "cop-in": {
            from: "stage-left",
            to: "officer-stop",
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
          "cop-in": { from: "nowhere", to: "officer-stop", start: 80, arrive: 40, cycle: "walk" },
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
});
