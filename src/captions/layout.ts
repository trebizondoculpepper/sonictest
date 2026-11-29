import type { Caption } from "../performance/evaluate";

/** A point in the viewport, in CSS pixels from its top left. */
export interface ScreenPoint {
  readonly x: number;
  readonly y: number;
}

/** Where an actor's caption anchor is on screen, or undefined when it can't be shown there. */
export type Project = (actor: string) => ScreenPoint | undefined;

export interface CaptionLayout {
  readonly subtitles: readonly Caption[];
  readonly above: readonly { readonly caption: Caption; readonly at: ScreenPoint }[];
}

/**
 * Lay out the active captions. Subtitle captions go to the subtitle area. Above-actor captions
 * sit over their actor's projected anchor, and fall back to the subtitle area when the actor is
 * offscreen, offstage, or has no visible anchor.
 */
export function layoutCaptions(captions: readonly Caption[], project: Project): CaptionLayout {
  const subtitles: Caption[] = [];
  const above: { caption: Caption; at: ScreenPoint }[] = [];
  for (const caption of captions) {
    const at = caption.placement === "above" ? project(caption.actor) : undefined;
    if (at) above.push({ caption, at });
    else subtitles.push(caption);
  }
  return { subtitles, above };
}
