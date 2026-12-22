import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  EXIT_ANIM_MS,
  SPAWN_ANIM_MS,
  TEAM_ROSTER_SIZE,
  VICTORY_CELEBRATION_MS,
} from '../../game/engine';
import {
  DEFAULT_HOOP_COUNT,
  buildTrackGeometry,
  type FloorPoint,
  type TrackGeometry,
} from '../../game/trackConfig';
import {
  createTeammateMotionState,
  stepTeammateMotion,
  triggerTeammateSuccess,
  type TeammateMotionState,
} from '../../game/crowdMotion';
import {
  detectInitialQualityTier,
  getQualitySettings,
  readBrowserDeviceEnv,
  shouldDowngradeQualityTier,
  type QualitySettings,
  type QualityTier,
} from '../../game/qualityProfile';
import type { GamePhase, HoopCount, PlayerState, TeamSide } from '../../game/types';
import {
  createSharedAthleteGeometries,
  createStudentRig,
  type Mood,
  type SharedAthleteGeometries,
  type StudentRig,
} from './characterBuilder';
import { PEDESTAL_H, createTrophyKit, type TrophyKit } from './trophy';
import {
  createArenaSkyTexture,
  createContactShadowTexture,
  createContinuousParquetTextures,
  createCourtMarkingsTexture,
  createFloorBadgeTexture,
  createLaunchPadTexture,
} from './textures';

export interface ArenaPropsSnapshot {
  left: PlayerState;
  right: PlayerState;
  phase: GamePhase;
  winner: TeamSide | null;
  hoopCount?: HoopCount;
  adventureMode?: boolean;
  robotVisorHex?: number;
}

const QUEUE_VISIBLE_COUNT = 4;

interface SparkParticle {
  active: boolean;
  life: number;
  maxLife: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  scale: number;
  rotSpeed: number;
  color: THREE.Color;
}

interface ShockwaveRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  life: number;
  maxLife: number;
}

interface ConfettiPiece {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  color: THREE.Color;
}

interface FireworkParticle {
  active: boolean;
  life: number;
  maxLife: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  color: THREE.Color;
}

interface AmbientMote {
  x: number;
  y: number;
  z: number;
  phase: number;
  speed: number;
  scale: number;
}

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function shortestAngleLerp(current: number, target: number, factor: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * factor;
}

// Reusable scratch math objects (zero per-frame GC!)
const _dummyObj = new THREE.Object3D();
const _camTargetPos = new THREE.Vector3();
const _camLookAt = new THREE.Vector3();
const _curLookAt = new THREE.Vector3(0, 0.75, -0.15);
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _q = new THREE.Quaternion();
/** ?preview=victory&vt=2.5 freezes the celebration timeline at that second (demo / QA helper). */
const DEBUG_FROZEN_VT: number | null = (() => {
  try {
    const v = new URLSearchParams(window.location.search).get('vt');
    return v !== null && v !== '' && Number.isFinite(Number(v)) ? Number(v) : null;
  } catch {
    return null;
  }
})();

export class ArenaScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private elapsed = 0;

  private props: ArenaPropsSnapshot;

  // 6 distinct diverse 3D student avatars per team (active racer + 4 waiting in queue + exiting runner)
  private sharedAthleteGeos: SharedAthleteGeometries;
  private leftRoster: StudentRig[] = [];
  private rightRoster: StudentRig[] = [];
  private leftMotionStates: TeammateMotionState[] = [];
  private rightMotionStates: TeammateMotionState[] = [];

  // Lighting handles (dimmed / spot-lit during the trophy celebration)
  private hemi!: THREE.HemisphereLight;
  private keyLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private celebSpots: THREE.SpotLight[] = [];

  // Trophy celebration
  private trophyKit!: TrophyKit;
  private victoryStartMs = 0;
  private victoryActive = false;
  private victoryWinner: TeamSide | null = null;
  private fireworkInstanced!: THREE.InstancedMesh;
  private fireworks: FireworkParticle[] = [];
  private nextFireworkAt = 0;
  private trophyWasLifted = false;

  // Camera / adaptive framing
  private aspect = 2;
  private readonly vfov = 34;
  private camDist = 16.5;
  private camHw = 15.4;
  private camFx = 0;
  private camInit = false;
  private camAir = 0;
  private curViewOffsetFrac = 0.21;
  private viewOffsetInit = false;

  // Adaptive quality governor (iPhone 8 Plus / older phones / smartboards)
  private qualityTier: QualityTier;
  private qualitySettings: QualitySettings;
  private frameTimes: number[] = [];
  private contextLost = false;
  private baseDpr = 1;
  private hoopShadowMat: THREE.MeshBasicMaterial | null = null;
  private lastAdventureMode = false;
  private lastRobotVisorHex = 0x38bdf8;

  private hoopMats: THREE.MeshStandardMaterial[] = [];
  private hoopGlowMats: THREE.MeshBasicMaterial[] = [];
  private hoopMeshes: THREE.Mesh[] = [];

  // Dynamic track layout (supports 7, 9, or 11 hoops live without recreating WebGL)
  private trackLayout: TrackGeometry = buildTrackGeometry(DEFAULT_HOOP_COUNT);
  private trackGroup = new THREE.Group();
  private trackGeometries: THREE.BufferGeometry[] = [];
  private trackMaterials: THREE.Material[] = [];
  private trackTextures: THREE.Texture[] = [];
  private shadowTex!: THREE.CanvasTexture;
  private maxAniso = 1;

  // VFX Pools
  private sparkInstanced: THREE.InstancedMesh;
  private sparks: SparkParticle[] = [];
  private shockwaves: ShockwaveRing[] = [];
  private confettiInstanced: THREE.InstancedMesh;
  private confettiPieces: ConfettiPiece[] = [];
  private confettiActive = false;

  private moteInstanced: THREE.InstancedMesh;
  private motes: AmbientMote[] = [];

  // Track edge triggers for landing shockwaves / spawn dust / squash timers / team cheer bursts
  private prevLeftPos: number;
  private prevRightPos: number;
  private prevLeftStatus: PlayerState['status'];
  private prevRightStatus: PlayerState['status'];
  private prevLeftRpsWins: number;
  private prevRightRpsWins: number;
  private leftSuccessStyle: 'jump' | 'clap' = 'jump';
  private rightSuccessStyle: 'jump' | 'clap' = 'jump';
  private prevLeftSpawnMs = 0;
  private prevRightSpawnMs = 0;
  private prevPhase: GamePhase;
  private leftLandSquash = 0;
  private rightLandSquash = 0;

  // Smooth yaw tracking for active racers turning along the winding S-curve
  private leftCurYaw = Math.PI * 0.38;
  private rightCurYaw = -Math.PI * 0.38;

  // Cleanup registry
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];
  private textures: THREE.Texture[] = [];

  constructor(container: HTMLElement, initialProps: ArenaPropsSnapshot) {
    this.container = container;
    this.props = initialProps;
    this.trackLayout = buildTrackGeometry(initialProps.hoopCount ?? DEFAULT_HOOP_COUNT);
    this.camHw = this.trackLayout.cameraHalfWidth;
    this.prevLeftPos = initialProps.left.pos;
    this.prevRightPos = initialProps.right.pos;
    this.prevLeftStatus = initialProps.left.status;
    this.prevRightStatus = initialProps.right.status;
    this.prevLeftRpsWins = initialProps.left.rpsWins;
    this.prevRightRpsWins = initialProps.right.rpsWins;
    this.prevPhase = initialProps.phase;

    this.isSoftwareGl = detectSoftwareWebGL();
    const env = readBrowserDeviceEnv(this.isSoftwareGl);
    this.qualityTier = detectInitialQualityTier(env);
    this.qualitySettings = getQualitySettings(
      this.qualityTier,
      env.devicePixelRatio,
      this.isSoftwareGl
    );

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 160);

    // 1. Renderer setup (HIGH: antialias + DPR <= 2 + dynamic shadows; LITE / MOBILE-ECO: DPR <= 1.25 + blob shadows)
    this.renderer = new THREE.WebGLRenderer({
      antialias: this.qualitySettings.antialias,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.baseDpr = this.qualitySettings.maxDpr;
    this.renderer.setPixelRatio(this.baseDpr);
    this.renderer.setSize(width, height, false);
    this.renderer.shadowMap.enabled = this.qualitySettings.dynamicShadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = this.renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    container.appendChild(canvas);
    canvas.addEventListener('webglcontextlost', this.onContextLost as EventListener, false);
    canvas.addEventListener('webglcontextrestored', this.onContextRestored as EventListener, false);

    // 2. Scene, Rich Vibrant Stadium Sky Backdrop & Distant Horizon Fog
    this.scene = new THREE.Scene();
    const skyTex = createArenaSkyTexture();
    this.textures.push(skyTex);
    this.scene.background = skyTex;
    this.scene.fog = new THREE.Fog(0x1668c4, 34, 78);

    // Studio Environment Reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRenderTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    this.scene.environmentIntensity = 0.52;
    pmrem.dispose();

    // 3. Elevated Perspective Camera showcasing the 11-hoop S-curve + both queues clearly
    this.camera = new THREE.PerspectiveCamera(this.vfov, width / height, 0.2, 140);
    this.camera.position.set(0, 6.8, 15.2);
    this.camera.lookAt(_curLookAt);
    this.updateCameraFraming(width, height);
    this.snapCameraToIdle();

    // 4. Warm Sunny Game-Show 3-Point Lighting Rig
    const hemi = new THREE.HemisphereLight(0x60a5fa, 0xb45309, 0.56);
    hemi.position.set(0, 20, 0);
    this.hemi = hemi;
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1cc, 1.55);
    keyLight.position.set(7, 17, 11);
    if (this.qualitySettings.dynamicShadows) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.width = 1024;
      keyLight.shadow.mapSize.height = 1024;
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 42;
      keyLight.shadow.camera.left = -16.5;
      keyLight.shadow.camera.right = 16.5;
      keyLight.shadow.camera.top = 8.5;
      keyLight.shadow.camera.bottom = -8.5;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
      keyLight.shadow.radius = 3;
    }
    this.keyLight = keyLight;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.72);
    rimLight.position.set(-8, 10, -12);
    this.rimLight = rimLight;
    this.scene.add(rimLight);

    // Two celebration spotlights (created up-front at intensity 0 so no shader recompiles happen later)
    for (let i = 0; i < 2; i++) {
      const spot = new THREE.SpotLight(0xfff0c8, 0, 60, 0.32, 0.7, 1.4);
      spot.position.set(i === 0 ? -6 : 6, 14, 9);
      this.scene.add(spot);
      this.scene.add(spot.target);
      this.celebSpots.push(spot);
    }

    // 5. Build Arena Architecture, Dynamic S-Curve Path, N Hoops & 2 Launch Pads
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const shadowTex = createContactShadowTexture();
    this.textures.push(shadowTex);
    this.shadowTex = shadowTex;
    this.maxAniso = maxAniso;

    this.buildArenaEnvironment(maxAniso);
    this.scene.add(this.trackGroup);
    this.buildHoopsAndStartPads(shadowTex, maxAniso);

    // 6. Build 6 Diverse 3D Student Avatars per Team (12 total)
    this.sharedAthleteGeos = createSharedAthleteGeometries();
    const castShadows = this.qualitySettings.dynamicShadows;

    for (let i = 0; i < TEAM_ROSTER_SIZE; i++) {
      const lRig = createStudentRig('left', i, this.sharedAthleteGeos, shadowTex, castShadows);
      const rRig = createStudentRig('right', i, this.sharedAthleteGeos, shadowTex, castShadows);
      lRig.setBlobShadowOpacity(this.qualitySettings.blobShadowOpacity);
      rRig.setBlobShadowOpacity(this.qualitySettings.blobShadowOpacity);
      this.leftRoster.push(lRig);
      this.rightRoster.push(rRig);
      this.leftMotionStates.push(createTeammateMotionState(i));
      this.rightMotionStates.push(createTeammateMotionState(i + 2));
      this.scene.add(lRig.root, rRig.root);
    }

    // Apply initial Adventure mode appearance if launched directly into a robot match
    if (initialProps.adventureMode) {
      this.applyAdventureAppearance(true, initialProps.robotVisorHex ?? 0x38bdf8);
    }

    // 7. Build Pooled 3D Effects
    this.sparkInstanced = this.buildSparkPool();
    this.buildShockwavePool();
    this.confettiInstanced = this.buildConfettiPool();
    this.moteInstanced = this.buildAmbientMotes();
    this.moteInstanced.visible = this.qualitySettings.ambientMotesCount > 0;
    this.trophyKit = createTrophyKit();
    this.trophyKit.trophy.visible = false;
    this.trophyKit.pedestal.visible = false;
    this.trophyKit.beam.visible = false;
    this.scene.add(this.trophyKit.trophy, this.trophyKit.pedestal, this.trophyKit.beam);
    this.fireworkInstanced = this.buildFireworkPool();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    if (initialProps.phase === 'victory' && initialProps.winner) {
      this.startVictory(initialProps);
    }

    this.lastTime = performance.now();
    this.tick();
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  private buildArenaEnvironment(maxAniso: number): void {
    const { map, bumpMap } = createContinuousParquetTextures(maxAniso);
    const markingsMap = createCourtMarkingsTexture(maxAniso);
    this.textures.push(map, bumpMap, markingsMap);

    // Single seamless continuous honey-maple parquet floor extending under the bleachers
    // and all the way forward beneath the title UI and bottom question panels
    const floorGeo = this.trackGeo(new THREE.PlaneGeometry(168, 128));
    const floorMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map,
        bumpMap,
        bumpScale: 0.024,
        roughness: 0.94,
        metalness: 0.0,
        envMapIntensity: 0.05,
      })
    );
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, 28);
    floor.receiveShadow = this.qualitySettings.dynamicShadows;
    this.scene.add(floor);

    // Painted transparent court sidelines, white racing corridor & center circle on the parquet
    const markingsGeo = this.trackGeo(new THREE.PlaneGeometry(38, 13.5));
    const markingsMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: markingsMap,
        transparent: true,
        roughness: 0.94,
        metalness: 0.0,
        envMapIntensity: 0.05,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      })
    );
    const markings = new THREE.Mesh(markingsGeo, markingsMat);
    markings.rotation.x = -Math.PI / 2;
    markings.position.set(0, 0.008, -0.3);
    markings.receiveShadow = this.qualitySettings.dynamicShadows;
    this.scene.add(markings);

    // Cheerful Back Court Bumper Rail (pushed neatly behind the waiting queues at z = -4.65)
    const railBaseGeo = this.trackGeo(new THREE.BoxGeometry(40, 0.42, 0.36));
    const railBaseMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e3a8a,
        roughness: 0.35,
        metalness: 0.12,
      })
    );
    const backRail = new THREE.Mesh(railBaseGeo, railBaseMat);
    backRail.position.set(0, 0.21, -4.65);
    backRail.receiveShadow = !this.isSoftwareGl;
    this.scene.add(backRail);

    const railCapGeo = this.trackGeo(new THREE.BoxGeometry(40.1, 0.14, 0.42));
    const railCapMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        roughness: 0.24,
        metalness: 0.14,
      })
    );
    const backRailCap = new THREE.Mesh(railCapGeo, railCapMat);
    backRailCap.position.set(0, 0.48, -4.65);
    this.scene.add(backRailCap);

    // Vibrant 3-Tier Game-Show Stadium Bleachers
    const tierColors = [0x1e3a8a, 0x1d4ed8, 0x172554];
    const seatAccents = [0x00d4ff, 0xff6b00, 0xfacc15];
    for (let t = 0; t < 3; t++) {
      const tierGeo = this.trackGeo(new THREE.BoxGeometry(44, 0.96, 1.45));
      const tierMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: tierColors[t],
          roughness: 0.48,
          metalness: 0.08,
        })
      );
      const tier = new THREE.Mesh(tierGeo, tierMat);
      tier.position.set(0, 0.48 + t * 0.96, -5.85 - t * 1.42);
      this.scene.add(tier);

      const stripGeo = this.trackGeo(new THREE.BoxGeometry(44.06, 0.22, 0.14));
      const stripMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: seatAccents[t],
          emissive: new THREE.Color(seatAccents[t]),
          emissiveIntensity: 0.18,
          roughness: 0.26,
          metalness: 0.14,
        })
      );
      const strip = new THREE.Mesh(stripGeo, stripMat);
      strip.position.set(0, 0.92 + t * 0.96, -5.1 - t * 1.42);
      this.scene.add(strip);
    }

    // Stadium Posts + Spotlight Finials + Festive Saturated Pennant Bunting
    const postGeo = this.trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 5.1, 10));
    const postMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.24,
        metalness: 0.3,
      })
    );
    const postXs = [-14.8, -7.4, 0.0, 7.4, 14.8];
    for (const px of postXs) {
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(px, 2.55, -4.85);
      this.scene.add(post);

      const capGeo = this.trackGeo(new THREE.SphereGeometry(0.24, 10, 8));
      const capColor = px < 0 ? 0xffffff : px > 0 ? 0xef4444 : 0xfacc15;
      const capMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: capColor,
          emissive: new THREE.Color(capColor),
          emissiveIntensity: 0.45,
          roughness: 0.18,
          metalness: 0.2,
        })
      );
      const finial = new THREE.Mesh(capGeo, capMat);
      finial.position.set(px, 5.18, -4.85);
      this.scene.add(finial);
    }

    const flagGeo = this.trackGeo(new THREE.ConeGeometry(0.36, 0.74, 3));
    const flagColors = [0xef1c2e, 0xffcc00, 0x00c853, 0x00d4ff, 0xff6b00, 0xf50087];
    const flagMats = flagColors.map((hex) =>
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: hex,
          roughness: 0.34,
          metalness: 0.05,
        })
      )
    );

    let fIdx = 0;
    for (let seg = 0; seg < postXs.length - 1; seg++) {
      const x0 = postXs[seg];
      const x1 = postXs[seg + 1];
      const count = 6;
      for (let i = 1; i <= count; i++) {
        const u = i / (count + 1);
        const fx = THREE.MathUtils.lerp(x0, x1, u);
        const sag = Math.sin(u * Math.PI) * 0.5;
        const flag = new THREE.Mesh(flagGeo, flagMats[fIdx % flagMats.length]);
        flag.position.set(fx, 4.7 - sag, -4.85);
        flag.rotation.x = Math.PI;
        flag.scale.set(1, 1, 0.22);
        this.scene.add(flag);
        fIdx++;
      }
    }
  }

  private createChamferedPadGeometry(size: number, chamfer: number, height: number): THREE.ExtrudeGeometry {
    const h = size / 2;
    const c = chamfer;
    const shape = new THREE.Shape();
    shape.moveTo(-h + c, -h);
    shape.lineTo(h - c, -h);
    shape.lineTo(h, -h + c);
    shape.lineTo(h, h - c);
    shape.lineTo(h - c, h);
    shape.lineTo(-h + c, h);
    shape.lineTo(-h, h - c);
    shape.lineTo(-h, -h + c);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: height,
      bevelEnabled: true,
      bevelThickness: 0.036,
      bevelSize: 0.036,
      bevelSegments: 2,
    });
    geo.rotateX(-Math.PI / 2);
    return geo;
  }

  private trackTrackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.trackGeometries.push(g);
    return g;
  }

  private trackTrackMat<T extends THREE.Material>(m: T): T {
    this.trackMaterials.push(m);
    return m;
  }

  private clearTrackGroup(): void {
    while (this.trackGroup.children.length > 0) {
      this.trackGroup.remove(this.trackGroup.children[0]);
    }
    this.trackGeometries.forEach((g) => g.dispose());
    this.trackMaterials.forEach((m) => m.dispose());
    this.trackTextures.forEach((tx) => tx.dispose());
    this.trackGeometries = [];
    this.trackMaterials = [];
    this.trackTextures = [];
    this.hoopMats = [];
    this.hoopGlowMats = [];
    this.hoopMeshes = [];
    this.hoopShadowMat = null;
  }

  private rebuildTrack(hoopCount: HoopCount): void {
    this.clearTrackGroup();
    this.trackLayout = buildTrackGeometry(hoopCount);
    this.buildHoopsAndStartPads(this.shadowTex, this.maxAniso);
  }

  private buildHoopsAndStartPads(shadowTex: THREE.CanvasTexture, maxAniso: number): void {
    const castShadows = this.qualitySettings.dynamicShadows;
    const { padPos, leftQueueSlots, rightQueueSlots, palette, rightStartPos, hoopCount } =
      this.trackLayout;

    // 0. Smooth Winding Route Connector Trail on the Gym Floor (visualizes the S-curve clearly!)
    const curvePoints = padPos.map((p) => new THREE.Vector3(p.x, 0.018, p.z));
    const routeCurve = new THREE.CatmullRomCurve3(curvePoints, false, 'centripetal', 0.45);
    const trailDotGeo = this.trackTrackGeo(new THREE.CircleGeometry(0.11, 10));
    const trailDotMat = this.trackTrackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      })
    );
    const trailSamples = Math.round(hoopCount * 5.2);
    for (let i = 1; i < trailSamples; i++) {
      const pt = routeCurve.getPoint(i / trailSamples);
      // Skip dots that fall directly inside a hoop badge or Launch Pad
      const tooCloseToPad = padPos.some(
        (p) => Math.hypot(pt.x - p.x, pt.z - p.z) < 0.92
      );
      if (tooCloseToPad) continue;
      const dot = new THREE.Mesh(trailDotGeo, trailDotMat);
      dot.rotation.x = -Math.PI / 2;
      dot.position.set(pt.x, 0.019, pt.z);
      this.trackGroup.add(dot);
    }

    // Subtle team-colored floor waiting-zone mats beneath each 4-student queue
    const queueMatGeo = this.trackTrackGeo(new THREE.CircleGeometry(0.62, 18));
    const leftQueueFloorMat = this.trackTrackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      })
    );
    const rightQueueFloorMat = this.trackTrackMat(
      new THREE.MeshBasicMaterial({
        color: 0xdc2626,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      })
    );
    for (const pt of leftQueueSlots) {
      const m = new THREE.Mesh(queueMatGeo, leftQueueFloorMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(pt.x, 0.016, pt.z);
      this.trackGroup.add(m);
    }
    for (const pt of rightQueueSlots) {
      const m = new THREE.Mesh(queueMatGeo, rightQueueFloorMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(pt.x, 0.016, pt.z);
      this.trackGroup.add(m);
    }

    // 1. Distinct Angular 3D Chamfered-Square Launch Pads (Pos 0 = Left Team, Pos N+1 = Right Team)
    const padConfigs: {
      pos: number;
      side: TeamSide;
      baseHex: number;
      accentHex: number;
    }[] = [
      { pos: 0, side: 'left', baseHex: 0xf1f5f9, accentHex: 0xdc2626 },
      { pos: rightStartPos, side: 'right', baseHex: 0xdc2626, accentHex: 0xfacc15 },
    ];

    const padBaseGeo = this.trackTrackGeo(this.createChamferedPadGeometry(2.05, 0.32, 0.16));
    const padFrameGeo = this.trackTrackGeo(this.createChamferedPadGeometry(2.15, 0.36, 0.07));
    const padTopGeo = this.trackTrackGeo(new THREE.PlaneGeometry(1.84, 1.84));
    const cornerStudGeo = this.trackTrackGeo(new THREE.BoxGeometry(0.17, 0.23, 0.17));

    const whiteFrameMat = this.trackTrackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.2,
        metalness: 0.18,
      })
    );

    for (const cfg of padConfigs) {
      const gp = padPos[cfg.pos];
      const group = new THREE.Group();
      group.position.set(gp.x, 0, gp.z);

      const frame = new THREE.Mesh(padFrameGeo, whiteFrameMat);
      frame.position.y = 0.03;
      frame.receiveShadow = castShadows;
      group.add(frame);

      const baseMat = this.trackTrackMat(
        new THREE.MeshStandardMaterial({
          color: cfg.baseHex,
          roughness: 0.26,
          metalness: 0.12,
        })
      );
      const base = new THREE.Mesh(padBaseGeo, baseMat);
      base.position.y = 0.04;
      base.receiveShadow = castShadows;
      base.castShadow = castShadows;
      group.add(base);

      const studMat = this.trackTrackMat(
        new THREE.MeshStandardMaterial({
          color: cfg.accentHex,
          emissive: new THREE.Color(cfg.accentHex),
          emissiveIntensity: 0.28,
          roughness: 0.2,
          metalness: 0.15,
        })
      );
      for (const sx of [-0.84, 0.84]) {
        for (const sz of [-0.84, 0.84]) {
          const stud = new THREE.Mesh(cornerStudGeo, studMat);
          stud.position.set(sx, 0.14, sz);
          group.add(stud);
        }
      }

      const padTex = createLaunchPadTexture(cfg.side, maxAniso);
      this.trackTextures.push(padTex);
      const topMat = this.trackTrackMat(
        new THREE.MeshBasicMaterial({
          map: padTex,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        })
      );
      const topDecal = new THREE.Mesh(padTopGeo, topMat);
      topDecal.rotation.x = -Math.PI / 2;
      topDecal.position.y = 0.242;
      group.add(topDecal);

      this.trackGroup.add(group);
    }

    // 2. Dynamic N (7, 9, or 11) 3D High-Saturation Glossy Plastic PBR Hula Hoops along the Winding S-Curve
    const torusGeo = this.trackTrackGeo(new THREE.TorusGeometry(0.83, 0.125, 14, 34));
    const glowRingGeo = this.trackTrackGeo(new THREE.RingGeometry(0.54, 0.82, 28));
    const numberDecalGeo = this.trackTrackGeo(new THREE.CircleGeometry(0.52, 22));
    const hoopShadowGeo = this.trackTrackGeo(new THREE.RingGeometry(0.68, 1.02, 28));
    const hoopShadowMat = this.trackTrackMat(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: this.qualitySettings.dynamicShadows ? 0.48 : 0.62,
      })
    );
    this.hoopShadowMat = hoopShadowMat;

    for (let i = 0; i < hoopCount; i++) {
      const hp = palette[i];
      const gp = padPos[i + 1];

      const hShadow = new THREE.Mesh(hoopShadowGeo, hoopShadowMat);
      hShadow.rotation.x = -Math.PI / 2;
      hShadow.position.set(gp.x, 0.015, gp.z + 0.04);
      this.trackGroup.add(hShadow);

      const hoopMat = this.trackTrackMat(
        new THREE.MeshPhysicalMaterial({
          color: hp.hex,
          emissive: new THREE.Color(hp.hex),
          emissiveIntensity: 0.1,
          roughness: 0.16,
          metalness: 0.08,
          clearcoat: 0.85,
          clearcoatRoughness: 0.12,
        })
      );
      this.hoopMats.push(hoopMat);

      const hoop = new THREE.Mesh(torusGeo, hoopMat);
      hoop.rotation.x = Math.PI / 2;
      hoop.position.set(gp.x, 0.135, gp.z);
      hoop.castShadow = castShadows;
      hoop.receiveShadow = castShadows;
      this.hoopMeshes.push(hoop);
      this.trackGroup.add(hoop);

      const glowMat = this.trackTrackMat(
        new THREE.MeshBasicMaterial({
          color: hp.hex,
          transparent: true,
          opacity: 0.12,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      this.hoopGlowMats.push(glowMat);
      const glow = new THREE.Mesh(glowRingGeo, glowMat);
      glow.rotation.x = -Math.PI / 2;
      glow.position.set(gp.x, 0.026, gp.z);
      this.trackGroup.add(glow);

      // Crisp painted floor number badge (1..N) neatly centered inside each S-curve hoop
      const numTex = createFloorBadgeTexture(hp.label, hp.css, hp.sub);
      this.trackTextures.push(numTex);
      const numMat = this.trackTrackMat(
        new THREE.MeshBasicMaterial({
          map: numTex,
          transparent: true,
          depthWrite: false,
        })
      );
      const numBadge = new THREE.Mesh(numberDecalGeo, numMat);
      numBadge.rotation.x = -Math.PI / 2;
      numBadge.position.set(gp.x, 0.022, gp.z);
      this.trackGroup.add(numBadge);
    }
  }

  private buildSparkPool(): THREE.InstancedMesh {
    const count = 72;
    const geo = this.trackGeo(new THREE.OctahedronGeometry(0.14, 0));
    const mat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xffffff,
        emissiveIntensity: 0.45,
        roughness: 0.2,
        metalness: 0.2,
      })
    );
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.frustumCulled = false;

    for (let i = 0; i < count; i++) {
      this.sparks.push({
        active: false,
        life: 0,
        maxLife: 1,
        x: 0,
        y: -10,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        scale: 0,
        rotSpeed: 4,
        color: new THREE.Color(0xfacc15),
      });
      _dummyObj.position.set(0, -20, 0);
      _dummyObj.scale.set(0, 0, 0);
      _dummyObj.updateMatrix();
      mesh.setMatrixAt(i, _dummyObj.matrix);
      mesh.setColorAt(i, new THREE.Color(0xfacc15));
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    this.scene.add(mesh);
    return mesh;
  }

  private buildShockwavePool(): void {
    const geo = this.trackGeo(new THREE.RingGeometry(0.7, 0.98, 28));
    for (let i = 0; i < 6; i++) {
      const mat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xfacc15,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = 0.05;
      mesh.visible = false;
      this.scene.add(mesh);
      this.shockwaves.push({
        mesh,
        mat,
        active: false,
        life: 0,
        maxLife: 0.62,
      });
    }
  }

  private buildConfettiPool(): THREE.InstancedMesh {
    const count = 190;
    const geo = this.trackGeo(new THREE.PlaneGeometry(0.24, 0.14));
    const mat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.35,
        metalness: 0.15,
        side: THREE.DoubleSide,
      })
    );
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.frustumCulled = false;
    mesh.visible = false;

    const palette = [0x0ea5e9, 0xf97316, 0xfacc15, 0x10b981, 0xec4899, 0x8b5cf6, 0xffffff, 0xffd34a];
    for (let i = 0; i < count; i++) {
      const col = new THREE.Color(palette[i % palette.length]);
      this.confettiPieces.push({
        x: (Math.random() - 0.5) * 18,
        y: 4 + Math.random() * 6,
        z: (Math.random() - 0.5) * 6,
        vx: (Math.random() - 0.5) * 2.5,
        vy: -1.6 - Math.random() * 2.0,
        vz: (Math.random() - 0.5) * 2.0,
        rx: Math.random() * Math.PI,
        ry: Math.random() * Math.PI,
        rz: Math.random() * Math.PI,
        vrx: (Math.random() - 0.5) * 7,
        vry: (Math.random() - 0.5) * 7,
        color: col,
      });
      mesh.setColorAt(i, col);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    this.scene.add(mesh);
    return mesh;
  }

  private buildAmbientMotes(): THREE.InstancedMesh {
    const count = 24;
    const geo = this.trackGeo(new THREE.SphereGeometry(0.08, 6, 6));
    const mat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfffbeb,
        transparent: true,
        opacity: 0.55,
      })
    );
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.frustumCulled = false;
    for (let i = 0; i < count; i++) {
      this.motes.push({
        x: (Math.random() - 0.5) * 26,
        y: 1.5 + Math.random() * 4.5,
        z: -4.2 + Math.random() * 5.6,
        phase: Math.random() * Math.PI * 2,
        speed: 0.4 + Math.random() * 0.6,
        scale: 0.6 + Math.random() * 0.75,
      });
    }
    this.scene.add(mesh);
    return mesh;
  }

  private buildFireworkPool(): THREE.InstancedMesh {
    const count = 240;
    const geo = this.trackGeo(new THREE.SphereGeometry(0.1, 6, 5));
    const mat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      })
    );
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.frustumCulled = false;
    mesh.visible = false;
    for (let i = 0; i < count; i++) {
      this.fireworks.push({
        active: false, life: 0, maxLife: 1, x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0,
        color: new THREE.Color(0xffffff),
      });
      _dummyObj.position.set(0, -50, 0);
      _dummyObj.scale.set(0, 0, 0);
      _dummyObj.updateMatrix();
      mesh.setMatrixAt(i, _dummyObj.matrix);
      mesh.setColorAt(i, this.fireworks[i].color);
    }
    this.scene.add(mesh);
    return mesh;
  }

  private spawnFireworkBurst(x: number, y: number, z: number, colorHex: number, count = 44): void {
    let spawned = 0;
    const c2 = new THREE.Color(colorHex).lerp(new THREE.Color(0xffffff), 0.45);
    for (let i = 0; i < this.fireworks.length && spawned < count; i++) {
      const p = this.fireworks[i];
      if (p.active) continue;
      // Even-ish sphere distribution
      const u = Math.random() * 2 - 1;
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(1 - u * u);
      const speed = 3.6 + Math.random() * 1.6;
      p.active = true;
      p.life = 0;
      p.maxLife = 1.1 + Math.random() * 0.5;
      p.x = x;
      p.y = y;
      p.z = z;
      p.vx = Math.cos(a) * r * speed;
      p.vy = u * speed;
      p.vz = Math.sin(a) * r * speed;
      p.color.copy(spawned % 4 === 0 ? c2 : new THREE.Color(colorHex));
      spawned++;
    }
  }

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
  };

  private onContextRestored = (): void => {
    this.contextLost = false;
    // The PMREM environment map is a render target and must be regenerated after a restore
    try {
      this.envRenderTarget?.dispose();
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.envRenderTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
      this.scene.environment = this.envRenderTarget.texture;
      pmrem.dispose();
    } catch {
      /* keep running without reflections */
    }
  };

  private spawnBurst(x: number, y: number, z: number, colorHex: number, count = 16): void {
    let spawned = 0;
    for (let i = 0; i < this.sparks.length && spawned < count; i++) {
      const p = this.sparks[i];
      if (p.active) continue;
      const angle = (spawned / count) * Math.PI * 2 + Math.random() * 0.4;
      const speed = 2.0 + Math.random() * 2.8;
      p.active = true;
      p.life = 0;
      p.maxLife = 0.55 + Math.random() * 0.35;
      p.x = x;
      p.y = y;
      p.z = z;
      p.vx = Math.cos(angle) * speed;
      p.vy = 2.4 + Math.random() * 3.0;
      p.vz = Math.sin(angle) * speed;
      p.scale = 0.8 + Math.random() * 0.7;
      p.rotSpeed = 4 + Math.random() * 5;
      p.color.setHex(spawned % 3 === 0 ? 0xfacc15 : colorHex);
      spawned++;
    }
  }

  private spawnShockwave(x: number, z: number, colorHex: number): void {
    const slot = this.shockwaves.find((s) => !s.active) ?? this.shockwaves[0];
    slot.active = true;
    slot.life = 0;
    slot.maxLife = 0.62;
    slot.mat.color.setHex(colorHex);
    slot.mat.opacity = 0.9;
    slot.mesh.position.set(x, 0.06, z);
    slot.mesh.scale.set(0.5, 0.5, 1);
    slot.mesh.visible = true;
  }

  // ------------------------------------------------------------------------------------
  // Props / state transitions
  // ------------------------------------------------------------------------------------
  private applyAdventureAppearance(enabled: boolean, visorHex: number): void {
    this.lastAdventureMode = enabled;
    this.lastRobotVisorHex = visorHex;
    for (const rig of this.leftRoster) rig.setAdventureMode(enabled, visorHex);
    for (const rig of this.rightRoster) rig.setAdventureMode(enabled, visorHex);
  }

  public updateProps(next: ArenaPropsSnapshot): void {
    const wantHoopCount = next.hoopCount ?? DEFAULT_HOOP_COUNT;
    const hoopCountChanged = wantHoopCount !== this.trackLayout.hoopCount;
    if (hoopCountChanged) {
      this.rebuildTrack(wantHoopCount);
      this.prevLeftPos = next.left.pos;
      this.prevRightPos = next.right.pos;
    }

    const wantAdv = Boolean(next.adventureMode);
    const wantVisor = next.robotVisorHex ?? 0x38bdf8;
    if (wantAdv !== this.lastAdventureMode || wantVisor !== this.lastRobotVisorHex) {
      this.applyAdventureAppearance(wantAdv, wantVisor);
    }

    const leftFxColor = wantAdv ? 0x3b82f6 : 0xf8fafc;
    const rightFxColor = wantAdv ? 0xf97316 : 0xef4444;
    const { padPos, rightStartPos } = this.trackLayout;

    const leftCorrectStarted =
      next.left.status === 'correct_feedback' && this.prevLeftStatus !== 'correct_feedback';
    const rightCorrectStarted =
      next.right.status === 'correct_feedback' && this.prevRightStatus !== 'correct_feedback';
    const leftWonRps = next.left.rpsWins > this.prevLeftRpsWins;
    const rightWonRps = next.right.rpsWins > this.prevRightRpsWins;

    if (leftCorrectStarted) {
      this.leftSuccessStyle = Math.random() < 0.55 ? 'jump' : 'clap';
    }
    if (rightCorrectStarted) {
      this.rightSuccessStyle = Math.random() < 0.55 ? 'jump' : 'clap';
    }

    if (leftCorrectStarted || leftWonRps) {
      for (const st of this.leftMotionStates) triggerTeammateSuccess(st);
    }
    if (rightCorrectStarted || rightWonRps) {
      for (const st of this.rightMotionStates) triggerTeammateSuccess(st);
    }

    if (!hoopCountChanged && next.left.pos !== this.prevLeftPos) {
      if (next.left.pos > this.prevLeftPos) {
        this.leftLandSquash = 1.0;
        const p = padPos[next.left.pos] ?? padPos[0];
        this.spawnShockwave(p.x, p.z, leftFxColor);
        this.spawnBurst(p.x, 0.35, p.z, leftFxColor, this.qualityTier === 'lite' ? 10 : 18);
      }
      this.prevLeftPos = next.left.pos;
    }

    if (!hoopCountChanged && next.right.pos !== this.prevRightPos) {
      if (next.right.pos < this.prevRightPos) {
        this.rightLandSquash = 1.0;
        const p = padPos[next.right.pos] ?? padPos[rightStartPos];
        this.spawnShockwave(p.x, p.z, rightFxColor);
        this.spawnBurst(p.x, 0.35, p.z, rightFxColor, this.qualityTier === 'lite' ? 10 : 18);
      }
      this.prevRightPos = next.right.pos;
    }

    if (next.left.spawnRemainingMs > 0 && this.prevLeftSpawnMs === 0) {
      const p = padPos[0];
      this.spawnBurst(p.x, 0.35, p.z, leftFxColor, this.qualityTier === 'lite' ? 8 : 12);
      this.spawnShockwave(p.x, p.z, leftFxColor);
    }
    if (next.right.spawnRemainingMs > 0 && this.prevRightSpawnMs === 0) {
      const p = padPos[rightStartPos];
      this.spawnBurst(p.x, 0.35, p.z, rightFxColor, this.qualityTier === 'lite' ? 8 : 12);
      this.spawnShockwave(p.x, p.z, rightFxColor);
    }
    this.prevLeftSpawnMs = next.left.spawnRemainingMs;
    this.prevRightSpawnMs = next.right.spawnRemainingMs;
    this.prevLeftStatus = next.left.status;
    this.prevRightStatus = next.right.status;
    this.prevLeftRpsWins = next.left.rpsWins;
    this.prevRightRpsWins = next.right.rpsWins;

    if (next.phase === 'victory' && next.winner && !this.victoryActive) {
      this.startVictory(next);
    } else if (next.phase !== 'victory' && this.victoryActive) {
      this.endVictory();
    }

    this.prevPhase = next.phase;
    this.props = next;
  }

  // ------------------------------------------------------------------------------------
  // Trophy celebration set-up / tear-down
  // ------------------------------------------------------------------------------------
  private stage = {
    sgn: 1,
    goal: { x: 0, z: 0 } as FloorPoint,
    pedestal: { x: 0, z: 0 } as FloorPoint,
    winnerSpot: { x: 0, z: 0 } as FloorPoint,
    slots: [] as FloorPoint[],
    loserLeaderSpot: { x: 0, z: 0 } as FloorPoint,
    loserSlots: [] as FloorPoint[],
    cameraCenterX: 0,
  };
  private celebMix = 0;

  private startVictory(snap: ArenaPropsSnapshot): void {
    const winner = snap.winner!;
    this.victoryActive = true;
    this.victoryWinner = winner;
    this.victoryStartMs = performance.now();
    this.trophyWasLifted = false;
    this.nextFireworkAt = 0.45;

    // Mirror X coordinates cleanly so Left (Blue) stays on the left side and Right (Orange) stays on the right
    const sgn = winner === 'left' ? 1 : -1;
    const winPos = winner === 'left' ? snap.left.pos : snap.right.pos;
    const { padPos, leftWinPos } = this.trackLayout;
    const goal = padPos[winPos] ?? padPos[winner === 'left' ? leftWinPos : 1];

    // Unified foreground parquet celebration stage (z = 3.35..5.8, 100% clear of all 11 hoops)
    const stageX = -sgn * 1.75;
    const stageZ = 4.9;
    const P: FloorPoint = { x: stageX, z: stageZ + 0.85 };
    this.stage = {
      sgn,
      goal,
      pedestal: P,
      winnerSpot: { x: stageX, z: stageZ },
      // 4 winning teammates flanking the champion with generous trophy clearance, all waving Turkish flags
      slots: [
        { x: stageX - sgn * 2.15, z: stageZ - 0.42 },
        { x: stageX + sgn * 2.05, z: stageZ - 0.42 },
        { x: stageX - sgn * 3.85, z: stageZ - 0.82 },
        { x: stageX - sgn * 5.45, z: stageZ - 1.22 },
      ],
      // Losing team stands in one clean unobstructed arc on their side: leader waves Turkish flag, 4 teammates applaud!
      loserLeaderSpot: { x: stageX + sgn * 4.05, z: stageZ - 0.32 },
      loserSlots: [
        { x: stageX + sgn * 5.35, z: stageZ - 0.62 },
        { x: stageX + sgn * 6.65, z: stageZ - 0.92 },
        { x: stageX + sgn * 7.95, z: stageZ - 1.22 },
        { x: stageX + sgn * 9.20, z: stageZ - 1.52 },
      ],
      cameraCenterX: stageX + sgn * 1.85,
    };

    // Big burst on the final landing; in LITE / MOBILE-ECO skip heavy 3D confetti & fireworks
    // so the 5-second trophy lift + camera zoom stays 100% silky smooth (2D canvas handles confetti!)
    this.spawnBurst(goal.x, 1.4, goal.z, 0xfacc15, this.qualitySettings.use3dCelebrationParticles ? 24 : 10);
    this.spawnShockwave(goal.x, goal.z, 0xfacc15);

    const allow3dParticles = this.qualitySettings.use3dCelebrationParticles;
    this.confettiActive = allow3dParticles;
    this.confettiInstanced.visible = allow3dParticles;
    this.fireworkInstanced.visible = allow3dParticles;
    if (allow3dParticles) {
      for (let i = 0; i < this.confettiPieces.length; i++) {
        const c = this.confettiPieces[i];
        const fromLeft = i % 2 === 0;
        c.x = stageX + (fromLeft ? -5.8 : 5.8);
        c.y = 0.35 + Math.random() * 0.4;
        c.z = stageZ - 1.6 + Math.random() * 1.8;
        c.vx = (fromLeft ? 1 : -1) * (1.2 + Math.random() * 3.2);
        c.vy = 8.2 + Math.random() * 6.5;
        c.vz = (Math.random() - 0.5) * 2.2;
        c.vrx = (Math.random() - 0.5) * 9;
        c.vry = (Math.random() - 0.5) * 9;
      }
    }

    const trophyHex = snap.adventureMode
      ? winner === 'left'
        ? 0x2563eb
        : 0xf97316
      : winner === 'left'
      ? 0xf8fafc
      : 0xdc2626;
    this.trophyKit.accentMat.color.setHex(trophyHex);
    this.trophyKit.beam.visible = true;
  }

  private endVictory(): void {
    this.victoryActive = false;
    this.victoryWinner = null;
    this.confettiActive = false;
    this.confettiInstanced.visible = false;
    this.fireworkInstanced.visible = false;
    for (const f of this.fireworks) f.active = false;
    this.trophyKit.trophy.visible = false;
    this.trophyKit.pedestal.visible = false;
    this.trophyKit.beam.visible = false;
    this.trophyKit.beamMat.opacity = 0;
  }

  // ------------------------------------------------------------------------------------
  // Camera framing (works for every aspect ratio: portrait phones .. ultra-wide smartboards)
  // ------------------------------------------------------------------------------------
  private lastW = 0;
  private lastH = 0;

  private targetViewOffsetFrac(phase: GamePhase, celebrating: boolean): number {
    if (celebrating || phase === 'rps') return 0;
    if (phase === 'title') {
      return this.aspect < 1 ? 0.16 : 0.23;
    }
    return this.aspect < 1 ? 0.25 : 0.21;
  }

  private applyCameraViewOffset(): void {
    const w = Math.max(1, Math.round(this.lastW));
    const h = Math.max(1, Math.round(this.lastH));
    if (Math.abs(this.curViewOffsetFrac) < 0.0005) {
      this.camera.clearViewOffset();
    } else {
      this.camera.setViewOffset(w, h, 0, Math.round(this.curViewOffsetFrac * h), w, h);
    }
  }

  private updateCameraFraming(width: number, height: number): void {
    this.lastW = width;
    this.lastH = height;
    this.aspect = width / Math.max(height, 1);
    this.camera.aspect = this.aspect;
    this.camera.fov = this.vfov;
    if (!this.viewOffsetInit) {
      const celebrating = this.props.phase === 'victory' && this.props.winner !== null;
      this.curViewOffsetFrac = this.targetViewOffsetFrac(this.props.phase, celebrating);
      this.viewOffsetInit = true;
    }
    this.applyCameraViewOffset();
    this.camera.updateProjectionMatrix();
  }

  /** Distance at which a (halfWidth x halfHeight) region around the focus fills the view. */
  private fitDistance(halfWidth: number, halfHeight: number): number {
    const t = Math.tan(THREE.MathUtils.degToRad(this.vfov / 2));
    return Math.max(halfWidth / (t * this.aspect), halfHeight / t);
  }

  private idleElevation(): number {
    // Full-screen arena: balanced sports angle on landscape, slightly steeper on portrait
    const k = THREE.MathUtils.clamp((1.35 - this.aspect) / 0.75, 0, 1);
    return THREE.MathUtils.lerp(0.42, 0.68, k);
  }

  private setShot(
    fx: number, fy: number, fz: number,
    halfW: number, halfH: number,
    elevation: number, azimuth: number
  ): void {
    const d = this.fitDistance(halfW, halfH);
    this.camDist = d;
    const ce = Math.cos(elevation);
    _camLookAt.set(fx, fy, fz);
    _camTargetPos.set(
      fx + Math.sin(azimuth) * ce * d,
      fy + Math.sin(elevation) * d,
      fz + Math.cos(azimuth) * ce * d
    );
  }

  private snapCameraToIdle(): void {
    this.setShot(0, 0.8, -0.2, this.trackLayout.cameraHalfWidth, 4.2, this.idleElevation(), 0);
    this.camera.position.copy(_camTargetPos);
    _curLookAt.copy(_camLookAt);
    this.camera.lookAt(_curLookAt);
  }

  public resize(width: number, height: number): void {
    if (this.disposed || width <= 0 || height <= 0) return;
    this.updateCameraFraming(width, height);
    this.renderer.setSize(width, height, false);
  }

  private getCurveForwardYaw(side: TeamSide, pos: number, targetPos: number | null): number {
    const isLeft = side === 'left';
    const { padPos, rightStartPos } = this.trackLayout;
    const curr = padPos[pos] ?? padPos[0];
    const nextIdx =
      targetPos !== null
        ? targetPos
        : isLeft
          ? Math.min(rightStartPos, pos + 1)
          : Math.max(0, pos - 1);
    const next = padPos[nextIdx] ?? curr;
    const dx = next.x - curr.x;
    const dz = next.z - curr.z;
    if (Math.hypot(dx, dz) < 0.001) {
      return isLeft ? Math.PI * 0.35 : -Math.PI * 0.35;
    }
    const pureCurveYaw = Math.atan2(dx, dz);
    return shortestAngleLerp(pureCurveYaw, 0, 0.16);
  }

  // ------------------------------------------------------------------------------------
  // Pose helpers
  // ------------------------------------------------------------------------------------
  private applyPose(rig: StudentRig, p: Pose, t: number, dt: number, mood: Mood, energy: number): void {
    // Left shoulder: negative z raises outward, right: positive z. `up` < 0 swings inward.
    rig.leftArm.scale.set(1, 1, 1);
    rig.rightArm.scale.set(1, 1, 1);
    rig.leftArm.rotation.set(-p.aFwdL, 0, -p.aUpL);
    rig.rightArm.rotation.set(-p.aFwdR, 0, p.aUpR);
    rig.leftForearm.rotation.set(-p.aFlexL, 0, 0);
    rig.rightForearm.rotation.set(-p.aFlexR, 0, 0);
    rig.leftLeg.rotation.set(-p.lSwingL, 0, 0);
    rig.rightLeg.rotation.set(-p.lSwingR, 0, 0);
    rig.leftShin.rotation.set(p.lBendL, 0, 0);
    rig.rightShin.rotation.set(p.lBendR, 0, 0);
    rig.torso.rotation.set(p.torsoX, p.torsoY, p.torsoZ);
    rig.headGroup.rotation.set(p.headX, p.headY, p.headZ);
    rig.updateFace(t, dt, mood);
    rig.updateSecondary(t, energy);
  }

  private runPose(p: Pose, phase: number, intensity: number): number {
    const s = Math.sin(phase);
    p.lSwingL = s * 0.95 * intensity;
    p.lSwingR = -s * 0.95 * intensity;
    p.lBendL = (Math.max(0, -s) * 1.15 + 0.12) * intensity;
    p.lBendR = (Math.max(0, s) * 1.15 + 0.12) * intensity;
    p.aFwdL = -s * 0.85 * intensity;
    p.aFwdR = s * 0.85 * intensity;
    p.aUpL = 0.12;
    p.aUpR = 0.12;
    p.aFlexL = 1.25 * intensity;
    p.aFlexR = 1.25 * intensity;
    p.torsoX = 0.2 * intensity;
    p.torsoY = s * 0.18 * intensity;
    return Math.abs(Math.cos(phase)) * 0.14 * intensity; // vertical bounce
  }

  // ------------------------------------------------------------------------------------
  // Roster animation (normal play + defeated team)
  // ------------------------------------------------------------------------------------
  private animateTeamRoster(
    roster: StudentRig[],
    player: PlayerState,
    mode: 'play' | 'lost',
    landSquash: number,
    dt: number,
    t: number
  ): void {
    const isLeft = player.side === 'left';
    const queueSlots = isLeft
      ? this.trackLayout.leftQueueSlots
      : this.trackLayout.rightQueueSlots;
    const activeIdx = ((player.activeAvatarIdx % TEAM_ROSTER_SIZE) + TEAM_ROSTER_SIZE) % TEAM_ROSTER_SIZE;
    const exitingIdx =
      player.exitingAvatarIdx !== null && player.exitRemainingMs > 0
        ? ((player.exitingAvatarIdx % TEAM_ROSTER_SIZE) + TEAM_ROSTER_SIZE) % TEAM_ROSTER_SIZE
        : null;

    const queueMap = new Map<number, number>();
    for (let q = 0; q < QUEUE_VISIBLE_COUNT; q++) {
      const idx = (activeIdx + 1 + q) % TEAM_ROSTER_SIZE;
      if (idx !== exitingIdx) queueMap.set(idx, q);
    }

    const shiftProgress =
      player.spawnRemainingMs > 0
        ? THREE.MathUtils.clamp(1 - player.spawnRemainingMs / SPAWN_ANIM_MS, 0, 1)
        : 1;
    const shiftEase = 1 - Math.pow(1 - shiftProgress, 3);

    for (let i = 0; i < roster.length; i++) {
      const rig = roster[i];
      rig.turkishFlag.visible = false;
      if (i === activeIdx) {
        rig.root.visible = true;
        rig.root.scale.setScalar(1.0);
        rig.shadowDisc.visible = true;
        this.animateActiveAthlete(rig, player, mode, landSquash, shiftProgress, queueSlots[0], dt, t);
      } else if (i === exitingIdx && player.exitingFromPos !== null) {
        rig.root.visible = true;
        const exitU = THREE.MathUtils.clamp(1 - player.exitRemainingMs / EXIT_ANIM_MS, 0, 1);
        rig.root.scale.setScalar(THREE.MathUtils.lerp(1.0, 0.94, exitU));
        rig.shadowDisc.visible = true;
        rig.penaltyHalo.visible = false;
        this.animateExitingRunner(rig, player, queueSlots, dt, t);
      } else if (queueMap.has(i)) {
        rig.root.visible = true;
        rig.root.scale.setScalar(0.94);
        rig.shadowDisc.visible = true;
        rig.penaltyHalo.visible = false;
        const motionStates = isLeft ? this.leftMotionStates : this.rightMotionStates;
        this.animateQueueTeammate(
          rig,
          player.side,
          queueMap.get(i)!,
          queueSlots,
          shiftProgress,
          shiftEase,
          mode,
          motionStates[i],
          dt,
          t
        );
      } else {
        rig.root.visible = false;
      }
    }
  }

  private animateActiveAthlete(
    rig: StudentRig,
    player: PlayerState,
    mode: 'play' | 'lost',
    landSquash: number,
    spawnU: number,
    queueSlot0: FloorPoint,
    dt: number,
    t: number
  ): void {
    const isLeft = player.side === 'left';
    const { padPos, rightStartPos } = this.trackLayout;
    const startPad = padPos[player.pos] ?? padPos[0];
    const baseY = player.pos === 0 || player.pos === rightStartPos ? 0.24 : 0.0;
    const p = resetPoseObj();
    let mood: Mood = 'focus';
    let energy = 0.35;

    let posX = startPad.x;
    let posZ = startPad.z;
    let posY = baseY;
    let scaleX = 1;
    let scaleY = 1;
    let scaleZ = 1;
    let bodyTiltX = 0;

    let desiredYaw = this.getCurveForwardYaw(player.side, player.pos, player.targetPos);
    const lost = mode === 'lost';

    if (lost) {
      // Defeated runner stands respectfully back at their own launch pad so they never overlap the winners
      const homePad = padPos[isLeft ? 0 : rightStartPos];
      posX = homePad.x;
      posZ = homePad.z;
      posY = 0.24;
      const sway = Math.sin(t * 1.6 + (isLeft ? 0 : 1.7));
      p.torsoX = 0.28;
      p.headX = 0.38;
      p.headZ = sway * 0.05;
      p.torsoZ = sway * 0.03;
      p.aUpL = 0.1;
      p.aUpR = 0.1;
      p.aFwdL = 0.15;
      p.aFwdR = 0.15;
      p.aFlexL = 0.25;
      p.aFlexR = 0.25;
      p.lBendL = 0.08;
      p.lBendR = 0.08;
      desiredYaw = isLeft ? 0.25 : -0.25;
      mood = 'sad';
      energy = 0.1;
    } else if (player.status === 'jumping' && player.targetPos !== null) {
      const endPad = padPos[player.targetPos] ?? startPad;
      const endBaseY = player.targetPos === 0 || player.targetPos === rightStartPos ? 0.24 : 0.0;
      const u = THREE.MathUtils.clamp(player.jumpProgress, 0, 1);
      const eased = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;

      posX = THREE.MathUtils.lerp(startPad.x, endPad.x, eased);
      posZ = THREE.MathUtils.lerp(startPad.z, endPad.z, eased);
      const jumpPeak = 2.0;
      posY = THREE.MathUtils.lerp(baseY, endBaseY, u) + 4 * jumpPeak * u * (1 - u);
      desiredYaw = Math.atan2(endPad.x - startPad.x, endPad.z - startPad.z);

      // Natural standing jump: explosive leg extension -> upright, lightly tucked flight -> reach for landing
      const ss = (x: number, a0: number, a1: number) => THREE.MathUtils.smoothstep(x, a0, a1);
      const takeoff = ss(u, 0, 0.24); // 0 = crouched (same pose the "coil" ended in), 1 = fully extended
      const tuckIn = ss(u, 0.24, 0.5);
      const reach = ss(u, 0.8, 0.97);
      // knee flexion: crouch(0.85) -> extended(0.15) -> mild tuck(0.65) -> reaching for the floor(0.3)
      let bend = THREE.MathUtils.lerp(0.85, 0.15, takeoff);
      bend = THREE.MathUtils.lerp(bend, 0.65, tuckIn);
      bend = THREE.MathUtils.lerp(bend, 0.3, reach);
      // thighs follow the knees (hip flexion), a little less than the knees -> no exaggerated hunch
      const hipFlex = bend * 0.5;
      p.lBendL = bend;
      p.lBendR = bend * 0.92;
      p.lSwingL = hipFlex;
      p.lSwingR = hipFlex * 0.8;
      // arms: swing back while loading -> sweep up into a V -> come forward/down for balance on landing
      p.aUpL = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.3, 2.5, ss(u, 0.02, 0.3)), 1.5, reach);
      p.aUpR = p.aUpL;
      p.aFwdL = THREE.MathUtils.lerp(THREE.MathUtils.lerp(-0.9, 0.1, ss(u, 0, 0.26)), 0.45, reach);
      p.aFwdR = p.aFwdL;
      p.aFlexL = THREE.MathUtils.lerp(0.5, 0.3, takeoff) + reach * 0.5;
      p.aFlexR = p.aFlexL;
      // torso stays almost upright in the air (tiny lean back at the peak), small lean when loading/landing
      p.torsoX = THREE.MathUtils.lerp(0.15, -0.05, takeoff) + reach * 0.15;
      p.headX = -0.1 * takeoff * (1 - reach);
      // gentle stretch in the air; no non-uniform squash while airborne
      const stretch = takeoff * (1 - reach) * 0.04;
      scaleY = 1 + stretch;
      scaleX = 1 - stretch * 0.5;
      scaleZ = scaleX;
      bodyTiltX = 0;
      mood = 'cheer';
      energy = 1;
    } else if (player.status === 'correct_feedback') {
      const prog = player.phaseTotalMs > 0 ? 1 - player.phaseRemainingMs / player.phaseTotalMs : 0;
      if (prog > 0.65) {
        // Load the jump: smooth, balanced squat that ends exactly in the take-off crouch pose
        const coil = THREE.MathUtils.smoothstep(prog, 0.65, 1);
        const bend = THREE.MathUtils.lerp(0.15, 0.85, coil);
        scaleY = 1 - coil * 0.05;
        scaleX = 1 + coil * 0.03;
        scaleZ = scaleX;
        p.lBendL = bend;
        p.lBendR = bend;
        p.lSwingL = bend * 0.5;
        p.lSwingR = bend * 0.5;
        p.torsoX = 0.05 + bend * 0.12;
        p.aUpL = THREE.MathUtils.lerp(1.8, 0.3, coil);
        p.aUpR = p.aUpL;
        p.aFwdL = -0.9 * coil;
        p.aFwdR = -0.9 * coil;
        p.aFlexL = 0.5;
        p.aFlexR = 0.5;
        mood = 'focus';
      } else {
        const subU = THREE.MathUtils.clamp(prog / 0.65, 0, 1);
        const style = isLeft ? this.leftSuccessStyle : this.rightSuccessStyle;
        if (style === 'jump') {
          // Single crisp joyful celebratory jump with cheering arms before coiling for the hoop leap
          const hop = Math.sin(subU * Math.PI);
          posY = baseY + hop * 0.28;
          p.aUpL = 2.35 + hop * 0.35;
          p.aUpR = 2.35 + hop * 0.35;
          p.aFlexL = 0.45;
          p.aFlexR = 0.45;
          p.lBendL = 0.08 + hop * 0.32;
          p.lBendR = p.lBendL;
          p.lSwingL = hop * 0.14;
          p.lSwingR = hop * 0.14;
          p.torsoX = -0.05;
        } else {
          // Grounded enthusiastic victory applause before coiling for the hoop leap
          posY = baseY;
          const clapOpen = 0.5 + 0.5 * Math.sin(subU * Math.PI * 5);
          const inward = THREE.MathUtils.lerp(-0.38, 0.14, clapOpen);
          p.aUpL = inward;
          p.aUpR = inward;
          p.aFwdL = 1.12;
          p.aFwdR = 1.12;
          p.aFlexL = 1.1;
          p.aFlexR = 1.1;
          p.lBendL = 0.1;
          p.lBendR = 0.1;
          p.torsoX = -0.02;
          p.headX = -0.06 + Math.sin(subU * Math.PI * 4) * 0.05;
        }
        mood = 'cheer';
        energy = 1;
      }
    } else if (player.spawnRemainingMs > 0 && (player.pos === 0 || player.pos === rightStartPos)) {
      const u = spawnU;
      const eased = 1 - Math.pow(1 - u, 2.5);
      posX = THREE.MathUtils.lerp(queueSlot0.x, startPad.x, eased);
      posZ = THREE.MathUtils.lerp(queueSlot0.z, startPad.z, eased);
      desiredYaw = Math.atan2(startPad.x - queueSlot0.x, startPad.z - queueSlot0.z);
      const bounce = this.runPose(p, u * Math.PI * 5, 0.85);
      posY = THREE.MathUtils.lerp(0, baseY, eased) + bounce + Math.abs(Math.sin(u * Math.PI * 2.5)) * 0.1;
      bodyTiltX = 0.08;
      mood = 'happy';
      energy = 0.8;
    } else if (player.status === 'penalty') {
      scaleY = 0.94;
      scaleX = 1.04;
      scaleZ = 1.04;
      p.torsoX = 0.32;
      p.headX = 0.3;
      p.headZ = Math.sin(t * 9) * 0.2;
      p.torsoZ = Math.sin(t * 4.5) * 0.08;
      p.aUpL = 0.9;
      p.aUpR = 0.9;
      p.aFwdL = 0.9;
      p.aFwdR = 0.9;
      p.aFlexL = 1.7;
      p.aFlexR = 1.7;
      p.lBendL = 0.2;
      p.lBendR = 0.2;
      mood = 'dizzy';
      energy = 0.4;
    } else {
      // Grounded, calm athletic ready stance — feet firmly planted (zero continuous up/down bobbing!)
      const phaseOffset = isLeft ? 0 : 1.7;
      const breath = Math.sin(t * 1.45 + phaseOffset);
      posY = baseY;
      p.lBendL = 0.08;
      p.lBendR = 0.08;
      p.lSwingL = 0.04;
      p.lSwingR = -0.04;
      p.torsoX = 0.05 + breath * 0.014;
      p.torsoY = Math.sin(t * 0.6 + phaseOffset) * 0.04;
      p.aUpL = 0.2 + breath * 0.025;
      p.aUpR = 0.2 + breath * 0.025;
      p.aFwdL = 0.22 + breath * 0.025;
      p.aFwdR = 0.22 - breath * 0.025;
      p.aFlexL = 0.62 + breath * 0.04;
      p.aFlexR = 0.62 - breath * 0.04;
      p.headY = Math.sin(t * 0.72 + phaseOffset) * 0.16;
      p.headZ = Math.sin(t * 1.15 + phaseOffset) * 0.025;
      mood = 'focus';
      energy = 0.18;
    }

    if (landSquash > 0.01 && !lost) {
      const sq = Math.sin(landSquash * Math.PI) * 0.2;
      scaleX += sq;
      scaleZ += sq;
      scaleY -= sq * 0.9;
      p.lBendL += sq * 3;
      p.lBendR += sq * 3;
    }

    const yawFactor = Math.min(1, dt * 9.5);
    if (isLeft) this.leftCurYaw = shortestAngleLerp(this.leftCurYaw, desiredYaw, yawFactor);
    else this.rightCurYaw = shortestAngleLerp(this.rightCurYaw, desiredYaw, yawFactor);
    const finalYaw = isLeft ? this.leftCurYaw : this.rightCurYaw;

    rig.root.position.set(posX, 0, posZ);
    rig.bodyPivot.position.y = posY;
    rig.bodyPivot.scale.set(scaleX, scaleY, scaleZ);
    rig.bodyPivot.rotation.set(bodyTiltX, finalYaw, 0);
    this.applyPose(rig, p, t, dt, mood, energy);

    const heightAboveFloor = Math.max(0, posY - baseY);
    const sScale = Math.max(0.45, 1 - heightAboveFloor * 0.18);
    rig.shadowDisc.scale.set(sScale, sScale, 1);
    rig.shadowDisc.position.y = baseY + 0.025;

    rig.penaltyHalo.visible = player.status === 'penalty' && !lost;
    if (rig.penaltyHalo.visible) {
      rig.penaltyHalo.rotation.z = t * 5.5;
      rig.penaltyHalo.position.y = 2.45 + Math.sin(t * 8) * 0.05;
    }
  }

  private animateExitingRunner(
    rig: StudentRig,
    player: PlayerState,
    queueSlots: readonly FloorPoint[],
    dt: number,
    t: number
  ): void {
    const { padPos, rightStartPos } = this.trackLayout;
    const startPad = padPos[player.exitingFromPos ?? 0] ?? padPos[0];
    const isLeft = player.side === 'left';
    const backSlot = queueSlots[QUEUE_VISIBLE_COUNT - 1];
    const rawU = THREE.MathUtils.clamp(1 - player.exitRemainingMs / EXIT_ANIM_MS, 0, 1);
    // Smooth ease-in-out jog from hoop along a clear rear arc straight into the back of their waiting queue
    const u = rawU * rawU * (3 - 2 * rawU);

    const ctrlX = (startPad.x + backSlot.x) * 0.5;
    const ctrlZ = -4.05;
    const inv = 1 - u;

    // Quadratic Bézier arc: stays safely behind the hoops & front teammates, arriving seamlessly at backSlot
    const posX = inv * inv * startPad.x + 2 * inv * u * ctrlX + u * u * backSlot.x;
    const posZ = inv * inv * startPad.z + 2 * inv * u * ctrlZ + u * u * backSlot.z;

    // Curve tangent for natural running direction
    const tanX = 2 * inv * (ctrlX - startPad.x) + 2 * u * (backSlot.x - ctrlX);
    const tanZ = 2 * inv * (ctrlZ - startPad.z) + 2 * u * (backSlot.z - ctrlZ);
    const runYaw = Math.hypot(tanX, tanZ) > 0.001 ? Math.atan2(tanX, tanZ) : isLeft ? -Math.PI * 0.5 : Math.PI * 0.5;

    // Match the exact queue resting facing angle as the runner arrives at the back of the line
    const facePad = padPos[isLeft ? 0 : rightStartPos];
    const toPadYaw = Math.atan2(facePad.x - backSlot.x, facePad.z - backSlot.z);
    const restYaw = shortestAngleLerp(toPadYaw, isLeft ? 0.38 : -0.38, 0.45);
    const settleTurn = THREE.MathUtils.smoothstep(rawU, 0.82, 1.0);
    const yaw = shortestAngleLerp(runYaw, restYaw, settleTurn);

    // Smooth deceleration into ready stance at the back of the line (never shrinks or vanishes!)
    const runStrength = 1 - THREE.MathUtils.smoothstep(rawU, 0.84, 1.0);
    const p = resetPoseObj();
    const bounce = this.runPose(p, rawU * Math.PI * 10, Math.max(0.08, runStrength));
    p.headX = 0.22 * runStrength;

    rig.root.position.set(posX, 0, posZ);
    rig.bodyPivot.position.y = bounce * runStrength;
    rig.bodyPivot.scale.set(1.0, 1.0, 1.0);
    rig.bodyPivot.rotation.set(0, yaw, 0);
    this.applyPose(rig, p, t, dt, rawU < 0.78 ? 'sad' : 'happy', 0.25 + 0.65 * runStrength);

    rig.shadowDisc.position.y = 0.025;
    rig.shadowDisc.scale.setScalar(0.95);
  }

  private animateQueueTeammate(
    rig: StudentRig,
    side: TeamSide,
    qSlot: number,
    queueSlots: readonly FloorPoint[],
    shiftProgress: number,
    shiftEase: number,
    mode: 'play' | 'lost',
    motionState: TeammateMotionState,
    dt: number,
    t: number
  ): void {
    const isLeft = side === 'left';
    const targetPt = queueSlots[qSlot];
    const lost = mode === 'lost';

    let posX = targetPt.x;
    let posZ = targetPt.z;
    let stepBounce = 0;
    const p = resetPoseObj();

    // Slots 0..2 smoothly step forward from slots 1..3 while slot 3 is filled by the returning RPS runner
    if (shiftProgress < 1 && qSlot + 1 < queueSlots.length) {
      const fromPt = queueSlots[qSlot + 1];
      posX = THREE.MathUtils.lerp(fromPt.x, targetPt.x, shiftEase);
      posZ = THREE.MathUtils.lerp(fromPt.z, targetPt.z, shiftEase);
      stepBounce = this.runPose(p, shiftProgress * Math.PI * 4, 0.6);
    }

    const phase = qSlot * 1.37 + (isLeft ? 0.3 : 2.1);
    const sample = stepTeammateMotion(motionState, dt);

    const facePad = this.trackLayout.padPos[isLeft ? 0 : this.trackLayout.rightStartPos];
    const toPadYaw = Math.atan2(facePad.x - posX, facePad.z - posZ);
    const cheerYaw = shortestAngleLerp(toPadYaw, isLeft ? 0.38 : -0.38, 0.45);

    let jumpY = 0;
    let mood: Mood = 'happy';
    let energy = 0.22;

    if (shiftProgress >= 1) {
      if (lost) {
        // Respectful grounded clapping
        const clapOpen = 0.5 + 0.5 * Math.sin(t * 7.2 + phase);
        const inward = THREE.MathUtils.lerp(-0.32, 0.1, clapOpen);
        p.aFwdL = 1.0;
        p.aFwdR = 1.0;
        p.aUpL = inward;
        p.aUpR = inward;
        p.aFlexL = 1.25;
        p.aFlexR = 1.25;
        p.headX = 0.24;
        p.torsoX = 0.1;
        mood = 'sad';
        energy = 0.1;
      } else {
        const env = sample.envelope;
        const lt = sample.localTime;
        const breath = Math.sin(t * 1.4 + phase);

        // Relaxed grounded baseline (blended into cheering actions smoothly so arms never snap)
        p.aUpL = 0.15;
        p.aUpR = 0.15;
        p.aFwdL = 0.08 + breath * 0.02;
        p.aFwdR = 0.08 - breath * 0.02;
        p.aFlexL = 0.26;
        p.aFlexR = 0.26;
        p.lBendL = 0.05;
        p.lBendR = 0.05;
        p.torsoX = 0.02 + breath * 0.012;
        p.headY = Math.sin(t * 0.65 + phase) * 0.18;
        p.headZ = Math.sin(t * 1.1 + phase) * 0.025;

        switch (sample.mode) {
          case 'watch': {
            mood = 'neutral';
            energy = 0.12;
            break;
          }
          case 'clap': {
            // Grounded rhythmic supportive clapping (zero vertical bounce!)
            const clapOpen = Math.pow(0.5 + 0.5 * Math.sin(lt * 11.5), 1.3);
            const inward = THREE.MathUtils.lerp(-0.36, 0.14, clapOpen);
            p.aUpL = THREE.MathUtils.lerp(p.aUpL, inward, env);
            p.aUpR = THREE.MathUtils.lerp(p.aUpR, inward, env);
            p.aFwdL = THREE.MathUtils.lerp(p.aFwdL, 1.04 + (1 - clapOpen) * 0.1, env);
            p.aFwdR = p.aFwdL;
            p.aFlexL = THREE.MathUtils.lerp(p.aFlexL, 1.18, env);
            p.aFlexR = p.aFlexL;
            p.headX = THREE.MathUtils.lerp(0, -0.05 + Math.sin(lt * 5.75) * 0.05, env);
            p.torsoX = THREE.MathUtils.lerp(p.torsoX, 0.04, env);
            mood = 'happy';
            energy = 0.45;
            break;
          }
          case 'cheer_wave': {
            // Grounded stadium fan cheering — waving arms overhead in encouragement
            const wave = Math.sin(lt * 8.2);
            p.aUpL = THREE.MathUtils.lerp(p.aUpL, 2.38 + wave * 0.28, env);
            p.aUpR = THREE.MathUtils.lerp(p.aUpR, 2.38 - wave * 0.28, env);
            p.aFwdL = THREE.MathUtils.lerp(p.aFwdL, 0.22, env);
            p.aFwdR = THREE.MathUtils.lerp(p.aFwdR, 0.22, env);
            p.aFlexL = THREE.MathUtils.lerp(p.aFlexL, 0.34, env);
            p.aFlexR = THREE.MathUtils.lerp(p.aFlexR, 0.34, env);
            p.torsoZ = wave * 0.045 * env;
            p.headX = -0.08 * env;
            p.headZ = wave * 0.06 * env;
            mood = 'cheer';
            energy = 0.65;
            break;
          }
          case 'fist_pump': {
            // Grounded enthusiastic sports fist-pumping cheer
            const pump = 0.5 + 0.5 * Math.sin(lt * 10.2);
            p.aUpL = THREE.MathUtils.lerp(p.aUpL, 1.55 + pump * 0.85, env);
            p.aUpR = THREE.MathUtils.lerp(p.aUpR, 1.55 + (1 - pump) * 0.85, env);
            p.aFwdL = THREE.MathUtils.lerp(p.aFwdL, 0.36, env);
            p.aFwdR = THREE.MathUtils.lerp(p.aFwdR, 0.36, env);
            p.aFlexL = THREE.MathUtils.lerp(p.aFlexL, 1.15 - pump * 0.45, env);
            p.aFlexR = THREE.MathUtils.lerp(p.aFlexR, 1.15 - (1 - pump) * 0.45, env);
            p.torsoX = THREE.MathUtils.lerp(p.torsoX, -0.04, env);
            p.headX = -0.08 * env;
            mood = 'cheer';
            energy = 0.65;
            break;
          }
          case 'joy_jump': {
            // Randomized success reaction: joyful celebratory jump(s) with arms flung high!
            jumpY = sample.jumpY;
            const airRatio = Math.min(1, jumpY / 0.36);
            p.aUpL = THREE.MathUtils.lerp(p.aUpL, 2.65, env);
            p.aUpR = THREE.MathUtils.lerp(p.aUpR, 2.65, env);
            p.aFwdL = THREE.MathUtils.lerp(p.aFwdL, 0.16, env);
            p.aFwdR = THREE.MathUtils.lerp(p.aFwdR, 0.16, env);
            p.aFlexL = THREE.MathUtils.lerp(p.aFlexL, 0.24, env);
            p.aFlexR = THREE.MathUtils.lerp(p.aFlexR, 0.24, env);
            p.lBendL = 0.08 + airRatio * 0.42;
            p.lBendR = p.lBendL;
            p.lSwingL = airRatio * 0.18;
            p.lSwingR = airRatio * 0.14;
            p.torsoX = -0.06 * env;
            p.headX = -0.14 * env;
            mood = 'cheer';
            energy = 1.0;
            break;
          }
          case 'joy_clap': {
            // Randomized success reaction: rapid excited celebration applause!
            const clapOpen = Math.pow(0.5 + 0.5 * Math.sin(lt * 16.0), 1.4);
            const inward = THREE.MathUtils.lerp(-0.42, 0.18, clapOpen);
            p.aUpL = THREE.MathUtils.lerp(p.aUpL, inward, env);
            p.aUpR = THREE.MathUtils.lerp(p.aUpR, inward, env);
            p.aFwdL = THREE.MathUtils.lerp(p.aFwdL, 1.24 + (1 - clapOpen) * 0.12, env);
            p.aFwdR = p.aFwdL;
            p.aFlexL = THREE.MathUtils.lerp(p.aFlexL, 1.08, env);
            p.aFlexR = p.aFlexL;
            p.torsoX = THREE.MathUtils.lerp(p.torsoX, -0.04, env);
            p.headX = -0.1 * env + Math.sin(lt * 8.0) * 0.06 * env;
            mood = 'cheer';
            energy = 0.9;
            break;
          }
          case 'joy_pump': {
            // Randomized success reaction: high alternating double-arm victory cheer!
            const pump = Math.sin(lt * 12.5);
            p.aUpL = THREE.MathUtils.lerp(p.aUpL, 2.48 + pump * 0.3, env);
            p.aUpR = THREE.MathUtils.lerp(p.aUpR, 2.48 - pump * 0.3, env);
            p.aFwdL = THREE.MathUtils.lerp(p.aFwdL, 0.25, env);
            p.aFwdR = THREE.MathUtils.lerp(p.aFwdR, 0.25, env);
            p.aFlexL = THREE.MathUtils.lerp(p.aFlexL, 0.58 - pump * 0.25, env);
            p.aFlexR = THREE.MathUtils.lerp(p.aFlexR, 0.58 + pump * 0.25, env);
            p.torsoY = pump * 0.12 * env;
            p.headX = -0.12 * env;
            p.headZ = pump * 0.08 * env;
            mood = 'cheer';
            energy = 0.95;
            break;
          }
        }
      }
    }

    rig.root.position.set(posX, 0, posZ);
    rig.bodyPivot.position.y = jumpY + stepBounce;
    rig.bodyPivot.scale.set(1.0, 1.0, 1.0);
    rig.bodyPivot.rotation.set(0, cheerYaw, 0);
    this.applyPose(rig, p, t, dt, mood, energy);

    rig.shadowDisc.position.y = 0.025;
    const sScale = Math.max(0.65, 1 - jumpY * 0.25);
    rig.shadowDisc.scale.set(sScale, sScale, 1);
  }

  // ------------------------------------------------------------------------------------
  // Winning team: sprint to the stage, trophy lift, cheering
  // ------------------------------------------------------------------------------------
  private animateWinnerTeam(
    roster: StudentRig[],
    player: PlayerState,
    vt: number,
    dt: number,
    t: number
  ): void {
    const st = this.stage;
    const isLeft = player.side === 'left';
    const queueSlots = isLeft
      ? this.trackLayout.leftQueueSlots
      : this.trackLayout.rightQueueSlots;
    const activeIdx = ((player.activeAvatarIdx % TEAM_ROSTER_SIZE) + TEAM_ROSTER_SIZE) % TEAM_ROSTER_SIZE;
    const queueMap = new Map<number, number>();
    for (let q = 0; q < QUEUE_VISIBLE_COUNT; q++) {
      queueMap.set((activeIdx + 1 + q) % TEAM_ROSTER_SIZE, q);
    }

    for (let i = 0; i < roster.length; i++) {
      const rig = roster[i];
      rig.penaltyHalo.visible = false;
      if (i === activeIdx) {
        rig.root.visible = true;
        rig.root.scale.setScalar(1.0);
        rig.shadowDisc.visible = true;
        // Champion lifts the golden trophy with both hands (no flag)
        rig.turkishFlag.visible = false;
        this.animateTrophyWinner(rig, vt, dt, t);
      } else if (queueMap.has(i)) {
        rig.root.visible = true;
        rig.root.scale.setScalar(0.97);
        rig.shadowDisc.visible = true;
        const q = queueMap.get(i)!;
        // All winning teammates wave 3D Turkish flags enthusiastically
        rig.turkishFlag.visible = true;
        this.animateCelebratingTeammate(rig, q, queueSlots[q], st.slots[q], vt, dt, t);
      } else {
        rig.root.visible = false;
        rig.turkishFlag.visible = false;
      }
    }
  }

  // ------------------------------------------------------------------------------------
  // Losing team sportsmanship celebration: leader waves Turkish flag, teammates applaud
  // ------------------------------------------------------------------------------------
  private animateLosingTeamVictory(
    roster: StudentRig[],
    player: PlayerState,
    vt: number,
    dt: number,
    t: number
  ): void {
    const st = this.stage;
    const isLeft = player.side === 'left';
    const queueSlots = isLeft
      ? this.trackLayout.leftQueueSlots
      : this.trackLayout.rightQueueSlots;
    const activeIdx = ((player.activeAvatarIdx % TEAM_ROSTER_SIZE) + TEAM_ROSTER_SIZE) % TEAM_ROSTER_SIZE;
    const queueMap = new Map<number, number>();
    for (let q = 0; q < QUEUE_VISIBLE_COUNT; q++) {
      queueMap.set((activeIdx + 1 + q) % TEAM_ROSTER_SIZE, q);
    }

    const { padPos, rightStartPos } = this.trackLayout;
    const startPt = padPos[player.pos] ?? padPos[isLeft ? 0 : rightStartPos];

    for (let i = 0; i < roster.length; i++) {
      const rig = roster[i];
      rig.penaltyHalo.visible = false;
      if (i === activeIdx) {
        rig.root.visible = true;
        rig.root.scale.setScalar(1.0);
        rig.shadowDisc.visible = true;
        // Losing team leader proudly waves a 3D Turkish flag
        rig.turkishFlag.visible = true;
        this.animateLosingLeaderFlag(rig, startPt, st.loserLeaderSpot, vt, dt, t);
      } else if (queueMap.has(i)) {
        rig.root.visible = true;
        rig.root.scale.setScalar(0.96);
        rig.shadowDisc.visible = true;
        // Losing team teammates applaud the winners warmly
        rig.turkishFlag.visible = false;
        const q = queueMap.get(i)!;
        this.animateApplaudingTeammate(rig, q, queueSlots[q], st.loserSlots[q], vt, dt, t);
      } else {
        rig.root.visible = false;
        rig.turkishFlag.visible = false;
      }
    }
  }

  private animateLosingLeaderFlag(
    rig: StudentRig,
    from: FloorPoint,
    to: FloorPoint,
    vt: number,
    dt: number,
    t: number
  ): void {
    const p = resetPoseObj();
    const raw = THREE.MathUtils.clamp((vt - 0.1) / 1.8, 0, 1);
    const u = raw < 1 ? raw * raw * (3 - 2 * raw) : 1;
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const posX = from.x + dx * u;
    const posZ = from.z + dz * u;
    const running = raw > 0 && raw < 1;

    let posY = 0;
    let yaw = Math.atan2(dx, dz);

    if (running) {
      const speed = Math.sin(raw * Math.PI);
      posY = this.runPose(p, vt * 13, 0.5 + 0.5 * speed);
      // Hold Turkish flag upright while jogging into sportsmanship spot
      p.aUpR = 2.45;
      p.aFwdR = 0.25;
      p.aFlexR = 0.25;
    } else {
      // Stand proudly facing slightly toward the winning champion & camera, waving the Turkish flag!
      const wave = Math.sin(t * 6.8 + 0.6);
      posY = 0;
      const toChampYaw = Math.atan2(this.stage.winnerSpot.x - to.x, this.stage.winnerSpot.z - to.z);
      yaw = shortestAngleLerp(toChampYaw, 0, 0.62);
      p.aUpR = 2.55 + wave * 0.34;
      p.aFwdR = 0.28 + Math.cos(t * 6.8) * 0.08;
      p.aFlexR = 0.16;
      // Left arm warm cheering / friendly wave
      p.aUpL = 0.45 + Math.sin(t * 3.4) * 0.1;
      p.aFwdL = 0.35;
      p.aFlexL = 0.65;
      p.lBendL = 0.06;
      p.lBendR = 0.06;
      p.headZ = Math.sin(t * 2.8) * 0.06;
      p.headX = -0.08;
    }

    rig.root.position.set(posX, 0, posZ);
    rig.bodyPivot.position.y = posY;
    rig.bodyPivot.scale.set(1, 1, 1);
    rig.bodyPivot.rotation.set(0, yaw, 0);
    this.applyPose(rig, p, t, dt, 'happy', 0.85);
    rig.updateFlagWave(t, 0.7);
    rig.shadowDisc.position.y = 0.025;
    rig.shadowDisc.scale.setScalar(Math.max(0.6, 1 - posY * 0.25));
  }

  private animateApplaudingTeammate(
    rig: StudentRig,
    q: number,
    from: FloorPoint,
    to: FloorPoint,
    vt: number,
    dt: number,
    t: number
  ): void {
    const p = resetPoseObj();
    const delay = 0.12 + q * 0.12;
    const raw = THREE.MathUtils.clamp((vt - delay) / 1.85, 0, 1);
    const u = raw < 1 ? raw * raw * (3 - 2 * raw) : 1;
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const posX = from.x + dx * u;
    const posZ = from.z + dz * u;
    const running = raw > 0 && raw < 1;

    let posY = 0;
    let yaw = Math.atan2(dx, dz);

    if (running) {
      const speed = Math.sin(raw * Math.PI);
      posY = this.runPose(p, (vt - delay) * 13, 0.5 + 0.5 * speed);
    } else {
      // Warm sportsmanship applause: face winning champion & camera and clap rhythmically at chest level!
      const ph = q * 0.95 + 0.4;
      const clapOpen = Math.pow(0.5 + 0.5 * Math.sin(t * 14.5 + ph), 1.5);
      posY = 0;

      const toChampYaw = Math.atan2(this.stage.winnerSpot.x - to.x, this.stage.winnerSpot.z - to.z);
      yaw = shortestAngleLerp(toChampYaw, 0, 0.55);

      // Hands swing inward to clap together (negative aUp = inward) and open slightly between claps
      const inward = THREE.MathUtils.lerp(-0.42, 0.14, clapOpen);
      p.aUpL = inward;
      p.aUpR = inward;
      p.aFwdL = 1.08 + (1 - clapOpen) * 0.14;
      p.aFwdR = p.aFwdL;
      p.aFlexL = 1.15 + (1 - clapOpen) * 0.15;
      p.aFlexR = p.aFlexL;
      p.torsoX = -0.02 + (1 - clapOpen) * 0.04;
      p.headX = -0.06 + Math.sin(t * 7.25 + ph) * 0.06;
      p.headZ = Math.sin(t * 3.1 + ph) * 0.05;
      p.lBendL = 0.06;
      p.lBendR = 0.06;
    }

    rig.root.position.set(posX, 0, posZ);
    rig.bodyPivot.position.y = posY;
    rig.bodyPivot.scale.set(1, 1, 1);
    rig.bodyPivot.rotation.set(0, yaw, 0);
    this.applyPose(rig, p, t, dt, 'happy', 0.65);
    rig.shadowDisc.position.y = 0.025;
    rig.shadowDisc.scale.setScalar(Math.max(0.65, 1 - posY * 0.2));
  }

  // Timeline (seconds after the winning landing)
  private static readonly T_PEDESTAL = 0.35;
  private static readonly T_WALK0 = 0.5;
  private static readonly T_WALK1 = 1.55;
  private static readonly T_REACH1 = 2.2;
  private static readonly T_LIFT1 = 2.95;

  private animateTrophyWinner(rig: StudentRig, vt: number, dt: number, t: number): void {
    const st = this.stage;
    const p = resetPoseObj();
    const S = ArenaScene;
    let mood: Mood = 'cheer';

    let posX = st.goal.x;
    let posZ = st.goal.z;
    let posY = 0;
    let yaw = 0;
    let scaleX = 1;
    let scaleY = 1;
    let scaleZ = 1;
    let liftStretch = 0;

    // Pedestal sits directly in front (+Z) of winnerSpot so winner naturally faces camera throughout reach & hoist
    const faceCamYaw = 0;
    const toPedYaw = Math.atan2(st.pedestal.x - st.winnerSpot.x, st.pedestal.z - st.winnerSpot.z);

    if (vt < S.T_WALK0) {
      // Landing squash -> explosive jump with both arms up
      const u = vt / S.T_WALK0;
      const land = Math.max(0, 1 - u * 5);
      scaleX = 1 + land * 0.16;
      scaleZ = scaleX;
      scaleY = 1 - land * 0.18;
      posY = Math.max(0, Math.sin((Math.max(0, u - 0.2) / 0.8) * Math.PI)) * 0.78;
      p.aUpL = 2.7; p.aUpR = 2.7; p.aFlexL = 0.25; p.aFlexR = 0.25;
      p.lBendL = land * 0.9 + (1 - Math.min(1, posY * 3)) * 0.2;
      p.lBendR = p.lBendL;
      p.headX = -0.18;
      yaw = faceCamYaw;
    } else if (vt < S.T_WALK1) {
      // Happy hops to the foreground podium spot
      const u = THREE.MathUtils.smoothstep(vt, S.T_WALK0, S.T_WALK1);
      posX = THREE.MathUtils.lerp(st.goal.x, st.winnerSpot.x, u);
      posZ = THREE.MathUtils.lerp(st.goal.z, st.winnerSpot.z, u);
      const hop = Math.abs(Math.sin((vt - S.T_WALK0) * 11));
      posY = hop * 0.26;
      const pump = Math.sin((vt - S.T_WALK0) * 11);
      p.aUpL = 2.4 + pump * 0.25; p.aUpR = 2.4 - pump * 0.25;
      p.aFlexL = 0.95; p.aFlexR = 0.95;
      p.lBendL = (1 - hop) * 0.55; p.lBendR = (1 - hop) * 0.55;
      p.lSwingL = pump * 0.28; p.lSwingR = -pump * 0.28;
      yaw = shortestAngleLerp(
        Math.atan2(st.winnerSpot.x - st.goal.x, st.winnerSpot.z - st.goal.z),
        toPedYaw,
        u
      );
    } else if (vt < S.T_REACH1) {
      // Reach straight forward with both hands to grip the trophy on the pedestal
      const u = THREE.MathUtils.smoothstep(vt, S.T_WALK1, S.T_REACH1);
      posX = st.winnerSpot.x;
      posZ = st.winnerSpot.z;
      yaw = toPedYaw;
      p.torsoX = 0.18 * u;
      p.aUpL = THREE.MathUtils.lerp(2.0, 0.05, u);
      p.aUpR = p.aUpL;
      p.aFwdL = THREE.MathUtils.lerp(0.0, 1.38, u);
      p.aFwdR = p.aFwdL;
      p.aFlexL = THREE.MathUtils.lerp(0.85, 0.12, u);
      p.aFlexR = p.aFlexL;
      p.lBendL = 0.2 * u; p.lBendR = 0.2 * u;
      p.headX = -0.04 * u;
      mood = 'happy';
    } else if (vt < S.T_LIFT1) {
      // Forward-up overhead hoist: arms sweep straight UP in front (never T-pose!), keeping hands on the trophy base
      const u = THREE.MathUtils.smoothstep(vt, S.T_REACH1, S.T_LIFT1);
      liftStretch = u;
      posX = st.winnerSpot.x;
      posZ = st.winnerSpot.z;
      yaw = shortestAngleLerp(toPedYaw, faceCamYaw, u);
      p.torsoX = THREE.MathUtils.lerp(0.18, -0.04, u);
      p.aUpL = 0.05;
      p.aUpR = 0.05;
      p.aFwdL = THREE.MathUtils.lerp(1.38, 2.94, u);
      p.aFwdR = p.aFwdL;
      p.aFlexL = THREE.MathUtils.lerp(0.12, 0.04, u);
      p.aFlexR = p.aFlexL;
      const squat = Math.max(0, 1 - u * 2.4);
      p.lBendL = 0.14 + squat * 0.48;
      p.lBendR = p.lBendL;
      posY = Math.max(0, Math.sin((Math.max(0, u - 0.35) / 0.65) * Math.PI)) * 0.24;
      p.headX = -0.1 * u;
      mood = 'cheer';
    } else {
      // Triumphant hold: hands firmly cupping the golden trophy overhead, face 100% visible
      const h = vt - S.T_LIFT1;
      liftStretch = 1;
      posX = st.winnerSpot.x;
      posZ = st.winnerSpot.z;
      const hopPhase = Math.abs(Math.sin(h * 3.4));
      posY = hopPhase * 0.26;
      yaw = faceCamYaw + Math.sin(h * 1.25) * 0.26;
      const pump = Math.sin(h * 6.8);
      p.aUpL = 0.05;
      p.aUpR = 0.05;
      p.aFwdL = 2.94 + pump * 0.025;
      p.aFwdR = 2.94 - pump * 0.025;
      p.aFlexL = 0.04; p.aFlexR = 0.04;
      p.torsoX = -0.04 + Math.sin(h * 3.4) * 0.025;
      p.headX = -0.1;
      p.headZ = Math.sin(h * 3.4) * 0.06;
      p.lBendL = (1 - hopPhase) * 0.38 + 0.08;
      p.lBendR = p.lBendL;
      p.lSwingL = 0.12; p.lSwingR = -0.08;
      scaleY = 1 + (hopPhase > 0.9 ? 0.025 : 0);
    }

    rig.root.position.set(posX, 0, posZ);
    rig.bodyPivot.position.y = posY;
    rig.bodyPivot.scale.set(scaleX, scaleY, scaleZ);
    rig.bodyPivot.rotation.set(0, yaw, 0);
    this.applyPose(rig, p, t, dt, mood, 1);

    // Heroic overhead reach stretch so raised hands meet the underside/edges of the trophy base cleanly above the head
    if (liftStretch > 0.001) {
      const armScaleY = 1 + 0.52 * liftStretch;
      rig.leftArm.scale.set(1, armScaleY, 1);
      rig.rightArm.scale.set(1, armScaleY, 1);
      rig.leftForearm.rotation.z = 0.06 * liftStretch;
      rig.rightForearm.rotation.z = -0.06 * liftStretch;
    }

    rig.shadowDisc.position.y = 0.025;
    const s = Math.max(0.55, 1 - posY * 0.3);
    rig.shadowDisc.scale.set(s, s, 1);

    this.updateTrophy(rig, vt, t);
  }

  private animateCelebratingTeammate(
    rig: StudentRig,
    q: number,
    from: FloorPoint,
    to: FloorPoint,
    vt: number,
    dt: number,
    t: number
  ): void {
    const p = resetPoseObj();
    const delay = 0.08 + q * 0.12;
    const runDur = 2.05;
    const raw = THREE.MathUtils.clamp((vt - delay) / runDur, 0, 1);
    const u = raw < 1 ? raw * raw * (3 - 2 * raw) : 1; // smoothstep: sprint-in, brake-out
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const posX = from.x + dx * u;
    const posZ = from.z + dz * u;
    const running = raw > 0 && raw < 1;

    let posY = 0;
    let yaw = Math.atan2(dx, dz);
    let mood: Mood = 'cheer';

    if (running) {
      const speed = Math.sin(raw * Math.PI); // 0..1..0
      const phase = (vt - delay) * (14 + 6 * speed);
      posY = this.runPose(p, phase, 0.55 + 0.6 * speed);
      // Keep Turkish flag held high while sprinting into the celebration arc
      p.aUpR = 2.45;
      p.aFwdR = 0.22;
      p.aFlexR = 0.2;
    } else if (raw >= 1) {
      // Arrived in celebration arc: hop joyfully & vigorously wave the 3D Turkish flag overhead!
      const ph = q * 1.45;
      const hop = Math.abs(Math.sin(t * 5.8 + ph));
      posY = hop * 0.34;
      const towardCenter = Math.sign(this.stage.winnerSpot.x - to.x) * 0.18;
      yaw = towardCenter;
      const wave = Math.sin(t * 7.6 + ph);
      // Right hand holds and waves the Turkish flag high overhead
      p.aUpR = 2.62 + wave * 0.36;
      p.aFwdR = 0.24 + Math.cos(t * 7.6 + ph) * 0.08;
      p.aFlexR = 0.14;
      // Left arm cheers exuberantly
      p.aUpL = 2.48 - wave * 0.22;
      p.aFlexL = 0.36;
      p.lBendL = (1 - hop) * 0.45 + 0.08;
      p.lBendR = p.lBendL;
      p.headZ = Math.sin(t * 3 + ph) * 0.08;
      p.headX = -0.12;
    } else {
      // Waiting briefly to dash: bounce excitedly holding Turkish flag high
      const hop = Math.abs(Math.sin(t * 7 + q));
      posY = hop * 0.22;
      p.aUpL = 2.3; p.aUpR = 2.55; p.aFlexL = 0.45; p.aFlexR = 0.2;
      p.lBendL = (1 - hop) * 0.35; p.lBendR = p.lBendL;
      yaw = Math.atan2(dx, dz);
      mood = 'happy';
    }

    rig.root.position.set(posX, 0, posZ);
    rig.bodyPivot.position.y = posY;
    rig.bodyPivot.scale.set(1, 1, 1);
    rig.bodyPivot.rotation.set(0, yaw, 0);
    this.applyPose(rig, p, t, dt, mood, 1);
    rig.updateFlagWave(t, q * 1.35);
    rig.shadowDisc.position.y = 0.025;
    const s = Math.max(0.55, 1 - posY * 0.3);
    rig.shadowDisc.scale.set(s, s, 1);
  }

  private updateTrophy(winnerRig: StudentRig, vt: number, t: number): void {
    const tk = this.trophyKit;
    const st = this.stage;
    const S = ArenaScene;
    const appear = THREE.MathUtils.clamp((vt - S.T_PEDESTAL) / 0.55, 0, 1);
    const backOut = (x: number) => {
      const c1 = 1.70158;
      const c3 = c1 + 1;
      return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
    };
    const easeOut = 1 - Math.pow(1 - appear, 3);
    // Smoothly sink pedestal back into the floor as soon as the winner lifts the trophy off it
    const pedRetract = THREE.MathUtils.smoothstep(vt, S.T_REACH1, S.T_REACH1 + 0.45);
    const pedRise = easeOut * (1 - pedRetract);

    const visible = appear > 0;
    tk.pedestal.visible = visible && pedRetract < 0.99;
    tk.trophy.visible = visible;
    tk.beam.visible = visible;

    tk.pedestal.position.set(st.pedestal.x, -PEDESTAL_H * (1 - pedRise), st.pedestal.z);

    const lifted = vt >= S.T_REACH1;
    const L = lifted ? THREE.MathUtils.smoothstep(vt, S.T_REACH1, S.T_LIFT1) : 0;
    tk.beam.position.set(
      THREE.MathUtils.lerp(st.pedestal.x, st.winnerSpot.x, L),
      5.5,
      THREE.MathUtils.lerp(st.pedestal.z, st.winnerSpot.z, L)
    );
    tk.beamMat.opacity = 0.085 * easeOut * (lifted ? 0.8 : 1);

    const scale = 0.88 * backOut(appear);
    tk.trophy.scale.setScalar(Math.max(0.0001, scale));

    const pedTopY = PEDESTAL_H + 0.02;
    if (!lifted) {
      tk.trophy.position.set(st.pedestal.x, pedTopY - PEDESTAL_H * (1 - easeOut), st.pedestal.z);
      tk.trophy.rotation.set(0, vt * 1.1, 0);
    } else {
      // Attach trophy base flush onto the raised palms, tracking hands smoothly throughout the forward-up lift
      winnerRig.root.updateMatrixWorld(true);
      winnerRig.leftHand.getWorldPosition(_v1);
      winnerRig.rightHand.getWorldPosition(_v2);
      _v1.add(_v2).multiplyScalar(0.5);
      winnerRig.headGroup.getWorldPosition(_v2);
      const minClearHeadY = _v2.y + 0.36;
      const handHoldY = L > 0.72 ? Math.max(_v1.y, minClearHeadY) : _v1.y + 0.02;
      const grabBlend = THREE.MathUtils.smoothstep(L, 0, 0.22);
      tk.trophy.position.set(
        THREE.MathUtils.lerp(st.pedestal.x, _v1.x, grabBlend),
        THREE.MathUtils.lerp(pedTopY, handHoldY, grabBlend),
        THREE.MathUtils.lerp(st.pedestal.z, _v1.z + 0.04, grabBlend)
      );
      tk.trophy.rotation.set(
        Math.sin(t * 4.5) * 0.03 * L,
        (vt - S.T_REACH1) * 1.35,
        Math.sin(t * 3.1) * 0.035 * L
      );
      if (!this.trophyWasLifted && L >= 1) {
        this.trophyWasLifted = true;
        if (this.qualitySettings.use3dCelebrationParticles) {
          // High celebratory stadium fireworks flanking behind the team (never obscuring the cup!)
          this.spawnFireworkBurst(st.winnerSpot.x - 3.6, 6.4, st.winnerSpot.z - 5.8, 0xffd34a, 34);
          this.spawnFireworkBurst(st.winnerSpot.x + 3.6, 6.4, st.winnerSpot.z - 5.8, 0x4cc9f0, 34);
        }
      }
    }

    // Subtle rim sparkle always facing the camera without washing out the cup
    const pulse = 0.8 + Math.sin(t * 6.5) * 0.16;
    tk.glint.scale.setScalar(pulse * (lifted ? 1.05 : 0.9));
    tk.glint.parent!.getWorldQuaternion(_q).invert();
    tk.glint.quaternion.copy(_q).multiply(this.camera.quaternion);
    tk.glintMat.opacity = 0.65 * appear;
  }

  // ------------------------------------------------------------------------------------
  // Per-frame simulation
  // ------------------------------------------------------------------------------------
  private stepSimulation(dt: number): void {
    this.elapsed += dt;
    const t = this.elapsed;
    const { left, right, phase, winner } = this.props;

    this.leftLandSquash = Math.max(0, this.leftLandSquash - dt * 2.8);
    this.rightLandSquash = Math.max(0, this.rightLandSquash - dt * 2.8);

    const celebrating = this.victoryActive && this.victoryWinner !== null;
    const vt = celebrating ? (DEBUG_FROZEN_VT ?? (performance.now() - this.victoryStartMs) / 1000) : 0;

    // 1. Rosters
    if (celebrating) {
      const winSide = this.victoryWinner!;
      if (winSide === 'left') {
        this.animateWinnerTeam(this.leftRoster, left, vt, dt, t);
        this.animateLosingTeamVictory(this.rightRoster, right, vt, dt, t);
      } else {
        this.animateLosingTeamVictory(this.leftRoster, left, vt, dt, t);
        this.animateWinnerTeam(this.rightRoster, right, vt, dt, t);
      }
    } else {
      this.animateTeamRoster(this.leftRoster, left, 'play', this.leftLandSquash, dt, t);
      this.animateTeamRoster(this.rightRoster, right, 'play', this.rightLandSquash, dt, t);
    }

    // 2. Hoop glows
    const { hoopCount, padPos, cameraHalfWidth } = this.trackLayout;
    for (let i = 0; i < hoopCount; i++) {
      const hoopNum = i + 1;
      const isLeftHere = left.pos === hoopNum || left.targetPos === hoopNum;
      const isRightHere = right.pos === hoopNum || right.targetPos === hoopNum;
      const active = isLeftHere || isRightHere;

      const mat = this.hoopMats[i];
      const glow = this.hoopGlowMats[i];
      const hoopMesh = this.hoopMeshes[i];
      if (!mat || !glow || !hoopMesh) continue;
      const targetEmissive = active ? 0.62 + Math.sin(t * 6) * 0.22 : 0.1;
      mat.emissiveIntensity = THREE.MathUtils.damp(mat.emissiveIntensity, targetEmissive, 8, dt);
      const targetGlowOpacity = active ? 0.52 + Math.sin(t * 6) * 0.14 : 0.12;
      glow.opacity = THREE.MathUtils.damp(glow.opacity, targetGlowOpacity, 8, dt);
      const targetY = active ? 0.195 + Math.sin(t * 5) * 0.025 : 0.135;
      hoopMesh.position.y = THREE.MathUtils.damp(hoopMesh.position.y, targetY, 8, dt);
    }

    // 3. Lighting mood for the celebration (spotlights skipped in LITE mode for mobile GPU smoothness)
    this.celebMix = THREE.MathUtils.damp(this.celebMix, celebrating && vt > 0.15 ? 1 : 0, 3, dt);
    if (this.qualitySettings.useCelebrationSpotlights) {
      this.hemi.intensity = THREE.MathUtils.lerp(0.56, 0.4, this.celebMix);
      this.keyLight.intensity = THREE.MathUtils.lerp(1.55, 1.2, this.celebMix);
      this.rimLight.intensity = THREE.MathUtils.lerp(0.72, 0.9, this.celebMix);
      for (let i = 0; i < this.celebSpots.length; i++) {
        const spot = this.celebSpots[i];
        spot.intensity = 250 * this.celebMix;
        if (celebrating) {
          spot.target.position.set(this.stage.winnerSpot.x, 1.5, this.stage.winnerSpot.z);
          spot.position.set(this.stage.winnerSpot.x + (i === 0 ? -5.5 : 5.5), 13, this.stage.winnerSpot.z + 7);
          spot.target.updateMatrixWorld();
        }
      }
    } else {
      this.hemi.intensity = 0.58;
      this.keyLight.intensity = 1.55;
      this.rimLight.intensity = 0.78;
      for (const spot of this.celebSpots) spot.intensity = 0;
    }

    // 4. Camera director
    if (celebrating) {
      this.directVictoryCamera(vt);
    } else if (phase === 'title') {
      const breatheX = Math.sin(t * 0.45) * 0.22;
      const breatheY = Math.cos(t * 0.65) * 0.05;
      this.setShot(breatheX, 0.82 + breatheY, -0.15, cameraHalfWidth, 3.9, this.idleElevation(), 0);
    } else if (phase === 'rps') {
      const centerIdx = Math.ceil(hoopCount / 2);
      const lp = padPos[left.pos] ?? padPos[centerIdx];
      const rp = padPos[right.pos] ?? padPos[centerIdx];
      const breatheX = Math.sin(t * 0.55) * 0.2;
      const midX = (lp.x + rp.x) * 0.5;
      const midZ = (lp.z + rp.z) * 0.5;
      this.setShot(midX + breatheX * 0.3, 1.0, midZ, 6.8, 3.3, Math.max(0.3, this.idleElevation() * 0.85), 0);
    } else {
      // Closer, racer-following shot: zoom in as the two teams move toward the middle
      const lRig = this.leftRoster[((left.activeAvatarIdx % TEAM_ROSTER_SIZE) + TEAM_ROSTER_SIZE) % TEAM_ROSTER_SIZE];
      const rRig = this.rightRoster[((right.activeAvatarIdx % TEAM_ROSTER_SIZE) + TEAM_ROSTER_SIZE) % TEAM_ROSTER_SIZE];
      const lx = lRig.root.position.x;
      const rx = rRig.root.position.x;
      const midX = (lx + rx) * 0.5;
      const spread = Math.max(Math.abs(lx - midX), Math.abs(rx - midX));
      const maxHw = cameraHalfWidth + 0.2;
      const wantHw = THREE.MathUtils.clamp(spread + 3.6, Math.min(8.4, maxHw), maxHw);
      const k = this.camInit ? Math.min(1, dt * 2.2) : 1;
      this.camInit = true;
      this.camHw += (wantHw - this.camHw) * k;
      this.camFx += (midX * 0.9 - this.camFx) * k;
      // Keep high jumpers in frame: rise with the tallest airborne racer
      const air = Math.max(lRig.bodyPivot.position.y, rRig.bodyPivot.position.y, 0);
      this.camAir += (air - this.camAir) * Math.min(1, dt * 3);
      const breatheX = Math.sin(t * 0.55) * 0.15;
      const breatheY = Math.cos(t * 0.75) * 0.06;
      this.setShot(
        this.camFx + breatheX,
        0.95 + breatheY + this.camAir * 0.5,
        -0.1,
        this.camHw,
        3.4 + this.camAir * 0.45,
        this.idleElevation(),
        0
      );
    }

    const dampK = DEBUG_FROZEN_VT !== null && celebrating ? 200 : celebrating ? 4.2 : 3.2;
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, dampK, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, dampK, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, dampK, dt);
    _curLookAt.x = THREE.MathUtils.damp(_curLookAt.x, _camLookAt.x, dampK, dt);
    _curLookAt.y = THREE.MathUtils.damp(_curLookAt.y, _camLookAt.y, dampK, dt);
    _curLookAt.z = THREE.MathUtils.damp(_curLookAt.z, _camLookAt.z, dampK, dt);
    this.camera.lookAt(_curLookAt);

    // Smoothly shift vertical viewport framing so S-curve sits above transparent question/title UI
    // and smoothly centers full-screen during RPS and Victory trophy celebrations
    const wantOffset = this.targetViewOffsetFrac(phase, celebrating);
    if (!this.viewOffsetInit || (DEBUG_FROZEN_VT !== null && celebrating)) {
      this.curViewOffsetFrac = wantOffset;
      this.viewOffsetInit = true;
    } else {
      this.curViewOffsetFrac = THREE.MathUtils.damp(this.curViewOffsetFrac, wantOffset, 4.5, dt);
    }
    this.applyCameraViewOffset();

    // Fog / far plane follow the zoom so wide portrait framings are never washed out
    const fog = this.scene.fog as THREE.Fog;
    const camToLook = this.camera.position.distanceTo(_curLookAt);
    fog.near = Math.max(42, camToLook * 2.2);
    fog.far = Math.max(96, camToLook * 5.0);
    this.camera.far = Math.max(180, camToLook * 6.5);
    this.camera.updateProjectionMatrix();

    // 5. Sparks
    let sparksDirty = false;
    for (let i = 0; i < this.sparks.length; i++) {
      const p = this.sparks[i];
      if (!p.active) continue;
      sparksDirty = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _dummyObj.position.set(0, -20, 0);
        _dummyObj.scale.set(0, 0, 0);
        _dummyObj.updateMatrix();
        this.sparkInstanced.setMatrixAt(i, _dummyObj.matrix);
        continue;
      }
      p.vy -= 9.5 * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0.08, p.y + p.vy * dt);
      p.z += p.vz * dt;
      const frac = 1 - p.life / p.maxLife;
      _dummyObj.position.set(p.x, p.y, p.z);
      _dummyObj.rotation.set(p.life * p.rotSpeed, p.life * p.rotSpeed * 1.2, 0);
      _dummyObj.scale.setScalar(p.scale * frac);
      _dummyObj.updateMatrix();
      this.sparkInstanced.setMatrixAt(i, _dummyObj.matrix);
      this.sparkInstanced.setColorAt(i, p.color);
    }
    if (sparksDirty) {
      this.sparkInstanced.instanceMatrix.needsUpdate = true;
      if (this.sparkInstanced.instanceColor) this.sparkInstanced.instanceColor.needsUpdate = true;
    }

    // 6. Shockwaves
    for (const sw of this.shockwaves) {
      if (!sw.active) continue;
      sw.life += dt;
      if (sw.life >= sw.maxLife) {
        sw.active = false;
        sw.mesh.visible = false;
        continue;
      }
      const u = sw.life / sw.maxLife;
      const scale = 0.65 + u * 2.1;
      sw.mesh.scale.set(scale, scale, 1);
      sw.mat.opacity = (1 - u) * 0.85;
    }

    // 7. Ambient motes (disabled in LITE mode)
    if (this.moteInstanced.visible) {
      for (let i = 0; i < this.motes.length; i++) {
        const m = this.motes[i];
        _dummyObj.position.set(
          m.x + Math.sin(t * m.speed + m.phase) * 0.45,
          m.y + Math.cos(t * m.speed * 0.8 + m.phase) * 0.35,
          m.z
        );
        _dummyObj.rotation.set(0, 0, 0);
        _dummyObj.scale.setScalar(m.scale);
        _dummyObj.updateMatrix();
        this.moteInstanced.setMatrixAt(i, _dummyObj.matrix);
      }
      this.moteInstanced.instanceMatrix.needsUpdate = true;
    }

    // 8. Confetti: cannon burst, then a gentle flutter down, then continuous rain (HIGH tier only)
    if (this.confettiActive && this.confettiInstanced.visible) {
      for (let i = 0; i < this.confettiPieces.length; i++) {
        const c = this.confettiPieces[i];
        c.vy = Math.max(c.vy - 9 * dt, -2.1);
        const drag = Math.max(0, 1 - 0.9 * dt);
        c.vx *= drag;
        c.vz *= drag;
        c.x += (c.vx + Math.sin(t * 2.5 + i) * 0.6) * dt;
        c.y += c.vy * dt;
        c.z += c.vz * dt;
        c.rx += c.vrx * dt;
        c.ry += c.vry * dt;
        if (c.y < -0.2) {
          c.y = 6.5 + Math.random() * 2.5;
          c.x = this.stage.pedestal.x + (Math.random() - 0.5) * 14;
          c.z = this.stage.pedestal.z + (Math.random() - 0.5) * 5;
          c.vx = 0;
          c.vy = -1.3;
          c.vz = 0;
        }
        _dummyObj.position.set(c.x, c.y, c.z);
        _dummyObj.rotation.set(c.rx, c.ry, c.rz);
        _dummyObj.scale.set(1, 1, 1);
        _dummyObj.updateMatrix();
        this.confettiInstanced.setMatrixAt(i, _dummyObj.matrix);
      }
      this.confettiInstanced.instanceMatrix.needsUpdate = true;
    }

    // 9. Fireworks (HIGH tier only — LITE mode uses 2D Canvas confetti so trophy lift never stutters)
    if (celebrating && this.qualitySettings.use3dCelebrationParticles) {
      if (vt >= this.nextFireworkAt) {
        const palette = [0xff4d6d, 0xffd34a, 0x4cc9f0, 0x7cff6b, 0xc77dff, 0xffffff, 0xff9e3d];
        const cx = this.stage.winnerSpot.x + (Math.random() - 0.5) * 11;
        const cy = 5.6 + Math.random() * 2.8;
        const cz = this.stage.winnerSpot.z - 5.2 - Math.random() * 2.5;
        this.spawnFireworkBurst(cx, cy, cz, palette[Math.floor(Math.random() * palette.length)]);
        this.nextFireworkAt = vt + 0.48 + Math.random() * 0.35;
      }
    }
    if (this.fireworkInstanced.visible) {
      for (let i = 0; i < this.fireworks.length; i++) {
        const f = this.fireworks[i];
        if (!f.active) continue;
        f.life += dt;
        if (f.life >= f.maxLife) {
          f.active = false;
          _dummyObj.position.set(0, -50, 0);
          _dummyObj.scale.set(0, 0, 0);
          _dummyObj.updateMatrix();
          this.fireworkInstanced.setMatrixAt(i, _dummyObj.matrix);
          continue;
        }
        f.vy -= 3.4 * dt;
        const drag = Math.max(0, 1 - 1.6 * dt);
        f.vx *= drag;
        f.vy *= drag;
        f.vz *= drag;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.z += f.vz * dt;
        const frac = 1 - f.life / f.maxLife;
        _dummyObj.position.set(f.x, f.y, f.z);
        _dummyObj.rotation.set(0, 0, 0);
        _dummyObj.scale.setScalar(0.16 + frac * 0.34);
        _dummyObj.updateMatrix();
        this.fireworkInstanced.setMatrixAt(i, _dummyObj.matrix);
        this.fireworkInstanced.setColorAt(i, f.color);
      }
      this.fireworkInstanced.instanceMatrix.needsUpdate = true;
      if (this.fireworkInstanced.instanceColor) this.fireworkInstanced.instanceColor.needsUpdate = true;
    }

    void winner;
  }

  /**
   * Cinematic hero camera: starts from the wide court view, tracks the squad forming a clean V-arc
   * in the foreground parquet apron, then frames the trophy hoist clearly beneath the victory banner.
   */
  private directVictoryCamera(vt: number): void {
    const st = this.stage;
    const sgn = st.sgn;
    const u = THREE.MathUtils.smoothstep(vt, 0, 2.3);
    const idleEl = this.idleElevation();

    // Frame both the trophy-lifting winning squad (with Turkish flags) AND the applauding losing team (leader waving Turkish flag)
    const fx = THREE.MathUtils.lerp(0, st.cameraCenterX, u);
    const fy = THREE.MathUtils.lerp(0.75, 1.88, u);
    const fz = THREE.MathUtils.lerp(-0.25, st.winnerSpot.z - 0.55, u);
    const hw = THREE.MathUtils.lerp(15.4, 9.45, u);
    const hh = THREE.MathUtils.lerp(4.5, 4.25, u);
    const el = THREE.MathUtils.lerp(idleEl, 0.21, u);
    const sweep = THREE.MathUtils.smoothstep(vt, 2.6, 6.5);
    const az = sgn * THREE.MathUtils.lerp(-0.06, 0.08, sweep) * u;
    this.setShot(fx, fy, fz, hw, hh, el, az);
  }

  // ------------------------------------------------------------------------------------
  // Render loop with adaptive quality
  // ------------------------------------------------------------------------------------
  private afterDraw(cb: () => void): void {
    if (this.disposed) return;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
    if (!sync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        gl.deleteSync(sync);
        return;
      }
      const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private downgradeToLite(): void {
    if (this.qualityTier === 'lite') return;
    this.qualityTier = 'lite';
    this.qualitySettings = getQualitySettings(
      'lite',
      window.devicePixelRatio || 1,
      this.isSoftwareGl
    );
    this.baseDpr = this.qualitySettings.maxDpr;
    this.renderer.setPixelRatio(this.baseDpr);
    this.renderer.shadowMap.enabled = false;
    this.keyLight.castShadow = false;
    this.renderer.setSize(
      this.lastW || this.container.clientWidth,
      this.lastH || this.container.clientHeight,
      false
    );
    this.moteInstanced.visible = false;
    this.confettiInstanced.visible = false;
    this.confettiActive = false;
    this.fireworkInstanced.visible = false;
    for (const spot of this.celebSpots) spot.intensity = 0;
    if (this.hoopShadowMat) this.hoopShadowMat.opacity = 0.62;
    for (const rig of this.leftRoster) rig.setBlobShadowOpacity(this.qualitySettings.blobShadowOpacity);
    for (const rig of this.rightRoster) rig.setBlobShadowOpacity(this.qualitySettings.blobShadowOpacity);
  }

  private governQuality(rawDt: number): void {
    if (this.isSoftwareGl || this.qualityTier === 'lite') return;
    this.frameTimes.push(rawDt);
    if (this.frameTimes.length < 75) return;
    const avg = this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length;
    this.frameTimes.length = 0;
    if (shouldDowngradeQualityTier(this.qualityTier, avg)) {
      this.downgradeToLite();
    }
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    if (!this.contextLost) {
      this.stepSimulation(dt);
      this.renderer.render(this.scene, this.camera);
      if (this.elapsed > 2.5) this.governQuality(rawDt);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('webglcontextlost', this.onContextLost as EventListener);
    canvas.removeEventListener('webglcontextrestored', this.onContextRestored as EventListener);

    const disposeRig = (rig: StudentRig) => {
      rig.disposables.geometries.forEach((g) => g.dispose());
      rig.disposables.materials.forEach((m) => m.dispose());
      rig.disposables.textures.forEach((tx) => tx.dispose());
    };
    this.leftRoster.forEach(disposeRig);
    this.rightRoster.forEach(disposeRig);
    this.sharedAthleteGeos.dispose();
    this.trophyKit.dispose();

    this.clearTrackGroup();
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.textures.forEach((tx) => tx.dispose());
    this.envRenderTarget?.dispose();

    this.renderer.dispose();
    try {
      this.renderer.forceContextLoss();
    } catch {
      // Ignore if WebGL context is already lost
    }
    if (canvas.parentNode === this.container) {
      this.container.removeChild(canvas);
    }
  }
}

// ----------------------------------------------------------------------------------------
// Pose scratch object (zero per-frame allocations)
// ----------------------------------------------------------------------------------------
interface Pose {
  aUpL: number; aFwdL: number; aFlexL: number;
  aUpR: number; aFwdR: number; aFlexR: number;
  lSwingL: number; lBendL: number; lSwingR: number; lBendR: number;
  torsoX: number; torsoY: number; torsoZ: number;
  headX: number; headY: number; headZ: number;
}
const _pose: Pose = {
  aUpL: 0, aFwdL: 0, aFlexL: 0, aUpR: 0, aFwdR: 0, aFlexR: 0,
  lSwingL: 0, lBendL: 0, lSwingR: 0, lBendR: 0,
  torsoX: 0, torsoY: 0, torsoZ: 0, headX: 0, headY: 0, headZ: 0,
};
function resetPoseObj(): Pose {
  _pose.aUpL = 0.1; _pose.aUpR = 0.1;
  _pose.aFwdL = 0; _pose.aFwdR = 0;
  _pose.aFlexL = 0.15; _pose.aFlexR = 0.15;
  _pose.lSwingL = 0; _pose.lSwingR = 0; _pose.lBendL = 0; _pose.lBendR = 0;
  _pose.torsoX = 0; _pose.torsoY = 0; _pose.torsoZ = 0;
  _pose.headX = 0; _pose.headY = 0; _pose.headZ = 0;
  return _pose;
}
