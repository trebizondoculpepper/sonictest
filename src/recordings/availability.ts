import type { CueSource, DialogueCue } from "../screenplay/cues";
import { unplayableReason, type AudioOutput } from "./audio-output";
import type { RecordingBinding } from "./manifest";

/** A line that rehearses as a caption only, and why. */
export interface MissingRecording {
  readonly beat: string;
  readonly speaker: string;
  readonly start: number;
  readonly end: number;
  readonly source: CueSource;
  readonly reason: string;
}

/** What a rehearsal report needs: the lines without playable takes, kept current. */
export interface RecordingAvailability {
  missing(): readonly MissingRecording[];
  onChange(listener: () => void): () => void;
}

const row = ({ beat, speaker, start, end, source }: DialogueCue, reason: string) => ({
  beat,
  speaker,
  start,
  end,
  source,
  reason,
});

/**
 * Which dialogue lines have no playable take: those the manifest leaves without one, and those
 * whose file this build doesn't have, can't decode, or ends before the take's out point. Loads every bound take to find out, and
 * tells listeners as each load settles. Lines are listed in timeline order, whether or not the
 * playhead has reached them.
 */
export function recordingAvailability(
  binding: Extract<RecordingBinding, { ok: true }>,
  audio: AudioOutput,
): RecordingAvailability & { dispose(): void } {
  const listeners = new Set<() => void>();
  let disposed = false;
  for (const asset of new Set(binding.takes.map(({ take }) => take.asset))) {
    void audio.load(asset).then(() => {
      if (!disposed) for (const listener of listeners) listener();
    });
  }
  return {
    missing() {
      return [
        ...binding.missing.map(({ cue, reason }) => row(cue, reason)),
        ...binding.takes.flatMap(({ cue, take }) => {
          const reason = unplayableReason(take, audio.status(take.asset));
          return reason ? [row(cue, `Take ${take.asset} unavailable: ${reason}`)] : [];
        }),
      ].sort((a, b) => a.start - b.start);
    },
    onChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    dispose() {
      disposed = true;
      listeners.clear();
    },
  };
}
