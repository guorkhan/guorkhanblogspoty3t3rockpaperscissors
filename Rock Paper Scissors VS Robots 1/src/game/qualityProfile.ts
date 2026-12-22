export type QualityTier = 'high' | 'lite';

export interface DeviceEnvSnapshot {
  userAgent: string;
  screenWidth: number;
  screenHeight: number;
  devicePixelRatio: number;
  hardwareConcurrency?: number;
  deviceMemory?: number;
  maxTouchPoints?: number;
  isSoftwareGl?: boolean;
}

export interface QualitySettings {
  tier: QualityTier;
  maxDpr: number;
  antialias: boolean;
  dynamicShadows: boolean;
  use2dConfettiOverlay: boolean;
  use3dCelebrationParticles: boolean;
  useCelebrationSpotlights: boolean;
  ambientMotesCount: number;
  blobShadowOpacity: number;
}

/**
 * Classifies the initial rendering quality tier based on device capabilities.
 * Targets iPhone 8 Plus / older & mid-range mobile devices with LITE (MOBILE-ECO)
 * while preserving full HIGH quality on desktop browsers and classroom smartboards.
 */
export function detectInitialQualityTier(env: DeviceEnvSnapshot): QualityTier {
  if (env.isSoftwareGl) return 'lite';

  const ua = env.userAgent || '';
  const isMobileUa = /iPhone|iPod|Android.*Mobile|Mobile Safari|Windows Phone|BlackBerry/i.test(ua);
  const shortSide = Math.min(env.screenWidth || 0, env.screenHeight || 0);
  const longSide = Math.max(env.screenWidth || 0, env.screenHeight || 0);
  const isPhoneScreen = shortSide > 0 && shortSide <= 500 && longSide <= 960;
  const isTouchSmallTablet = (env.maxTouchPoints ?? 0) > 0 && shortSide > 0 && shortSide <= 600;

  if (isMobileUa || isPhoneScreen || isTouchSmallTablet) {
    return 'lite';
  }

  // Low-core or low-memory devices also start in LITE to prevent frame drops
  if (typeof env.hardwareConcurrency === 'number' && env.hardwareConcurrency > 0 && env.hardwareConcurrency <= 4) {
    if ((env.maxTouchPoints ?? 0) > 0 || (typeof env.deviceMemory === 'number' && env.deviceMemory <= 4)) {
      return 'lite';
    }
  }
  if (typeof env.deviceMemory === 'number' && env.deviceMemory > 0 && env.deviceMemory <= 3) {
    return 'lite';
  }

  return 'high';
}

export function getQualitySettings(
  tier: QualityTier,
  devicePixelRatio: number,
  isSoftwareGl = false
): QualitySettings {
  const safeDpr = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;

  if (isSoftwareGl) {
    return {
      tier: 'lite',
      maxDpr: 1,
      antialias: false,
      dynamicShadows: false,
      use2dConfettiOverlay: true,
      use3dCelebrationParticles: false,
      useCelebrationSpotlights: false,
      ambientMotesCount: 0,
      blobShadowOpacity: 0.72,
    };
  }

  if (tier === 'lite') {
    return {
      tier: 'lite',
      maxDpr: Math.min(safeDpr, 1.25),
      antialias: false,
      dynamicShadows: false,
      use2dConfettiOverlay: true,
      use3dCelebrationParticles: false,
      useCelebrationSpotlights: false,
      ambientMotesCount: 0,
      blobShadowOpacity: 0.74,
    };
  }

  return {
    tier: 'high',
    maxDpr: Math.min(safeDpr, 2),
    antialias: true,
    dynamicShadows: true,
    use2dConfettiOverlay: true,
    use3dCelebrationParticles: true,
    useCelebrationSpotlights: true,
    ambientMotesCount: 24,
    blobShadowOpacity: 0.65,
  };
}

/**
 * Runtime FPS governor helper: if average frame time exceeds ~36ms (< ~28 FPS)
 * on a HIGH-tier device, triggers automatic downgrade to LITE.
 */
export function shouldDowngradeQualityTier(
  currentTier: QualityTier,
  avgFrameSec: number
): boolean {
  if (currentTier === 'lite') return false;
  return Number.isFinite(avgFrameSec) && avgFrameSec > 0.036;
}

export function readBrowserDeviceEnv(isSoftwareGl = false): DeviceEnvSnapshot {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      userAgent: '',
      screenWidth: 1440,
      screenHeight: 900,
      devicePixelRatio: 1,
      hardwareConcurrency: 8,
      maxTouchPoints: 0,
      isSoftwareGl,
    };
  }

  const nav = navigator as Navigator & { deviceMemory?: number };
  return {
    userAgent: navigator.userAgent || '',
    screenWidth: window.screen?.width || window.innerWidth || 1440,
    screenHeight: window.screen?.height || window.innerHeight || 900,
    devicePixelRatio: window.devicePixelRatio || 1,
    hardwareConcurrency: navigator.hardwareConcurrency,
    deviceMemory: nav.deviceMemory,
    maxTouchPoints: navigator.maxTouchPoints ?? 0,
    isSoftwareGl,
  };
}
