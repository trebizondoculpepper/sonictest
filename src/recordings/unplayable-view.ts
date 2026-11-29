import { element } from "../controls/commands";
import type { TraitDefinition } from "../traits/host";
import type { AudioOutput } from "./audio-output";
import { unplayableTakes } from "./dialogue-audio";
import type { BoundTake } from "./manifest";

export interface UnplayableViewContext {
  readonly root: HTMLElement;
  readonly takes: readonly BoundTake[];
  readonly audio: AudioOutput;
}

/**
 * Unplayable Takes view: lists bound takes that can't play (missing file, decode failure, out
 * point past the end) in a panel, updating as each take finishes loading. The panel is hidden
 * when every take plays. The scene is unaffected.
 */
export const unplayableTakesView: TraitDefinition<{ panel: string }, UnplayableViewContext> = {
  type: "unplayable-takes",
  mount({ panel }, { root, takes, audio }) {
    const host = element<HTMLElement>(root, panel);
    let disposed = false;
    const render = () => {
      if (disposed) return;
      const lines = unplayableTakes(takes, audio).map(
        ({ beat, asset, reason }) => `Recording for ${beat} (${asset}) unavailable: ${reason}`,
      );
      host.hidden = lines.length === 0;
      host.textContent = lines.join("\n");
    };
    for (const asset of new Set(takes.map(({ take }) => take.asset))) {
      void audio.load(asset).then(render);
    }
    render();
    return {
      dispose() {
        disposed = true;
        host.hidden = true;
        host.textContent = "";
      },
    };
  },
};
