import "@fontsource/press-start-2p/400.css";
import { element } from "../controls/commands";
import type { Caption, SceneState } from "../performance/evaluate";
import type { TraitDefinition } from "../traits/host";
import { layoutCaptions } from "./layout";
import type { Projector } from "./projector";

/** Caption typography, configurable per room. */
export interface CaptionStyle {
  readonly fontFamily: string;
  readonly fontSize: string;
  readonly color: string;
  readonly shadow: string;
}

export interface CaptionControllerSettings {
  /** An element laid over the viewport that the captions are drawn in. */
  readonly layer: string;
  readonly style: CaptionStyle;
}

export interface CaptionContext {
  readonly root: HTMLElement;
  readonly session: { state(): SceneState; onChange(listener: () => void): () => void };
  readonly projector: Projector;
}

/** One caption line: an optional speaker label, then the text. Always set as text, never HTML. */
function line(caption: Caption) {
  const p = document.createElement("p");
  if (caption.speaker) {
    const label = document.createElement("strong");
    label.textContent = `${caption.speaker}${caption.offscreen ? " (O.S.)" : ""}`;
    p.append(label, " ");
  }
  p.append(caption.text);
  return p;
}

/**
 * The caption controller: draws the session's active captions in a layer over the stage, as
 * subtitles or above their actors (falling back to subtitles), in the configured style.
 */
export const captionController: TraitDefinition<CaptionControllerSettings, CaptionContext> = {
  type: "caption-controller",
  mount({ layer, style }, { root, session, projector }) {
    const host = element<HTMLElement>(root, layer);
    host.classList.add("caption-layer");
    host.style.setProperty("--caption-font", style.fontFamily);
    host.style.setProperty("--caption-size", style.fontSize);
    host.style.setProperty("--caption-color", style.color);
    host.style.setProperty("--caption-shadow", style.shadow);
    const subtitleBox = document.createElement("div");
    subtitleBox.className = "caption-subtitles";
    subtitleBox.setAttribute("aria-live", "polite");
    const aboveBox = document.createElement("div");
    aboveBox.className = "caption-above";
    host.replaceChildren(aboveBox, subtitleBox);

    const update = () => {
      const { subtitles, above } = layoutCaptions(session.state().captions, (actor) =>
        projector.project(actor),
      );
      // Above-actor captions have a fixed width and are kept inside the frame horizontally.
      // One that would still run off the top of the frame falls back to the subtitle area.
      const width = host.clientWidth;
      const fallbacks: Caption[] = [];
      aboveBox.replaceChildren();
      for (const { caption, at } of above) {
        const p = line(caption);
        const half = (width * 0.4) / 2;
        p.style.left = `${Math.min(Math.max(at.x, half), width - half)}px`;
        p.style.top = `${at.y}px`;
        aboveBox.append(p);
        if (at.y - p.offsetHeight - 6 < 0) {
          p.remove();
          fallbacks.push(caption);
        }
      }
      subtitleBox.replaceChildren(...[...subtitles, ...fallbacks].map(line));
    };
    update();
    const stop = session.onChange(update);
    const stopMoves = projector.onMove(update);
    return {
      dispose() {
        stop();
        stopMoves();
        host.replaceChildren();
      },
    };
  },
};
