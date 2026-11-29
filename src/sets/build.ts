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
import { ObjectInstance, TraitRegistry } from "../traits/host";
import type { PlaneConfig, SetDefinition } from "./types";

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
const planeTraits = new TraitRegistry<PlaneContext>().register(fallingWater);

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

function addPlane(scene: THREE.Scene, config: PlaneConfig, canvas: HTMLCanvasElement) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;

  const height = canvas.height * config.unitsPerPixel;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(canvas.width * config.unitsPerPixel, height),
    new THREE.MeshBasicMaterial({ map: texture, alphaTest: 0.5 }),
  );
  mesh.name = config.name;
  mesh.position.set(config.x, config.top - height / 2, config.depth);
  scene.add(mesh);
  return mesh;
}

/** Build a set's scenery planes into a scene. Returns a function that animates them. */
export async function addSetScenery(scene: THREE.Scene, set: SetDefinition) {
  const built = await Promise.all(
    set.planes.map(async (config) => {
      const builder = builders.get(config.builder);
      if (!builder) {
        throw new Error(`Set "${set.id}" uses unknown plane builder "${config.builder}".`);
      }
      const canvas = await builder();
      const mesh = addPlane(scene, config, canvas.canvas);
      const plane = new ObjectInstance(
        { id: config.name, label: config.name, traits: config.traits },
        planeTraits,
        { canvas },
      );
      return { mesh, updates: plane.capabilities<SceneUpdate>(SCENE_UPDATE) };
    }),
  );
  return (seconds: number) => {
    for (const { mesh, updates } of built) {
      // Run every attachment, in order, and redraw if any of them changed the texture.
      let changed = false;
      for (const update of updates) changed = update(seconds) || changed;
      if (changed) mesh.material.map!.needsUpdate = true;
    }
  };
}
