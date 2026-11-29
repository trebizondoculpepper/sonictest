import { element } from "../controls/commands";
import type { SceneState } from "../performance/evaluate";
import type { TraitDefinition } from "../traits/host";

export interface RingCounterSettings {
  /** An element over the viewport to draw the counter in. */
  readonly layer: string;
  /** Whose ring balance it shows. */
  readonly actor: string;
  readonly label: string;
}

export interface RingCounterContext {
  readonly root: HTMLElement;
  readonly session: { state(): SceneState; onChange(listener: () => void): () => void };
}

/**
 * Ring Counter: the top-left RINGS readout, showing an actor's evaluated ring balance at the
 * current frame. Hidden when the actor carries no balance.
 */
export const ringCounter: TraitDefinition<RingCounterSettings, RingCounterContext> = {
  type: "ring-counter",
  mount({ layer, actor, label }, { root, session }) {
    const host = element<HTMLElement>(root, layer);
    host.classList.add("ring-counter");
    const name = document.createElement("span");
    name.className = "ring-counter-label";
    name.textContent = label;
    const value = document.createElement("span");
    value.className = "ring-counter-value";
    host.replaceChildren(name, " ", value);
    const update = () => {
      const balance = session.state().balances.get(actor);
      host.hidden = balance === undefined;
      value.textContent = String(balance ?? "");
    };
    update();
    const stop = session.onChange(update);
    return {
      dispose() {
        stop();
        host.replaceChildren();
      },
    };
  },
};
