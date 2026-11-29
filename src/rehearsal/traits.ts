// Traits for rehearsal rooms. Each owns its cleanup.
import { element, listen } from "../controls/commands";
import { formatDiagnostic } from "../screenplay/compile";
import type { TraitDefinition, TraitRegistry } from "../traits/host";
import { shotStage, timelineClock, type StageContext } from "../performance/traits";
import type { RehearsalSession } from "./session";

export interface RehearsalContext extends StageContext {
  readonly session: RehearsalSession;
}

type Move = "bringOn" | "sendOffLeft" | "sendOffRight";

/**
 * One row of move buttons per actor, built from the session's actors. A button is enabled only
 * while its move can start, so transit and occupancy rules show directly in the controls.
 */
export const moveControls: TraitDefinition<
  { container: string; moves: readonly { move: Move; label: string }[] },
  RehearsalContext
> = {
  type: "move-controls",
  mount({ container, moves }, { root, session }) {
    const host = element<HTMLElement>(root, container);
    const stops: (() => void)[] = [];
    const buttons: { button: HTMLButtonElement; actor: string; move: Move }[] = [];
    host.replaceChildren(
      ...[...session.moves].map(([actor, { label }]) => {
        const row = document.createElement("section");
        row.setAttribute("aria-label", label);
        const name = document.createElement("strong");
        name.textContent = label;
        row.append(name);
        for (const { move, label: text } of moves) {
          const button = document.createElement("button");
          button.textContent = text;
          stops.push(listen(button, "click", () => session.run(`${move}:${actor}`)));
          buttons.push({ button, actor, move });
          row.append(button);
        }
        return row;
      }),
    );
    const update = () => {
      for (const { button, actor, move } of buttons)
        button.disabled = !session.canStart(actor, move);
    };
    update();
    stops.push(session.onChange(update));
    return { dispose: () => stops.forEach((stop) => stop()) };
  },
};

/** Register every rehearsal-room trait, including the shared stage and clock. */
export function registerRehearsalTraits(registry: TraitRegistry<RehearsalContext>) {
  return registry.register(moveControls).register(shotStage).register(timelineClock);
}

/** Show compile diagnostics in a panel and the console, in place of the rehearsal. */
export function showDiagnostics(
  root: HTMLElement,
  lines: readonly Parameters<typeof formatDiagnostic>[0][],
) {
  const text = lines.map(formatDiagnostic);
  for (const line of text) console.error(line);
  const panel = element<HTMLElement>(root, "#diagnostics");
  panel.hidden = false;
  panel.textContent = text.join("\n");
  element<HTMLElement>(root, ".shot").hidden = true;
}
