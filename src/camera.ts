import { MathUtils, PerspectiveCamera } from "three";

export const SHOT_DURATION = 5;

export function trackingShot(seconds: number) {
  const progress = MathUtils.clamp(seconds / SHOT_DURATION, 0, 1);
  const eased = progress * progress * (3 - 2 * progress);
  return {
    actorX: -4 + progress * 8,
    cameraX: -5 + eased * 10,
    distance: 20 - Math.sin((Math.PI * progress) / 2) * 3,
  };
}

export function createCamera() {
  const camera = new PerspectiveCamera(40, 1, 0.1, 120);
  return {
    camera,
    position(x: number, distance: number, orbitDegrees: number) {
      const angle = MathUtils.degToRad(orbitDegrees);
      camera.position.set(x + distance * Math.sin(angle), 0.7, distance * Math.cos(angle));
      camera.lookAt(x, 0.7, 0);
    },
  };
}
