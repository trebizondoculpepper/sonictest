import type { TraitDefinition } from "./host";

/** A rectangle of a plane's texture that holds falling water. */
export interface WaterRegion {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export interface FallingWaterSettings {
  readonly regions: readonly WaterRegion[];
  /** How far the water moves per step, in texture pixels. */
  readonly pixelsPerStep: number;
  readonly stepsPerSecond: number;
}

/** What a plane host gives its traits: the 2D canvas its texture is drawn from. */
export interface PlaneContext {
  readonly canvas: CanvasRenderingContext2D;
}

/** Redraw for a time on the scene clock; returns true when the texture changed. */
export type SceneUpdate = (seconds: number) => boolean;
export const SCENE_UPDATE = "scene-update";

/** The step shown at a time. It depends only on the time, so scrubbing and playback agree. */
export function waterStep({ stepsPerSecond }: FallingWaterSettings, seconds: number) {
  return Math.floor(Math.max(0, seconds) * stepsPerSecond);
}

/**
 * Write one step of falling water into `frame`. Alternating columns scroll down by
 * `step × pixelsPerStep`, wrapping within the region; the one-pixel gaps between them stay
 * still, which creates the vertical pattern.
 */
export function scrollWater(
  source: { readonly data: Uint8ClampedArray },
  frame: { readonly data: Uint8ClampedArray },
  width: number,
  height: number,
  shift: number,
) {
  const offset = ((shift % height) + height) % height;
  for (let y = 0; y < height; y++) {
    const sourceRow = (y + height - offset) % height;
    for (let x = 0; x < width; x += 2) {
      const from = (sourceRow * width + x) * 4;
      const to = (y * width + x) * 4;
      frame.data[to] = source.data[from];
      frame.data[to + 1] = source.data[from + 1];
      frame.data[to + 2] = source.data[from + 2];
    }
  }
}

/**
 * Falling Water: scrolls the configured regions of its plane's texture. Each attachment owns
 * its regions, speed and copies of the untouched water, and samples the scene clock.
 */
export const fallingWater: TraitDefinition<FallingWaterSettings, PlaneContext> = {
  type: "falling-water",
  mount(settings, { canvas }) {
    const regions = settings.regions.map((region) => {
      const source = canvas.getImageData(region.left, region.top, region.width, region.height);
      const frame = canvas.createImageData(region.width, region.height);
      frame.data.set(source.data);
      return { region, source, frame };
    });
    let shown = 0;
    const update: SceneUpdate = (seconds) => {
      const step = waterStep(settings, seconds);
      if (step === shown) return false;
      shown = step;
      for (const { region, source, frame } of regions) {
        scrollWater(source, frame, region.width, region.height, step * settings.pixelsPerStep);
        canvas.putImageData(frame, region.left, region.top);
      }
      return true;
    };
    return { capabilities: { [SCENE_UPDATE]: update } };
  },
};
