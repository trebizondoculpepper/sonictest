import * as THREE from "three";
import sheetUrl from "./assets/modgen-sonic.png";

export const PATH_HEIGHT = -2;

export async function createActor() {
  const sheet = new Image();
  sheet.src = sheetUrl;
  await sheet.decode();

  const source = document.createElement("canvas");
  source.width = sheet.width;
  source.height = sheet.height;
  const context = source.getContext("2d")!;
  context.drawImage(sheet, 0, 0);
  const background = context.getImageData(15, 90, 1, 1).data;

  function frame(left: number, top: number, right: number, bottom: number) {
    const pixels = context.getImageData(left, top, right - left, bottom - top);
    let foot = 0;
    for (let offset = 0; offset < pixels.data.length; offset += 4) {
      if (
        pixels.data[offset] === background[0] &&
        pixels.data[offset + 1] === background[1] &&
        pixels.data[offset + 2] === background[2]
      ) {
        pixels.data[offset + 3] = 0;
      }
      if (pixels.data[offset + 3] > 0) foot = Math.floor(offset / 4 / pixels.width) + 1;
    }
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 48;
    canvas.getContext("2d")!.putImageData(pixels, Math.floor((48 - pixels.width) / 2), 48 - foot);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.magFilter = texture.minFilter = THREE.NearestFilter;
    texture.generateMipmaps = false;
    return texture;
  }

  const idle = frame(22, 91, 52, 131);
  const walkEdges = [25, 61, 99, 133, 170, 203, 240];
  const walk = walkEdges
    .slice(0, -1)
    .map((left, index) => frame(left, 133, walkEdges[index + 1], 174));
  const material = new THREE.SpriteMaterial({ map: idle, alphaTest: 0.5 });
  const sprite = new THREE.Sprite(material);
  sprite.center.set(0.5, 0);
  sprite.position.set(0, PATH_HEIGHT, 0.08);
  let walkTime = 0;
  let facing = 1;

  return {
    sprite,
    update(x: number, motion: number, seconds: number) {
      if (motion !== 0) facing = Math.sign(motion);
      walkTime = motion === 0 ? 0 : walkTime + seconds;
      sprite.position.x = x;
      sprite.scale.set(2.45, 2.45, 1);
      // Three.js derives sprite size from matrix columns, so flip the UVs for facing.
      const image = motion === 0 ? idle : walk[Math.floor(walkTime * 11) % walk.length];
      image.repeat.x = facing;
      image.offset.x = facing < 0 ? 1 : 0;
      material.map = image;
    },
  };
}
