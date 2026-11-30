import type { Clip, ClipFrame } from "../animation/clip";
import { TICKS_PER_SECOND } from "../animation/clip";
import { TIMELINE_FPS } from "../blocking/types";
import { burstAt, type BurstSettings } from "../effects/particle-burst";
import type { Pixels } from "../sprites/isolate";
import { CLIP_PLAYER, type ClipPlayer, type SheetSettings } from "./animation-clips";
import type { TraitDefinition } from "./host";
import type { BurstCue } from "../screenplay/cues";
import type { MarkPosition } from "../sets/marks";

export const BURST = "burst";

/** What a Particle Burst offers scene evaluation: its burst drawn at a cue's point and frame. */
export interface Burster {
  sample(
    cue: BurstCue,
    frame: number,
  ): { position: MarkPosition; cycle: string; tick: number } | undefined;
  /** The frame the burst has cleared. */
  end(cue: BurstCue): number;
}

/** A rectangle of a sheet, in sheet pixels. */
interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface ParticleBurstSettings {
  /** The particle sprite: a sheet registered in src/sprites/assets.ts and its rectangle. */
  readonly particle: { readonly sheet: SheetSettings; readonly rect: Rect };
  readonly burst: BurstSettings;
  /** The area the burst is drawn in, centred on the cue point, in pixels. */
  readonly box: { readonly width: number; readonly height: number };
  /**
   * How far the cue point sits above the object's anchor, in pixels: 0 bursts from the anchor
   * itself, as a scene cue placing the effect on a target would; more lifts it clear of a floor.
   */
  readonly pointAbove: number;
  /** The action that plays the burst. */
  readonly action: { readonly name: string; readonly label: string };
}

/** Each burst frame drawn into one strip, frame i at x = i × box width, plus a final empty frame. */
export function burstStrip(sprite: Pixels, settings: ParticleBurstSettings): Pixels {
  const { width, height } = settings.box;
  const frames = settings.burst.duration + 1;
  const strip = new Uint8ClampedArray(width * frames * height * 4);
  const { rect } = settings.particle;
  for (let frame = 0; frame < settings.burst.duration; frame++) {
    for (const { x, y } of burstAt(settings.burst, frame)) {
      const left = Math.round(frame * width + width / 2 + x - rect.width / 2);
      const top = Math.round(height / 2 - y - rect.height / 2);
      for (let row = 0; row < rect.height; row++) {
        for (let column = 0; column < rect.width; column++) {
          const tx = left + column;
          const ty = top + row;
          // Particles that fly out of the box are clipped at its edges.
          if (tx < frame * width || tx >= (frame + 1) * width || ty < 0 || ty >= height) continue;
          const from = ((rect.y + row) * sprite.width + rect.x + column) * 4;
          if (sprite.data[from + 3] === 0) continue;
          strip.set(sprite.data.subarray(from, from + 4), (ty * width * frames + tx) * 4);
        }
      }
    }
  }
  return { width: width * frames, height, data: strip };
}

/**
 * Particle Burst: a reusable one-shot effect. Its action plays the burst as a clip, one frame per
 * timeline frame, each drawn from burstAt so playing and stepping agree, ending on an empty
 * frame so the effect clears. The burst is centred on the cue point, `pointAbove` pixels above
 * the object's anchor.
 */
export function particleBurst(
  loadSheet: (asset: string) => (() => Promise<Pixels>) | undefined,
): TraitDefinition<ParticleBurstSettings> {
  return {
    type: "particle-burst",
    mount(settings) {
      const { width, height } = settings.box;
      const ticks = TICKS_PER_SECOND / TIMELINE_FPS;
      const frames: ClipFrame[] = Array.from({ length: settings.burst.duration + 1 }, (_, i) => ({
        rect: { x: i * width, y: 0, width, height },
        ticks,
      }));
      const clip: Clip = {
        name: settings.action.name,
        label: settings.action.label,
        frames,
        loop: false,
        facing: "right",
        baseline: height / 2 + settings.pointAbove,
      };
      let active = false;
      const player: ClipPlayer = {
        sheet: { asset: `particle-burst:${JSON.stringify(settings)}`, isolate: false },
        active: () => (active ? clip : undefined),
        clip: (name) => (name === clip.name ? clip : undefined),
        async loadSheet() {
          const load = loadSheet(settings.particle.sheet.asset);
          if (!load) throw new Error(`No sheet "${settings.particle.sheet.asset}" in this build.`);
          return burstStrip(await load(), settings);
        },
      };
      return {
        actions: () => [{ name: clip.name, label: clip.label, inputs: [] }],
        invoke() {
          active = true;
        },
        capabilities: {
          [CLIP_PLAYER]: player,
          // Scenes cue the burst at a point; it plays one clip frame per timeline frame.
          [BURST]: {
            sample: (cue, frame) =>
              frame < cue.start || frame >= cue.start + frames.length
                ? undefined
                : { position: cue.point, cycle: clip.name, tick: (frame - cue.start) * ticks },
            end: (cue) => cue.start + frames.length,
          } satisfies Burster,
        },
        dispose() {
          active = false;
        },
      };
    },
  };
}
