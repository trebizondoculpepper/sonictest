import { describe, expect, it } from "vitest";
import { captionFixture, captionFixtureOpenings } from "../dev-three/fixture";
import { evaluateScene } from "../performance/evaluate";
import { PerformanceSession } from "../performance/session";
import { layoutCaptions, type Project } from "./layout";

const at = (frame: number) => evaluateScene(captionFixture, captionFixtureOpenings, frame);
/** A stand-in projector: actors on stage project to a fixed point, others don't. */
const projectFor =
  (frame: number): Project =>
  (actor) =>
    at(frame).actors.has(actor) ? { x: 100, y: 50 } : undefined;
const layout = (frame: number) => layoutCaptions(at(frame).captions, projectFor(frame));

describe("Dev Three captions", () => {
  it("shows a subtitle with a speaker label at its authored frames", () => {
    expect(at(5).captions).toEqual([]);
    const { subtitles, above } = layout(6);
    expect(subtitles.map(({ speaker, text }) => `${speaker}: ${text}`)).toEqual([
      "SONIC: Subtitles sit along the bottom of the frame.",
    ]);
    expect(above).toEqual([]);
    expect(at(66).captions).toEqual([]);
  });

  it("places an above-actor caption at the actor's projected anchor", () => {
    const { subtitles, above } = layout(90);
    expect(subtitles).toEqual([]);
    expect(above.map(({ caption, at: point }) => [caption.text, point])).toEqual([
      ["This one floats above me and follows me around.", { x: 100, y: 50 }],
    ]);
  });

  it("falls back to the subtitle area when the actor is offstage", () => {
    expect(at(200).actors.has("sonic")).toBe(false);
    const { subtitles, above } = layout(200);
    expect(above).toEqual([]);
    expect(subtitles.map(({ text }) => text)).toEqual([
      "Offstage now, so my above-actor line drops to the subtitle area.",
    ]);
  });

  it("gives the same captions whether played through or evaluated directly", () => {
    const session = new PerformanceSession(captionFixture, captionFixtureOpenings, "wide");
    session.run("toggle-play");
    for (let i = 0; i < 90; i++) session.advance(1 / 24);
    expect(session.frame).toBe(90);
    expect(session.state().captions).toEqual(at(90).captions);
  });
});
