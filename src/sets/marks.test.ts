import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { PATH_HEIGHT } from "../actor";
import { greenHillDay } from "./green-hill-day";
import { percentToWorldX, referenceHalfWidth, resolveMark } from "./marks";

/** Project a world point through the reference camera; returns normalised device x. */
function projectX(point: Vector3) {
  const { aspect, fov, truck, dolly, height } = greenHillDay.referenceCamera;
  const camera = new PerspectiveCamera(fov, aspect, 0.1, 120);
  camera.position.set(truck, height, dolly);
  camera.lookAt(truck, height, 0);
  camera.updateMatrixWorld();
  return point.clone().project(camera).x;
}

const onLine = (x: number) =>
  new Vector3(x, greenHillDay.walkingLine.y, greenHillDay.walkingLine.z);

describe("reference-frame stage marks", () => {
  it("maps 0% and 100% to the left and right frame edges", () => {
    expect(projectX(onLine(percentToWorldX(greenHillDay, 0)))).toBeCloseTo(-1, 6);
    expect(projectX(onLine(percentToWorldX(greenHillDay, 100)))).toBeCloseTo(1, 6);
  });

  it("resolves the shared marks: offstage at each side and three spots around the middle", () => {
    expect(projectX(onLine(resolveMark(greenHillDay, "stage-left").x))).toBeCloseTo(-1.2, 6);
    expect(projectX(onLine(resolveMark(greenHillDay, "stage-right").x))).toBeCloseTo(1.2, 6);
    expect(resolveMark(greenHillDay, "centre")).toEqual({ x: 0, y: -2, z: 0.08 });
    expect(projectX(onLine(resolveMark(greenHillDay, "left-spot").x))).toBeCloseTo(-0.3, 6);
    expect(projectX(onLine(resolveMark(greenHillDay, "right-spot").x))).toBeCloseTo(0.3, 6);
  });

  it("puts marks on the walking line the actors use", () => {
    expect(greenHillDay.walkingLine.y).toBe(PATH_HEIGHT);
  });

  it("leaves a 2-unit-wide actor fully out of shot at both exit marks", () => {
    // The widest current frame (Sonic's walk, 39 px at 2.45 / 48 units per pixel) is 2 units.
    const half = 1;
    const left = resolveMark(greenHillDay, "stage-left").x;
    const right = resolveMark(greenHillDay, "stage-right").x;
    expect(projectX(onLine(left + half))).toBeLessThan(-1);
    expect(projectX(onLine(right - half))).toBeGreaterThan(1);
  });

  it("depends only on set data, not on any viewport", () => {
    const before = resolveMark(greenHillDay, "stage-left");
    expect(referenceHalfWidth(greenHillDay, greenHillDay.walkingLine.z)).toBeGreaterThan(0);
    expect(resolveMark(greenHillDay, "stage-left")).toEqual(before);
  });

  it("reports an unknown mark by name", () => {
    expect(() => resolveMark(greenHillDay, "officer-stop")).toThrow(/no mark "officer-stop"/);
  });

  it("rejects an orbited reference camera instead of mis-placing marks", () => {
    const orbited = {
      ...greenHillDay,
      referenceCamera: { ...greenHillDay.referenceCamera, orbit: 30 },
    };
    expect(() => resolveMark(orbited, "centre")).toThrow(/orbit 0/);
  });
});
