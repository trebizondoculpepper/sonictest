import type { Clip } from "../animation/clip";
import type { Pixels } from "../sprites/isolate";
import type { TraitDefinition } from "./host";

/** One named clip an object can audition. Full frame data is optional for props without a sheet. */
export type ClipSettings = Pick<Clip, "name" | "label"> & Partial<Clip>;

/** Where a clip's frames are drawn. */
export interface SheetSettings {
  /** A sheet registered in src/sprites/assets.ts. */
  readonly asset: string;
  /** A pixel showing the sheet's flat background colour, keyed out. Omit for transparent sheets. */
  readonly backgroundPixel?: readonly [number, number];
  /** Drop neighbouring drawings that cross a frame's edge. Defaults to true. */
  readonly isolate?: boolean;
}

export interface AnimationClipsSettings {
  readonly sheet?: SheetSettings;
  readonly clips: readonly ClipSettings[];
}

/** What a clip attachment is currently playing, sampled by the preview. */
export interface ClipPlayback {
  clip: string | undefined;
  startFrame: number;
}

/** The capability a room uses to show the clip an action started. */
export interface ClipPlayer {
  readonly sheet: SheetSettings | undefined;
  /** Pixels for a sheet this trait generates itself, instead of a registered asset. */
  loadSheet?(): Promise<Pixels>;
  /** The clip the last invoked action started, when it has frame data. */
  active(): Clip | undefined;
  /** A configured clip by name, when it has frame data. */
  clip(name: string): Clip | undefined;
}

export const CLIP_PLAYER = "clip-player";

/**
 * Of an object's clip players (one per attachment, each with its own sheet), the one that has
 * the named clip, so an object can draw clips from more than one sheet.
 */
export function playerFor(players: readonly ClipPlayer[], name: string): ClipPlayer | undefined {
  return players.find((player) => player.clip(name));
}

function isPlayable(clip: ClipSettings): clip is Clip {
  return (
    clip.frames !== undefined &&
    clip.frames.length > 0 &&
    clip.loop !== undefined &&
    clip.facing !== undefined &&
    clip.baseline !== undefined
  );
}

/**
 * Publishes each configured clip as a preview action. Invoking an action starts that clip
 * at the requested frame. Objects share this trait and differ only in their configured clips.
 */
export function animationClips(
  onMount: (playback: ClipPlayback) => void = () => {},
): TraitDefinition<AnimationClipsSettings> {
  return {
    type: "animation-clips",
    mount({ sheet, clips }) {
      const playback: ClipPlayback = { clip: undefined, startFrame: 0 };
      onMount(playback);
      const actions = clips.map(({ name, label }) => ({
        name,
        label,
        inputs: [{ name: "startFrame", label: "Start frame", default: 0 }],
      }));
      const byName = new Map(clips.map((clip) => [clip.name, clip]));
      const player: ClipPlayer = {
        sheet,
        clip(name) {
          const clip = byName.get(name);
          return clip && isPlayable(clip) ? clip : undefined;
        },
        active() {
          const clip = playback.clip === undefined ? undefined : byName.get(playback.clip);
          return clip && isPlayable(clip) ? clip : undefined;
        },
      };
      return {
        actions: () => actions,
        capabilities: { [CLIP_PLAYER]: player },
        invoke(action, inputs) {
          playback.clip = action;
          playback.startFrame = Number(inputs.startFrame);
        },
        dispose() {
          playback.clip = undefined;
        },
      };
    },
  };
}
