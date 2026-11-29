import * as THREE from "three";
import clifftopsUrl from "../assets/green-hill/clifftops.png";
import landscapeUrl from "../assets/green-hill/mountains-and-water.png";
import terrainUrl from "../assets/green-hill/terrain.png";
import {
  fallingWater,
  SCENE_UPDATE,
  type PlaneContext,
  type SceneUpdate,
} from "../traits/falling-water";
import { REFRESH_TEXTURE, spritePlane, type RefreshTexture } from "../traits/sprite-plane";
import { ObjectInstance, TraitRegistry } from "../traits/host";
import type { SetDefinition } from "./types";

async function loadSheet(url: string) {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

function spriteCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext("2d")!;
}

/** Assembles a plane's texture. Behaviour such as Falling Water is configured as plane traits. */
type PlaneBuilder = () => Promise<CanvasRenderingContext2D>;

/** Every trait a scenery plane may declare. */
const planeTraits = new TraitRegistry<PlaneContext>().register(spritePlane).register(fallingWater);

/** Texture builders by the name set data uses. Add a builder to add a kind of plane. */
const builders: ReadonlyMap<string, PlaneBuilder> = new Map<string, PlaneBuilder>([
  [
    // The upper landscape band contains the sky and distant mountain silhouette.
    "landscape-band",
    async () => {
      const landscape = await loadSheet(landscapeUrl);
      const mountains = spriteCanvas(1024, 256);
      mountains.drawImage(landscape, 0, 0, 1024, 256, 0, 0, 1024, 256);
      return mountains;
    },
  ],
  [
    // Transparent clifftops sit directly above their matching cliff faces and water.
    "waterfall-valley",
    async () => {
      const [landscape, clifftops] = await Promise.all([landscapeUrl, clifftopsUrl].map(loadSheet));
      const valley = spriteCanvas(1024, 352);
      valley.drawImage(clifftops, 0, 160, 1024, 96, 0, 0, 1024, 96);
      valley.drawImage(landscape, 0, 256, 1024, 256, 0, 96, 1024, 256);
      return valley;
    },
  ],
  [
    "tiled-ledge",
    async () => {
      const tiles = await loadSheet(terrainUrl);
      const tileSize = 16;
      const columns = 60;
      const rows = 10;
      const ledge = spriteCanvas(columns * tileSize, rows * tileSize);
      for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++) {
          const tileColumn = row === 0 ? 22 + (column % 3) : 1 + (column % 2);
          const tileRow = row === 0 ? 0 : 1;
          ledge.drawImage(
            tiles,
            tileColumn * tileSize,
            tileRow * tileSize,
            tileSize,
            tileSize,
            column * tileSize,
            row * tileSize,
            tileSize,
            tileSize,
          );
        }
      }
      return ledge;
    },
  ],
]);

/** Assemble a plane texture with a registered builder, for rooms that preview set pieces. */
export async function assemblePlane(name: string) {
  const builder = builders.get(name);
  if (!builder) throw new Error(`Unknown plane builder "${name}".`);
  return builder();
}

/**
 * Build a set's scenery planes into a scene by mounting each plane's traits over its
 * assembled texture. Returns the scene-clock update and a dispose that frees every plane.
 */
export async function addSetScenery(scene: THREE.Scene, set: SetDefinition) {
  const planes = await Promise.all(
    set.planes.map(async (config) => {
      const builder = builders.get(config.builder);
      if (!builder) {
        throw new Error(`Set "${set.id}" uses unknown plane builder "${config.builder}".`);
      }
      const canvas = await builder();
      return new ObjectInstance(
        { id: config.name, label: config.name, traits: config.traits },
        planeTraits,
        { name: config.name, canvas, scene },
      );
    }),
  );
  const wired = planes.map((plane) => ({
    updates: plane.capabilities<SceneUpdate>(SCENE_UPDATE),
    refreshes: plane.capabilities<RefreshTexture>(REFRESH_TEXTURE),
  }));
  return {
    update(seconds: number) {
      for (const { updates, refreshes } of wired) {
        // Run every attachment, in order, and refresh the texture if any changed it.
        let changed = false;
        for (const update of updates) changed = update(seconds) || changed;
        if (changed) for (const refresh of refreshes) refresh();
      }
    },
    dispose() {
      for (const plane of planes) plane.dispose();
    },
  };
}
