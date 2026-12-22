export type ViewportOrientation = 'portrait' | 'landscape';
export type ViewportDensity = 'normal' | 'compact' | 'tiny';

export interface ViewportLayoutFlags {
  width: number;
  height: number;
  orient: ViewportOrientation;
  density: ViewportDensity;
  narrow: boolean;
  short: boolean;
  /** True on short landscape viewports (<= 540px tall) -> triggers 2-column compact Home Screen */
  shortLandscape: boolean;
  /** True on very short landscape viewports (<= 500px tall) -> triggers ultra-slim TopBar & tight gameplay */
  tinyLandscape: boolean;
}

/**
 * Computes responsive layout flags from real visible viewport dimensions
 * (window.visualViewport when available, falling back to window.innerWidth/innerHeight).
 */
export function computeViewportLayoutFlags(
  rawWidth: number,
  rawHeight: number
): ViewportLayoutFlags {
  const width = Math.max(1, Math.round(rawWidth));
  const height = Math.max(1, Math.round(rawHeight));

  const isPortrait = height > width * 1.02;
  const orient: ViewportOrientation = isPortrait ? 'portrait' : 'landscape';

  let density: ViewportDensity = 'normal';
  if (!isPortrait) {
    if (height <= 500) density = 'tiny';
    else if (height < 680) density = 'compact';
  } else {
    if (height < 620) density = 'compact';
  }

  return {
    width,
    height,
    orient,
    density,
    narrow: width < 420,
    short: height < 560,
    shortLandscape: !isPortrait && height <= 540,
    tinyLandscape: !isPortrait && height <= 500,
  };
}
