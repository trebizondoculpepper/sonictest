import { describe, expect, it } from "vitest";
import type { MoveCue } from "./cues";
import { positionAt } from "./evaluate";

const source = { file: "t", line: 1, text: "" };
const at = (x: number) => ({ x, y: 0, z: 0 });
const move = (
  type: "entrance" | "exit",
  start: number,
  arrive: number,
  from: number,
  to: number,
): MoveCue => ({
  type,
  source,
  beat: `${type}${start}`,
  actor: "a",
  start,
  arrive,
  from: at(from),
  to: at(to),
  fromMark: undefined,
  toMark: "m",
  cycle: "walk",
});

describe("positionAt", () => {
  const walkIn = move("entrance", 0, 10, 0, 10);

  it("moves at constant speed and holds on arrival", () => {
    expect(positionAt([walkIn], "a", 5, undefined)?.x).toBe(5);
    expect(positionAt([walkIn], "a", 50, undefined)?.x).toBe(10);
  });

  it("is the same whether reached by playing or jumping", () => {
    let played;
    for (let frame = 0; frame <= 7; frame++) played = positionAt([walkIn], "a", frame, undefined);
    expect(positionAt([walkIn], "a", 7, undefined)).toEqual(played);
  });

  it("freezes mid-move and stays frozen", () => {
    const hold = { type: "freeze" as const, source, beat: "f", actor: "a", at: 4 };
    expect(positionAt([walkIn, hold], "a", 9, undefined)?.x).toBe(4);
  });

  it("leaves the actor offstage once an exit arrives", () => {
    const out = move("exit", 20, 30, 10, 40);
    expect(positionAt([walkIn, out], "a", 25, undefined)?.x).toBe(25);
    expect(positionAt([walkIn, out], "a", 30, undefined)).toBeUndefined();
  });

  it("ignores other actors' cues", () => {
    expect(positionAt([walkIn], "b", 5, at(3))).toEqual(at(3));
  });
});
