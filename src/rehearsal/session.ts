import { TIMELINE_FPS, type Frame } from "../blocking/types";
import { evaluateScene, type OpeningPose, type SceneState } from "../performance/evaluate";
import type { Cue, MoveCue } from "../screenplay/cues";
import { positionAt } from "../screenplay/evaluate";
import type { ActorMoves } from "./compile";

/** Where an actor is in the rehearsal. */
type Phase = "offstage" | "entering" | "onstage" | "exiting";

/** Which moves each phase allows, by move name. */
const allowed: Record<Phase, ReadonlySet<keyof Omit<ActorMoves, "label">>> = {
  offstage: new Set(["bringOn"]),
  entering: new Set(),
  onstage: new Set(["sendOffLeft", "sendOffRight"]),
  exiting: new Set(),
};

/** The phase a move starts, and the phase it ends in. */
const transitions: Record<keyof Omit<ActorMoves, "label">, readonly [Phase, Phase]> = {
  bringOn: ["entering", "onstage"],
  sendOffLeft: ["exiting", "offstage"],
  sendOffRight: ["exiting", "offstage"],
};

/**
 * Dev Two's rehearsal: a running clock, the cues played so far, and who holds the onstage mark.
 * Pressing a control schedules that actor's compiled move from the current frame. Only one
 * actor may be on (or on the way on or off) at a time; the stage evaluates the cues as usual.
 */
export class RehearsalSession {
  #clock = 0;
  #cues: Cue[] = [];
  #phases = new Map<string, Phase>();
  #arrivals = new Map<string, { at: Frame; phase: Phase }>();
  /** The actor holding the onstage mark, from Bring On until their exit completes. */
  #occupant: string | undefined;
  readonly #listeners = new Set<() => void>();
  readonly openings: ReadonlyMap<string, OpeningPose>;
  readonly commands: ReadonlyMap<string, () => void>;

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
    for (const actor of moves.keys()) this.#phases.set(actor, "offstage");
    this.commands = new Map(
      [...moves.keys()].flatMap((actor) =>
        (Object.keys(transitions) as (keyof typeof transitions)[]).map((move) => [
          RehearsalSession.command(actor, move),
          () => this.#start(actor, move),
        ]),
      ),
    );
  }

  /** The command name for one actor's move, such as "bringOn:sonic". */
  static command(actor: string, move: keyof typeof transitions) {
    return `${move}:${actor}`;
  }

  get frame(): Frame {
    return Math.floor(this.#clock);
  }

  /** Whether a move can start now: right phase, and the onstage mark is free or theirs. */
  canStart(actor: string, move: keyof typeof transitions) {
    const phase = this.#phases.get(actor);
    if (!phase || !allowed[phase].has(move)) return false;
    return this.#occupant === undefined || this.#occupant === actor;
  }

  state(): SceneState {
    return evaluateScene(this.#cues, this.openings, this.frame);
  }

  run(command: string) {
    const handler = this.commands.get(command);
    if (!handler) throw new Error(`Unknown rehearsal command "${command}".`);
    handler();
    this.#notify();
  }

  advance(seconds: number) {
    this.#clock += seconds * TIMELINE_FPS;
    for (const [actor, { at, phase }] of this.#arrivals) {
      if (this.frame < at) continue;
      this.#arrivals.delete(actor);
      this.#phases.set(actor, phase);
      if (phase === "offstage") this.#occupant = undefined;
    }
    this.#notify();
  }

  onChange(listener: () => void) {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  #start(actor: string, move: keyof typeof transitions) {
    if (!this.canStart(actor, move)) return;
    const template: MoveCue = this.moves.get(actor)![move];
    const start = this.frame;
    const duration = template.arrive - template.start;
    // Start wherever the actor is now; an offstage actor starts from the move's own mark.
    const here = positionAt(this.#cues, actor, start, undefined);
    const cue: MoveCue = {
      ...template,
      beat: `${template.beat}@${start}`,
      start,
      arrive: start + duration,
      from: here ?? template.from,
    };
    this.#cues.push(cue);
    const [during, after] = transitions[move];
    this.#phases.set(actor, during);
    this.#arrivals.set(actor, { at: cue.arrive, phase: after });
    this.#occupant = actor;
  }

  #notify() {
    for (const listener of this.#listeners) listener();
  }
}
