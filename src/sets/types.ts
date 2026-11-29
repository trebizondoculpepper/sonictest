import type { TraitConfig } from "../traits/host";

/** A reusable set: its scenery planes, reference camera, walking line and named stage marks. */

/** One scenery plane: which registered builder assembles its texture, and where it sits. */
export interface PlaneConfig {
  readonly name: string;
  /** A builder registered in src/sets/build.ts. */
  readonly builder: string;
  /** World-space depth (z) of the plane. */
  readonly depth: number;
  /** World-space y of the plane's top edge. */
  readonly top: number;
  readonly x: number;
  readonly unitsPerPixel: number;
  /** Behaviour composed onto the plane, such as Falling Water, each with its own settings. */
  readonly traits: readonly TraitConfig[];
}

/** The fixed framing that stage marks are measured against. */
export interface ReferenceCamera {
  readonly aspect: number;
  /** Vertical field of view, in degrees. */
  readonly fov: number;
  readonly truck: number;
  readonly dolly: number;
  /** Must be 0: stage marks are measured against a square-on reference shot. */
  readonly orbit: number;
  /** Height the camera sits at and looks along. */
  readonly height: number;
}

export interface SetDefinition {
  readonly id: string;
  readonly label: string;
  readonly planes: readonly PlaneConfig[];
  readonly referenceCamera: ReferenceCamera;
  /** The flat line actors' feet walk on: its height and depth in world space. */
  readonly walkingLine: { readonly y: number; readonly z: number };
  /**
   * Named stage marks as horizontal percentages of the reference frame, left to right, along
   * the walking line. A mark positions an actor's foot anchor.
   */
  readonly marks: Readonly<Record<string, number>>;
}
