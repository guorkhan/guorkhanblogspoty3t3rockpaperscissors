import * as THREE from 'three';

/**
 * Generates a rich, warm honey-maple polished hardwood gym court texture (albedo + bump)
 * with realistic warm plank variation and crisp white & sunny-yellow court lines.
 */
export function createGymFloorTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const width = 1024;
  const height = 512;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = width;
  colorCanvas.height = height;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bCtx = bumpCanvas.getContext('2d')!;

  // Rich warm golden-honey maple base
  ctx.fillStyle = '#D6862C';
  ctx.fillRect(0, 0, width, height);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, width, height);

  const rows = 16;
  const rowH = height / rows;
  const palette = ['#DE9136', '#D28127', '#C8761F', '#E69D42', '#CE7C24', '#D98B30'];

  // Deterministic pseudo-random for crisp repeatable wood grain
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    let x = -Math.floor(rand() * 140);
    while (x < width) {
      const plankW = 130 + Math.floor(rand() * 140);
      const col = palette[Math.floor(rand() * palette.length)];
      ctx.fillStyle = col;
      ctx.fillRect(x, y, plankW, rowH);

      // Rich warm walnut wood grain streaks
      ctx.strokeStyle = 'rgba(104, 46, 8, 0.14)';
      ctx.lineWidth = 1.4;
      for (let g = 0; g < 4; g++) {
        const gy = y + (g + 0.5) * (rowH / 4);
        ctx.beginPath();
        ctx.moveTo(x, gy);
        ctx.lineTo(x + plankW, gy + (rand() - 0.5) * 2.8);
        ctx.stroke();
      }

      // Crisp plank seams (albedo + bump groove)
      ctx.strokeStyle = 'rgba(90, 38, 6, 0.34)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(x + 0.5, y + 0.5, plankW - 1, rowH - 1);

      bCtx.strokeStyle = '#323232';
      bCtx.lineWidth = 2;
      bCtx.strokeRect(x + 0.5, y + 0.5, plankW - 1, rowH - 1);

      x += plankW;
    }
  }

  // Subtle warm sunlit racing lane highlight down the middle
  const laneGrad = ctx.createLinearGradient(0, height * 0.2, 0, height * 0.8);
  laneGrad.addColorStop(0, 'rgba(255, 232, 168, 0.04)');
  laneGrad.addColorStop(0.5, 'rgba(255, 240, 195, 0.16)');
  laneGrad.addColorStop(1, 'rgba(255, 232, 168, 0.04)');
  ctx.fillStyle = laneGrad;
  ctx.fillRect(0, height * 0.22, width, height * 0.56);

  // Outer sunny-yellow court sidelines
  ctx.strokeStyle = '#FDE047';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(0, height * 0.16);
  ctx.lineTo(width, height * 0.16);
  ctx.moveTo(0, height * 0.84);
  ctx.lineTo(width, height * 0.84);
  ctx.stroke();

  // Crisp bright-white inner racing corridor lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.94)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(0, height * 0.24);
  ctx.lineTo(width, height * 0.24);
  ctx.moveTo(0, height * 0.76);
  ctx.lineTo(width, height * 0.76);
  ctx.stroke();

  // Center court half-line & sunny center circle
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(width / 2, height * 0.16);
  ctx.lineTo(width / 2, height * 0.84);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(253, 224, 71, 0.82)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(width / 2, height / 2, height * 0.21, 0, Math.PI * 2);
  ctx.stroke();

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.ClampToEdgeWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

/**
 * Generates a seamlessly tileable honey-maple hardwood parquet texture (albedo + bump)
 * matching the exact gym court wood palette so the parquet floor extends seamlessly
 * under the arena, title screen, and bottom question area with zero visible edges.
 */
export function createContinuousParquetTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  ctx.fillStyle = '#D6862C';
  ctx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  const rows = 16;
  const rowH = size / rows;
  const palette = ['#DE9136', '#D28127', '#C8761F', '#E69D42', '#CE7C24', '#D98B30'];

  let seed = 4217;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Draw planks wrapping cleanly modulo `size` in X so horizontal tiling is 100% seamless
  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    const offset = Math.floor(rand() * size);
    const plankCount = 3;
    const widths: number[] = [];
    let rem = size;
    for (let i = 0; i < plankCount - 1; i++) {
      const w = Math.floor(size / plankCount + (rand() - 0.5) * 46);
      widths.push(w);
      rem -= w;
    }
    widths.push(rem);

    let cursor = offset;
    for (const pw of widths) {
      const col = palette[Math.floor(rand() * palette.length)];
      const grainJitter = [
        (rand() - 0.5) * 2.2,
        (rand() - 0.5) * 2.2,
        (rand() - 0.5) * 2.2,
        (rand() - 0.5) * 2.2,
      ];

      // Draw twice shifted by -size and 0 (and +size if needed) to wrap seamlessly
      for (const shift of [-size, 0, size]) {
        const px = cursor + shift;
        if (px + pw <= 0 || px >= size) continue;

        ctx.fillStyle = col;
        ctx.fillRect(px, y, pw, rowH);

        ctx.strokeStyle = 'rgba(104, 46, 8, 0.14)';
        ctx.lineWidth = 1.3;
        for (let g = 0; g < 4; g++) {
          const gy = y + (g + 0.5) * (rowH / 4);
          ctx.beginPath();
          ctx.moveTo(px, gy);
          ctx.lineTo(px + pw, gy + grainJitter[g]);
          ctx.stroke();
        }

        ctx.strokeStyle = 'rgba(90, 38, 6, 0.34)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(px + 0.5, y + 0.5, pw - 1, rowH - 1);

        bCtx.strokeStyle = '#323232';
        bCtx.lineWidth = 2;
        bCtx.strokeRect(px + 0.5, y + 0.5, pw - 1, rowH - 1);
      }

      cursor = (cursor + pw) % size;
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(9, 10);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(9, 10);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

/**
 * Transparent court markings overlay (sunlit racing lane glow + yellow sidelines + white
 * corridor lines + center half-line & circle) painted directly onto the continuous parquet.
 */
export function createCourtMarkingsTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const width = 1024;
  const height = 512;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, width, height);

  // Outer sunny-yellow court sidelines
  ctx.strokeStyle = '#FDE047';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(0, height * 0.16);
  ctx.lineTo(width, height * 0.16);
  ctx.moveTo(0, height * 0.84);
  ctx.lineTo(width, height * 0.84);
  ctx.stroke();

  // Crisp bright-white inner racing corridor lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.94)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(0, height * 0.24);
  ctx.lineTo(width, height * 0.24);
  ctx.moveTo(0, height * 0.76);
  ctx.lineTo(width, height * 0.76);
  ctx.stroke();

  // Center court half-line & sunny center circle
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(width / 2, height * 0.16);
  ctx.lineTo(width / 2, height * 0.84);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(253, 224, 71, 0.82)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(width / 2, height / 2, height * 0.21, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Vibrant game-show stadium sky/backdrop gradient (rich royal-navy -> electric azure -> turquoise horizon)
 * with subtle warm arena spotlight glow arcs.
 */
export function createArenaSkyTexture(): THREE.CanvasTexture {
  const width = 512;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0.0, '#0C2D6B');
  grad.addColorStop(0.32, '#1350B0');
  grad.addColorStop(0.62, '#0EA5E9');
  grad.addColorStop(0.84, '#38BDF8');
  grad.addColorStop(1.0, '#7DD3FC');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle warm stadium spotlight glow pools in upper sky
  const glowLeft = ctx.createRadialGradient(width * 0.22, height * 0.28, 8, width * 0.22, height * 0.28, 170);
  glowLeft.addColorStop(0, 'rgba(254, 240, 138, 0.24)');
  glowLeft.addColorStop(1, 'rgba(254, 240, 138, 0)');
  ctx.fillStyle = glowLeft;
  ctx.fillRect(0, 0, width, height);

  const glowRight = ctx.createRadialGradient(width * 0.78, height * 0.28, 8, width * 0.78, height * 0.28, 170);
  glowRight.addColorStop(0, 'rgba(254, 215, 170, 0.24)');
  glowRight.addColorStop(1, 'rgba(254, 215, 170, 0)');
  ctx.fillStyle = glowRight;
  ctx.fillRect(0, 0, width, height);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Bold angular Launch Pad mat top graphic with high-contrast "START" text
 * and an unmistakable inward-pointing chevron arrow (never looks like a round hula hoop).
 */
export function createLaunchPadTexture(
  side: 'left' | 'right',
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const isLeft = side === 'left';

  if (isLeft) {
    // Crisp bright White Team Launch Pad with subtle silver athletic stripes & crimson/slate contrast
    const grad = ctx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(1, '#E2E8F0');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    ctx.fillStyle = '#CBD5E1';
    ctx.globalAlpha = 0.35;
    for (let i = -size; i < size * 2; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 28, 0);
      ctx.lineTo(i - 120, size);
      ctx.lineTo(i - 148, size);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  } else {
    // Vibrant Red Team Launch Pad
    const grad = ctx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0, '#E30A17');
    grad.addColorStop(1, '#B91C1C');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    ctx.fillStyle = '#FCA5A5';
    ctx.globalAlpha = 0.22;
    for (let i = -size; i < size * 2; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 28, 0);
      ctx.lineTo(i - 120, size);
      ctx.lineTo(i - 148, size);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Crisp inner chamfered octagon border frame
  const m = 34;
  const cut = 54;
  ctx.beginPath();
  ctx.moveTo(m + cut, m);
  ctx.lineTo(size - m - cut, m);
  ctx.lineTo(size - m, m + cut);
  ctx.lineTo(size - m, size - m - cut);
  ctx.lineTo(size - m - cut, size - m);
  ctx.lineTo(m + cut, size - m);
  ctx.lineTo(m, size - m - cut);
  ctx.lineTo(m, m + cut);
  ctx.closePath();
  ctx.lineWidth = 18;
  ctx.strokeStyle = isLeft ? '#DC2626' : '#FFFFFF';
  ctx.stroke();

  // Bold high-contrast "START" label
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 104px Fredoka, system-ui, sans-serif';
  ctx.fillStyle = isLeft ? 'rgba(15, 23, 42, 0.16)' : 'rgba(15, 23, 42, 0.42)';
  ctx.fillText('START', size / 2 + 5, size * 0.37 + 6);
  ctx.fillStyle = isLeft ? '#0F172A' : '#FFFFFF';
  ctx.fillText('START', size / 2, size * 0.37);

  // Bold inward-pointing double chevron (pointing RIGHT for Left pad, LEFT for Right pad)
  const dir = isLeft ? 1 : -1;
  const drawChevron = (cx: number, cy: number, color: string) => {
    ctx.beginPath();
    ctx.moveTo(cx - dir * 44, cy - 52);
    ctx.lineTo(cx + dir * 22, cy);
    ctx.lineTo(cx - dir * 44, cy + 52);
    ctx.lineWidth = 28;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = color;
    ctx.stroke();
  };

  drawChevron(
    size / 2 - dir * 42 + 4,
    size * 0.69 + 5,
    isLeft ? 'rgba(15, 23, 42, 0.15)' : 'rgba(15, 23, 42, 0.35)'
  );
  drawChevron(
    size / 2 + dir * 42 + 4,
    size * 0.69 + 5,
    isLeft ? 'rgba(15, 23, 42, 0.15)' : 'rgba(15, 23, 42, 0.35)'
  );
  drawChevron(size / 2 - dir * 42, size * 0.69, isLeft ? '#DC2626' : '#FDE047');
  drawChevron(size / 2 + dir * 42, size * 0.69, isLeft ? '#0F172A' : '#FFFFFF');

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Soft radial contact-shadow disc texture for grounding characters and hoops.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.08,
    size / 2,
    size / 2,
    size * 0.48
  );
  grad.addColorStop(0, 'rgba(26, 16, 6, 0.62)');
  grad.addColorStop(0.55, 'rgba(26, 16, 6, 0.30)');
  grad.addColorStop(1, 'rgba(26, 16, 6, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Crisp painted floor badge texture for hoop numbers (1..9).
 */
export function createFloorBadgeTexture(
  label: string,
  accentHex: string,
  sublabel?: string
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);

  // Outer crisp ring
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 110, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 18;
  ctx.strokeStyle = accentHex;
  ctx.stroke();

  // Main label
  ctx.fillStyle = '#0F172A';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${sublabel ? 84 : 124}px Fredoka, system-ui, sans-serif`;
  ctx.fillText(label, size / 2, sublabel ? size * 0.42 : size * 0.52);

  if (sublabel) {
    ctx.fillStyle = accentHex;
    ctx.font = '800 30px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(sublabel, size / 2, size * 0.75);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Crisp jersey chest/back number badge texture for our 3D Toy Athletes.
 */
export function createJerseyNumberTexture(
  numText: string,
  teamHex: string
): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);
  ctx.beginPath();
  ctx.arc(64, 64, 54, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 9;
  ctx.strokeStyle = teamHex;
  ctx.stroke();

  ctx.fillStyle = teamHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 72px Fredoka, system-ui, sans-serif';
  ctx.fillText(numText, 64, 68);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Authentic high-contrast Turkish Flag texture (3:2 proportion) with vibrant crimson field,
 * crisp white crescent & 5-pointed star, and subtle woven cloth shading.
 */
export function createTurkishFlagTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const width = 512;
  const height = 342;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Official vibrant Turkish Flag red (#E30A17) with subtle woven cloth depth
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#EA121F');
  bg.addColorStop(0.5, '#E30A17');
  bg.addColorStop(1, '#CC0814');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle fabric weave lines for realistic sheen under studio lights
  ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
  for (let y = 0; y < height; y += 6) {
    ctx.fillRect(0, y, width, 2);
  }

  // White hoist strip reinforcement along flagpole edge
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, 12, height);

  // Official Crescent (Hilal): outer white circle + offset inner red cutout circle
  const cy = height * 0.5;
  const outerCx = width * 0.345;
  const outerR = height * 0.255;
  const innerCx = outerCx + height * 0.064;
  const innerR = height * 0.204;

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(outerCx, cy, outerR, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#E30A17';
  ctx.beginPath();
  ctx.arc(innerCx, cy, innerR, 0, Math.PI * 2);
  ctx.fill();

  // Official 5-Pointed Star (Yıldız) pointing cleanly toward the crescent center
  const starCx = width * 0.558;
  const starOuterR = height * 0.125;
  const starInnerR = starOuterR * 0.382;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? starOuterR : starInnerR;
    // Start at PI (pointing left toward crescent center)
    const angle = Math.PI + (i * Math.PI) / 5;
    const x = starCx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Crisp small circular Turkish Flag chest crest medallion with thin white & subtle outline rings
 * so it reads vividly on both White Team and Red Team jerseys.
 */
export function createCircularTurkishFlagEmblemTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const cx = size * 0.5;
  const cy = size * 0.5;
  const outerR = size * 0.46;

  // Subtle dark outer hairline for clean edge separation on white jerseys
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
  ctx.fill();

  // Crisp white badge rim (gives clean pop on red jerseys too!)
  ctx.beginPath();
  ctx.arc(cx, cy, outerR - 4, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  // Crimson Turkish flag circular field
  const fieldR = outerR - 14;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, fieldR, 0, Math.PI * 2);
  ctx.clip();

  const bg = ctx.createRadialGradient(cx - 24, cy - 28, 12, cx, cy, fieldR);
  bg.addColorStop(0, '#F01624');
  bg.addColorStop(0.65, '#E30A17');
  bg.addColorStop(1, '#B80712');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Centered Crescent (Hilal)
  const cresOuterCx = cx - fieldR * 0.16;
  const cresOuterR = fieldR * 0.44;
  const cresInnerCx = cresOuterCx + fieldR * 0.125;
  const cresInnerR = fieldR * 0.35;

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(cresOuterCx, cy, cresOuterR, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#E30A17';
  ctx.beginPath();
  ctx.arc(cresInnerCx, cy, cresInnerR, 0, Math.PI * 2);
  ctx.fill();

  // Crisp 5-Pointed Star (Yıldız) facing crescent
  const starCx = cx + fieldR * 0.34;
  const starOuterR = fieldR * 0.235;
  const starInnerR = starOuterR * 0.382;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? starOuterR : starInnerR;
    const angle = Math.PI + (i * Math.PI) / 5;
    const x = starCx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Oversized, ultra-crisp rectangular Turkish Flag banner designed to wrap cleanly across the
 * entire front chest of both White Team and Red Team athletes so the crescent and star read
 * unmistakably even from the wide classroom arena camera.
 */
export function createChestTurkishFlagTexture(
  side: 'left' | 'right',
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const width = 512;
  const height = 320;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, width, height);

  const isRedTeam = side === 'right';
  const border = isRedTeam ? 14 : 6;

  // Crisp outer framing so the flag pops vividly against both White Team and Red Team kits
  if (isRedTeam) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
  } else {
    ctx.fillStyle = '#990711';
    ctx.fillRect(0, 0, width, height);
  }

  // Official vivid Turkish crimson field
  const innerX = border;
  const innerY = border;
  const innerW = width - border * 2;
  const innerH = height - border * 2;

  const grad = ctx.createLinearGradient(0, innerY, 0, innerY + innerH);
  grad.addColorStop(0, '#EE101E');
  grad.addColorStop(0.5, '#E30A17');
  grad.addColorStop(1, '#C90813');
  ctx.fillStyle = grad;
  ctx.fillRect(innerX, innerY, innerW, innerH);

  // Oversized, bold White Crescent (Hilal) centered in the chest banner for back-row legibility
  const cy = height * 0.5;
  const outerCx = width * 0.37;
  const outerR = innerH * 0.365;
  const innerCx = outerCx + innerH * 0.095;
  const innerR = innerH * 0.282;

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(outerCx, cy, outerR, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#E30A17';
  ctx.beginPath();
  ctx.arc(innerCx, cy, innerR, 0, Math.PI * 2);
  ctx.fill();

  // Oversized, crisp 5-Pointed White Star (Yıldız) pointing squarely toward the crescent center
  const starCx = width * 0.655;
  const starOuterR = innerH * 0.195;
  const starInnerR = starOuterR * 0.382;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? starOuterR : starInnerR;
    const angle = Math.PI + (i * Math.PI) / 5;
    const x = starCx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

