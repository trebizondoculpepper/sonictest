import type { Frame } from "../blocking/types";
import type { TraitDefinition } from "../traits/host";
import { unplayableReason, type AudioOutput, type Voice } from "./audio-output";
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
    /** Counts playhead jumps; a jump restarts every voice even within the drift tolerance. */
    readonly seeks: number;
    onChange(listener: () => void): () => void;
  };
  /** The scene's dialogue cues with their chosen takes. */
  readonly takes: readonly BoundTake[];
  readonly audio: AudioOutput;
}

/** A bound take that can't be played as bound, and why. The scene keeps playing. */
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

/** The bound takes that can't play as bound, with reasons. */
export function unplayableTakes(
  takes: readonly BoundTake[],
  audio: Pick<AudioOutput, "status">,
): UnavailableTake[] {
  return takes.flatMap(({ cue, take }) => {
    const reason = unplayableReason(take, audio.status(take.asset));
    return reason ? [{ beat: cue.beat, asset: take.asset, reason }] : [];
  });
}

/**
 * Dialogue Audio: keeps each bound take sounding at the source offset the playhead asks for.
 * After every playhead change it compares what should sound (voicesAt) with what is sounding,
 * stopping, starting and restarting voices so there is at most one per beat. Pausing or
 * scrubbing silences; resuming or seeking into a line restarts it at the matching offset.
 */
export const dialogueAudio: TraitDefinition<DialogueAudioSettings, DialogueAudioContext> = {
  type: "dialogue-audio",
  mount({ driftSeconds }, { session, takes, audio }) {
    const voices = new Map<string, { asset: string; voice: Voice }>();
    const listeners = new Set<() => void>();
    let disposed = false;
    let seeks = session.seeks;

    const stop = (beat: string) => {
      voices.get(beat)?.voice.stop();
      voices.delete(beat);
    };

    const update = () => {
      if (session.playing) audio.resume();
      const jumped = session.seeks !== seeks;
      seeks = session.seeks;
      // Only takes that are loaded and fit their file sound; the rest stay silent and reported.
      const playable = takes.filter(({ take }) => {
        const status = audio.status(take.asset);
        return status.state === "ready" && !unplayableReason(take, status);
      });
      const wanted = voicesAt(playable, session.frame, session.playing);
      const keep = new Set(wanted.map(({ beat }) => beat));
      for (const beat of voices.keys()) if (!keep.has(beat)) stop(beat);
      for (const { beat, asset, offset, out } of wanted) {
        const current = voices.get(beat);
        if (
          !jumped &&
          current?.asset === asset &&
          Math.abs(current.voice.position() - offset) <= driftSeconds
        )
          continue;
        stop(beat);
        const voice = audio.start(asset, offset, out);
        if (voice) voices.set(beat, { asset, voice });
      }
    };

    const assets = [...new Set(takes.map(({ take }) => take.asset))];
    for (const asset of assets) {
      void audio.load(asset).then(() => {
        if (disposed) return;
        update();
        for (const listener of listeners) listener();
      });
    }

    const capability: DialogueAudio = {
      unavailable: () => unplayableTakes(takes, audio),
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
