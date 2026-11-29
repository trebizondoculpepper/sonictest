import { greenHillDay } from "../sets/green-hill-day";
import { ObjectInstance, TraitRegistry, type ObjectDefinition } from "../traits/host";
import { CAMERA_CONTROLLER, fixedFraming, type CameraController } from "./fixed-framing";

const { truck, dolly, orbit } = greenHillDay.referenceCamera;

/** The fixed wide shot: the set's reference framing, held. */
export const wideRig: ObjectDefinition = {
  id: "wide",
  label: "Wide",
  traits: [{ trait: "fixed-framing", settings: { truck, dolly, orbit } }],
};

/** Camera rigs a shot can select by ID. */
export const cameraRigs: readonly ObjectDefinition[] = [wideRig];

/** Every trait a camera rig may declare. */
export function cameraTraitRegistry() {
  return new TraitRegistry().register(fixedFraming);
}

/** Mount a rig by ID and return its controller, or undefined if no such rig exists. */
export function mountRig(id: string) {
  const definition = cameraRigs.find((rig) => rig.id === id);
  if (!definition) return undefined;
  const rig = new ObjectInstance(definition, cameraTraitRegistry());
  const controller = rig.capability<CameraController>(CAMERA_CONTROLLER);
  return controller ? { rig, controller } : undefined;
}
