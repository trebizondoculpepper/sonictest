import type { Frame } from "../blocking/types";
import type { TraitDefinition } from "../traits/host";

/** Where a camera rig puts the camera: sideways position, distance and orbit angle. */
export interface CameraPose {
  readonly truck: number;
  readonly dolly: number;
  readonly orbit: number;
}

/** A rig's evaluated pose at a shot frame. */
export type CameraController = (frame: Frame) => CameraPose;
export const CAMERA_CONTROLLER = "camera-controller";

/** Fixed Framing: holds one pose for the whole shot. */
export const fixedFraming: TraitDefinition<CameraPose> = {
  type: "fixed-framing",
  mount(pose) {
    const controller: CameraController = () => pose;
    return { capabilities: { [CAMERA_CONTROLLER]: controller } };
  },
};
