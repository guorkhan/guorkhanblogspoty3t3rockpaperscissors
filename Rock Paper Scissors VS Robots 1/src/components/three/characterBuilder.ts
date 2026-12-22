import * as THREE from 'three';
import type { TeamSide } from '../../game/types';
import {
  createChestTurkishFlagTexture,
  createTurkishFlagTexture,
} from './textures';

export const TEAM_ROSTER_SIZE = 5;

/** Body proportions (world units). Floor is y = 0, character is ~2.2 tall. */
export const HIP_Y = 0.92;
const THIGH_LEN = 0.42;
const UPPER_ARM_LEN = 0.27;
const SHOULDER_Y = 0.47; // relative to hips
const SHOULDER_X = 0.255;
const HEAD_Y = 0.97; // relative to hips
const HEAD_R = 0.3;

export type Mood = 'neutral' | 'focus' | 'happy' | 'cheer' | 'sad' | 'dizzy';

interface FaceTargets {
  mouthOpen: number;
  smile: number;
  browLift: number;
  browTilt: number;
  lid: number;
}

const MOOD_TARGETS: Record<Mood, FaceTargets> = {
  neutral: { mouthOpen: 0, smile: 0.72, browLift: 0.04, browTilt: 0, lid: -0.92 },
  focus: { mouthOpen: 0, smile: 0.25, browLift: -0.16, browTilt: 0.2, lid: -0.76 },
  happy: { mouthOpen: 0.42, smile: 1, browLift: 0.35, browTilt: 0, lid: -0.98 },
  cheer: { mouthOpen: 1, smile: 1, browLift: 0.65, browTilt: -0.05, lid: -0.94 },
  sad: { mouthOpen: 0, smile: -0.9, browLift: -0.08, browTilt: -0.32, lid: -0.62 },
  dizzy: { mouthOpen: 0.3, smile: -0.4, browLift: 0.2, browTilt: -0.18, lid: -0.78 },
};

export interface StudentRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  /** Hip-height pivot: leans / twists the whole upper body */
  torso: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftForearm: THREE.Group;
  rightForearm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftShin: THREE.Group;
  rightShin: THREE.Group;
  /** Palm anchors (child of the forearm) used to attach the trophy or Turkish flag */
  leftHand: THREE.Object3D;
  rightHand: THREE.Object3D;
  /** Composite 3D Turkish Flag mounted on rightHand (shown during victory celebration) */
  turkishFlag: THREE.Group;
  penaltyHalo: THREE.Mesh;
  shadowDisc: THREE.Mesh;
  profileIndex: number;
  setAdventureMode: (enabled: boolean, visorHex?: number) => void;
  setBlobShadowOpacity: (opacity: number) => void;
  updateFace: (t: number, dt: number, mood: Mood) => void;
  updateSecondary: (t: number, energy: number) => void;
  updateFlagWave: (t: number, phase: number) => void;
  resetPose: () => void;
  disposables: {
    geometries: THREE.BufferGeometry[];
    materials: THREE.Material[];
    textures: THREE.Texture[];
  };
}

type HairPreset =
  | 'ponytail'
  | 'spiky_headband'
  | 'twin_puffs'
  | 'visor_cap'
  | 'curly_bob'
  | 'curly_afro';

type EyeKey = 'brown' | 'dark' | 'hazel' | 'blue';

interface StudentProfile {
  gender: 'girl' | 'boy';
  skinHex: number;
  hairHex: number;
  eyeKey: EyeKey;
  hairPreset: HairPreset;
  jerseyNumber: string;
  heightScale: number;
}

const STUDENT_PROFILES: readonly StudentProfile[] = [
  { gender: 'girl', skinHex: 0xf2b58a, hairHex: 0x5a3216, eyeKey: 'brown', hairPreset: 'ponytail', jerseyNumber: '1', heightScale: 1.0 },
  { gender: 'boy', skinHex: 0xffcfa6, hairHex: 0x1a2133, eyeKey: 'dark', hairPreset: 'spiky_headband', jerseyNumber: '2', heightScale: 1.03 },
  { gender: 'girl', skinHex: 0x8a512f, hairHex: 0x16110f, eyeKey: 'dark', hairPreset: 'twin_puffs', jerseyNumber: '3', heightScale: 0.97 },
  { gender: 'boy', skinHex: 0xdea06c, hairHex: 0x4a2c16, eyeKey: 'hazel', hairPreset: 'visor_cap', jerseyNumber: '4', heightScale: 1.02 },
  { gender: 'girl', skinHex: 0xffdcc0, hairHex: 0xeeb93a, eyeKey: 'blue', hairPreset: 'curly_bob', jerseyNumber: '5', heightScale: 0.98 },
  { gender: 'boy', skinHex: 0xb2703f, hairHex: 0x1f150f, eyeKey: 'brown', hairPreset: 'curly_afro', jerseyNumber: '6', heightScale: 1.04 },
];

const EYE_COLORS: Record<EyeKey, [string, string]> = {
  brown: ['#8a4b1f', '#3d1d08'],
  dark: ['#4a3022', '#150b06'],
  hazel: ['#9c7a2e', '#4a3410'],
  blue: ['#4f9be8', '#14467f'],
};

/* -------------------------------------------------------------------------- */
/* Shared assets                                                               */
/* -------------------------------------------------------------------------- */

export interface SharedAthleteGeometries {
  g: Record<string, THREE.BufferGeometry>;
  jerseyTex: Record<TeamSide, THREE.CanvasTexture>;
  adventureJerseyTex: Record<TeamSide, THREE.CanvasTexture>;
  fabricBump: THREE.CanvasTexture;
  eyeTex: Record<EyeKey, THREE.CanvasTexture>;
  turkishFlagTex: THREE.CanvasTexture;
  chestFlagTex: Record<TeamSide, THREE.CanvasTexture>;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function createJerseyTexture(side: TeamSide): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  const isLeft = side === 'left';

  // canvas y = 0 is v = 1 (collar); y = 256 is v = 0 (hem)
  const grad = ctx.createLinearGradient(0, 256, 0, 0);
  if (isLeft) {
    // Crisp bright White Team national sports jersey
    grad.addColorStop(0, '#E8EEF5');
    grad.addColorStop(0.35, '#F8FAFC');
    grad.addColorStop(1, '#FFFFFF');
  } else {
    // Vibrant Red Team national sports jersey
    grad.addColorStop(0, '#B91C1C');
    grad.addColorStop(0.35, '#DC2626');
    grad.addColorStop(1, '#EF233C');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle athletic side panel shading
  ctx.fillStyle = isLeft ? 'rgba(148, 163, 184, 0.2)' : 'rgba(0, 0, 0, 0.14)';
  ctx.fillRect(256 * 0.215, 0, 256 * 0.07, 256);
  ctx.fillRect(256 * 0.715, 0, 256 * 0.07, 256);

  // Clean hem trim only (front chest stays uncluttered for the large Turkish flag banner)
  if (isLeft) {
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(0, 256 - 0.075 * 256, 256, 0.075 * 256);
    ctx.fillStyle = '#CBD5E1';
    ctx.fillRect(0, 256 - 0.095 * 256, 256, 4);
  } else {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 256 - 0.07 * 256, 256, 0.07 * 256);
    ctx.fillStyle = '#FCA5A5';
    ctx.fillRect(0, 256 - 0.09 * 256, 256, 4);
  }

  for (let i = 0; i < 800; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.035)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function createAdventureJerseyTexture(side: TeamSide): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  const isLeft = side === 'left';
  const grad = ctx.createLinearGradient(0, 256, 0, 0);
  if (isLeft) {
    // Vibrant Human Blue Team sports jersey
    grad.addColorStop(0, '#1D4ED8');
    grad.addColorStop(0.45, '#2563EB');
    grad.addColorStop(1, '#3B82F6');
  } else {
    // Metallic Orange & Titanium Robot Chassis plating
    grad.addColorStop(0, '#C2410C');
    grad.addColorStop(0.45, '#EA580C');
    grad.addColorStop(1, '#FB923C');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Side tech/athletic stripes
  ctx.fillStyle = isLeft ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.34)';
  ctx.fillRect(256 * 0.215, 0, 256 * 0.07, 256);
  ctx.fillRect(256 * 0.715, 0, 256 * 0.07, 256);

  if (isLeft) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 256 - 0.075 * 256, 256, 0.075 * 256);
    ctx.fillStyle = '#93C5FD';
    ctx.fillRect(0, 256 - 0.095 * 256, 256, 4);
  } else {
    // Riveted dark metallic panel seams for Robot armor
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 256 - 0.09 * 256, 256, 0.09 * 256);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(0, 256 - 0.11 * 256, 256, 5);
    ctx.strokeStyle = 'rgba(15,23,42,0.45)';
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 22, 220, 178);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function createFabricBump(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(64, 64);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 4) {
    for (let x = 0; x < 64; x += 4) {
      ctx.fillStyle = (x / 4 + y / 4) % 2 === 0 ? '#9a9a9a' : '#6a6a6a';
      ctx.fillRect(x, y, 4, 4);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 4);
  return tex;
}

function createEyeTexture(key: EyeKey): THREE.CanvasTexture {
  // Equirectangular sphere map; Three.js SphereGeometry +Z forward is at u = 0.25, v = 0.5
  const [canvas, ctx] = makeCanvas(512, 256);
  const [irisOuter, irisInner] = EYE_COLORS[key];

  // Warm natural sclera with soft upper-lid ambient shading
  const scleraGrad = ctx.createLinearGradient(0, 56, 0, 196);
  scleraGrad.addColorStop(0, '#dfe5ef');
  scleraGrad.addColorStop(0.28, '#fbfbfa');
  scleraGrad.addColorStop(1, '#ffffff');
  ctx.fillStyle = scleraGrad;
  ctx.fillRect(0, 0, 512, 256);

  const cx = 128;
  const cy = 128;
  const irisR = 54;

  // Rich layered iris with warm lower bounce glow
  const irisGrad = ctx.createRadialGradient(cx, cy + 8, 8, cx, cy, irisR);
  irisGrad.addColorStop(0, irisInner);
  irisGrad.addColorStop(0.45, irisOuter);
  irisGrad.addColorStop(0.84, irisOuter);
  irisGrad.addColorStop(1, irisInner);
  ctx.fillStyle = irisGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, irisR, 0, Math.PI * 2);
  ctx.fill();

  // Soft lower iris highlight crescent (gives Pixar-style warmth & life)
  const lowerGlow = ctx.createRadialGradient(cx, cy + 26, 2, cx, cy + 22, 28);
  lowerGlow.addColorStop(0, 'rgba(255,244,214,0.42)');
  lowerGlow.addColorStop(1, 'rgba(255,244,214,0)');
  ctx.fillStyle = lowerGlow;
  ctx.beginPath();
  ctx.arc(cx, cy, irisR - 4, 0, Math.PI * 2);
  ctx.fill();

  // Crisp limbal ring around iris edge
  ctx.strokeStyle = 'rgba(14,10,8,0.82)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, irisR - 2, 0, Math.PI * 2);
  ctx.stroke();

  // Subtle radial iris texture fibers
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1.6;
  for (let a = 0; a < Math.PI * 2; a += 0.24) {
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 20, cy + Math.sin(a) * 20);
    ctx.lineTo(cx + Math.cos(a) * 47, cy + Math.sin(a) * 47);
    ctx.stroke();
  }

  // Deep centered pupil
  ctx.fillStyle = '#08090e';
  ctx.beginPath();
  ctx.arc(cx, cy, 26, 0, Math.PI * 2);
  ctx.fill();

  // Subtle built-in soft catchlight so eyes sparkle even from steep camera angles
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(cx + 15, cy - 16, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.arc(cx - 12, cy + 14, 5, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createSharedAthleteGeometries(): SharedAthleteGeometries {
  const jerseyProfile = [
    new THREE.Vector2(0.205, -0.03),
    new THREE.Vector2(0.218, 0.04),
    new THREE.Vector2(0.212, 0.14),
    new THREE.Vector2(0.214, 0.26),
    new THREE.Vector2(0.228, 0.36),
    new THREE.Vector2(0.232, 0.43),
    new THREE.Vector2(0.205, 0.5),
    new THREE.Vector2(0.14, 0.545),
    new THREE.Vector2(0.092, 0.562),
  ];

  const g: Record<string, THREE.BufferGeometry> = {
    shadow: new THREE.CircleGeometry(0.78, 20),
    jersey: new THREE.LatheGeometry(jerseyProfile, 28),
    neck: new THREE.CylinderGeometry(0.062, 0.07, 0.16, 12),
    head: new THREE.SphereGeometry(HEAD_R, 32, 24),
    ear: new THREE.SphereGeometry(0.058, 12, 10),
    nose: new THREE.SphereGeometry(0.03, 10, 8),
    eye: new THREE.SphereGeometry(0.072, 24, 18),
    lid: new THREE.SphereGeometry(0.0775, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    lash: new THREE.TorusGeometry(0.0785, 0.0055, 6, 18, Math.PI * 0.65),
    glint: new THREE.SphereGeometry(0.011, 8, 6),
    brow: new THREE.CapsuleGeometry(0.012, 0.064, 4, 8),
    smile: new THREE.TorusGeometry(0.052, 0.0085, 6, 20, Math.PI),
    mouth: new THREE.CircleGeometry(0.056, 24, Math.PI, Math.PI),
    tongue: new THREE.CircleGeometry(0.03, 16, Math.PI, Math.PI),
    teeth: new THREE.PlaneGeometry(0.088, 0.018),
    cheek: new THREE.CircleGeometry(0.046, 16),
    hairCap: new THREE.SphereGeometry(HEAD_R + 0.014, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.45),
    shoulder: new THREE.SphereGeometry(0.082, 14, 12),
    sleeve: new THREE.CapsuleGeometry(0.07, 0.12, 6, 14),
    upperArmSkin: new THREE.CapsuleGeometry(0.058, 0.07, 6, 12),
    elbow: new THREE.SphereGeometry(0.06, 12, 10),
    forearm: new THREE.CapsuleGeometry(0.055, 0.14, 6, 12),
    wrist: new THREE.TorusGeometry(0.058, 0.017, 8, 16),
    hand: new THREE.SphereGeometry(0.068, 16, 12),
    thumb: new THREE.CapsuleGeometry(0.024, 0.045, 4, 8),
    hips: new THREE.SphereGeometry(0.2, 20, 14),
    belt: new THREE.TorusGeometry(0.205, 0.018, 8, 28),
    shortsLeg: new THREE.CapsuleGeometry(0.1, 0.17, 6, 14),
    thighSkin: new THREE.CapsuleGeometry(0.072, 0.15, 6, 12),
    knee: new THREE.SphereGeometry(0.073, 12, 10),
    shin: new THREE.CapsuleGeometry(0.064, 0.2, 6, 12),
    sock: new THREE.CapsuleGeometry(0.073, 0.07, 6, 12),
    sockStripe: new THREE.TorusGeometry(0.075, 0.012, 6, 16),
    unitSphere: new THREE.SphereGeometry(1, 18, 14),
    shoeSole: new THREE.CapsuleGeometry(0.105, 0.22, 4, 14),
    // Large curved chest Turkish flag banner wrapping cleanly across the entire front torso
    chestFlag: new THREE.CylinderGeometry(
      0.237,
      0.219,
      0.305,
      24,
      1,
      true,
      -Math.PI * 0.36,
      Math.PI * 0.72
    ),
    number: new THREE.PlaneGeometry(0.27, 0.27),
    collar: new THREE.TorusGeometry(0.085, 0.017, 8, 20),
    halo: new THREE.TorusGeometry(0.42, 0.044, 8, 18),
    flagPole: new THREE.CylinderGeometry(0.018, 0.022, 1.24, 10),
    flagFinial: new THREE.SphereGeometry(0.042, 12, 10),
    flagGrip: new THREE.CylinderGeometry(0.028, 0.028, 0.14, 10),
    // Pre-shared Robot Kit geometries (metallic antenna, visor, LED eyes, ear pods, chest core)
    robotAntennaStalk: new THREE.CylinderGeometry(0.016, 0.024, 0.3, 8),
    robotAntennaBase: new THREE.CylinderGeometry(0.068, 0.088, 0.055, 12),
    robotAntennaTip: new THREE.SphereGeometry(0.058, 12, 10),
    robotVisor: new THREE.CylinderGeometry(HEAD_R + 0.024, HEAD_R + 0.024, 0.14, 20, 1, false, -0.78, 1.56),
    robotLedEye: new THREE.SphereGeometry(0.048, 12, 10),
    robotEarPod: new THREE.CylinderGeometry(0.072, 0.072, 0.065, 12),
    robotChestCore: new THREE.CylinderGeometry(0.082, 0.082, 0.04, 16),
    robotChestRing: new THREE.TorusGeometry(0.092, 0.016, 8, 18),
    robotHelmetCrest: new THREE.BoxGeometry(0.085, 0.075, 0.38),
  };

  const jerseyTex: Record<TeamSide, THREE.CanvasTexture> = {
    left: createJerseyTexture('left'),
    right: createJerseyTexture('right'),
  };
  const adventureJerseyTex: Record<TeamSide, THREE.CanvasTexture> = {
    left: createAdventureJerseyTexture('left'),
    right: createAdventureJerseyTexture('right'),
  };
  const fabricBump = createFabricBump();
  const eyeTex: Record<EyeKey, THREE.CanvasTexture> = {
    brown: createEyeTexture('brown'),
    dark: createEyeTexture('dark'),
    hazel: createEyeTexture('hazel'),
    blue: createEyeTexture('blue'),
  };
  const turkishFlagTex = createTurkishFlagTexture(4);
  const chestFlagTex: Record<TeamSide, THREE.CanvasTexture> = {
    left: createChestTurkishFlagTexture('left', 4),
    right: createChestTurkishFlagTexture('right', 4),
  };

  return {
    g,
    jerseyTex,
    adventureJerseyTex,
    fabricBump,
    eyeTex,
    turkishFlagTex,
    chestFlagTex,
    dispose: () => {
      Object.values(g).forEach((geo) => geo.dispose());
      [
        jerseyTex.left,
        jerseyTex.right,
        adventureJerseyTex.left,
        adventureJerseyTex.right,
        fabricBump,
        turkishFlagTex,
        chestFlagTex.left,
        chestFlagTex.right,
        ...Object.values(eyeTex),
      ].forEach((t) => t.dispose());
    },
  };
}

function createNumberTexture(num: string, colorHex: string, big: boolean): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 128);
  ctx.clearRect(0, 0, 128, 128);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (big) {
    ctx.font = '700 104px Fredoka, system-ui, sans-serif';
    ctx.lineWidth = 14;
    ctx.strokeStyle = colorHex;
    ctx.lineJoin = 'round';
    ctx.strokeText(num, 64, 70);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(num, 64, 70);
  } else {
    ctx.beginPath();
    ctx.arc(64, 64, 56, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = colorHex;
    ctx.stroke();
    ctx.fillStyle = colorHex;
    ctx.font = '700 72px Fredoka, system-ui, sans-serif';
    ctx.fillText(num, 64, 68);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/* -------------------------------------------------------------------------- */
/* Character factory                                                           */
/* -------------------------------------------------------------------------- */

export function createStudentRig(
  side: TeamSide,
  profileIndex: number,
  shared: SharedAthleteGeometries,
  shadowTex: THREE.CanvasTexture,
  castShadows: boolean
): StudentRig {
  const isLeft = side === 'left';
  const safeIdx =
    ((profileIndex % STUDENT_PROFILES.length) + STUDENT_PROFILES.length) % STUDENT_PROFILES.length;
  const profile = STUDENT_PROFILES[safeIdx];
  const G = shared.g;

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(geo: T): T => {
    geometries.push(geo);
    return geo;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const teamMainHex = isLeft ? 0xf8fafc : 0xe11d2a;
  const teamDarkHex = isLeft ? 0xf1f5f9 : 0xb91c1c;
  const teamAccentHex = isLeft ? 0xdc2626 : 0xffffff;
  const teamCss = isLeft ? '#DC2626' : '#991B1B';
  const sheenCol = new THREE.Color(isLeft ? 0xffffff : 0xffcdd2);

  const skinMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: profile.skinHex,
      roughness: 0.52,
      sheen: 0.7,
      sheenRoughness: 0.45,
      sheenColor: new THREE.Color(profile.skinHex).lerp(new THREE.Color(0xff9a7a), 0.5),
    })
  );
  const jerseyMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: shared.jerseyTex[side],
      bumpMap: shared.fabricBump,
      bumpScale: 0.6,
      roughness: 0.6,
      sheen: 1,
      sheenRoughness: 0.42,
      sheenColor: sheenCol,
    })
  );
  const sleeveMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: teamMainHex,
      roughness: 0.6,
      sheen: 1,
      sheenRoughness: 0.45,
      sheenColor: sheenCol,
    })
  );
  const shortsMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: teamDarkHex,
      roughness: 0.5,
      sheen: 0.6,
      sheenRoughness: 0.5,
      sheenColor: new THREE.Color(0xffffff),
    })
  );
  const accentMat = trackMat(
    new THREE.MeshStandardMaterial({ color: teamAccentHex, roughness: 0.28, metalness: 0.1 })
  );
  const whiteMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42 }));
  const hairMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: profile.hairHex,
      roughness: 0.4,
      metalness: 0.05,
      clearcoat: 0.35,
      clearcoatRoughness: 0.35,
      sheen: 0.5,
      sheenColor: new THREE.Color(profile.hairHex).lerp(new THREE.Color(0xffffff), 0.35),
    })
  );
  const eyeMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: shared.eyeTex[profile.eyeKey],
      roughness: 0.12,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
    })
  );
  const glintMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const mouthMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x4a0d10, side: THREE.DoubleSide }));
  const tongueMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xe5646f, side: THREE.DoubleSide }));
  const teethMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }));
  const lipMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(profile.skinHex).lerp(new THREE.Color(0x9e2b3a), 0.55),
      roughness: 0.4,
    })
  );
  const blushMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: profile.gender === 'girl' ? 0xff5a7e : 0xff7a6a,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  const shoeMat = trackMat(
    new THREE.MeshPhysicalMaterial({ color: 0xf6f8fb, roughness: 0.38, clearcoat: 0.4, clearcoatRoughness: 0.3 })
  );
  const shoeAccentMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: isLeft ? 0xdc2626 : 0xe11d2a,
      roughness: 0.34,
      clearcoat: 0.5,
      clearcoatRoughness: 0.25,
    })
  );
  const soleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe9edf3, roughness: 0.7 }));

  const numberTexBig = createNumberTexture(profile.jerseyNumber, teamCss, true);
  textures.push(numberTexBig);
  const decal = (map: THREE.Texture) =>
    trackMat(
      new THREE.MeshBasicMaterial({
        map,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
  const backNumMat = decal(numberTexBig);
  const chestFlagMap = shared.chestFlagTex[side];
  const chestFlagMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: chestFlagMap,
      emissive: 0xffffff,
      emissiveMap: chestFlagMap,
      emissiveIntensity: 0.26,
      roughness: 0.56,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );

  const mk = (geo: THREE.BufferGeometry, mat: THREE.Material, shadow = false): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    if (shadow) {
      m.castShadow = castShadows;
      m.receiveShadow = castShadows;
    }
    return m;
  };

  // ----- Hierarchy -----
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);
  const figure = new THREE.Group();
  figure.scale.setScalar(profile.heightScale);
  bodyPivot.add(figure);

  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.7 })
  );
  const shadowDisc = new THREE.Mesh(G.shadow, shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.025;
  root.add(shadowDisc);

  const torso = new THREE.Group();
  torso.position.set(0, HIP_Y, 0);
  figure.add(torso);

  // ----- Torso -----
  const shirt = mk(G.jersey, jerseyMat, true);
  shirt.scale.set(1.0, 1.0, 0.8);
  torso.add(shirt);

  const collar = mk(G.collar, isLeft ? accentMat : whiteMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.552, 0.004);
  collar.scale.set(1, 0.85, 1);
  torso.add(collar);

  const neck = mk(G.neck, skinMat, true);
  neck.position.set(0, 0.6, 0);
  torso.add(neck);

  const hips = mk(G.hips, shortsMat, true);
  hips.scale.set(1.0, 0.6, 0.78);
  hips.position.set(0, -0.02, 0);
  torso.add(hips);

  const belt = mk(G.belt, accentMat);
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1, 0.78, 1);
  belt.position.set(0, 0.035, 0);
  torso.add(belt);

  // Maximum-size curved Turkish Flag across the entire front chest for both White and Red teams
  const chestFlag = mk(G.chestFlag, chestFlagMat);
  chestFlag.scale.set(1.0, 1.0, 0.816);
  chestFlag.position.set(0, 0.298, 0.002);
  torso.add(chestFlag);

  const backNumber = mk(G.number, backNumMat);
  backNumber.position.set(0, 0.32, -0.185);
  backNumber.rotation.y = Math.PI;
  torso.add(backNumber);

  // ----- Head -----
  const headGroup = new THREE.Group();
  headGroup.position.set(0, HEAD_Y, 0);
  torso.add(headGroup);

  const head = mk(G.head, skinMat, true);
  head.scale.set(1.04, 1.03, 0.98);
  headGroup.add(head);

  const humanHeadParts: THREE.Object3D[] = [];
  const hairParts: THREE.Object3D[] = [];
  const addHumanFace = <T extends THREE.Object3D>(obj: T): T => {
    headGroup.add(obj);
    humanHeadParts.push(obj);
    return obj;
  };
  const addHair = <T extends THREE.Object3D>(obj: T): T => {
    headGroup.add(obj);
    hairParts.push(obj);
    return obj;
  };

  for (const sx of [-1, 1]) {
    const ear = mk(G.ear, skinMat);
    ear.position.set(sx * 0.305, -0.015, -0.01);
    ear.scale.set(0.55, 1.0, 0.85);
    addHumanFace(ear);

    const cheek = mk(G.cheek, blushMat);
    cheek.position.set(sx * 0.17, -0.075, 0.236);
    cheek.rotation.y = sx * 0.62;
    cheek.scale.set(1.15, 0.8, 1);
    addHumanFace(cheek);
  }

  const nose = mk(G.nose, skinMat);
  nose.position.set(0, -0.045, 0.292);
  nose.scale.set(1.05, 0.88, 1.05);
  addHumanFace(nose);

  const lashMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1b1412, roughness: 0.7 }));
  const eyeSx = [-1, 1];
  const lids: THREE.Mesh[] = [];
  for (const sx of eyeSx) {
    const eg = new THREE.Group();
    eg.position.set(sx * 0.105, 0.025, 0.232);

    // SphereGeometry u=0.25 already faces +Z forward — keep rotation.y = 0 so irises look straight ahead!
    const ball = mk(G.eye, eyeMat);
    ball.scale.set(1, 1.06, 1);
    eg.add(ball);

    const glint = mk(G.glint, glintMat);
    glint.position.set(0.021, 0.025, 0.068);
    eg.add(glint);
    const glint2 = mk(G.glint, glintMat);
    glint2.scale.setScalar(0.48);
    glint2.position.set(-0.018, -0.02, 0.069);
    eg.add(glint2);

    const lid = mk(G.lid, skinMat);
    lid.scale.set(1, 1.06, 1);
    lid.rotation.x = MOOD_TARGETS.neutral.lid;
    // Soft upper lash rim attached to the eyelid edge so it frames the eye and moves with blinks
    const lash = mk(G.lash, lashMat);
    lash.rotation.set(Math.PI / 2, 0, Math.PI * 0.175);
    lid.add(lash);
    eg.add(lid);
    lids.push(lid);

    addHumanFace(eg);
  }

  const brows: THREE.Mesh[] = [];
  for (const sx of eyeSx) {
    const brow = mk(G.brow, hairMat);
    brow.position.set(sx * 0.105, 0.128, 0.266);
    brow.rotation.set(0, sx * 0.22, Math.PI / 2);
    brows.push(brow);
    addHumanFace(brow);
  }

  const mouthGroup = new THREE.Group();
  mouthGroup.position.set(0, -0.112, 0.268);
  addHumanFace(mouthGroup);

  const smileArc = mk(G.smile, lipMat);
  smileArc.rotation.z = Math.PI;
  smileArc.position.set(0, 0.04, 0.004);
  mouthGroup.add(smileArc);

  const mouthOpenGroup = new THREE.Group();
  mouthOpenGroup.position.set(0, 0.03, 0.003);
  mouthGroup.add(mouthOpenGroup);
  mouthOpenGroup.add(mk(G.mouth, mouthMat));
  const tongue = mk(G.tongue, tongueMat);
  tongue.position.set(0, 0, 0.001);
  tongue.scale.set(1, 0.9, 1);
  mouthOpenGroup.add(tongue);
  const teeth = mk(G.teeth, teethMat);
  teeth.position.set(0, -0.009, 0.002);
  mouthOpenGroup.add(teeth);
  mouthOpenGroup.visible = false;

  // ----- Hair & headgear -----
  const swingers: { g: THREE.Object3D; axis: 'x' | 'z'; amp: number; phase: number; base: number }[] = [];

  const hairCap = mk(G.hairCap, hairMat, true);
  hairCap.rotation.x = -0.36;
  hairCap.position.set(0, 0.022, -0.018);
  addHair(hairCap);

  const hairStyleGroup = new THREE.Group();
  addHair(hairStyleGroup);

  switch (profile.hairPreset) {
    case 'ponytail': {
      const pivot = new THREE.Group();
      pivot.position.set(0, 0.2, -0.27);
      hairStyleGroup.add(pivot);
      const segGeo = trackGeo(new THREE.CapsuleGeometry(0.075, 0.18, 6, 12));
      let y = -0.06;
      for (let i = 0; i < 3; i++) {
        const seg = mk(segGeo, hairMat, true);
        seg.position.set(0, y, -0.04 - i * 0.03);
        seg.rotation.x = 0.25 + i * 0.12;
        seg.scale.setScalar(1 - i * 0.14);
        pivot.add(seg);
        y -= 0.17;
      }
      swingers.push({ g: pivot, axis: 'x', amp: 0.35, phase: 0, base: -0.35 });
      const tie = mk(trackGeo(new THREE.TorusGeometry(0.07, 0.025, 8, 16)), accentMat);
      tie.position.set(0, 0.2, -0.3);
      tie.rotation.x = 0.4;
      hairStyleGroup.add(tie);
      const bowGeo = trackGeo(new THREE.SphereGeometry(0.07, 10, 8));
      for (const sx of [-1, 1]) {
        const wing = mk(bowGeo, sleeveMat);
        wing.position.set(sx * 0.085, 0.235, -0.3);
        wing.scale.set(1.2, 0.8, 0.5);
        hairStyleGroup.add(wing);
      }
      const bang = mk(trackGeo(new THREE.SphereGeometry(0.15, 14, 10)), hairMat);
      bang.position.set(-0.07, 0.235, 0.175);
      bang.scale.set(1.45, 0.36, 0.56);
      bang.rotation.z = 0.18;
      hairStyleGroup.add(bang);
      break;
    }

    case 'spiky_headband': {
      const spikeGeo = trackGeo(new THREE.ConeGeometry(0.075, 0.24, 8));
      const coords: [number, number, number, number, number][] = [
        [0, 0.31, 0.02, 0.1, 0],
        [-0.13, 0.28, 0.03, 0.15, 0.5],
        [0.13, 0.28, 0.03, 0.15, -0.5],
        [-0.07, 0.29, 0.14, 0.62, 0.2],
        [0.07, 0.29, 0.14, 0.62, -0.2],
        [0, 0.27, -0.14, -0.45, 0],
        [-0.15, 0.2, -0.1, -0.3, 0.7],
        [0.15, 0.2, -0.1, -0.3, -0.7],
      ];
      for (const [sx, sy, sz, rx, rz] of coords) {
        const spike = mk(spikeGeo, hairMat, true);
        spike.position.set(sx, sy, sz);
        spike.rotation.set(rx, 0, rz);
        hairStyleGroup.add(spike);
      }
      const band = mk(trackGeo(new THREE.TorusGeometry(0.305, 0.034, 10, 28)), sleeveMat, true);
      band.rotation.x = Math.PI / 2 - 0.22;
      band.position.set(0, 0.135, -0.012);
      hairStyleGroup.add(band);
      const tailGeo = trackGeo(new THREE.ConeGeometry(0.05, 0.26, 8));
      const tailPivot = new THREE.Group();
      tailPivot.position.set(0, 0.1, -0.31);
      hairStyleGroup.add(tailPivot);
      for (const sx of [-1, 1]) {
        const tail = mk(tailGeo, accentMat);
        tail.position.set(sx * 0.04, -0.1, -0.03);
        tail.rotation.set(Math.PI - 0.5, 0, sx * 0.22);
        tailPivot.add(tail);
      }
      swingers.push({ g: tailPivot, axis: 'x', amp: 0.4, phase: 1.2, base: 0 });
      break;
    }

    case 'twin_puffs': {
      const puffGeo = trackGeo(new THREE.SphereGeometry(0.17, 18, 14));
      const ringGeo = trackGeo(new THREE.TorusGeometry(0.095, 0.03, 8, 18));
      for (const sx of [-1, 1]) {
        const pivot = new THREE.Group();
        pivot.position.set(sx * 0.27, 0.22, -0.04);
        hairStyleGroup.add(pivot);
        const puff = mk(puffGeo, hairMat, true);
        puff.scale.set(1.05, 1, 1.05);
        puff.position.y = 0.09;
        pivot.add(puff);
        const ring = mk(ringGeo, accentMat);
        ring.rotation.set(Math.PI / 2 - 0.3, 0, sx * 0.5);
        ring.position.y = -0.03;
        pivot.add(ring);
        swingers.push({ g: pivot, axis: 'z', amp: 0.08, phase: sx * 0.9, base: sx * -0.1 });
      }
      const bang = mk(trackGeo(new THREE.SphereGeometry(0.14, 12, 10)), hairMat);
      bang.position.set(0, 0.235, 0.175);
      bang.scale.set(1.55, 0.36, 0.54);
      hairStyleGroup.add(bang);
      break;
    }

    case 'visor_cap': {
      const cap = mk(
        trackGeo(new THREE.SphereGeometry(HEAD_R + 0.028, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.48)),
        sleeveMat,
        true
      );
      cap.position.set(0, 0.065, -0.012);
      cap.rotation.x = -0.26;
      hairStyleGroup.add(cap);
      const brim = mk(
        trackGeo(new THREE.CylinderGeometry(0.3, 0.34, 0.036, 24, 1, false, -1.0, 2.0)),
        isLeft ? accentMat : shortsMat,
        true
      );
      brim.position.set(0, 0.178, 0.195);
      brim.rotation.x = 0.1;
      hairStyleGroup.add(brim);
      const btn = mk(trackGeo(new THREE.SphereGeometry(0.035, 10, 8)), isLeft ? accentMat : whiteMat);
      btn.position.set(0, 0.36, -0.02);
      hairStyleGroup.add(btn);
      const logo = mk(trackGeo(new THREE.CircleGeometry(0.048, 16)), isLeft ? accentMat : whiteMat);
      logo.position.set(0, 0.255, 0.285);
      logo.rotation.x = -0.42;
      hairStyleGroup.add(logo);
      const burnGeo = trackGeo(new THREE.CapsuleGeometry(0.026, 0.08, 4, 8));
      for (const sx of [-1, 1]) {
        const burn = mk(burnGeo, hairMat);
        burn.position.set(sx * 0.285, 0.03, 0.05);
        hairStyleGroup.add(burn);
      }
      break;
    }

    case 'curly_bob': {
      const curlGeo = trackGeo(new THREE.SphereGeometry(0.105, 14, 10));
      const curlPos: [number, number, number][] = [
        [-0.285, 0.06, 0.04], [0.285, 0.06, 0.04],
        [-0.3, -0.07, -0.03], [0.3, -0.07, -0.03],
        [-0.26, -0.15, -0.14], [0.26, -0.15, -0.14],
        [-0.17, -0.18, -0.26], [0.17, -0.18, -0.26],
        [0, -0.2, -0.29], [-0.2, 0.13, -0.22],
        [0.2, 0.13, -0.22], [0, 0.2, -0.27],
      ];
      curlPos.forEach(([cx, cy, cz], i) => {
        const curl = mk(curlGeo, hairMat, true);
        curl.position.set(cx, cy, cz);
        curl.scale.setScalar(0.95 + (i % 3) * 0.08);
        hairStyleGroup.add(curl);
      });
      const hb = mk(trackGeo(new THREE.TorusGeometry(0.31, 0.03, 8, 24, Math.PI)), accentMat);
      hb.position.set(0, 0.095, -0.01);
      hb.rotation.set(-0.22, 0, 0);
      hairStyleGroup.add(hb);
      const bang = mk(trackGeo(new THREE.SphereGeometry(0.15, 12, 10)), hairMat);
      bang.position.set(0.06, 0.238, 0.175);
      bang.scale.set(1.42, 0.36, 0.56);
      bang.rotation.z = -0.2;
      hairStyleGroup.add(bang);
      break;
    }

    case 'curly_afro': {
      const puffGeo = trackGeo(new THREE.SphereGeometry(0.15, 14, 10));
      const puffCoords: [number, number, number, number][] = [
        [0, 0.32, 0.02, 1.15], [-0.19, 0.28, 0.04, 1], [0.19, 0.28, 0.04, 1],
        [-0.27, 0.12, -0.04, 0.95], [0.27, 0.12, -0.04, 0.95],
        [-0.15, 0.25, -0.18, 1], [0.15, 0.25, -0.18, 1], [0, 0.2, -0.27, 1],
        [-0.25, 0.04, -0.15, 0.85], [0.25, 0.04, -0.15, 0.85],
        [0, 0.38, -0.1, 0.95], [-0.1, 0.31, 0.13, 0.78], [0.1, 0.31, 0.13, 0.78],
      ];
      for (const [px, py, pz, sc] of puffCoords) {
        const p = mk(puffGeo, hairMat, true);
        p.position.set(px, py, pz);
        p.scale.setScalar(sc);
        hairStyleGroup.add(p);
      }
      const band = mk(trackGeo(new THREE.TorusGeometry(0.312, 0.03, 8, 24)), accentMat);
      band.rotation.x = Math.PI / 2 - 0.22;
      band.position.set(0, 0.138, -0.01);
      hairStyleGroup.add(band);
      break;
    }
  }

  // ----- Pre-built Metallic Orange Robot Kit (zero runtime allocation; hidden in 2P mode) -----
  let robotHeadKit: THREE.Group | null = null;
  let robotTorsoKit: THREE.Group | null = null;
  let robotLedMat: THREE.MeshBasicMaterial | null = null;
  let robotBeaconMesh: THREE.Mesh | null = null;
  let robotBaseVisorHex = 0x38bdf8;
  let isRobotActive = false;
  const robotSkinHex = 0x94a3b8; // Titanium alloy for metallic robot head/limbs

  if (!isLeft) {
    const robotChromeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        metalness: 0.78,
        roughness: 0.22,
      })
    );
    const robotDarkVisorMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        metalness: 0.5,
        roughness: 0.18,
      })
    );
    const robotOrangeArmorMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf97316,
        metalness: 0.55,
        roughness: 0.28,
      })
    );
    robotLedMat = trackMat(new THREE.MeshBasicMaterial({ color: robotBaseVisorHex }));

    robotHeadKit = new THREE.Group();
    robotHeadKit.visible = false;
    headGroup.add(robotHeadKit);

    // Metallic helmet crest + chrome antenna + glowing LED beacon orb
    const crest = mk(G.robotHelmetCrest, robotOrangeArmorMat);
    crest.position.set(0, 0.305, -0.02);
    robotHeadKit.add(crest);

    const antBase = mk(G.robotAntennaBase, robotChromeMat);
    antBase.position.set(0, 0.34, 0);
    robotHeadKit.add(antBase);

    const antStalk = mk(G.robotAntennaStalk, robotChromeMat);
    antStalk.position.set(0, 0.51, 0);
    robotHeadKit.add(antStalk);

    robotBeaconMesh = mk(G.robotAntennaTip, robotLedMat);
    robotBeaconMesh.position.set(0, 0.67, 0);
    robotHeadKit.add(robotBeaconMesh);

    // Wrap-around dark cyber visor + 2 glowing LED eyes
    const visor = mk(G.robotVisor, robotDarkVisorMat);
    visor.position.set(0, 0.03, 0);
    robotHeadKit.add(visor);

    for (const sx of [-1, 1]) {
      const ledEye = mk(G.robotLedEye, robotLedMat);
      ledEye.scale.set(1.2, 0.82, 0.65);
      ledEye.position.set(sx * 0.108, 0.032, 0.308);
      robotHeadKit.add(ledEye);

      const earPod = mk(G.robotEarPod, robotOrangeArmorMat);
      earPod.rotation.z = Math.PI / 2;
      earPod.position.set(sx * 0.315, 0.01, -0.01);
      robotHeadKit.add(earPod);
    }

    // Glowing robot chest power core
    robotTorsoKit = new THREE.Group();
    robotTorsoKit.visible = false;
    torso.add(robotTorsoKit);

    const core = mk(G.robotChestCore, robotLedMat);
    core.rotation.x = Math.PI / 2;
    core.position.set(0, 0.31, 0.185);
    robotTorsoKit.add(core);

    const coreRing = mk(G.robotChestRing, robotChromeMat);
    coreRing.position.set(0, 0.31, 0.195);
    robotTorsoKit.add(coreRing);
  }

  // ----- Arms -----
  const hands: THREE.Object3D[] = [];
  const buildArm = (sx: number) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(sx * SHOULDER_X, SHOULDER_Y, 0);
    torso.add(shoulder);

    shoulder.add(mk(G.shoulder, sleeveMat, true));
    const sleeve = mk(G.sleeve, sleeveMat, true);
    sleeve.position.set(0, -0.1, 0);
    shoulder.add(sleeve);
    const skinUpper = mk(G.upperArmSkin, skinMat, true);
    skinUpper.position.set(0, -0.2, 0);
    shoulder.add(skinUpper);

    const elbow = new THREE.Group();
    elbow.position.set(0, -UPPER_ARM_LEN, 0);
    shoulder.add(elbow);

    elbow.add(mk(G.elbow, skinMat));
    const forearm = mk(G.forearm, skinMat, true);
    forearm.position.set(0, -0.12, 0);
    elbow.add(forearm);

    const wrist = mk(G.wrist, accentMat);
    wrist.rotation.x = Math.PI / 2;
    wrist.position.set(0, -0.2, 0);
    elbow.add(wrist);

    const hand = mk(G.hand, skinMat, true);
    hand.position.set(0, -0.285, 0.006);
    hand.scale.set(0.9, 1.15, 0.82);
    elbow.add(hand);

    const thumb = mk(G.thumb, skinMat);
    thumb.position.set(-sx * 0.06, -0.265, 0.035);
    thumb.rotation.set(0.5, 0, sx * 0.6);
    elbow.add(thumb);

    const anchor = new THREE.Object3D();
    anchor.position.set(0, -0.29, 0.03);
    elbow.add(anchor);
    hands.push(anchor);

    return { shoulder, elbow };
  };
  const armL = buildArm(-1);
  const armR = buildArm(1);

  // ----- Composite 3D Turkish Flag mounted on rightHand (visible during victory celebration) -----
  const turkishFlag = new THREE.Group();
  // Flip local +Y along the hand extension so when rightArm raises overhead, flagpole points straight UP
  turkishFlag.rotation.set(0, 0, Math.PI);
  turkishFlag.visible = false;
  hands[1].add(turkishFlag);

  const poleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.35,
      metalness: 0.15,
    })
  );
  const finialMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.22,
      metalness: 0.85,
    })
  );
  const gripMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      roughness: 0.6,
      metalness: 0.05,
    })
  );

  const poleMesh = mk(G.flagPole, poleMat, false);
  poleMesh.position.set(0, 0.56, 0);
  turkishFlag.add(poleMesh);

  const gripMesh = mk(G.flagGrip, gripMat, false);
  gripMesh.position.set(0, 0.02, 0);
  turkishFlag.add(gripMesh);

  const finialMesh = mk(G.flagFinial, finialMat, false);
  finialMesh.position.set(0, 1.2, 0);
  turkishFlag.add(finialMesh);

  // Multi-segment fluttering cloth mesh anchored at x = 0 (hoist edge right on flagpole)
  const flagWidth = 0.92;
  const flagHeight = 0.61;
  const clothGeo = trackGeo(new THREE.PlaneGeometry(flagWidth, flagHeight, 12, 4));
  clothGeo.translate(flagWidth * 0.5 + 0.014, 0, 0);
  const clothMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: shared.turkishFlagTex,
      side: THREE.DoubleSide,
      roughness: 0.62,
      metalness: 0.02,
      emissive: 0x3b0306,
      emissiveIntensity: 0.18,
    })
  );
  const clothMesh = mk(clothGeo, clothMat, false);
  clothMesh.position.set(0, 0.87, 0);
  turkishFlag.add(clothMesh);

  const clothPosAttr = clothGeo.attributes.position as THREE.BufferAttribute;
  const clothBaseX = new Float32Array(clothPosAttr.count);
  const clothBaseY = new Float32Array(clothPosAttr.count);
  for (let vi = 0; vi < clothPosAttr.count; vi++) {
    clothBaseX[vi] = clothPosAttr.getX(vi);
    clothBaseY[vi] = clothPosAttr.getY(vi);
  }

  const updateFlagWave = (t: number, phase: number) => {
    if (!turkishFlag.visible) return;
    for (let vi = 0; vi < clothPosAttr.count; vi++) {
      const bx = clothBaseX[vi];
      const by = clothBaseY[vi];
      const nx = Math.max(0, (bx - 0.014) / flagWidth);
      const wave =
        Math.sin(nx * 5.6 - t * 9.8 + phase) * 0.095 * nx +
        Math.sin(nx * 9.2 - t * 14.5 + by * 4.0 + phase) * 0.025 * nx * nx;
      clothPosAttr.setZ(vi, wave);
    }
    clothPosAttr.needsUpdate = true;
    clothGeo.computeVertexNormals();
  };

  // ----- Legs -----
  const buildLeg = (sx: number) => {
    const hip = new THREE.Group();
    hip.position.set(sx * 0.115, HIP_Y - 0.02, 0);
    figure.add(hip);

    const shortsLeg = mk(G.shortsLeg, shortsMat, true);
    shortsLeg.position.set(0, -0.13, 0);
    hip.add(shortsLeg);
    const thighSkin = mk(G.thighSkin, skinMat, true);
    thighSkin.position.set(0, -0.3, 0);
    hip.add(thighSkin);

    const knee = new THREE.Group();
    knee.position.set(0, -THIGH_LEN + 0.02, 0);
    hip.add(knee);

    knee.add(mk(G.knee, skinMat));
    const shin = mk(G.shin, skinMat, true);
    shin.position.set(0, -0.16, 0);
    knee.add(shin);
    const sock = mk(G.sock, whiteMat, true);
    sock.position.set(0, -0.285, 0);
    knee.add(sock);
    const sockStripe = mk(G.sockStripe, accentMat);
    sockStripe.rotation.x = Math.PI / 2;
    sockStripe.position.set(0, -0.225, 0);
    knee.add(sockStripe);

    const upper = mk(G.unitSphere, shoeMat, true);
    upper.scale.set(0.112, 0.085, 0.215);
    upper.position.set(0, -0.375, 0.065);
    knee.add(upper);
    const toe = mk(G.unitSphere, shoeAccentMat, true);
    toe.scale.set(0.1, 0.07, 0.1);
    toe.position.set(0, -0.372, 0.2);
    knee.add(toe);
    const heelTab = mk(G.unitSphere, shoeAccentMat);
    heelTab.scale.set(0.07, 0.05, 0.05);
    heelTab.position.set(0, -0.36, -0.12);
    knee.add(heelTab);
    const sole = mk(G.shoeSole, soleMat, true);
    sole.rotation.x = Math.PI / 2;
    sole.scale.set(1, 1, 0.42);
    sole.position.set(0, -0.435, 0.07);
    knee.add(sole);

    return { hip, knee };
  };
  const legL = buildLeg(-1);
  const legR = buildLeg(1);

  const haloMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    })
  );
  const penaltyHalo = new THREE.Mesh(G.halo, haloMat);
  penaltyHalo.rotation.x = Math.PI / 2;
  penaltyHalo.position.set(0, 2.45, 0);
  penaltyHalo.visible = false;
  bodyPivot.add(penaltyHalo);

  bodyPivot.rotation.y = isLeft ? Math.PI * 0.34 : -Math.PI * 0.34;

  const setAdventureMode = (enabled: boolean, visorHex?: number) => {
    if (isLeft) {
      jerseyMat.map = enabled ? shared.adventureJerseyTex.left : shared.jerseyTex.left;
      jerseyMat.needsUpdate = true;
      sleeveMat.color.setHex(enabled ? 0x2563eb : teamMainHex);
      shortsMat.color.setHex(enabled ? 0x1e40af : teamDarkHex);
      accentMat.color.setHex(enabled ? 0x93c5fd : teamAccentHex);
      shoeAccentMat.color.setHex(enabled ? 0x2563eb : 0xdc2626);
      chestFlag.visible = true;
      return;
    }

    isRobotActive = enabled;
    if (typeof visorHex === 'number') {
      robotBaseVisorHex = visorHex;
    }
    jerseyMat.map = enabled ? shared.adventureJerseyTex.right : shared.jerseyTex.right;
    jerseyMat.metalness = enabled ? 0.55 : 0.0;
    jerseyMat.roughness = enabled ? 0.3 : 0.6;
    jerseyMat.needsUpdate = true;

    sleeveMat.color.setHex(enabled ? 0xf97316 : teamMainHex);
    sleeveMat.metalness = enabled ? 0.58 : 0.0;
    sleeveMat.roughness = enabled ? 0.28 : 0.6;

    shortsMat.color.setHex(enabled ? 0x334155 : teamDarkHex);
    shortsMat.metalness = enabled ? 0.62 : 0.0;
    shortsMat.roughness = enabled ? 0.3 : 0.5;

    accentMat.color.setHex(enabled ? 0xfacc15 : teamAccentHex);
    shoeAccentMat.color.setHex(enabled ? 0xf97316 : 0xe11d2a);

    // Metallic titanium finish for head & limbs when acting as Robot; warm skin in 2P mode
    skinMat.color.setHex(enabled ? robotSkinHex : profile.skinHex);
    skinMat.metalness = enabled ? 0.62 : 0.0;
    skinMat.roughness = enabled ? 0.26 : 0.52;
    skinMat.sheen = enabled ? 0.0 : 0.7;

    chestFlag.visible = !enabled;
    for (const n of humanHeadParts) n.visible = !enabled;
    for (const n of hairParts) n.visible = !enabled;
    if (robotHeadKit) robotHeadKit.visible = enabled;
    if (robotTorsoKit) robotTorsoKit.visible = enabled;
    if (robotLedMat) robotLedMat.color.setHex(robotBaseVisorHex);
  };

  const setBlobShadowOpacity = (opacity: number) => {
    shadowMat.opacity = opacity;
  };

  // ----- Animation helpers -----
  const face = { mouthOpen: 0, smile: 0.7, browLift: 0, browTilt: 0, lid: MOOD_TARGETS.neutral.lid };
  const blinkOffset = safeIdx * 1.37 + (isLeft ? 0.2 : 0.95);

  const updateFace = (t: number, dt: number, mood: Mood) => {
    if (isRobotActive && robotLedMat) {
      if (mood === 'dizzy' || mood === 'sad') {
        robotLedMat.color.setHex(0xef4444);
      } else if (mood === 'cheer' || mood === 'happy') {
        robotLedMat.color.setHex(0x34d399);
      } else {
        robotLedMat.color.setHex(robotBaseVisorHex);
      }
      if (robotBeaconMesh) {
        const pulse = 0.92 + Math.sin(t * 7 + safeIdx) * 0.16;
        robotBeaconMesh.scale.setScalar(pulse);
      }
      return;
    }

    const target = MOOD_TARGETS[mood];
    const k = Math.min(1, dt * 12);
    let targetOpen = target.mouthOpen;
    if (mood === 'cheer') targetOpen = 0.65 + 0.35 * Math.abs(Math.sin(t * 9 + safeIdx));
    if (mood === 'dizzy') targetOpen = 0.25 + 0.2 * Math.sin(t * 6);
    face.mouthOpen += (targetOpen - face.mouthOpen) * k;
    face.smile += (target.smile - face.smile) * k;
    face.browLift += (target.browLift - face.browLift) * k;
    face.browTilt += (target.browTilt - face.browTilt) * k;
    face.lid += (target.lid - face.lid) * k;

    const cycle = (t + blinkOffset) % 3.6;
    let lidRot = face.lid;
    if (cycle < 0.14) {
      lidRot = THREE.MathUtils.lerp(face.lid, 0.36, Math.sin((cycle / 0.14) * Math.PI));
    }
    for (const lid of lids) lid.rotation.x = lidRot;

    for (let i = 0; i < 2; i++) {
      brows[i].position.y = 0.128 + face.browLift * 0.025;
      brows[i].rotation.z = Math.PI / 2 - eyeSx[i] * face.browTilt;
    }

    const open = face.mouthOpen;
    mouthOpenGroup.visible = open > 0.06;
    mouthOpenGroup.scale.set(0.8 + open * 0.35, Math.max(0.02, open), 1);
    smileArc.visible = open < 0.5;
    smileArc.scale.set(1, face.smile, 1);
    smileArc.position.y = face.smile >= 0 ? 0.04 : 0.0;
  };

  const updateSecondary = (t: number, energy: number) => {
    if (isRobotActive) return;
    for (const s of swingers) {
      const v =
        s.base +
        Math.sin(t * 7 + s.phase) * s.amp * energy +
        Math.sin(t * 2.3 + s.phase) * s.amp * 0.15;
      if (s.axis === 'x') s.g.rotation.x = v;
      else s.g.rotation.z = v;
    }
  };

  const resetPose = () => {
    torso.rotation.set(0, 0, 0);
    headGroup.rotation.set(0, 0, 0);
    for (const arm of [armL, armR]) {
      arm.shoulder.rotation.set(0, 0, 0);
      arm.elbow.rotation.set(0, 0, 0);
    }
    for (const leg of [legL, legR]) {
      leg.hip.rotation.set(0, 0, 0);
      leg.knee.rotation.set(0, 0, 0);
    }
  };

  return {
    root,
    bodyPivot,
    torso,
    headGroup,
    leftArm: armL.shoulder,
    rightArm: armR.shoulder,
    leftForearm: armL.elbow,
    rightForearm: armR.elbow,
    leftLeg: legL.hip,
    rightLeg: legR.hip,
    leftShin: legL.knee,
    rightShin: legR.knee,
    leftHand: hands[0],
    rightHand: hands[1],
    turkishFlag,
    penaltyHalo,
    shadowDisc,
    profileIndex: safeIdx,
    setAdventureMode,
    setBlobShadowOpacity,
    updateFace,
    updateSecondary,
    updateFlagWave,
    resetPose,
    disposables: { geometries, materials, textures },
  };
}
