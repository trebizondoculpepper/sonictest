// Traits for rehearsal rooms. Each owns its cleanup.
import { element, listen } from "../controls/commands";
import { formatDiagnostic } from "../screenplay/compile";
import type { TraitDefinition, TraitRegistry } from "../traits/host";
import { shotStage, timelineClock, type StageContext } from "../performance/traits";
import { stageOccupancy } from "./occupancy";
import type { CommandBoard, RehearsalStage } from "./session";

export interface RehearsalContext extends StageContext {
  readonly session: RehearsalStage;
  /** Commands published by controller traits, used by control traits. */
  readonly board: CommandBoard;
}

/**
 * One row of move buttons per actor. Each button runs the board command "move:actor" and is
 * enabled only while that command is, so the controller's rules show directly in the controls.
 */
export const moveControls: TraitDefinition<
  { container: string; moves: readonly { move: string; label: string }[] },
  RehearsalContext
> = {
  type: "move-controls",
  mount({ container, moves }, { root, session, board }) {
    const host = element<HTMLElement>(root, container);
    const stops: (() => void)[] = [];
    const buttons: { button: HTMLButtonElement; actor: string; move: string }[] = [];
    host.replaceChildren(
      ...[...session.moves]
        .filter(([, { moves: available }]) => moves.some(({ move }) => available.has(move)))
        .map(([actor, { label, moves: available, labels }]) => {
          const row = document.createElement("section");
          row.setAttribute("aria-label", label);
          const name = document.createElement("strong");
          name.textContent = label;
          row.append(name);
          // One button per configured move this actor has.
          for (const { move, label: text } of moves.filter(({ move }) => available.has(move))) {
            const button = document.createElement("button");
            button.textContent = labels?.get(move) ?? text;
            stops.push(listen(button, "click", () => board.get(`${move}:${actor}`)?.run()));
            buttons.push({ button, actor, move });
            row.append(button);
          }
          return row;
        }),
    );
    const update = () => {
      for (const { button, actor, move } of buttons) {
        button.disabled = !board.get(`${move}:${actor}`)?.enabled();
      }
    };
    update();
    stops.push(session.onChange(update));
    return { dispose: () => stops.forEach((stop) => stop()) };
  },
};

/**
 * Release Control: publishes "move:actor" for each actor whose compiled moves include the
 * configured release. It is enabled only while the actor is on stage (moving or not), and plays
 * the burst from where the actor is at that frame; an offstage actor can't release.
 */
export const releaseControl: TraitDefinition<{ move: string }, RehearsalContext> = {
  type: "release-control",
  mount({ move }, { session, board }) {
    const unregister = [...session.moves].flatMap(([actor, { moves }]) => {
      const template = moves.get(move);
      if (!template) return [];
      return [
        board.register(`${move}:${actor}`, {
          enabled: () => session.state().actors.has(actor),
          run() {
            if (this.enabled()) session.play(template);
          },
        }),
      ];
    });
    return { dispose: () => unregister.forEach((remove) => remove()) };
  },
};

/** Register every rehearsal-room trait, including the shared stage and clock. */
export function registerRehearsalTraits(registry: TraitRegistry<RehearsalContext>) {
  return registry
    .register(stageOccupancy)
    .register(releaseControl)
    .register(moveControls)
    .register(shotStage)
    .register(timelineClock);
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
