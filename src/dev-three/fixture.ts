import type { OpeningPose } from "../performance/evaluate";
import type { Cue } from "../screenplay/cues";
import { greenHillDay } from "../sets/green-hill-day";
import { resolveMark } from "../sets/marks";

// A short, original caption fixture for Dev Three: one subtitle with a speaker label, one
// caption above Sonic, then Sonic walks off and a third above-actor line falls back to the
// subtitle area because he is offstage. Frames are at 24 fps.

const source = (line: number, text: string) => ({ file: "src/dev-three/fixture.ts", line, text });
const inspection = resolveMark(greenHillDay, "inspection");
const stageRight = resolveMark(greenHillDay, "stage-right");

export const captionFixture: readonly Cue[] = [
  {
    type: "dialogue",
    source: source(1, "subtitle"),
    beat: "subtitle",
    actor: "sonic",
    start: 6,
    end: 66,
    speaker: "SONIC",
    text: "Subtitles sit along the bottom of the frame.",
    offscreen: false,
    placement: "subtitle",
  },
  {
    type: "dialogue",
    source: source(2, "above"),
    beat: "above",
    actor: "sonic",
    start: 78,
    end: 150,
    speaker: "SONIC",
    text: "This one floats above me and follows me around.",
    offscreen: false,
    placement: "above",
  },
  {
    type: "exit",
    source: source(3, "exit"),
    beat: "exit",
    actor: "sonic",
    start: 110,
    arrive: 170,
    from: inspection,
    to: stageRight,
    fromMark: "inspection",
    toMark: "stage-right",
    cycle: "walk",
  },
  {
    type: "dialogue",
    source: source(4, "fallback"),
    beat: "fallback",
    actor: "sonic",
    start: 182,
    end: 250,
    speaker: "SONIC",
    text: "Offstage now, so my above-actor line drops to the subtitle area.",
    offscreen: true,
    placement: "above",
  },
];

export const captionFixtureOpenings: ReadonlyMap<string, OpeningPose> = new Map([
  ["sonic", { position: inspection, cycle: "idle", facing: "right" }],
]);
