import * as THREE from "three";
import { type Clip, frameCount } from "../animation/clip";
import { objectDefinitions } from "../objects";
import { Playhead } from "../preview/playhead";
import { isolateFrame } from "../sprites/isolate";
import { sheetAssets } from "../sprites/assets";
import {
  animationClips,
  CLIP_PLAYER,
  type ClipPlayer,
  type SheetSettings,
} from "../traits/animation-clips";
import { ObjectInstance, TraitRegistry } from "../traits/host";

/** Sheet pixels per world unit is 1; the camera shows this many sheet pixels vertically. */
const VIEW_HEIGHT = 96;
const GROUND_Y = -28;

const registry = new TraitRegistry().register(animationClips());

/** Decoded sheets and their per-frame textures, shared across objects in the room. */
class FrameTextures {
  readonly #sheets = new Map<string, Promise<ImageData>>();
  readonly #textures = new Map<string, THREE.Texture>();

  async texture(sheet: SheetSettings, clip: Clip, index: number) {
    const { rect } = clip.frames[index];
    const key = `${sheet.asset}:${rect.x},${rect.y},${rect.width},${rect.height}`;
    const cached = this.#textures.get(key);
    if (cached) return cached;
    const pixels = await this.#sheet(sheet.asset);
    const at = (sheet.backgroundPixel[1] * pixels.width + sheet.backgroundPixel[0]) * 4;
    const background = [pixels.data[at], pixels.data[at + 1], pixels.data[at + 2]] as const;
    const frame = isolateFrame(pixels, rect, background);
    const canvas = document.createElement("canvas");
    canvas.width = frame.width;
    canvas.height = frame.height;
    canvas
      .getContext("2d")!
      .putImageData(new ImageData(new Uint8ClampedArray(frame.data), frame.width), 0, 0);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.magFilter = texture.minFilter = THREE.NearestFilter;
    texture.generateMipmaps = false;
    this.#textures.set(key, texture);
    return texture;
  }

  #sheet(asset: string) {
    let loading = this.#sheets.get(asset);
    if (!loading) {
      const url = sheetAssets.get(asset);
      if (!url) throw new Error(`Unknown sprite sheet "${asset}".`);
      loading = (async () => {
        const image = new Image();
        image.src = url;
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = image.width;
        canvas.height = image.height;
        const context = canvas.getContext("2d", { willReadFrequently: true })!;
        context.drawImage(image, 0, 0);
        return context.getImageData(0, 0, image.width, image.height);
      })();
      this.#sheets.set(asset, loading);
    }
    return loading;
  }

  dispose() {
    for (const texture of this.#textures.values()) texture.dispose();
  }
}

function option(value: string, label: string) {
  const element = document.createElement("option");
  element.value = value;
  element.textContent = label;
  return element;
}

/** Move a <select> by one option, wrapping, and report the change. */
function nudge(select: HTMLSelectElement, direction: 1 | -1) {
  const count = select.options.length;
  if (count === 0) return;
  select.selectedIndex = (select.selectedIndex + direction + count) % count;
  select.dispatchEvent(new Event("change"));
}

export async function mountDevOne(root: HTMLElement) {
  const find = <T extends Element>(selector: string) => root.querySelector<T>(selector)!;
  const viewport = find<HTMLElement>("#viewport");
  const objectPicker = find<HTMLSelectElement>("#object");
  const actionPicker = find<HTMLSelectElement>("#action");
  const playButton = find<HTMLButtonElement>("#play-pause");
  const counter = find<HTMLOutputElement>("#frame-counter");
  const loopButton = find<HTMLButtonElement>("#loop-mode");

  const renderer = new THREE.WebGLRenderer({ antialias: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.domElement.setAttribute("role", "img");
  renderer.domElement.setAttribute("aria-label", "The selected object playing its action");
  viewport.replaceChildren(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#2b5d6e");
  const camera = new THREE.OrthographicCamera(-1, 1, VIEW_HEIGHT / 2, -VIEW_HEIGHT / 2, 0.1, 10);
  camera.position.z = 5;
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(400, 1),
    new THREE.MeshBasicMaterial({ color: "#a9e986" }),
  );
  ground.position.set(0, GROUND_Y - 0.5, -1);
  scene.add(ground);
  const sprite = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.5 }),
  );
  scene.add(sprite);

  new ResizeObserver(() => {
    const { clientWidth: width, clientHeight: height } = viewport;
    if (width === 0 || height === 0) return;
    const halfWidth = (VIEW_HEIGHT / 2) * (width / height);
    camera.left = -halfWidth;
    camera.right = halfWidth;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  }).observe(viewport);

  const textures = new FrameTextures();
  let instance: ObjectInstance | undefined;
  let player: ClipPlayer | undefined;
  let playhead: Playhead | undefined;
  let shown = "";

  function selectObject(index: number) {
    instance?.dispose();
    instance = new ObjectInstance(objectDefinitions[index], registry);
    player = instance.capability<ClipPlayer>(CLIP_PLAYER);
    playhead = undefined;
    actionPicker.replaceChildren(
      ...instance.actions().map(({ name, label }) => option(name, label)),
    );
    selectAction();
  }

  function selectAction() {
    if (!instance || actionPicker.value === "") return;
    instance.invoke(actionPicker.value);
    const clip = player?.active();
    if (!clip) {
      playhead = undefined;
      return;
    }
    if (playhead) playhead.load(clip);
    else playhead = new Playhead(clip);
  }

  objectPicker.replaceChildren(
    ...objectDefinitions.map(({ label }, index) => option(String(index), label)),
  );
  objectPicker.addEventListener("change", () => selectObject(Number(objectPicker.value)));
  actionPicker.addEventListener("change", selectAction);
  playButton.addEventListener("click", () => playhead?.togglePlay());
  find("#restart").addEventListener("click", () => playhead?.restart());
  find("#previous-frame").addEventListener("click", () => playhead?.step(-1));
  find("#next-frame").addEventListener("click", () => playhead?.step(1));
  loopButton.addEventListener("click", () => playhead?.cycleOverride());

  const keys = new Map<string, () => void>([
    ["ArrowUp", () => nudge(objectPicker, -1)],
    ["ArrowDown", () => nudge(objectPicker, 1)],
    ["ArrowLeft", () => nudge(actionPicker, -1)],
    ["ArrowRight", () => nudge(actionPicker, 1)],
    [" ", () => playhead?.togglePlay()],
    ["r", () => playhead?.restart()],
    [",", () => playhead?.step(-1)],
    [".", () => playhead?.step(1)],
    ["l", () => playhead?.cycleOverride()],
  ]);
  window.addEventListener("keydown", (event) => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    const action = keys.get(key);
    if (!action || event.metaKey || event.ctrlKey || event.altKey) return;
    event.preventDefault();
    action();
  });

  selectObject(0);
  for (const control of root.querySelectorAll<HTMLButtonElement | HTMLSelectElement>(
    "button, select",
  )) {
    control.disabled = false;
  }

  let previous = performance.now();
  renderer.setAnimationLoop((now) => {
    const seconds = Math.min(0.1, Math.max(0, (now - previous) / 1000));
    previous = now;
    if (!playhead || !player?.sheet) {
      sprite.visible = false;
      counter.value = "No frames";
      renderer.render(scene, camera);
      return;
    }
    playhead.advance(seconds);
    const clip = playhead.effectiveClip;
    const sample = playhead.sample();
    const { rect } = sample.frame;
    const key = `${player.sheet.asset}:${rect.x},${rect.y},${rect.width},${rect.height}`;
    if (key !== shown) {
      shown = key;
      void textures.texture(player.sheet, clip, sample.index).then((texture) => {
        if (shown !== key) return;
        (sprite.material as THREE.MeshBasicMaterial).map = texture;
        (sprite.material as THREE.MeshBasicMaterial).needsUpdate = true;
        sprite.visible = true;
      });
    }
    // Place the frame so its anchor (centre, on the clip baseline) sits on the ground line.
    sprite.scale.set(rect.width, rect.height, 1);
    sprite.position.set(
      rect.x + rect.width / 2 - sample.anchor.x,
      GROUND_Y + sample.anchor.y - (rect.y + rect.height / 2),
      0,
    );
    counter.value = `${clip.label} ${sample.index + 1} / ${frameCount(clip)}`;
    playButton.textContent = playhead.playing ? "Pause" : "Play";
    loopButton.textContent = `Loop: ${playhead.override} (${clip.loop ? "loops" : "plays once"})`;
    renderer.render(scene, camera);
  });
}
