import * as THREE from 'three';

function createCanvas(w: number, h = w): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function makeSeededRand(seedInit: number): () => number {
  let seed = seedInit >>> 0;
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

export interface MaterialTexturePair {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

export function createPlazaCobbleTextures(maxAnisotropy: number): MaterialTexturePair {
  const size = 512;
  const [colorCanvas, ctx] = createCanvas(size);
  const [bumpCanvas, bctx] = createCanvas(size);

  // Realistic Andean volcanic stone mortar bed
  ctx.fillStyle = '#4e473f';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#1b1b1b';
  bctx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 8;
  const tileW = size / cols;
  const tileH = size / rows;
  const palette = ['#bfb39d', '#b4a892', '#c8bca7', '#aaa08b', '#b9ad97', '#c2b59f'];
  const rand = makeSeededRand(42);

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (tileW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * tileW + offset;
      const y = r * tileH;
      const pad = 3.5;
      const col = palette[Math.floor(rand() * palette.length)];

      // Stone slab with subtle gradient shading (no cartoon ink stroke)
      const grad = ctx.createLinearGradient(x + pad, y + pad, x + tileW - pad, y + tileH - pad);
      grad.addColorStop(0, col);
      grad.addColorStop(1, '#9e927d');
      ctx.fillStyle = grad;
      ctx.fillRect(x + pad, y + pad, tileW - pad * 2, tileH - pad * 2);

      // Soft sunlit bevel top-left & shadow bottom-right
      ctx.fillStyle = 'rgba(255, 250, 240, 0.22)';
      ctx.fillRect(x + pad, y + pad, tileW - pad * 2, 3);
      ctx.fillStyle = 'rgba(38, 32, 26, 0.22)';
      ctx.fillRect(x + pad, y + tileH - pad - 3, tileW - pad * 2, 3);

      // Mineral grain speckle
      for (let s = 0; s < 16; s++) {
        const sx = x + pad + rand() * (tileW - pad * 2);
        const sy = y + pad + rand() * (tileH - pad * 2);
        ctx.fillStyle =
          rand() > 0.5 ? 'rgba(60, 52, 42, 0.14)' : 'rgba(255, 252, 245, 0.12)';
        ctx.fillRect(sx, sy, 2 + rand() * 2, 2 + rand() * 2);
      }

      const lum = Math.floor(175 + rand() * 60);
      bctx.fillStyle = `rgb(${lum},${lum},${lum})`;
      bctx.fillRect(x + pad + 1, y + pad + 1, tileW - pad * 2 - 2, tileH - pad * 2 - 2);
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(14, 12);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(14, 12);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

export function createAsphaltTextures(maxAnisotropy: number): MaterialTexturePair {
  const size = 256;
  const [colorCanvas, ctx] = createCanvas(size);
  const [bumpCanvas, bctx] = createCanvas(size);
  const rand = makeSeededRand(901);

  ctx.fillStyle = '#383d46';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#7c7c7c';
  bctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 2400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const bright = rand() > 0.45;
    ctx.fillStyle = bright ? 'rgba(130, 138, 150, 0.16)' : 'rgba(18, 20, 26, 0.22)';
    ctx.fillRect(x, y, 2, 2);
    const b = Math.floor(85 + rand() * 95);
    bctx.fillStyle = `rgb(${b},${b},${b})`;
    bctx.fillRect(x, y, 2, 2);
  }

  // Subtle weathered crack line
  ctx.strokeStyle = 'rgba(20, 22, 28, 0.25)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(12, 84);
  ctx.lineTo(95, 92);
  ctx.lineTo(188, 76);
  ctx.stroke();

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(14, 12);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(14, 12);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

export function createGrassTextures(
  baseHex: string,
  accentHex: string,
  maxAnisotropy: number,
): MaterialTexturePair {
  const size = 256;
  const [colorCanvas, ctx] = createCanvas(size);
  const [bumpCanvas, bctx] = createCanvas(size);
  const rand = makeSeededRand(707);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#707070';
  bctx.fillRect(0, 0, size, size);

  // Soft soil / meadow patches
  for (let i = 0; i < 65; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 10 + rand() * 26;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(30, 58, 28, 0.15)' : 'rgba(120, 148, 72, 0.12)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine grass blades
  for (let i = 0; i < 1600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 3 + rand() * 7;
    ctx.strokeStyle = rand() > 0.5 ? accentHex : 'rgba(24, 48, 22, 0.35)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 3, y - len);
    ctx.stroke();

    const lum = Math.floor(110 + rand() * 110);
    bctx.fillStyle = `rgb(${lum},${lum},${lum})`;
    bctx.fillRect(x, y, 2, 3);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(16, 16);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(16, 16);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

export function createEarthTextures(maxAnisotropy: number): MaterialTexturePair {
  const size = 256;
  const [colorCanvas, ctx] = createCanvas(size);
  const [bumpCanvas, bctx] = createCanvas(size);
  const rand = makeSeededRand(555);

  ctx.fillStyle = '#625542';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#757575';
  bctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 2 + rand() * 6;
    ctx.fillStyle =
      rand() > 0.55
        ? 'rgba(138, 118, 88, 0.2)'
        : rand() > 0.2
          ? 'rgba(54, 44, 32, 0.22)'
          : 'rgba(65, 88, 48, 0.16)';
    ctx.fillRect(x, y, w, w * 0.7);
    const b = Math.floor(80 + rand() * 110);
    bctx.fillStyle = `rgb(${b},${b},${b})`;
    bctx.fillRect(x, y, w, w * 0.7);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(12, 10);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(12, 10);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

export function createColonialStuccoTextures(
  baseHex: string,
  maxAnisotropy: number,
): MaterialTexturePair {
  const size = 256;
  const [colorCanvas, ctx] = createCanvas(size);
  const [bumpCanvas, bctx] = createCanvas(size);
  const rand = makeSeededRand(1337);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#888888';
  bctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 650; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 4 + rand() * 16;
    const h = 2 + rand() * 7;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(65,52,38,0.065)';
    ctx.fillRect(x, y, w, h);

    const b = Math.floor(105 + rand() * 70);
    bctx.fillStyle = `rgb(${b},${b},${b})`;
    bctx.fillRect(x, y, w, h);
  }

  // Subtle colonial plaster weathering gradient near bottom
  const weatherGrad = ctx.createLinearGradient(0, size * 0.72, 0, size);
  weatherGrad.addColorStop(0, 'rgba(72, 60, 45, 0)');
  weatherGrad.addColorStop(1, 'rgba(72, 60, 45, 0.14)');
  ctx.fillStyle = weatherGrad;
  ctx.fillRect(0, size * 0.72, size, size * 0.28);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 2);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 2);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

export function createTerracottaRoofTextures(maxAnisotropy: number): MaterialTexturePair {
  const size = 256;
  const [colorCanvas, ctx] = createCanvas(size);
  const [bumpCanvas, bctx] = createCanvas(size);
  const rand = makeSeededRand(303);

  ctx.fillStyle = '#9c4328';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#404040';
  bctx.fillRect(0, 0, size, size);

  const tileW = 24;
  const tileH = 32;
  for (let y = 0; y < size; y += tileH) {
    for (let x = 0; x < size; x += tileW) {
      const shade = Math.floor((rand() - 0.5) * 24);
      const r = Math.min(255, Math.max(0, 178 + shade));
      const g = Math.min(255, Math.max(0, 76 + Math.floor(shade * 0.6)));
      const b = Math.min(255, Math.max(0, 46 + Math.floor(shade * 0.4)));
      const grad = ctx.createLinearGradient(x, y, x + tileW, y);
      grad.addColorStop(0, `rgb(${r - 35},${g - 18},${b - 10})`);
      grad.addColorStop(0.5, `rgb(${r},${g},${b})`);
      grad.addColorStop(1, `rgb(${r - 45},${g - 22},${b - 12})`);
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, tileW - 1, tileH - 2);

      // Overlap shadow
      ctx.fillStyle = 'rgba(28, 12, 6, 0.35)';
      ctx.fillRect(x, y + tileH - 4, tileW, 4);

      const bGrad = bctx.createLinearGradient(x, y, x + tileW, y);
      bGrad.addColorStop(0, '#444444');
      bGrad.addColorStop(0.5, '#e8e8e8');
      bGrad.addColorStop(1, '#333333');
      bctx.fillStyle = bGrad;
      bctx.fillRect(x, y, tileW - 1, tileH - 2);
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(8, 2);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(8, 2);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

export function createWoodTextures(maxAnisotropy: number): MaterialTexturePair {
  const size = 256;
  const [colorCanvas, ctx] = createCanvas(size);
  const [bumpCanvas, bctx] = createCanvas(size);
  const rand = makeSeededRand(812);

  ctx.fillStyle = '#6f4a2d';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 3) {
    const delta = (rand() - 0.5) * 18;
    ctx.fillStyle = `rgba(${102 + delta}, ${66 + delta * 0.6}, ${38 + delta * 0.4}, 0.65)`;
    ctx.fillRect(0, y, size, 3);
    const b = Math.floor(110 + rand() * 50);
    bctx.fillStyle = `rgb(${b},${b},${b})`;
    bctx.fillRect(0, y, size, 2);
  }

  // Plank seams
  ctx.fillStyle = 'rgba(28, 16, 8, 0.48)';
  for (let y = 0; y < size; y += 64) {
    ctx.fillRect(0, y, size, 2);
    bctx.fillStyle = '#222222';
    bctx.fillRect(0, y, size, 2);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 3);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 3);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

export function createWaterBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);
  const rand = makeSeededRand(404);

  for (let i = 0; i < 240; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 18 + rand() * 44;
    const h = 3 + rand() * 6;
    const lum = Math.floor(105 + rand() * 90);
    ctx.fillStyle = `rgba(${lum},${lum},${lum},0.45)`;
    ctx.beginPath();
    ctx.ellipse(x, y, w * 0.5, h * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 4);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createSkyDomeTexture(skyHex: number, fogHex: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 256);
  const topCol = new THREE.Color(skyHex).multiplyScalar(0.72);
  const midCol = new THREE.Color(skyHex);
  const horCol = new THREE.Color(fogHex).lerp(new THREE.Color(0xfff4e0), 0.18);

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, `#${topCol.getHexString()}`);
  grad.addColorStop(0.45, `#${midCol.getHexString()}`);
  grad.addColorStop(0.78, `#${horCol.getHexString()}`);
  grad.addColorStop(1.0, `#${new THREE.Color(fogHex).getHexString()}`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Soft sun halo in upper sky
  const sunGlow = ctx.createRadialGradient(340, 76, 6, 340, 76, 95);
  sunGlow.addColorStop(0, 'rgba(255, 248, 224, 0.55)');
  sunGlow.addColorStop(0.4, 'rgba(255, 238, 195, 0.18)');
  sunGlow.addColorStop(1, 'rgba(255, 238, 195, 0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, 512, 256);

  // Soft layered atmospheric Andean clouds
  const rand = makeSeededRand(skyHex);
  const luminance = midCol.r * 0.3 + midCol.g * 0.59 + midCol.b * 0.11;
  const cloudAlpha = luminance < 0.25 ? 0.14 : 0.36;
  for (let i = 0; i < 18; i++) {
    const cx = rand() * 512;
    const cy = 58 + rand() * 76;
    const rx = 28 + rand() * 54;
    const ry = 8 + rand() * 14;
    const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
    cg.addColorStop(0, `rgba(255, 252, 246, ${cloudAlpha})`);
    cg.addColorStop(1, 'rgba(255, 252, 246, 0)');
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createEcuadorFlagTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256);
  ctx.fillStyle = '#f4c430';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 128, 256, 64);
  ctx.fillStyle = '#d62828';
  ctx.fillRect(0, 192, 256, 64);

  // Coat of Arms
  ctx.save();
  ctx.translate(128, 128);
  ctx.fillStyle = '#1f232e';
  ctx.beginPath();
  ctx.moveTo(-42, -26);
  ctx.quadraticCurveTo(-18, -46, 0, -30);
  ctx.quadraticCurveTo(18, -46, 42, -26);
  ctx.quadraticCurveTo(22, -20, 0, -18);
  ctx.quadraticCurveTo(-22, -20, -42, -26);
  ctx.fill();

  ctx.fillStyle = '#87ceeb';
  ctx.strokeStyle = '#d4a017';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(0, 4, 24, 30, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(-18, 14);
  ctx.lineTo(0, -14);
  ctx.lineTo(18, 14);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#1d4ed8';
  ctx.beginPath();
  ctx.ellipse(0, 20, 16, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Subtle woven fabric sheen
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let y = 0; y < 256; y += 4) {
    ctx.fillRect(0, y, 256, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/** Classic white & black-pentagon soccer ball procedural texture */
export function createSoccerBallTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 128);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#111827';
  const drawPent = (cx: number, cy: number, r: number) => {
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i * 2 * Math.PI) / 5 - Math.PI / 2;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  };
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 5; col++) {
      const x = col * 52 + (row % 2) * 26;
      const y = 24 + row * 40;
      drawPent(x, y, 13);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Gothic stained-glass rose window texture for La Basílica del Voto Nacional */
export function createRoseWindowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#1e1b4b';
  ctx.beginPath();
  ctx.arc(128, 128, 124, 0, Math.PI * 2);
  ctx.fill();
  const colors = ['#facc15', '#38bdf8', '#ef4444', '#a855f7', '#22c55e', '#f97316'];
  for (let i = 0; i < 12; i++) {
    const a0 = (i * Math.PI) / 6;
    const a1 = a0 + Math.PI / 6;
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.moveTo(128, 128);
    ctx.arc(128, 128, 108, a0, a1);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(128, 128, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}



/**
 * Subtle shared procedural fabric weave bump texture for realistic PBR clothing
 * without extra draw calls or heavy memory usage.
 */
export function createFabricBumpTexture(): THREE.CanvasTexture {
  const size = 128;
  const [canvas, ctx] = createCanvas(size);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const checker = ((x + y) >> 1) & 1;
      const v = checker ? 148 : 108;
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 2, 1);
      ctx.fillStyle = checker ? 'rgb(112,112,112)' : 'rgb(144,144,144)';
      ctx.fillRect(x, y + 1, 1, 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

/**
 * Subtle shared organic micro-grain bump texture for realistic skin/leather shading.
 */
export function createSkinBumpTexture(): THREE.CanvasTexture {
  const size = 128;
  const [canvas, ctx] = createCanvas(size);
  const rand = makeSeededRand(7331);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 2400; i++) {
    const v = Math.floor(114 + rand() * 28);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128);
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(12, 16, 24, 0.56)');
  grad.addColorStop(0.65, 'rgba(12, 16, 24, 0.22)');
  grad.addColorStop(1, 'rgba(12, 16, 24, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Clean architectural commemorative plaque (replaces cartoonish ink signboards).
 */
export function createComicSignTexture(
  title: string,
  subtitle: string,
  _bgHex: string,
  accentHex: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 200);

  // Dark slate & brushed bronze architectural fascia
  const grad = ctx.createLinearGradient(0, 0, 0, 200);
  grad.addColorStop(0, '#1e2533');
  grad.addColorStop(1, '#111621');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 200);

  // Fine metallic gold trim line
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 492, 180);

  ctx.fillStyle = accentHex;
  ctx.font = '700 22px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(subtitle.toUpperCase(), 256, 56, 468);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 36px system-ui, -apple-system, sans-serif';
  ctx.fillText(title, 256, 126, 468);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}


