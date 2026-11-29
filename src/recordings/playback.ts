import { TIMELINE_FPS, type Frame } from "../blocking/types";
import type { BoundTake } from "./manifest";

/** A take that should be sounding at a frame, and where in its file. */
export interface VoiceRequest {
  /** The dialogue beat; at most one voice per beat. */
  readonly beat: string;
  readonly asset: string;
  /** Seconds into the file that line up with this frame. */
  readonly offset: number;
  /** Seconds into the file where the take stops. */
  readonly out: number;
}

/**
 * The takes that should sound at a frame. Depends only on the bound takes, the frame and whether
 * the playhead is moving: a paused or scrubbed playhead is silent. A take sounds from its cue's
 * first frame until its out point or the cue's end, whichever comes first.
 */
export function voicesAt(takes: readonly BoundTake[], frame: Frame, playing: boolean) {
  if (!playing) return [];
  return takes.flatMap(({ cue, take }): VoiceRequest[] => {
    if (frame < cue.start || frame >= cue.end) return [];
    const offset = take.in + (frame - cue.start) / TIMELINE_FPS;
    const out = Math.min(take.out, take.in + (cue.end - cue.start) / TIMELINE_FPS);
    return offset < out ? [{ beat: cue.beat, asset: take.asset, offset, out }] : [];
  });
}
