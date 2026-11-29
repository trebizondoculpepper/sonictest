import { TIMELINE_FPS, type Frame } from "../blocking/types";
import {
  evaluateScene,
  type ActorBehaviours,
  type OpeningPose,
  type SceneState,
} from "../performance/evaluate";
import type {
  Cue,
  EscapeCue,
  FreezeCue,
  GestureCue,
  MoveCue,
  ScatterCue,
} from "../screenplay/cues";
import { positionAt } from "../screenplay/evaluate";
import type { MarkPosition } from "../sets/marks";
import type { ActorMoves } from "./compile";

/** A rehearsable move: one compiled cue, or a sequence replayed with its authored offsets. */
export type Move = Cue | readonly Cue[];

/** How to replay a compiled cue from a new frame, and when it ends, by cue type. */
interface Replay {
  /** The frame the compiled cue starts on, to keep a sequence's cues apart when replayed. */
  at(cue: Cue): Frame;
  retime(cue: Cue, start: Frame, here: MarkPosition | undefined): Cue;
  end(cue: Cue, behaviours: ActorBehaviours): Frame;
}

const replays: Partial<Record<Cue["type"], Replay>> = {
  // A gesture plays in place for its authored length.
  gesture: {
    at: (cue) => (cue as GestureCue).start,
    retime: (cue, start) => {
      const gesture = cue as GestureCue;
      return { ...gesture, start, end: start + (gesture.end - gesture.start) };
    },
    end: (cue) => (cue as GestureCue).end,
  },
  // A freeze holds whatever is showing on its frame.
  freeze: {
    at: (cue) => (cue as FreezeCue).at,
    retime: (cue, start) => ({ ...(cue as FreezeCue), at: start }),
    end: (cue) => (cue as FreezeCue).at,
  },
  entrance: {
    at: (cue) => (cue as MoveCue).start,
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
    at: (cue) => (cue as MoveCue).start,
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
    at: (cue) => (cue as ScatterCue).start,
    retime: (cue, start, here) => {
      const release = cue as ScatterCue;
      if (!here)
        throw new Error(`${release.emitter} is offstage and can't release ${release.actor}.`);
      return { ...release, start, release: here };
    },
    end: (cue, { scatter }) => scatter?.end(cue as ScatterCue) ?? (cue as ScatterCue).start,
  },
  escape: {
    at: (cue) => (cue as EscapeCue).start,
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
    // Actors start offstage; a prop placed by blocking starts on its mark.
    this.openings = new Map(
      [...moves].map(([actor, { opening }]) => [
        actor,
        opening ?? { position: undefined, cycle: "idle", facing: "right" as const },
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
  play(move: Move): { cue: Cue; end: Frame } {
    const sequence: readonly Cue[] = Array.isArray(move) ? move : [move as Cue];
    const replayOf = (cue: Cue) => {
      const replay = replays[cue.type];
      if (!replay) throw new Error(`Dev Two cannot replay a "${cue.type}" cue.`);
      return replay;
    };
    const start = this.frame;
    const first = replayOf(sequence[0]).at(sequence[0]);
    let last: { cue: Cue; end: Frame } | undefined;
    for (const template of sequence) {
      const replay = replayOf(template);
      // Each cue keeps its authored offset from the first.
      const at = start + replay.at(template) - first;
      // Most moves start from where their actor is; a burst starts from where its emitter is.
      const anchor = template.type === "scatter" ? template.emitter : template.actor;
      const here =
        anchor === undefined
          ? undefined
          : positionAt(
              this.#cues,
              anchor,
              at,
              this.openings.get(anchor)?.position,
              this.behaviours.get(anchor),
            );
      const cue = { ...replay.retime(template, at, here), beat: `${template.beat}@${at}` };
      this.#cues.push(cue);
      const end = replay.end(cue, this.behaviours.get(cue.actor ?? "") ?? {});
      if (!last || end >= last.end) last = { cue, end };
    }
    this.#notify();
    return last!;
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
