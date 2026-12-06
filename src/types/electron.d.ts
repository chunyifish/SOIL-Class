import type { SoilAPI } from '../../electron/preload';

declare global {
  interface Window {
    soilAPI?: SoilAPI;
  }
}

export {};
