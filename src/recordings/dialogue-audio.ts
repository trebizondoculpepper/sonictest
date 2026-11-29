import type { Frame } from "../blocking/types";
import type { TraitDefinition } from "../traits/host";
import type { AudioOutput, Voice } from "./audio-output";
import type { BoundTake } from "./manifest";
import { voicesAt } from "./playback";

export interface DialogueAudioSettings {
  /** How far, in seconds, a voice may drift from the playhead before it is restarted. */
  readonly driftSeconds: number;
}

export interface DialogueAudioContext {
  readonly session: {
    readonly frame: Frame;
    readonly playing: boolean;
    onChange(listener: () => void): () => void;
  };
  /** The scene's dialogue cues with their chosen takes. */
  readonly recordings: readonly BoundTake[];
  readonly audio: AudioOutput;
}

/** A bound take that can't be played, and why. The scene keeps playing without it. */
export interface UnavailableTake {
  readonly beat: string;
  readonly asset: string;
  readonly reason: string;
}

/** What the controller tells rehearsal about its takes. */
export interface DialogueAudio {
  unavailable(): readonly UnavailableTake[];
  onChange(listener: () => void): () => void;
}

export const DIALOGUE_AUDIO = "dialogue-audio";

/**
 * Dialogue Audio: keeps each bound take sounding at the source offset the playhead asks for.
 * After every playhead change it compares what should sound (voicesAt) with what is sounding,
 * stopping, starting and restarting voices so there is at most one per beat. Pausing or
 * scrubbing silences; resuming or seeking into a line restarts it at the matching offset.
 */
export const dialogueAudio: TraitDefinition<DialogueAudioSettings, DialogueAudioContext> = {
  type: "dialogue-audio",
  mount({ driftSeconds }, { session, recordings, audio }) {
    const voices = new Map<string, { asset: string; voice: Voice }>();
    const listeners = new Set<() => void>();
    let disposed = false;

    const stop = (beat: string) => {
      voices.get(beat)?.voice.stop();
      voices.delete(beat);
    };

    const update = () => {
      if (session.playing) audio.resume();
      const wanted = voicesAt(recordings, session.frame, session.playing);
      const keep = new Set(wanted.map(({ beat }) => beat));
      for (const beat of voices.keys()) if (!keep.has(beat)) stop(beat);
      for (const { beat, asset, offset, out } of wanted) {
        const current = voices.get(beat);
        if (current?.asset === asset && Math.abs(current.voice.position() - offset) <= driftSeconds)
          continue;
        stop(beat);
        const voice = audio.start(asset, offset, out);
        if (voice) voices.set(beat, { asset, voice });
      }
    };

    const assets = [...new Set(recordings.map(({ take }) => take.asset))];
    for (const asset of assets) {
      void audio.load(asset).then(() => {
        if (disposed) return;
        update();
        for (const listener of listeners) listener();
      });
    }

    const capability: DialogueAudio = {
      unavailable: () =>
        recordings.flatMap(({ cue, take }) => {
          const status = audio.status(take.asset);
          return status.state === "unavailable"
            ? [{ beat: cue.beat, asset: take.asset, reason: status.reason }]
            : [];
        }),
      onChange(listener) {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    };

    update();
    const unsubscribe = session.onChange(update);
    return {
      capabilities: { [DIALOGUE_AUDIO]: capability },
      dispose() {
        disposed = true;
        unsubscribe();
        for (const beat of voices.keys()) stop(beat);
        listeners.clear();
      },
    };
  },
};
