// SwishFish Maze Wars — Existing Workspace Asset Loader with Graceful Fallbacks
// Reuses existing Swishfish universe sprites (island lagoon art, brand logo, storybook character sheets)
// and falls back seamlessly to pure procedural watercolor Canvas/SVG rendering if any image is unavailable.

export class AssetManager {
  constructor() {
    this.images = {};
    this.loaded = {};
  }

  preloadAll() {
    const manifest = {
      logo: '../assets/art/swishfish-brand-logo.webp',
      atoll: '../assets/art/islands/island-atoll.webp',
      cove: '../assets/art/islands/island-cove.webp',
      lighthouse: '../assets/art/islands/island-lighthouse.webp',
      pyramid: '../assets/art/islands/island-pyramid.webp',
      village: '../assets/art/islands/island-village.webp',
      volcano: '../assets/art/islands/island-volcano.webp',
      refSwish: '../story/assets/refs/ref_01.webp',
      refWishe: '../story/assets/refs/ref_02.webp',
      refClouds: '../story/assets/refs/ref_03.webp',
      refMoa: '../story/assets/refs/ref_04.webp',
      refRex: '../story/assets/refs/ref_05.webp',
    };

    for (const [key, src] of Object.entries(manifest)) {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        this.images[key] = img;
        this.loaded[key] = true;
      };
      img.onerror = () => {
        this.loaded[key] = false;
      };
      img.src = src;
    }
  }

  get(key) {
    return this.loaded[key] ? this.images[key] : null;
  }
}
