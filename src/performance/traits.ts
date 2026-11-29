import { STAGE_LAYER, type StageLayer } from "../traits/stage-layer";
// Reusable traits for performance rooms. Each binds one control or view to a
// PerformanceSession and owns its cleanup. A room declares them in its definition.
import * as THREE from "three";
import { sampleClip, TICKS_PER_SECOND } from "../animation/clip";
import { createCamera } from "../camera";
import { mountRig } from "../cameras/rigs";
import { commandButtons, element, keyboardCommands, listen } from "../controls/commands";
import { objectDefinitions } from "../objects";
import { objectTraitRegistry } from "../objects/traits";
import { addSetScenery } from "../sets/build";
import type { SetDefinition } from "../sets/types";
import { FrameTextures } from "../sprites/textures";
import { CLIP_PLAYER, playerFor, type ClipPlayer } from "../traits/animation-clips";
import { ObjectInstance, type TraitDefinition, type TraitRegistry } from "../traits/host";
import type { OpeningPose, SceneState } from "./evaluate";
import type { PerformanceSession } from "./session";
import type { Projector } from "../captions/projector";

/** What a stage needs from a session: the actors, camera and evaluated state, and changes. */
export interface StageSource {
  readonly openings: ReadonlyMap<string, OpeningPose>;
  readonly camera: string;
  state(): SceneState;
  onChange(listener: () => void): () => void;
}

/** A session driven by browser time. */
export interface ClockSource {
  advance(seconds: number): void;
}

/** What a room with a stage gives its stage and clock traits. */
export interface StageContext {
  readonly root: HTMLElement;
  readonly session: StageSource & ClockSource;
  readonly set: SetDefinition;
  /** When present, the stage publishes where each actor's caption anchor is on screen. */
  readonly projector?: Projector;
}

/** What a performance room gives its traits. */
export interface PerformanceContext {
  readonly root: HTMLElement;
  readonly session: PerformanceSession;
  readonly set: SetDefinition;
}

/** A range input that shows and sets the playhead. */
export const timelineScrubber: TraitDefinition<{ input: string }, PerformanceContext> = {
  type: "timeline-scrubber",
  mount({ input }, { root, session }) {
    const slider = element<HTMLInputElement>(root, input);
    slider.min = "0";
    slider.max = String(session.length);
    slider.disabled = false;
    const stopInput = listen(slider, "input", () => session.seek(slider.valueAsNumber));
    const stopSync = session.onChange(() => {
      slider.value = String(session.frame);
    });
    return {
      dispose() {
        stopInput();
        stopSync();
      },
    };
  },
};

/** The frame counter and play/pause label. */
export const timelineReadout: TraitDefinition<
  { counter: string; playButton: string },
  PerformanceContext
> = {
  type: "timeline-readout",
  mount({ counter, playButton }, { root, session }) {
    const output = element<HTMLOutputElement>(root, counter);
    const play = element<HTMLButtonElement>(root, playButton);
    const update = () => {
      output.value = `Frame ${session.frame} / ${session.length}`;
      play.textContent = session.playing ? "Pause" : "Play";
    };
    update();
    return { dispose: session.onChange(update) };
  },
};

/** Subtitle-style captions with the speaker label, including offscreen speakers. */
export const captionOverlay: TraitDefinition<{ element: string }, PerformanceContext> = {
  type: "caption-overlay",
  mount(settings, { root, session }) {
    const box = element<HTMLElement>(root, settings.element);
    const update = () => {
      box.replaceChildren(
        ...session.state().captions.map(({ speaker, offscreen, text }) => {
          const line = document.createElement("p");
          const label = document.createElement("strong");
          label.textContent = `${speaker}${offscreen ? " (O.S.)" : ""}`;
          line.append(label, " ", text);
          return line;
        }),
      );
    };
    update();
    return { dispose: session.onChange(update) };
  },
};

/** Advances the playhead from browser time while the room is mounted. */
export const timelineClock: TraitDefinition<{ maxStepSeconds: number }, StageContext> = {
  type: "timeline-clock",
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
 * Draws the set and the evaluated actors through the set's fixed reference camera. Each actor
 * is a sprite whose frame comes from its own clip player and sampleClip.
 */
export const shotStage: TraitDefinition<{ viewport: string; unitsPerPixel: number }, StageContext> =
  {
    type: "shot-stage",
    mount(settings, { root, session, set, projector }) {
      const viewport = element<HTMLElement>(root, settings.viewport);
      const renderer = new THREE.WebGLRenderer({ antialias: false });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.domElement.setAttribute("role", "img");
      renderer.domElement.setAttribute("aria-label", "The shot at the current frame");
      viewport.replaceChildren(renderer.domElement);

      const scene = new THREE.Scene();
      const { referenceCamera } = set;
      const camera = createCamera(referenceCamera);
      camera.camera.aspect = referenceCamera.aspect;
      camera.camera.updateProjectionMatrix();
      // The shot's camera rig decides the framing; the stage only applies its evaluated pose.
      const mounted = mountRig(session.camera);
      if (!mounted) throw new Error(`Unknown camera rig "${session.camera}".`);

      const registry = objectTraitRegistry();
      const textures = new FrameTextures();
      const actors = new Map(
        [...session.openings.keys()].map((id) => {
          const definition = objectDefinitions.find((candidate) => candidate.id === id);
          const instance = definition ? new ObjectInstance(definition, registry) : undefined;
          const material = new THREE.SpriteMaterial({ alphaTest: 0.5 });
          const sprite = new THREE.Sprite(material);
          sprite.visible = false;
          // Actors share the walking line's depth, so their Stage Layer sets who draws in front.
          sprite.renderOrder = instance?.capability<StageLayer>(STAGE_LAYER)?.layer ?? 0;
          scene.add(sprite);
          return [
            id,
            {
              instance,
              players: instance?.capabilities<ClipPlayer>(CLIP_PLAYER) ?? [],
              sprite,
              material,
            },
          ];
        }),
      );

      const effectSprites: THREE.Sprite<THREE.Object3DEventMap>[] = [];
      const newEffectSprite = () => {
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ alphaTest: 0.5 }));
        sprite.visible = false;
        scene.add(sprite);
        return sprite;
      };

      let scenery: Awaited<ReturnType<typeof addSetScenery>> | undefined;
      let disposed = false;
      void addSetScenery(scene, set).then((built) => {
        if (disposed) built.dispose();
        else {
          scenery = built;
          draw();
        }
      });

      const resize = new ResizeObserver(() => {
        const { clientWidth: width } = viewport;
        if (width === 0) return;
        renderer.setSize(width, width / referenceCamera.aspect, false);
        draw();
      });
      resize.observe(viewport);

      function draw() {
        if (disposed) return;
        const state = session.state();
        const pose = mounted!.controller(state.frame);
        camera.position(pose.truck, pose.dolly, pose.orbit);
        scenery?.update(state.frame / 24);
        for (const [id, { players, sprite, material }] of actors) {
          const pose = state.actors.get(id);
          const player = pose && playerFor(players, pose.cycle);
          const clip = pose && player?.clip(pose.cycle);
          sprite.visible = false;
          if (!pose || !clip || !player?.sheet) continue;
          const sample = sampleClip(clip, pose.tick, TICKS_PER_SECOND);
          const { rect } = sample.frame;
          const texture = textures.cached(player.sheet, rect);
          if (!texture) {
            void textures.load(player.sheet, rect, player.loadSheet?.bind(player)).then(draw);
            continue;
          }
          const flip = pose.facing === clip.facing ? 1 : -1;
          texture.repeat.x = flip;
          texture.offset.x = flip < 0 ? 1 : 0;
          material.map = texture;
          material.needsUpdate = true;
          sprite.visible = true;
          sprite.scale.set(
            rect.width * settings.unitsPerPixel,
            rect.height * settings.unitsPerPixel,
            1,
          );
          // Draw about the sprite's centre, so a rotation spins it in place, keeping the anchor
          // (usually the feet) at the pose's position when upright.
          const anchor = (rect.y + rect.height - sample.anchor.y) / rect.height;
          const height = rect.height * settings.unitsPerPixel;
          sprite.center.set(0.5, 0.5);
          material.rotation = pose.rotation ?? 0;
          sprite.position.set(
            pose.position.x,
            pose.position.y + (0.5 - anchor) * height,
            pose.position.z,
          );
        }
        // Effect copies (such as scattered rings) use their prop's clips, one sprite each.
        state.effects.forEach((effect, index) => {
          const sprite = (effectSprites[index] ??= newEffectSprite());
          sprite.visible = false;
          const player = playerFor(actors.get(effect.object)?.players ?? [], effect.cycle);
          const clip = player?.clip(effect.cycle);
          if (!clip || !player?.sheet) return;
          const sample = sampleClip(clip, effect.tick, TICKS_PER_SECOND);
          const { rect } = sample.frame;
          const texture = textures.cached(player.sheet, rect);
          if (!texture) {
            void textures.load(player.sheet, rect, player.loadSheet?.bind(player)).then(draw);
            return;
          }
          const material = sprite.material;
          material.map = texture;
          material.needsUpdate = true;
          sprite.visible = true;
          sprite.scale.set(
            rect.width * settings.unitsPerPixel,
            rect.height * settings.unitsPerPixel,
            1,
          );
          sprite.center.set(0.5, (rect.y + rect.height - sample.anchor.y) / rect.height);
          sprite.position.set(effect.position.x, effect.position.y, effect.position.z);
        });
        for (const sprite of effectSprites.slice(state.effects.length)) sprite.visible = false;
        renderer.render(scene, camera.camera);
        projector?.moved();
      }
      const stop = session.onChange(draw);

      // An actor's caption anchor: just above the top of its sprite, in viewport pixels. Actors
      // that are hidden, offstage or outside the frame have none.
      const anchor = new THREE.Vector3();
      const stopProjecting = projector?.provide((id) => {
        const sprite = actors.get(id)?.sprite;
        if (!sprite?.visible) return undefined;
        const top = sprite.scale.y * (1 - sprite.center.y);
        anchor
          .set(sprite.position.x, sprite.position.y + top, sprite.position.z)
          .project(camera.camera);
        if (Math.abs(anchor.x) > 1 || Math.abs(anchor.y) > 1) return undefined;
        const { clientWidth: width, clientHeight: height } = renderer.domElement;
        return { x: ((anchor.x + 1) / 2) * width, y: ((1 - anchor.y) / 2) * height };
      });

      return {
        dispose() {
          disposed = true;
          stop();
          stopProjecting?.();
          mounted.rig.dispose();
          resize.disconnect();
          scenery?.dispose();
          for (const { instance, material } of actors.values()) {
            instance?.dispose();
            material.dispose();
          }
          for (const sprite of effectSprites) sprite.material.dispose();
          textures.dispose();
          renderer.dispose();
        },
      };
    },
  };

/** Register every performance-room trait, including the shared command controls. */
export function registerPerformanceTraits<C extends PerformanceContext>(
  registry: TraitRegistry<C>,
) {
  return registry
    .register(commandButtons)
    .register(keyboardCommands)
    .register(timelineScrubber)
    .register(timelineReadout)
    .register(captionOverlay)
    .register(timelineClock)
    .register(shotStage);
}
