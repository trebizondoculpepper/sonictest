import type { Clip, ClipFrame } from "../animation/clip";
import { assemblePlane } from "../sets/build";
import type { Pixels } from "../sprites/isolate";
import { CLIP_PLAYER, type ClipPlayer } from "./animation-clips";
import { scrollWater, type FallingWaterSettings } from "./falling-water";
import type { TraitDefinition } from "./host";

/** A rectangle of a plane texture, in texture pixels. */
export interface Crop {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export interface FallingWaterPreviewSettings extends FallingWaterSettings {
  /** The plane texture to cut the prop from: a builder from src/sets/build.ts and a crop. */
  readonly source: { readonly builder: string; readonly crop: Crop };
}

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

/** Steps until every region's scroll pattern repeats at once. */
export function waterCycleSteps({ regions, pixelsPerStep }: FallingWaterSettings) {
  return regions.reduce((cycle, { height }) => {
    const steps = height / gcd(height, pixelsPerStep);
    return (cycle * steps) / gcd(cycle, steps);
  }, 1);
}

/**
 * Render the crop as a strip with one frame per scroll step: frame i is at x = i × width.
 * Regions are relative to the crop, and scroll exactly as Falling Water scrolls a plane.
 */
export function fallingWaterStrip(crop: Pixels, settings: FallingWaterSettings): Pixels {
  const { width, height } = crop;
  const steps = waterCycleSteps(settings);
  const strip = new Uint8ClampedArray(width * steps * height * 4);
  const frame = new Uint8ClampedArray(crop.data);
  const regions = settings.regions.map((region) => {
    const source = new Uint8ClampedArray(region.width * region.height * 4);
    for (let y = 0; y < region.height; y++) {
      const from = ((region.top + y) * width + region.left) * 4;
      source.set(crop.data.subarray(from, from + region.width * 4), y * region.width * 4);
    }
    return { region, source: { data: source }, scrolled: { data: new Uint8ClampedArray(source) } };
  });
  for (let step = 0; step < steps; step++) {
    for (const { region, source, scrolled } of regions) {
      scrollWater(source, scrolled, region.width, region.height, step * settings.pixelsPerStep);
      for (let y = 0; y < region.height; y++) {
        const to = ((region.top + y) * width + region.left) * 4;
        frame.set(scrolled.data.subarray(y * region.width * 4, (y + 1) * region.width * 4), to);
      }
    }
    for (let y = 0; y < height; y++) {
      strip.set(
        frame.subarray(y * width * 4, (y + 1) * width * 4),
        (y * width * steps + step * width) * 4,
      );
    }
  }
  return { width: width * steps, height, data: strip };
}

/**
 * Falling Water for preview rooms: publishes Flow and Still as actions, and plays them through
 * the clip-player capability. Its frames are the same scroll Falling Water applies to a set
 * plane, using this attachment's own regions and speed.
 */
export const fallingWaterPreview: TraitDefinition<FallingWaterPreviewSettings> = {
  type: "falling-water",
  mount(settings) {
    const { crop } = settings.source;
    const steps = waterCycleSteps(settings);
    const ticks = 60 / settings.stepsPerSecond;
    const frame = (index: number): ClipFrame => ({
      rect: { x: index * crop.width, y: 0, width: crop.width, height: crop.height },
      ticks,
    });
    const clip = (name: string, label: string, frames: ClipFrame[]): Clip => ({
      name,
      label,
      frames,
      loop: true,
      facing: "right",
      baseline: crop.height,
    });
    const clips = new Map([
      [
        "flow",
        clip(
          "flow",
          "Flow",
          Array.from({ length: steps }, (_, index) => frame(index)),
        ),
      ],
      ["still", clip("still", "Still", [frame(0)])],
    ]);
    let active: string | undefined;
    const player: ClipPlayer = {
      sheet: { asset: `falling-water:${JSON.stringify(settings)}`, isolate: false },
      active: () => (active === undefined ? undefined : clips.get(active)),
      clip: (name) => clips.get(name),
      async loadSheet() {
        const plane = await assemblePlane(settings.source.builder);
        const pixels = plane.getImageData(crop.left, crop.top, crop.width, crop.height);
        return fallingWaterStrip(pixels, settings);
      },
    };
    return {
      actions: () => [...clips.values()].map(({ name, label }) => ({ name, label, inputs: [] })),
      invoke(action) {
        active = action;
      },
      capabilities: { [CLIP_PLAYER]: player },
      dispose() {
        active = undefined;
      },
    };
  },
};
