import * as THREE from "three";
import type { SheetRect } from "../animation/clip";
import type { SheetSettings } from "../traits/animation-clips";
import { sheetAssets } from "./assets";
import { isolateFrame } from "./isolate";

/** Loads sprite sheets and turns frame rectangles into pixel-art textures, cached by frame. */
export class FrameTextures {
  readonly #sheets = new Map<string, Promise<ImageData>>();
  readonly #textures = new Map<string, THREE.Texture>();

  static key(sheet: SheetSettings, rect: SheetRect) {
    return `${sheet.asset}:${rect.x},${rect.y},${rect.width},${rect.height}`;
  }

  /** The texture if it has loaded, for synchronous drawing. */
  cached(sheet: SheetSettings, rect: SheetRect) {
    return this.#textures.get(FrameTextures.key(sheet, rect));
  }

  async load(sheet: SheetSettings, rect: SheetRect) {
    const key = FrameTextures.key(sheet, rect);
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
    this.#textures.clear();
  }
}
