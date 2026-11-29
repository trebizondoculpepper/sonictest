import type { TraitDefinition } from "./host";

/** One named clip an object can audition. Frame data arrives with the sprite catalogue. */
export interface ClipSettings {
  readonly name: string;
  readonly label: string;
}

export interface AnimationClipsSettings {
  readonly clips: readonly ClipSettings[];
}

/** What a clip attachment is currently playing, sampled by the preview. */
export interface ClipPlayback {
  clip: string | undefined;
  startFrame: number;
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
    mount({ clips }) {
      const playback: ClipPlayback = { clip: undefined, startFrame: 0 };
      onMount(playback);
      const actions = clips.map(({ name, label }) => ({
        name,
        label,
        inputs: [{ name: "startFrame", label: "Start frame", default: 0 }],
      }));
      return {
        actions: () => actions,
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
