import * as THREE from 'three';

export interface TrophyKit {
  /** Golden cup. Origin = bottom of its base. ~1.0 world units tall at scale 1. */
  trophy: THREE.Group;
  /** Pedestal the trophy rests on before it is lifted. Origin = floor. Top at PEDESTAL_H. */
  pedestal: THREE.Group;
  /** Soft volumetric spotlight cone */
  beam: THREE.Mesh;
  beamMat: THREE.MeshBasicMaterial;
  /** Star sparkle sprite pulsing above the cup */
  glint: THREE.Mesh;
  glintMat: THREE.MeshBasicMaterial;
  accentMat: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export const PEDESTAL_H = 0.78;
export const TROPHY_H = 1.0;

function beamTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  // v = 1 at the top of a cylinder, v = 0 at the floor -> canvas y = 0 is the top
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.35)');
  g.addColorStop(1, 'rgba(255,255,255,0.9)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 128);
  return new THREE.CanvasTexture(c);
}

function sparkleTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const rg = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  rg.addColorStop(0, 'rgba(255,255,255,1)');
  rg.addColorStop(0.25, 'rgba(255,236,170,0.7)');
  rg.addColorStop(1, 'rgba(255,220,120,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath();
  ctx.moveTo(64, 0);
  ctx.lineTo(70, 58);
  ctx.lineTo(128, 64);
  ctx.lineTo(70, 70);
  ctx.lineTo(64, 128);
  ctx.lineTo(58, 70);
  ctx.lineTo(0, 64);
  ctx.lineTo(58, 58);
  ctx.closePath();
  ctx.fill();
  return new THREE.CanvasTexture(c);
}

export function createTrophyKit(): TrophyKit {
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];
  const G = <T extends THREE.BufferGeometry>(g: T) => (geos.push(g), g);
  const M = <T extends THREE.Material>(m: T) => (mats.push(m), m);

  const goldMat = M(
    new THREE.MeshPhysicalMaterial({
      color: 0xffc928,
      metalness: 1,
      roughness: 0.16,
      clearcoat: 0.6,
      clearcoatRoughness: 0.12,
      envMapIntensity: 2.4,
      emissive: 0x4a3000,
      emissiveIntensity: 0.55,
    })
  );
  const darkGoldMat = M(
    new THREE.MeshPhysicalMaterial({
      color: 0xd49a10,
      metalness: 1,
      roughness: 0.3,
      envMapIntensity: 2,
    })
  );
  const marbleMat = M(
    new THREE.MeshPhysicalMaterial({ color: 0x14171f, metalness: 0.2, roughness: 0.12, clearcoat: 1 })
  );

  // ----- Trophy cup (Lathe profile) -----
  const trophy = new THREE.Group();
  const marbleBase = new THREE.Mesh(G(new THREE.CylinderGeometry(0.3, 0.34, 0.1, 28)), marbleMat);
  marbleBase.position.y = 0.05;
  trophy.add(marbleBase);

  const profile: [number, number][] = [
    [0.0, 0.1],
    [0.26, 0.1],
    [0.27, 0.13],
    [0.2, 0.17],
    [0.1, 0.2],
    [0.06, 0.28],
    [0.05, 0.42],
    [0.09, 0.5],
    [0.15, 0.55],
    [0.26, 0.64],
    [0.31, 0.78],
    [0.32, 0.92],
    [0.34, 0.99],
    [0.31, 1.0],
    [0.28, 0.97],
    [0.0, 0.94],
  ];
  const cup = new THREE.Mesh(
    G(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 40)),
    goldMat
  );
  cup.castShadow = true;
  trophy.add(cup);

  const ringGeo = G(new THREE.TorusGeometry(0.075, 0.018, 8, 20));
  const knob = new THREE.Mesh(ringGeo, darkGoldMat);
  knob.rotation.x = Math.PI / 2;
  knob.position.y = 0.34;
  knob.scale.set(1.2, 1.2, 1.6);
  trophy.add(knob);

  const handleGeo = G(new THREE.TorusGeometry(0.17, 0.028, 10, 28, Math.PI * 1.25));
  for (const sx of [-1, 1]) {
    const h = new THREE.Mesh(handleGeo, goldMat);
    h.position.set(sx * 0.3, 0.76, 0);
    // arc (1.25π) is centred on +x at rotation 0 -> centre it on ±x
    h.rotation.z = sx > 0 ? -Math.PI * 0.625 : Math.PI * 0.375;
    h.scale.set(1, 1.15, 1);
    trophy.add(h);
  }

  // Star emblem on the front of the cup
  const starShape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 0.09 : 0.04;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) starShape.moveTo(x, y);
    else starShape.lineTo(x, y);
  }
  starShape.closePath();
  const star = new THREE.Mesh(
    G(new THREE.ExtrudeGeometry(starShape, { depth: 0.02, bevelEnabled: false })),
    M(new THREE.MeshStandardMaterial({ color: 0xfff3c0, metalness: 0.5, roughness: 0.2, emissive: 0xffd34a, emissiveIntensity: 0.5 }))
  );
  star.position.set(0, 0.78, 0.31);
  trophy.add(star);

  // ----- Pedestal -----
  const pedestal = new THREE.Group();
  const pedBodyMat = M(new THREE.MeshPhysicalMaterial({ color: 0xf5f7fb, roughness: 0.3, clearcoat: 0.6 }));
  const accentMat = M(new THREE.MeshStandardMaterial({ color: 0x0a7cff, roughness: 0.3, metalness: 0.2 }));
  const pedBody = new THREE.Mesh(G(new THREE.CylinderGeometry(0.46, 0.52, PEDESTAL_H - 0.08, 32)), pedBodyMat);
  pedBody.position.y = (PEDESTAL_H - 0.08) / 2;
  pedBody.castShadow = true;
  pedBody.receiveShadow = true;
  pedestal.add(pedBody);
  const band = new THREE.Mesh(G(new THREE.CylinderGeometry(0.475, 0.475, 0.12, 32)), accentMat);
  band.position.y = 0.38;
  pedestal.add(band);
  const cap = new THREE.Mesh(G(new THREE.CylinderGeometry(0.54, 0.54, 0.08, 32)), goldMat);
  cap.position.y = PEDESTAL_H - 0.04;
  pedestal.add(cap);

  // ----- Light beam -----
  const bTex = beamTexture();
  texs.push(bTex);
  const beamMat = M(
    new THREE.MeshBasicMaterial({
      color: 0xfff1b8,
      alphaMap: bTex,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
    })
  );
  const beam = new THREE.Mesh(G(new THREE.CylinderGeometry(0.35, 1.55, 11, 36, 1, true)), beamMat);
  beam.position.y = 5.5;
  beam.visible = false;

  // ----- Sparkle -----
  const sTex = sparkleTexture();
  texs.push(sTex);
  const glintMat = M(
    new THREE.MeshBasicMaterial({
      map: sTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      side: THREE.DoubleSide,
    })
  );
  const glint = new THREE.Mesh(G(new THREE.PlaneGeometry(0.62, 0.62)), glintMat);
  glint.position.set(0.24, 0.96, 0.24);
  trophy.add(glint);

  return {
    trophy,
    pedestal,
    beam,
    beamMat,
    glint,
    glintMat,
    accentMat,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      texs.forEach((t) => t.dispose());
    },
  };
}
