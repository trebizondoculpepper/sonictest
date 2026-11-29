import * as THREE from "three";
import { type Clip, sampleClip, TICKS_PER_SECOND } from "./animation/clip";
import { sonicClips, sonicSheet as sheet } from "./objects/sonic";
import { FrameTextures } from "./sprites/textures";

export const PATH_HEIGHT = -2;

/** World units per sheet pixel: the old 48-pixel cell drawn 2.45 units tall. */
const UNITS_PER_PIXEL = 2.45 / 48;

function clipNamed(name: string): Clip {
  const clip = sonicClips.find((candidate) => candidate.name === name);
  if (!clip) throw new Error(`Sonic has no clip "${name}".`);
  return clip;
}

/**
 * Sonic walking through Green Hill Zone. Frames come from Sonic's configured clips and are chosen by
 * sampleClip, the same evaluator Dev One previews them with.
 */
export async function createActor() {
  const idle = clipNamed("stopped");
  const walk = clipNamed("walk");
  const textures = new FrameTextures();
  await Promise.all([...idle.frames, ...walk.frames].map(({ rect }) => textures.load(sheet, rect)));

  const material = new THREE.SpriteMaterial({ alphaTest: 0.5 });
  const sprite = new THREE.Sprite(material);
  sprite.position.set(0, PATH_HEIGHT, 0.08);
  let walkTime = 0;
  let facing = 1;

  return {
    sprite,
    update(x: number, motion: number, seconds: number) {
      if (motion !== 0) facing = Math.sign(motion);
      walkTime = motion === 0 ? 0 : walkTime + seconds;
      const clip = motion === 0 ? idle : walk;
      const sample = sampleClip(clip, walkTime * TICKS_PER_SECOND, TICKS_PER_SECOND);
      const { rect } = sample.frame;
      const image = textures.cached(sheet, rect)!;
      sprite.position.x = x;
      sprite.scale.set(rect.width * UNITS_PER_PIXEL, rect.height * UNITS_PER_PIXEL, 1);
      // Pin the frame's anchor (its centre, on the clip baseline) to the path.
      sprite.center.set(0.5, (rect.y + rect.height - sample.anchor.y) / rect.height);
      // Three.js derives sprite size from matrix columns, so flip the UVs for facing.
      image.repeat.x = facing;
      image.offset.x = facing < 0 ? 1 : 0;
      material.map = image;
    },
  };
}
