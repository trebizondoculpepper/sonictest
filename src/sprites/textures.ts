import * as THREE from "three";
import type { SheetRect } from "../animation/clip";
import type { SheetSettings } from "../traits/animation-clips";
import { sheetSources } from "./assets";
import { isolateFrame, type Pixels } from "./isolate";

/** Loads sprite sheets and turns frame rectangles into pixel-art textures, cached by frame. */
export class FrameTextures {
  readonly #sheets = new Map<string, Promise<Pixels>>();
  readonly #textures = new Map<string, THREE.Texture>();
  #disposed = false;

  static key(sheet: SheetSettings, rect: SheetRect) {
    return `${sheet.asset}:${rect.x},${rect.y},${rect.width},${rect.height}`;
  }

  /** The texture if it has loaded, for synchronous drawing. */
  cached(sheet: SheetSettings, rect: SheetRect) {
    return this.#textures.get(FrameTextures.key(sheet, rect));
  }

  /** Load a frame. `loadSheet` supplies pixels for a generated sheet. */
  async load(sheet: SheetSettings, rect: SheetRect, loadSheet?: () => Promise<Pixels>) {
    const cacheKey = FrameTextures.key(sheet, rect);
    const cached = this.#textures.get(cacheKey);
    if (cached) return cached;
    const pixels = await this.#sheet(sheet.asset, loadSheet);
    const key = sheet.backgroundPixel;
    const at = key ? (key[1] * pixels.width + key[0]) * 4 : -1;
    const background = key
      ? ([pixels.data[at], pixels.data[at + 1], pixels.data[at + 2]] as const)
      : undefined;
    const frame = isolateFrame(pixels, rect, background, sheet.isolate ?? true);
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
    // A load that finishes after dispose frees its texture instead of caching it.
    if (this.#disposed) {
      texture.dispose();
      return undefined;
    }
    this.#textures.set(cacheKey, texture);
    return texture;
  }

  #sheet(asset: string, loadSheet?: () => Promise<Pixels>) {
    let loading = this.#sheets.get(asset);
    if (!loading) {
      const source = loadSheet ?? sheetSources.get(asset);
      if (!source) throw new Error(`Unknown sprite sheet "${asset}".`);
      loading = source();
      this.#sheets.set(asset, loading);
    }
    return loading;
  }

  dispose() {
    this.#disposed = true;
    for (const texture of this.#textures.values()) texture.dispose();
    this.#textures.clear();
  }
}
