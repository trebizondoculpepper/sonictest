// Controls any room can compose: buttons and keys that run a session's named commands.
import type { TraitDefinition } from "../traits/host";

/** A session that exposes named commands, such as Dev One's preview or a performance. */
export interface CommandSource {
  readonly commands: ReadonlyMap<string, () => void>;
  run(command: string): void;
}

export interface CommandContext {
  readonly root: HTMLElement;
  readonly session: CommandSource;
}

export function element<T extends Element>(root: HTMLElement, selector: string) {
  const found = root.querySelector<T>(selector);
  if (!found) throw new Error(`Missing element ${selector}.`);
  return found;
}

export function listen<K extends keyof HTMLElementEventMap>(
  target: HTMLElement | Window,
  type: K,
  handler: (event: HTMLElementEventMap[K]) => void,
) {
  target.addEventListener(type, handler as EventListener);
  return () => target.removeEventListener(type, handler as EventListener);
}

/** Buttons that each run a named session command. */
export const commandButtons: TraitDefinition<
  { buttons: readonly { selector: string; command: string }[] },
  CommandContext
> = {
  type: "command-buttons",
  mount({ buttons }, { root, session }) {
    const stops = buttons.map(({ selector, command }) => {
      if (!session.commands.has(command)) throw new Error(`Unknown command "${command}".`);
      const button = element<HTMLButtonElement>(root, selector);
      button.disabled = false;
      return listen(button, "click", () => session.run(command));
    });
    return { dispose: () => stops.forEach((stop) => stop()) };
  },
};

/** Keys that each run a named session command. Native inputs and menus keep their keys. */
export const keyboardCommands: TraitDefinition<
  { keys: Readonly<Record<string, string>> },
  CommandContext
> = {
  type: "keyboard-commands",
  mount({ keys }, { session }) {
    for (const command of Object.values(keys)) {
      if (!session.commands.has(command)) throw new Error(`Unknown command "${command}".`);
    }
    const stop = listen(window, "keydown", (event) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, select, textarea, [contenteditable]")) return;
      if (event.key === " " && target?.closest("button")) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      const command = Object.hasOwn(keys, key) ? keys[key] : undefined;
      if (!command) return;
      event.preventDefault();
      session.run(command);
    });
    return { dispose: stop };
  },
};
