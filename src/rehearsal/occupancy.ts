import type { Frame } from "../blocking/types";
import type { TraitDefinition } from "../traits/host";
import type { ActorMoves } from "./compile";
import type { RehearsalContext } from "./traits";

type MoveName = keyof Omit<ActorMoves, "label">;

/** One move's rule: the phases it may start from, the phase while moving, and after. */
export interface MoveRule {
  readonly move: MoveName;
  readonly from: readonly string[];
  readonly during: string;
  readonly after: string;
}

export interface OccupancySettings {
  /** Every actor's starting phase. */
  readonly initial: string;
  /** Phases in which the actor holds the shared onstage mark. */
  readonly holding: readonly string[];
  readonly rules: readonly MoveRule[];
}

/**
 * Stage Occupancy: a controller that decides which moves each actor may start. Each actor has a
 * phase; a move may start only from its configured phases, and only while no other actor holds
 * the shared mark. It publishes one command per actor and move, named "move:actor", and plays
 * the actor's compiled move on the stage when used.
 */
export const stageOccupancy: TraitDefinition<OccupancySettings, RehearsalContext> = {
  type: "stage-occupancy",
  mount(settings, { session: stage, board }) {
    const phases = new Map([...stage.moves.keys()].map((actor) => [actor, settings.initial]));
    const arrivals = new Map<string, { at: Frame; phase: string }>();
    const holding = new Set(settings.holding);
    const occupant = () =>
      [...phases].find(([actor, phase]) => holding.has(phase) || arrivals.has(actor))?.[0];

    const unregister = [...stage.moves].flatMap(([actor, moves]) =>
      settings.rules.map((rule) =>
        board.register(`${rule.move}:${actor}`, {
          enabled: () => {
            const holder = occupant();
            return (
              rule.from.includes(phases.get(actor)!) && (holder === undefined || holder === actor)
            );
          },
          run() {
            if (!this.enabled()) return;
            phases.set(actor, rule.during);
            const cue = stage.play(moves[rule.move]);
            arrivals.set(actor, { at: cue.arrive, phase: rule.after });
          },
        }),
      ),
    );

    // Complete moves whose arrival frame has passed.
    const stop = stage.onChange(() => {
      for (const [actor, { at, phase }] of arrivals) {
        if (stage.frame < at) continue;
        arrivals.delete(actor);
        phases.set(actor, phase);
      }
    });

    return {
      dispose() {
        stop();
        for (const remove of unregister) remove();
      },
    };
  },
};
