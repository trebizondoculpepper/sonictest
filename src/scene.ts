import * as THREE from "three";
import { createActor } from "./actor";
import { createCamera, SHOT_DURATION, trackingShot } from "./camera";
import { addSetScenery } from "./sets/build";
import { greenHillDay } from "./sets/green-hill-day";

export async function mountScene(
  viewport: HTMLElement,
  play: HTMLButtonElement,
  truck: HTMLInputElement,
  dolly: HTMLInputElement,
  orbit: HTMLInputElement,
  orbitAngle: HTMLOutputElement,
) {
  const scene = new THREE.Scene();
  const [actor, updateScenery] = await Promise.all([
    createActor(),
    addSetScenery(scene, greenHillDay),
  ]);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.domElement.setAttribute(
    "aria-label",
    "A sprite walking through a layered tropical hillside",
  );
  renderer.domElement.setAttribute("role", "img");
  viewport.replaceChildren(renderer.domElement);

  scene.add(actor.sprite);
  const rig = createCamera(greenHillDay.referenceCamera);
  new ResizeObserver(() => {
    const { clientWidth: width, clientHeight: height } = viewport;
    if (height === 0 || width === 0) return;
    rig.camera.aspect = width / height;
    rig.camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  }).observe(viewport);

  const movementKeys = new Map([
    ["ArrowLeft", -1],
    ["a", -1],
    ["ArrowRight", 1],
    ["d", 1],
  ]);
  const held = new Set<string>();
  let actorX = 0;
  let shotStart: number | undefined;

  function stopShot() {
    shotStart = undefined;
    play.textContent = "Play tracking shot";
  }

  window.addEventListener("keydown", (event) => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (
      !movementKeys.has(key) ||
      event.target instanceof HTMLInputElement ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey
    )
      return;
    event.preventDefault();
    stopShot();
    held.add(key);
  });
  window.addEventListener("keyup", (event) => {
    held.delete(event.key.length === 1 ? event.key.toLowerCase() : event.key);
  });
  window.addEventListener("blur", () => held.clear());

  for (const input of [truck, dolly]) input.addEventListener("input", stopShot);
  orbit.addEventListener("input", () => {
    orbitAngle.value = `${orbit.value}°`;
    orbit.setAttribute("aria-valuetext", `${orbit.value} degrees`);
  });
  play.addEventListener("click", () => {
    if (shotStart !== undefined) {
      stopShot();
      return;
    }
    shotStart = performance.now();
    play.textContent = "Stop tracking shot";
  });
  for (const control of [play, truck, dolly, orbit]) control.disabled = false;

  const start = performance.now();
  let previous = start;
  renderer.setAnimationLoop((now) => {
    const dt = Math.min(0.05, Math.max(0, (now - previous) / 1000));
    previous = now;
    const previousX = actorX;
    if (shotStart !== undefined) {
      const elapsed = Math.max(0, (now - shotStart) / 1000);
      const shot = trackingShot(elapsed);
      actorX = shot.actorX;
      truck.value = String(shot.cameraX);
      dolly.value = String(shot.distance);
      if (elapsed >= SHOT_DURATION) stopShot();
      actor.update(actorX, 1, dt);
    } else {
      const direction = Math.sign(
        [...held].reduce((sum, key) => sum + (movementKeys.get(key) ?? 0), 0),
      );
      actorX = THREE.MathUtils.clamp(actorX + direction * dt * 2.6, -12, 12);
      actor.update(actorX, actorX - previousX, dt);
    }
    rig.position(truck.valueAsNumber, dolly.valueAsNumber, orbit.valueAsNumber);
    updateScenery(Math.max(0, (now - start) / 1000));
    renderer.render(scene, rig.camera);
  });
}
