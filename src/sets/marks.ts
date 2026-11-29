import type { SetDefinition } from "./types";

export interface MarkPosition {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/**
 * Half the reference frame's width, in world units, at a given depth. The reference camera
 * looks straight down -z, so horizontal framing does not depend on height.
 */
export function referenceHalfWidth(set: SetDefinition, z: number) {
  const { aspect, fov, dolly, orbit } = set.referenceCamera;
  // Marks are measured against a square-on reference shot. An orbited reference camera would
  // need a ray-plane intersection per mark; reject it rather than mis-place marks.
  if (orbit !== 0) {
    throw new Error(`Set "${set.id}" has an orbited reference camera; marks need orbit 0.`);
  }
  const distance = dolly - z;
  return distance * Math.tan(((fov / 2) * Math.PI) / 180) * aspect;
}

/** World x where a horizontal frame percentage meets the walking line, in the reference shot. */
export function percentToWorldX(set: SetDefinition, percent: number) {
  const { truck } = set.referenceCamera;
  const halfWidth = referenceHalfWidth(set, set.walkingLine.z);
  return truck + (percent / 50 - 1) * halfWidth;
}

/**
 * A named mark's fixed world-space position. It depends only on set data, never on the
 * viewport or the live camera, so resizing or camera moves leave it in place.
 */
export function resolveMark(set: SetDefinition, name: string): MarkPosition {
  if (!Object.hasOwn(set.marks, name)) {
    throw new Error(`Set "${set.id}" has no mark "${name}".`);
  }
  return { x: percentToWorldX(set, set.marks[name]), y: set.walkingLine.y, z: set.walkingLine.z };
}
