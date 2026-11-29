import type { Frame } from "../blocking/types";
import type { TraitDefinition } from "../traits/host";
import type { RehearsalContext } from "./traits";

/** One move's rule: the phases it may start from, the phase while moving, and after. */
export interface MoveRule {
  /** A move name some actors have, such as bringOn or escapeLeft. */
  readonly move: string;
  readonly from: readonly string[];
  readonly during: string;
  readonly after: string;
}

export interface OccupancySettings {
  /** Every actor's starting phase. */
  readonly initial: string;
  /** Phases in which the actor holds their spot. */
  readonly holding: readonly string[];
  readonly rules: readonly MoveRule[];
}

/**
 * Stage Occupancy: a controller that decides which moves each actor may start. Each actor has a
 * phase and a spot; a move may start only from its configured phases, and only while no other
 * actor holds the same spot. It publishes one command per actor and move, named "move:actor", and plays
 * the actor's compiled move on the stage when used.
 */
export const stageOccupancy: TraitDefinition<OccupancySettings, RehearsalContext> = {
  type: "stage-occupancy",
  mount(settings, { session: stage, board }) {
    const phases = new Map(
      [...stage.moves].map(([actor, { phase }]) => [actor, phase ?? settings.initial]),
    );
    const arrivals = new Map<string, { at: Frame; phase: string }>();
    const holding = new Set(settings.holding);
    const occupant = (mark: string) =>
      [...phases].find(
        ([actor, phase]) =>
          stage.moves.get(actor)?.mark === mark && (holding.has(phase) || arrivals.has(actor)),
      )?.[0];

    const unregister = [...stage.moves].flatMap(([actor, { moves, mark }]) =>
      settings.rules
        .filter(({ move }) => moves.has(move))
        .map((rule) =>
          board.register(`${rule.move}:${actor}`, {
            enabled: () => {
              const holder = occupant(mark);
              return (
                rule.from.includes(phases.get(actor)!) && (holder === undefined || holder === actor)
              );
            },
            run() {
              if (!this.enabled()) return;
              phases.set(actor, rule.during);
              const { end } = stage.play(moves.get(rule.move)!);
              arrivals.set(actor, { at: end, phase: rule.after });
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
