import type { TraitDefinition } from "../traits/host";
import { element, listen } from "./commands";

export interface PanelToggleSettings {
  /** The button that opens and closes the panel. */
  readonly button: string;
  /** A <details> panel elsewhere on the page. */
  readonly panel: string;
}

/**
 * Panel Toggle: a button, placed with the other controls, that opens or closes a <details> panel
 * and brings it into view. It mirrors the panel's state in aria-expanded, whichever control
 * opened it.
 */
export const panelToggle: TraitDefinition<PanelToggleSettings, { readonly root: HTMLElement }> = {
  type: "panel-toggle",
  mount(settings, { root }) {
    const button = element<HTMLButtonElement>(root, settings.button);
    const panel = element<HTMLDetailsElement>(root, settings.panel);
    if (!panel.id) panel.id = `panel-${settings.panel.replace(/\W+/g, "")}`;
    button.setAttribute("aria-controls", panel.id);
    const sync = () => button.setAttribute("aria-expanded", String(panel.open));
    sync();
    const stopClick = listen(button, "click", () => {
      panel.open = !panel.open;
      if (panel.open) {
        panel.scrollIntoView({ block: "start", behavior: "smooth" });
        panel.querySelector<HTMLElement>("summary")?.focus({ preventScroll: true });
      }
    });
    const stopToggle = listen(panel, "toggle", sync);
    return {
      dispose() {
        stopClick();
        stopToggle();
        button.removeAttribute("aria-expanded");
      },
    };
  },
};
