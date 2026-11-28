import * as THREE from "three";
import { PATH_HEIGHT } from "./actor";
import clifftopsUrl from "./assets/green-hill/clifftops.png";
import landscapeUrl from "./assets/green-hill/mountains-and-water.png";
import { animateWaterfalls } from "./waterfall";
import terrainUrl from "./assets/green-hill/terrain.png";

async function loadSheet(url: string) {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

function addPlane(
  scene: THREE.Scene,
  name: string,
  depth: number,
  top: number,
  unitsPerPixel: number,
  canvas: HTMLCanvasElement,
) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;

  const height = canvas.height * unitsPerPixel;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(canvas.width * unitsPerPixel, height),
    new THREE.MeshBasicMaterial({ map: texture, alphaTest: 0.5 }),
  );
  mesh.name = name;
  mesh.position.set(0, top - height / 2, depth);
  scene.add(mesh);
  return mesh;
}

function spriteCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext("2d")!;
}

export async function addScenery(scene: THREE.Scene) {
  const [landscape, clifftops, tiles] = await Promise.all(
    [landscapeUrl, clifftopsUrl, terrainUrl].map(loadSheet),
  );

  // The upper landscape band contains the sky and distant mountain silhouette.
  const mountains = spriteCanvas(1024, 256);
  mountains.drawImage(landscape, 0, 0, 1024, 256, 0, 0, 1024, 256);
  addPlane(scene, "Sky and distant mountains", -36, 27, 0.27, mountains.canvas);

  // Transparent clifftops sit directly above their matching cliff faces and water.
  const valley = spriteCanvas(1024, 352);
  valley.drawImage(clifftops, 0, 160, 1024, 96, 0, 0, 1024, 96);
  valley.drawImage(landscape, 0, 256, 1024, 256, 0, 96, 1024, 256);
  const valleyPlane = addPlane(scene, "Cliffs, waterfalls and water", -12, 10, 0.12, valley.canvas);
  valleyPlane.position.x = -17;
  const updateWater = animateWaterfalls(valley);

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
  addPlane(scene, "Tiled walking path", 0, PATH_HEIGHT, 0.065, ledge.canvas);

  return (seconds: number) => {
    if (updateWater(seconds)) valleyPlane.material.map!.needsUpdate = true;
  };
}
