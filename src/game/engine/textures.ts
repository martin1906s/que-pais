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

/** Wraps a draw call so shapes that cross the canvas edge also appear on the opposite side (seamless tiling). */
function drawWrapped(size: number, x: number, y: number, w: number, h: number, draw: (ox: number, oy: number) => void) {
  for (const ox of [0, -size, size]) {
    if (x + ox + w < 0 || x + ox > size) continue;
    for (const oy of [0, -size, size]) {
      if (y + oy + h < 0 || y + oy > size) continue;
      draw(ox, oy);
    }
  }
}

/** Irregular rounded quad: a hand-cut stone outline. */
function stonePath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, j: number[], r: number) {
  const p = [
    [x + j[0], y + j[1]],
    [x + w - j[2], y + j[3]],
    [x + w - j[4], y + h - j[5]],
    [x + j[6], y + h - j[7]],
  ];
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = p[i];
    const b = p[(i + 1) % 4];
    const prev = p[(i + 3) % 4];
    const sx = a[0] + Math.sign(b[0] - a[0]) * Math.min(r, Math.abs(b[0] - a[0]) / 2);
    const sy = a[1] + Math.sign(b[1] - a[1]) * Math.min(r, Math.abs(b[1] - a[1]) / 2);
    const ex = a[0] + Math.sign(prev[0] - a[0]) * Math.min(r, Math.abs(prev[0] - a[0]) / 2);
    const ey = a[1] + Math.sign(prev[1] - a[1]) * Math.min(r, Math.abs(prev[1] - a[1]) / 2);
    if (i === 0) ctx.moveTo(ex, ey);
    else ctx.lineTo(ex, ey);
    ctx.quadraticCurveTo(a[0], a[1], sx, sy);
  }
  ctx.closePath();
}

/**
 * Quito-style andesite cobbles: small, irregular, hand-set stones in loose running rows,
 * each with its own grey-blue/warm tone and a domed bump, set in dark soil joints.
 * Tiles seamlessly; one tile covers ~5 m of plaza.
 */
export function createPlazaCobbleTextures(maxAnisotropy: number): MaterialTexturePair {
  const size = 1024;
  const [colorCanvas, ctx] = createCanvas(size);
  const [bumpCanvas, bctx] = createCanvas(size);
  const rand = makeSeededRand(42);

  // Joint bed: dark volcanic soil with grit
  ctx.fillStyle = '#4b4741';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 5000; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(120,112,100,0.35)' : 'rgba(30,28,25,0.35)';
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }
  bctx.fillStyle = '#101010';
  bctx.fillRect(0, 0, size, size);

  const palette = [
    [142, 146, 151], [154, 156, 155], [131, 136, 143], [163, 157, 147],
    [138, 133, 128], [150, 153, 156], [125, 130, 138], [158, 150, 138],
  ];
  const rows = 16;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    // Widths that sum exactly to the canvas width so rows tile horizontally
    const widths: number[] = [];
    let total = 0;
    while (total < size - 40) {
      const w = 46 + rand() * 40;
      widths.push(w);
      total += w;
    }
    const k = size / total;
    let x = rand() * size;
    const y = r * rowH;
    for (const w0 of widths) {
      const w = w0 * k;
      const h = rowH;
      const jit = Array.from({ length: 8 }, () => 3 + rand() * 6);
      const base = palette[Math.floor(rand() * palette.length)];
      const tone = 0.86 + rand() * 0.24;
      const [cr, cg, cb] = base.map((c) => Math.min(255, Math.round(c * tone)));
      const radius = 9 + rand() * 7;
      drawWrapped(size, x, y, w, h, (ox, oy) => {
        const sx = x + ox;
        const sy = y + oy;
        stonePath(ctx, sx, sy, w, h, jit, radius);
        ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
        ctx.fill();
        // Domed shading: lit crown, darker worn rim
        const g = ctx.createRadialGradient(sx + w * 0.42, sy + h * 0.38, 2, sx + w / 2, sy + h / 2, Math.max(w, h) * 0.62);
        g.addColorStop(0, 'rgba(255,252,244,0.20)');
        g.addColorStop(0.6, 'rgba(255,252,244,0)');
        g.addColorStop(1, 'rgba(20,18,16,0.30)');
        ctx.fillStyle = g;
        ctx.fill();

        stonePath(bctx, sx, sy, w, h, jit, radius);
        const bg = bctx.createRadialGradient(sx + w / 2, sy + h / 2, 2, sx + w / 2, sy + h / 2, Math.max(w, h) * 0.6);
        bg.addColorStop(0, '#f0f0f0');
        bg.addColorStop(0.7, '#b8b8b8');
        bg.addColorStop(1, '#5a5a5a');
        bctx.fillStyle = bg;
        bctx.fill();
      });
      // Mineral grain + occasional crack/stain inside the stone
      for (let s = 0; s < 14; s++) {
        const gx = x + 6 + rand() * (w - 12);
        const gy = y + 6 + rand() * (h - 12);
        const light = rand() > 0.5;
        drawWrapped(size, gx, gy, 3, 3, (ox, oy) => {
          ctx.fillStyle = light ? 'rgba(255,255,250,0.13)' : 'rgba(35,32,30,0.16)';
          ctx.fillRect(gx + ox, gy + oy, 1.5 + rand() * 2, 1.5 + rand() * 2);
        });
      }
      if (rand() < 0.12) {
        const sx = x + w * 0.5;
        const sy = y + h * 0.5;
        drawWrapped(size, sx - 14, sy - 10, 28, 20, (ox, oy) => {
          ctx.fillStyle = 'rgba(70,62,50,0.16)';
          ctx.beginPath();
          ctx.ellipse(sx + ox, sy + oy, 12, 8, rand() * 3, 0, Math.PI * 2);
          ctx.fill();
        });
      }
      x = (x + w) % size;
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(13, 10.5);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(13, 10.5);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

/**
 * Pale limestone slabs for plaza paths, rings and borders. Mapped in world units
 * (1 texture repeat = 2 m), so it never stretches whatever the path's shape.
 */
export function createPathSlabTextures(maxAnisotropy: number): MaterialTexturePair {
  const size = 512;
  const [colorCanvas, ctx] = createCanvas(size);
  const [bumpCanvas, bctx] = createCanvas(size);
  const rand = makeSeededRand(77);
  ctx.fillStyle = '#7d766a';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#202020';
  bctx.fillRect(0, 0, size, size);
  const rows = 4;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 2 + (r % 2);
    const w = size / cols;
    const off = r % 2 ? w * 0.5 : 0;
    for (let c = 0; c < cols; c++) {
      const x = c * w + off;
      const y = r * rowH;
      const tone = 0.9 + rand() * 0.16;
      const col = [188, 178, 160].map((v) => Math.min(255, Math.round(v * tone)));
      drawWrapped(size, x, y, w, rowH, (ox, oy) => {
        ctx.fillStyle = `rgb(${col[0]},${col[1]},${col[2]})`;
        ctx.fillRect(x + ox + 3, y + oy + 3, w - 6, rowH - 6);
        ctx.fillStyle = 'rgba(255,255,250,0.18)';
        ctx.fillRect(x + ox + 3, y + oy + 3, w - 6, 4);
        ctx.fillStyle = 'rgba(40,34,26,0.16)';
        ctx.fillRect(x + ox + 3, y + oy + rowH - 9, w - 6, 6);
        bctx.fillStyle = '#d6d6d6';
        bctx.fillRect(x + ox + 3, y + oy + 3, w - 6, rowH - 6);
      });
    }
  }
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(90,80,64,0.12)' : 'rgba(255,255,255,0.12)';
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }
  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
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

/** Lime-washed colonial plaster: soft mottling, brush streaks and hairline cracks (tiles seamlessly). */
export function createColonialStuccoTextures(
  baseHex: string,
  maxAnisotropy: number,
): MaterialTexturePair {
  const size = 512;
  const [colorCanvas, ctx] = createCanvas(size);
  const [bumpCanvas, bctx] = createCanvas(size);
  const rand = makeSeededRand(1337);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#888888';
  bctx.fillRect(0, 0, size, size);

  // Large soft blotches of uneven lime wash
  for (let i = 0; i < 70; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 30 + rand() * 90;
    const light = rand() > 0.45;
    drawWrapped(size, x - r, y - r, r * 2, r * 2, (ox, oy) => {
      const g = ctx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      g.addColorStop(0, light ? 'rgba(255,253,246,0.16)' : 'rgba(96,78,56,0.08)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
    });
  }
  // Brush strokes
  for (let i = 0; i < 900; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 6 + rand() * 22;
    const h = 1.5 + rand() * 3;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(70,56,40,0.06)';
    ctx.fillRect(x, y, w, h);
    const b = Math.floor(110 + rand() * 60);
    bctx.fillStyle = `rgb(${b},${b},${b})`;
    bctx.fillRect(x, y, w, h);
  }
  // A few hairline cracks
  ctx.strokeStyle = 'rgba(70,58,44,0.22)';
  bctx.strokeStyle = '#404040';
  ctx.lineWidth = 1;
  bctx.lineWidth = 1.2;
  for (let c = 0; c < 6; c++) {
    let x = 30 + rand() * (size - 60);
    let y = 30 + rand() * (size - 60);
    ctx.beginPath();
    bctx.beginPath();
    ctx.moveTo(x, y);
    bctx.moveTo(x, y);
    for (let k = 0; k < 5; k++) {
      x += (rand() - 0.5) * 26;
      y += 6 + rand() * 12;
      ctx.lineTo(x, y);
      bctx.lineTo(x, y);
    }
    ctx.stroke();
    bctx.stroke();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 1);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 1);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

/** Spanish "teja" roof: staggered rows of curved clay tiles with weathered colour and overlap shadows. */
export function createTerracottaRoofTextures(maxAnisotropy: number): MaterialTexturePair {
  const size = 512;
  const [colorCanvas, ctx] = createCanvas(size);
  const [bumpCanvas, bctx] = createCanvas(size);
  const rand = makeSeededRand(303);

  ctx.fillStyle = '#5a2414';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#202020';
  bctx.fillRect(0, 0, size, size);

  const tileW = 32;
  const tileH = 48;
  for (let row = 0; row < size / tileH; row++) {
    const y = row * tileH;
    const off = row % 2 ? tileW / 2 : 0;
    for (let c = -1; c <= size / tileW; c++) {
      const x = c * tileW + off;
      const t = rand();
      // Mix of fresh orange, burnt and sun-faded tiles
      const base = t < 0.15 ? [128, 58, 36] : t < 0.3 ? [196, 116, 78] : [170, 76, 44];
      const v = 0.88 + rand() * 0.2;
      const [r, g, b] = base.map((n) => Math.round(n * v));
      // Curved tile: dark edges, bright crown
      const grad = ctx.createLinearGradient(x, 0, x + tileW, 0);
      grad.addColorStop(0, `rgb(${Math.round(r * 0.55)},${Math.round(g * 0.5)},${Math.round(b * 0.5)})`);
      grad.addColorStop(0.45, `rgb(${Math.min(255, r + 26)},${Math.min(255, g + 18)},${Math.min(255, b + 12)})`);
      grad.addColorStop(1, `rgb(${Math.round(r * 0.5)},${Math.round(g * 0.45)},${Math.round(b * 0.45)})`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(x + 1, y, tileW - 2, tileH + 6, [2, 2, 10, 10]);
      ctx.fill();
      // Lichen / soot specks
      if (rand() < 0.35) {
        ctx.fillStyle = rand() < 0.5 ? 'rgba(80,90,50,0.25)' : 'rgba(30,20,14,0.25)';
        ctx.beginPath();
        ctx.ellipse(x + tileW * (0.3 + rand() * 0.4), y + tileH * (0.3 + rand() * 0.5), 3 + rand() * 4, 2 + rand() * 3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      const bGrad = bctx.createLinearGradient(x, 0, x + tileW, 0);
      bGrad.addColorStop(0, '#303030');
      bGrad.addColorStop(0.45, '#f0f0f0');
      bGrad.addColorStop(1, '#303030');
      bctx.fillStyle = bGrad;
      bctx.fillRect(x + 1, y, tileW - 2, tileH + 6);
    }
    // Shadow cast by the row above onto this row
    const sh = ctx.createLinearGradient(0, y, 0, y + 10);
    sh.addColorStop(0, 'rgba(20,8,4,0.55)');
    sh.addColorStop(1, 'rgba(20,8,4,0)');
    ctx.fillStyle = sh;
    ctx.fillRect(0, y, size, 10);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(8, 1);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(8, 1);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

export interface ColonialFacadeStyle {
  wall: string;
  /** Zócalo (painted plinth) and window-frame colour. */
  trim: string;
  door: string;
  seed: number;
}

/**
 * Front of a two-storey Quito colonial house: painted zócalo, carved wooden portal,
 * barred ground-floor window, framed upper balcony doors with shutters, string course
 * and cornice, plus soot and rain streaks. Width:height ≈ 3:4.
 */
export function createColonialFacadeTexture(style: ColonialFacadeStyle, maxAnisotropy: number): THREE.CanvasTexture {
  const W = 384;
  const H = 512;
  const [canvas, ctx] = createCanvas(W, H);
  const rand = makeSeededRand(style.seed);

  ctx.fillStyle = style.wall;
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 40; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const r = 20 + rand() * 60;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rand() > 0.5 ? 'rgba(255,255,250,0.14)' : 'rgba(90,70,50,0.08)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  const frame = '#f4efe4';
  const shade = (x: number, y: number, w: number, h: number, a = 0.28) => {
    ctx.fillStyle = `rgba(30,22,14,${a})`;
    ctx.fillRect(x, y, w, h);
  };
  const streak = (x: number, y: number, w: number) => {
    const g = ctx.createLinearGradient(0, y, 0, y + 60 + rand() * 50);
    g.addColorStop(0, 'rgba(60,48,36,0.22)');
    g.addColorStop(1, 'rgba(60,48,36,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, 110);
  };

  // Cornice band and eave shadow
  ctx.fillStyle = frame;
  ctx.fillRect(0, 0, W, 26);
  shade(0, 26, W, 8, 0.22);
  // String course between floors
  const floorY = H * 0.5;
  ctx.fillStyle = frame;
  ctx.fillRect(0, floorY - 8, W, 12);
  shade(0, floorY + 4, W, 5, 0.18);

  // Upper floor: two framed balcony doors with open shutters
  const bayW = W / 2;
  for (let b = 0; b < 2; b++) {
    const cx = bayW * b + bayW / 2;
    const dw = 62;
    const dh = 150;
    const dx = cx - dw / 2;
    const dy = floorY - 14 - dh;
    ctx.fillStyle = frame;
    ctx.fillRect(dx - 12, dy - 22, dw + 24, dh + 22);
    // Little pediment over the door
    ctx.beginPath();
    ctx.moveTo(dx - 16, dy - 20);
    ctx.lineTo(cx, dy - 40);
    ctx.lineTo(dx + dw + 16, dy - 20);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1e2733';
    ctx.fillRect(dx, dy, dw, dh);
    ctx.fillStyle = 'rgba(160,190,220,0.28)';
    for (let k = 0; k < 4; k++) ctx.fillRect(dx + 6, dy + 8 + k * 36, dw - 12, 26);
    // Shutters folded against the wall
    ctx.fillStyle = style.trim;
    ctx.fillRect(dx - 34, dy, 20, dh);
    ctx.fillRect(dx + dw + 14, dy, 20, dh);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    for (let k = 0; k < 10; k++) {
      ctx.fillRect(dx - 34, dy + 6 + k * 14, 20, 3);
      ctx.fillRect(dx + dw + 14, dy + 6 + k * 14, 20, 3);
    }
    streak(dx, dy + dh, dw);
  }

  // Ground floor: zócalo
  const zocaloY = H - 70;
  ctx.fillStyle = style.trim;
  ctx.fillRect(0, zocaloY, W, H - zocaloY);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(0, zocaloY, W, 4);
  for (let i = 0; i < 300; i++) {
    ctx.fillStyle = 'rgba(30,24,18,0.12)';
    ctx.fillRect(rand() * W, zocaloY + rand() * 70, 3, 2);
  }

  // Carved wooden portal with stone arch
  const doorLeft = rand() > 0.5;
  const pw = 92;
  const ph = 168;
  const px = doorLeft ? 34 : W - 34 - pw;
  const py = H - ph;
  ctx.fillStyle = frame;
  ctx.beginPath();
  ctx.moveTo(px - 16, H);
  ctx.lineTo(px - 16, py + 30);
  ctx.arc(px + pw / 2, py + 30, pw / 2 + 16, Math.PI, 0);
  ctx.lineTo(px + pw + 16, H);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = style.door;
  ctx.beginPath();
  ctx.moveTo(px, H);
  ctx.lineTo(px, py + 30);
  ctx.arc(px + pw / 2, py + 30, pw / 2, Math.PI, 0);
  ctx.lineTo(px + pw, H);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(px + pw / 2 - 2, py + 10, 4, ph - 10);
  for (let k = 0; k < 3; k++) {
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 3;
    ctx.strokeRect(px + 10, py + 50 + k * 38, pw / 2 - 16, 28);
    ctx.strokeRect(px + pw / 2 + 6, py + 50 + k * 38, pw / 2 - 16, 28);
  }
  ctx.fillStyle = '#d9b44a';
  ctx.beginPath();
  ctx.arc(px + pw / 2 - 10, py + 110, 4, 0, Math.PI * 2);
  ctx.arc(px + pw / 2 + 10, py + 110, 4, 0, Math.PI * 2);
  ctx.fill();

  // Barred window next to the portal
  const ww = 70;
  const wh = 96;
  const wx = doorLeft ? W - 60 - ww : 60;
  const wy = floorY + 46;
  ctx.fillStyle = frame;
  ctx.fillRect(wx - 10, wy - 10, ww + 20, wh + 20);
  ctx.fillStyle = '#1e2733';
  ctx.fillRect(wx, wy, ww, wh);
  ctx.fillStyle = '#121212';
  for (let k = 1; k < 6; k++) ctx.fillRect(wx + (k * ww) / 6 - 2, wy, 4, wh);
  ctx.fillRect(wx, wy + wh / 2 - 2, ww, 4);
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.fillRect(wx - 12, wy + wh + 10, ww + 24, 8);
  streak(wx, wy + wh + 10, ww);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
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


