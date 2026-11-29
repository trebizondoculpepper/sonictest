// Reusable traits for preview rooms. Each one binds one kind of control to a PreviewSession
// and owns the cleanup of its listeners. A room declares which of them it uses, and how they
// are configured, in its own definition.
import * as THREE from "three";
import { frameCount } from "../animation/clip";
import type { PreviewSession } from "../preview/session";
import { FrameTextures } from "../sprites/textures";
import type { TraitDefinition, TraitRegistry } from "../traits/host";

/** What a room host gives its traits: where to find their elements, and the shared session. */
export interface RoomContext {
  readonly root: HTMLElement;
  readonly session: PreviewSession;
}

function element<T extends Element>(root: HTMLElement, selector: string) {
  const found = root.querySelector<T>(selector);
  if (!found) throw new Error(`Missing element ${selector}.`);
  return found;
}

function listen<K extends keyof HTMLElementEventMap>(
  target: HTMLElement | Window,
  type: K,
  handler: (event: HTMLElementEventMap[K]) => void,
) {
  target.addEventListener(type, handler as EventListener);
  return () => target.removeEventListener(type, handler as EventListener);
}

function option(value: string, label: string) {
  const item = document.createElement("option");
  item.value = value;
  item.textContent = label;
  return item;
}

/** A <select> listing the session's objects. */
export const objectPicker: TraitDefinition<{ select: string }, RoomContext> = {
  type: "object-picker",
  mount({ select }, { root, session }) {
    const picker = element<HTMLSelectElement>(root, select);
    picker.replaceChildren(
      ...session.objects.map(({ label }, index) => option(String(index), label)),
    );
    picker.disabled = false;
    const stopChange = listen(picker, "change", () => session.selectObject(Number(picker.value)));
    const stopSync = session.onChange(() => {
      picker.value = String(session.objectIndex);
    });
    return {
      dispose() {
        stopChange();
        stopSync();
      },
    };
  },
};

/** A <select> listing the actions the selected object publishes. */
export const actionPicker: TraitDefinition<{ select: string }, RoomContext> = {
  type: "action-picker",
  mount({ select }, { root, session }) {
    const picker = element<HTMLSelectElement>(root, select);
    let listed = "";
    const stopChange = listen(picker, "change", () => session.selectAction(picker.value));
    const stopSync = session.onChange(() => {
      const actions = session.actions();
      // Rebuild only when the selected object (and so its action list) changes.
      const key = `${session.objectIndex}:${actions.map(({ name }) => name).join(",")}`;
      if (key !== listed) {
        listed = key;
        picker.replaceChildren(...actions.map(({ name, label }) => option(name, label)));
      }
      picker.disabled = actions.length === 0;
      picker.value = session.action ?? "";
    });
    return {
      dispose() {
        stopChange();
        stopSync();
      },
    };
  },
};

/** Buttons that each run a named session command. */
export const commandButtons: TraitDefinition<
  { buttons: readonly { selector: string; command: string }[] },
  RoomContext
> = {
  type: "command-buttons",
  mount({ buttons }, { root, session }) {
    const stops = buttons.map(({ selector, command }) => {
      if (!session.commands.has(command)) throw new Error(`Unknown preview command "${command}".`);
      const button = element<HTMLButtonElement>(root, selector);
      button.disabled = false;
      return listen(button, "click", () => session.run(command));
    });
    return { dispose: () => stops.forEach((stop) => stop()) };
  },
};

/** Keys that each run a named session command. Native inputs and menus keep their keys. */
export const keyboardCommands: TraitDefinition<
  { keys: Readonly<Record<string, string>> },
  RoomContext
> = {
  type: "keyboard-commands",
  mount({ keys }, { session }) {
    for (const command of Object.values(keys)) {
      if (!session.commands.has(command)) throw new Error(`Unknown preview command "${command}".`);
    }
    const stop = listen(window, "keydown", (event) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, select, textarea, [contenteditable]")) return;
      if (event.key === " " && target?.closest("button")) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      const command = Object.hasOwn(keys, key) ? keys[key] : undefined;
      if (!command) return;
      event.preventDefault();
      session.run(command);
    });
    return { dispose: stop };
  },
};

/** The frame counter, play/pause label and loop-mode label. */
export const playbackReadout: TraitDefinition<
  { counter: string; playButton: string; loopButton: string },
  RoomContext
> = {
  type: "playback-readout",
  mount({ counter, playButton, loopButton }, { root, session }) {
    const counterOutput = element<HTMLOutputElement>(root, counter);
    const play = element<HTMLButtonElement>(root, playButton);
    const loop = element<HTMLButtonElement>(root, loopButton);
    const stop = session.onChange(() => {
      const playhead = session.playhead;
      if (!playhead) {
        counterOutput.value = "No frames";
        return;
      }
      const clip = playhead.effectiveClip;
      counterOutput.value = `${clip.label} ${playhead.sample().index + 1} / ${frameCount(clip)}`;
      play.textContent = playhead.playing ? "Pause" : "Play";
      loop.textContent = `Loop: ${playhead.override} (${clip.loop ? "loops" : "plays once"})`;
    });
    return { dispose: stop };
  },
};

/** Advances the session from browser time while the room is mounted. */
export const previewClock: TraitDefinition<{ maxStepSeconds: number }, RoomContext> = {
  type: "preview-clock",
  mount({ maxStepSeconds }, { session }) {
    let previous = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      session.advance(Math.min(maxStepSeconds, Math.max(0, (now - previous) / 1000)));
      previous = now;
      frame = requestAnimationFrame(tick);
    });
    return { dispose: () => cancelAnimationFrame(frame) };
  },
};

/**
 * Draws the session's current frame on a plain stage with a ground line, at an integer pixel
 * scale. Each frame is placed so its anchor (centre, on the clip baseline) sits on the ground.
 */
export const spriteStage: TraitDefinition<
  {
    viewport: string;
    pixelScale: number;
    groundFromBottom: number;
    background: string;
    groundColor: string;
  },
  RoomContext
> = {
  type: "sprite-stage",
  mount(settings, { root, session }) {
    const viewport = element<HTMLElement>(root, settings.viewport);
    const renderer = new THREE.WebGLRenderer({ antialias: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.domElement.setAttribute("role", "img");
    renderer.domElement.setAttribute("aria-label", "The selected object playing its action");
    viewport.replaceChildren(renderer.domElement);

    // One world unit is one sheet pixel. The camera shows viewport pixels / pixelScale units.
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(settings.background);
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
    camera.position.z = 5;
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ color: settings.groundColor }),
    );
    ground.position.set(0, -0.5, -1);
    scene.add(ground);
    const material = new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.5 });
    const sprite = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
    scene.add(sprite);
    const textures = new FrameTextures();

    const resize = new ResizeObserver(() => {
      const { clientWidth: width, clientHeight: height } = viewport;
      if (width === 0 || height === 0) return;
      const halfWidth = width / settings.pixelScale / 2;
      const halfHeight = height / settings.pixelScale / 2;
      const groundY = -halfHeight + settings.groundFromBottom;
      camera.left = -halfWidth;
      camera.right = halfWidth;
      camera.top = halfHeight - groundY;
      camera.bottom = -halfHeight - groundY;
      camera.updateProjectionMatrix();
      ground.scale.set(halfWidth * 2, 1, 1);
      renderer.setSize(width, height, false);
      draw();
    });
    resize.observe(viewport);

    function draw() {
      const playhead = session.playhead;
      const sheet = session.sheet;
      sprite.visible = false;
      if (playhead && sheet) {
        const sample = playhead.sample();
        const { rect } = sample.frame;
        const texture = textures.cached(sheet, rect);
        if (texture) {
          material.map = texture;
          material.needsUpdate = true;
          sprite.visible = true;
          sprite.scale.set(rect.width, rect.height, 1);
          sprite.position.set(
            rect.x + rect.width / 2 - sample.anchor.x,
            sample.anchor.y - (rect.y + rect.height / 2),
            0,
          );
        } else {
          void textures.load(sheet, rect).then(draw);
        }
      }
      renderer.render(scene, camera);
    }
    const stop = session.onChange(draw);

    return {
      dispose() {
        stop();
        resize.disconnect();
        textures.dispose();
        renderer.dispose();
      },
    };
  },
};

/** Register every preview-room trait. */
export function registerRoomTraits(registry: TraitRegistry<RoomContext>) {
  return registry
    .register(objectPicker)
    .register(actionPicker)
    .register(commandButtons)
    .register(keyboardCommands)
    .register(playbackReadout)
    .register(previewClock)
    .register(spriteStage);
}
