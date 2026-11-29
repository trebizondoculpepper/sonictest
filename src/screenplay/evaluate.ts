import type { Frame } from "../blocking/types";
import type { MarkPosition } from "../sets/marks";
import type { Cue, MoveCue } from "./cues";

/**
 * Where an actor is at a frame, from their opening position and the cues so far. It depends
 * only on the cues and the frame, so scrubbing, playback and the compiler agree.
 *
 * A move travels in a straight line at constant speed from `start` to `arrive` (the authored
 * arrival wins). A freeze holds the actor's evaluated position from its frame, cutting short
 * any move in progress, until a later cue starts.
 */
export function positionAt(
  cues: readonly Cue[],
  actor: string,
  frame: Frame,
  opening: MarkPosition | undefined,
): MarkPosition | undefined {
  const events = cues
    .flatMap((cue): { at: Frame; move: MoveCue | undefined }[] =>
      cue.actor !== actor
        ? []
        : cue.type === "freeze"
          ? [{ at: cue.at, move: undefined }]
          : cue.type === "entrance" || cue.type === "exit"
            ? [{ at: cue.start, move: cue }]
            : [],
    )
    .filter(({ at }) => at <= frame)
    .sort((a, b) => a.at - b.at);

  let position = opening;
  let moving: MoveCue | undefined;
  for (const { at, move } of events) {
    // A later cue ends any move in progress where it has got to.
    if (moving) position = settle(moving, at);
    moving = move;
    if (move) position = move.from;
  }
  return moving ? settle(moving, frame) : position;
}

/** Where a move has got to at a frame; an exit that has arrived leaves the actor offstage. */
function settle(move: MoveCue, frame: Frame): MarkPosition | undefined {
  if (move.type === "exit" && frame >= move.arrive) return undefined;
  return along(move, frame);
}

function along(move: MoveCue, frame: Frame): MarkPosition {
  const from = move.from;
  if (!from) return move.to;
  const t = Math.min(1, Math.max(0, (frame - move.start) / (move.arrive - move.start)));
  return {
    x: from.x + (move.to.x - from.x) * t,
    y: from.y + (move.to.y - from.y) * t,
    z: from.z + (move.to.z - from.z) * t,
  };
}
