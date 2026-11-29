import { CLIP_PLAYER, playerFor, type ClipPlayer } from "../traits/animation-clips";
import {
  ObjectInstance,
  type ObjectDefinition,
  type PreviewAction,
  type TraitRegistry,
} from "../traits/host";
import { Playhead } from "./playhead";

/**
 * The state behind a preview room: which object is mounted, which action it is playing, and
 * the playhead. It holds no DOM or Three.js objects. Room traits read it, run its named
 * commands, and subscribe to its changes.
 */
export class PreviewSession {
  #instance: ObjectInstance | undefined;
  #player: ClipPlayer | undefined;
  #players: readonly ClipPlayer[] = [];
  #playhead: Playhead | undefined;
  #objectIndex = -1;
  #action: string | undefined;
  readonly #listeners = new Set<() => void>();

  /** Commands by name, so buttons and keys are configured as data. */
  readonly commands: ReadonlyMap<string, () => void> = new Map([
    [
      "previous-object",
      () => this.selectObject(this.#wrap(this.#objectIndex - 1, this.objects.length)),
    ],
    [
      "next-object",
      () => this.selectObject(this.#wrap(this.#objectIndex + 1, this.objects.length)),
    ],
    ["previous-action", () => this.#nudgeAction(-1)],
    ["next-action", () => this.#nudgeAction(1)],
    ["toggle-play", () => this.#playhead?.togglePlay()],
    ["restart", () => this.#playhead?.restart()],
    ["previous-frame", () => this.#playhead?.step(-1)],
    ["next-frame", () => this.#playhead?.step(1)],
    ["cycle-loop", () => this.#playhead?.cycleOverride()],
  ]);

  constructor(
    readonly objects: readonly ObjectDefinition[],
    private readonly registry: TraitRegistry,
  ) {}

  get objectIndex() {
    return this.#objectIndex;
  }
  get action() {
    return this.#action;
  }
  get playhead() {
    return this.#playhead;
  }
  get sheet() {
    return this.#player?.sheet;
  }
  /** Pixels for the current object's sheet when its trait generates them. */
  get loadSheet() {
    const player = this.#player;
    return player?.loadSheet ? () => player.loadSheet!() : undefined;
  }
  actions(): readonly PreviewAction[] {
    return this.#instance?.actions() ?? [];
  }

  /** Dispose the current object and mount a fresh instance, starting its first action. */
  selectObject(index: number) {
    if (index < 0 || index >= this.objects.length) return;
    this.#instance?.dispose();
    this.#objectIndex = index;
    this.#instance = new ObjectInstance(this.objects[index], this.registry);
    this.#players = this.#instance.capabilities<ClipPlayer>(CLIP_PLAYER);
    this.#player = this.#players[0];
    this.#playhead = undefined;
    this.#action = undefined;
    const [first] = this.actions();
    if (first) this.selectAction(first.name);
    else this.#notify();
  }

  /** Invoke one of the object's published actions and play it from the beginning. */
  selectAction(name: string) {
    if (!this.#instance) return;
    this.#instance.invoke(name);
    this.#action = name;
    // The action's clip may come from any of the object's sheets.
    this.#player = playerFor(this.#players, name) ?? this.#players[0];
    const clip = this.#player?.active();
    if (!clip) this.#playhead = undefined;
    else if (this.#playhead) this.#playhead.load(clip);
    else this.#playhead = new Playhead(clip);
    this.#notify();
  }

  run(command: string) {
    const handler = this.commands.get(command);
    if (!handler) throw new Error(`Unknown preview command "${command}".`);
    handler();
    this.#notify();
  }

  /** Advance the playhead by elapsed preview time. */
  advance(seconds: number) {
    this.#playhead?.advance(seconds);
    this.#notify();
  }

  onChange(listener: () => void) {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  dispose() {
    this.#instance?.dispose();
    this.#instance = undefined;
    this.#listeners.clear();
  }

  #nudgeAction(direction: 1 | -1) {
    const actions = this.actions();
    if (actions.length === 0) return;
    const current = actions.findIndex(({ name }) => name === this.#action);
    this.selectAction(actions[this.#wrap(current + direction, actions.length)].name);
  }

  #wrap(index: number, count: number) {
    return (index + count) % count;
  }

  #notify() {
    for (const listener of this.#listeners) listener();
  }
}
