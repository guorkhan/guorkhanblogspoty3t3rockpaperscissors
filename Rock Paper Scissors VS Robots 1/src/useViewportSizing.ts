import { useEffect } from 'react';
import { computeViewportLayoutFlags } from './game/viewportLayout';

/**
 * Tracks the real visible viewport (window.visualViewport — address-bar & tab-bar safe)
 * and writes CSS custom properties (--app-h, --app-w) plus responsive data-* attributes
 * onto <html> so every layout rule and the 3D arena adapt instantly on mobile rotation
 * or address-bar collapse/expand.
 */
export function useViewportSizing(): void {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    let rafId = 0;

    const applyNow = () => {
      const vv = window.visualViewport;
      const rawW = vv?.width ?? window.innerWidth;
      const rawH = vv?.height ?? window.innerHeight;
      const flags = computeViewportLayoutFlags(rawW, rawH);

      const root = document.documentElement;
      root.style.setProperty('--app-w', `${flags.width}px`);
      root.style.setProperty('--app-h', `${flags.height}px`);
      root.dataset.orient = flags.orient;
      root.dataset.density = flags.density;
      root.dataset.narrow = flags.narrow ? 'true' : 'false';
      root.dataset.short = flags.short ? 'true' : 'false';
      root.dataset.shortLandscape = flags.shortLandscape ? 'true' : 'false';
      root.dataset.tinyLandscape = flags.tinyLandscape ? 'true' : 'false';
    };

    const scheduleApply = () => {
      applyNow();
      // iOS Safari & Android Chrome sometimes settle visualViewport height one frame after orientationchange
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(applyNow);
    };

    applyNow();
    window.addEventListener('resize', scheduleApply);
    window.addEventListener('orientationchange', scheduleApply);
    window.visualViewport?.addEventListener('resize', scheduleApply);
    window.visualViewport?.addEventListener('scroll', scheduleApply);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', scheduleApply);
      window.removeEventListener('orientationchange', scheduleApply);
      window.visualViewport?.removeEventListener('resize', scheduleApply);
      window.visualViewport?.removeEventListener('scroll', scheduleApply);
    };
  }, []);
}
