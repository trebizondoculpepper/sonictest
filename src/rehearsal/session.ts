import { TIMELINE_FPS, type Frame } from "../blocking/types";
import {
  evaluateScene,
  type ActorBehaviours,
  type OpeningPose,
  type SceneState,
} from "../performance/evaluate";
import type { Cue, EscapeCue, MoveCue, ScatterCue } from "../screenplay/cues";
import { positionAt } from "../screenplay/evaluate";
import type { MarkPosition } from "../sets/marks";
import type { ActorMoves } from "./compile";

/** How to replay a compiled cue from a new frame, and when it ends, by cue type. */
interface Replay {
  retime(cue: Cue, start: Frame, here: MarkPosition | undefined): Cue;
  end(cue: Cue, behaviours: ActorBehaviours): Frame;
}

const replays: Partial<Record<Cue["type"], Replay>> = {
  entrance: {
    // Start wherever the actor is now; an offstage actor starts from the move's own mark.
    retime: (cue, start, here) => {
      const move = cue as MoveCue;
      return {
        ...move,
        start,
        arrive: start + (move.arrive - move.start),
        from: here ?? move.from,
      };
    },
    end: (cue) => (cue as MoveCue).arrive,
  },
  exit: {
    retime: (cue, start, here) => {
      const move = cue as MoveCue;
      return {
        ...move,
        start,
        arrive: start + (move.arrive - move.start),
        from: here ?? move.from,
      };
    },
    end: (cue) => (cue as MoveCue).arrive,
  },
  // A burst releases from wherever its emitter is now.
  scatter: {
    retime: (cue, start, here) => {
      const release = cue as ScatterCue;
      if (!here)
        throw new Error(`${release.emitter} is offstage and can't release ${release.actor}.`);
      return { ...release, start, release: here };
    },
    end: (cue, { scatter }) => scatter?.end(cue as ScatterCue) ?? (cue as ScatterCue).start,
  },
  escape: {
    retime: (cue, start) => ({ ...(cue as EscapeCue), start }),
    end: (cue, { escape }) => escape?.end(cue as EscapeCue) ?? (cue as EscapeCue).start,
  },
};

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
    readonly behaviours: ReadonlyMap<string, ActorBehaviours> = new Map(),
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
    return evaluateScene(this.#cues, this.openings, this.frame, this.behaviours);
  }

  /**
   * Play a compiled move from the current frame. Returns the scheduled cue and the frame it
   * finishes, so controllers can tell when the actor arrives.
   */
  play(template: Cue): { cue: Cue; end: Frame } {
    const replay = replays[template.type];
    if (!replay) throw new Error(`Dev Two cannot replay a "${template.type}" cue.`);
    const start = this.frame;
    // Most moves start from where their actor is; a burst starts from where its emitter is.
    const anchor = template.type === "scatter" ? template.emitter : template.actor;
    const here =
      anchor === undefined
        ? undefined
        : positionAt(this.#cues, anchor, start, undefined, this.behaviours.get(anchor));
    const cue = { ...replay.retime(template, start, here), beat: `${template.beat}@${start}` };
    this.#cues.push(cue);
    this.#notify();
    return { cue, end: replay.end(cue, this.behaviours.get(cue.actor ?? "") ?? {}) };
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
