import { TIMELINE_FPS, type Frame } from "../blocking/types";
import { evaluateScene, type OpeningPose, type SceneState } from "../performance/evaluate";
import type { Cue, MoveCue } from "../screenplay/cues";
import { positionAt } from "../screenplay/evaluate";
import type { ActorMoves } from "./compile";

/**
 * Dev Two's stage service: a running clock, the cues played so far, and each actor's compiled
 * moves. It holds no rehearsal policy; controller traits decide which moves to play and when.
 */
export class RehearsalStage {
  #clock = 0;
  readonly #cues: Cue[] = [];
  readonly #listeners = new Set<() => void>();
  readonly openings: ReadonlyMap<string, OpeningPose>;

  constructor(
    readonly moves: ReadonlyMap<string, ActorMoves>,
    readonly camera: string,
  ) {
    this.openings = new Map(
      [...moves.keys()].map((actor) => [
        actor,
        { position: undefined, cycle: "idle", facing: "right" as const },
      ]),
    );
  }

  get frame(): Frame {
    return Math.floor(this.#clock);
  }

  state(): SceneState {
    return evaluateScene(this.#cues, this.openings, this.frame);
  }

  /**
   * Play a compiled move from the current frame, starting wherever the actor is now (an
   * offstage actor starts from the move's own mark). Returns the scheduled cue.
   */
  play(template: MoveCue): MoveCue {
    const start = this.frame;
    const here = positionAt(this.#cues, template.actor, start, undefined);
    const cue: MoveCue = {
      ...template,
      beat: `${template.beat}@${start}`,
      start,
      arrive: start + (template.arrive - template.start),
      from: here ?? template.from,
    };
    this.#cues.push(cue);
    this.#notify();
    return cue;
  }

  advance(seconds: number) {
    this.#clock += seconds * TIMELINE_FPS;
    this.#notify();
  }

  onChange(listener: () => void) {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  #notify() {
    for (const listener of this.#listeners) listener();
  }
}

/** A named control: what it does, and whether it can be used right now. */
export interface BoardCommand {
  run(): void;
  enabled(): boolean;
}

/** Where controller traits publish commands and control traits find them, by name. */
export class CommandBoard {
  readonly #commands = new Map<string, BoardCommand>();

  register(name: string, command: BoardCommand) {
    if (this.#commands.has(name)) throw new Error(`Command "${name}" is already registered.`);
    this.#commands.set(name, command);
    return () => this.#commands.delete(name);
  }

  get(name: string) {
    return this.#commands.get(name);
  }
}
