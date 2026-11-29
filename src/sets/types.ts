import type { TraitConfig } from "../traits/host";

/** A reusable set: its scenery planes, reference camera, walking line and named stage marks. */

/**
 * One scenery plane: a registered builder assembles its texture, and its traits give it
 * behaviour. Sprite Plane shows it in the scene; Falling Water animates parts of it.
 */
export interface PlaneConfig {
  readonly name: string;
  /** A texture builder registered in src/sets/build.ts. */
  readonly builder: string;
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
