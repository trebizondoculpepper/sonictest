import { BURST, type Burster } from "../traits/particle-burst";
import { IMPACT, type Impact } from "../traits/impact";
import { IN_PLACE_ACTION, type InPlaceAction } from "../traits/in-place-action";
import { TUMBLE, type Tumbler } from "../traits/tumble";
import type { ActorCapabilities } from "../screenplay/compile";
import { ObjectInstance, type ObjectDefinition } from "../traits/host";
import { objectTraitRegistry } from "./traits";
import type { ActorBehaviours } from "../performance/evaluate";
import { ESCAPE_ANIMATION, type EscapeAnimator } from "../traits/escape-animation";
import { ESCAPE_MOVEMENT, type EscapeTrajectory } from "../traits/escape-movement";

import { GESTURE, type GesturePlayer } from "../traits/gesture";
import { SCATTER, type Scatterer } from "../traits/scatter";
import { RELEASES, type Releases } from "../traits/releases";
import { HOLD, type Hold } from "../traits/hold";
import { RING_BALANCE, type RingBalance } from "../traits/ring-balance";
import { REST_POSE, type RestPose } from "../traits/rest-pose";

/** Each definition's animation cycles (the actions its traits publish) and capability names. */
export function actorCapabilities(
  definitions: readonly ObjectDefinition[],
): Map<string, ActorCapabilities> {
  const registry = objectTraitRegistry();
  return new Map(
    definitions.map((definition) => {
      const instance = new ObjectInstance(definition, registry);
      const cycles = new Set(instance.actions().map(({ name }) => name));
      const capabilities = instance.capabilityNames();
      const releases = instance.capability<Releases>(RELEASES)?.prop;
      const impact = instance.capability<Impact>(IMPACT);
      instance.dispose();
      return [
        definition.id,
        {
          cycles,
          capabilities,
          ...(releases ? { releases } : {}),
          ...(impact ? { impact } : {}),
        },
      ];
    }),
  );
}

/** Behaviours for a scene, owning the trait instances they come from. */
export interface OwnedBehaviours {
  readonly behaviours: ReadonlyMap<string, ActorBehaviours>;
  /** Dispose every mounted trait instance; call when the room or session ends. */
  dispose(): void;
}

/**
 * What each definition's traits contribute to scene evaluation, by capability. The instances
 * stay mounted for the session that uses them and are disposed through the returned owner.
 */
export function actorBehaviours(definitions: readonly ObjectDefinition[]): OwnedBehaviours {
  const registry = objectTraitRegistry();
  const instances = definitions.map(
    (definition) => [definition.id, new ObjectInstance(definition, registry)] as const,
  );
  return {
    behaviours: new Map(
      instances.map(([id, instance]) => [
        id,
        {
          gesture: instance.capability<GesturePlayer>(GESTURE),
          escape: instance.capability<EscapeTrajectory>(ESCAPE_MOVEMENT),
          escapePose: instance.capability<EscapeAnimator>(ESCAPE_ANIMATION),
          tumble: instance.capability<Tumbler>(TUMBLE),
          burst: instance.capability<Burster>(BURST),
          inPlaceAction: instance.capability<InPlaceAction>(IN_PLACE_ACTION),
          scatter: instance.capability<Scatterer>(SCATTER),
          releases: instance.capability<Releases>(RELEASES),
          hold: instance.capability<Hold>(HOLD),
          ringBalance: instance.capability<RingBalance>(RING_BALANCE),
          rest: instance.capability<RestPose>(REST_POSE)?.cycle,
        },
      ]),
    ),
    dispose() {
      for (const [, instance] of instances) instance.dispose();
    },
  };
}
