import * as THREE from "three";
import type { PlaneContext } from "./falling-water";
import type { TraitDefinition } from "./host";

export interface SpritePlaneSettings {
  /** World-space depth (z). */
  readonly depth: number;
  /** World-space y of the top edge. */
  readonly top: number;
  readonly x: number;
  readonly unitsPerPixel: number;
}

/** Tell the renderer the plane's texture changed. */
export type RefreshTexture = () => void;
export const REFRESH_TEXTURE = "refresh-texture";

/**
 * Sprite Plane: shows the plane's canvas as a pixel-art textured mesh at a world position.
 * It owns the mesh, geometry, material and texture, and removes and frees them on dispose.
 */
export const spritePlane: TraitDefinition<SpritePlaneSettings, PlaneContext> = {
  type: "sprite-plane",
  mount(settings, { canvas, scene, name }) {
    const texture = new THREE.CanvasTexture(canvas.canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestFilter;
    texture.generateMipmaps = false;
    const height = canvas.canvas.height * settings.unitsPerPixel;
    const geometry = new THREE.PlaneGeometry(canvas.canvas.width * settings.unitsPerPixel, height);
    const material = new THREE.MeshBasicMaterial({ map: texture, alphaTest: 0.5 });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.position.set(settings.x, settings.top - height / 2, settings.depth);
    scene.add(mesh);
    const refresh: RefreshTexture = () => {
      texture.needsUpdate = true;
    };
    return {
      capabilities: { [REFRESH_TEXTURE]: refresh },
      dispose() {
        scene.remove(mesh);
        geometry.dispose();
        material.dispose();
        texture.dispose();
      },
    };
  },
};
