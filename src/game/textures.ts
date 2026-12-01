import * as THREE from 'three';

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
  srgb = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  if (srgb) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

export interface ProceduralTextureSet {
  woodWeathered: THREE.CanvasTexture;
  woodDark: THREE.CanvasTexture;
  brickIndustrial: THREE.CanvasTexture;
  stoneCliff: THREE.CanvasTexture;
  ironRiveted: THREE.CanvasTexture;
  barkRedwood: THREE.CanvasTexture;
  leatherSaddle: THREE.CanvasTexture;
  fabricCanvas: THREE.CanvasTexture;
  cobblestone: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  terrainNoiseBump: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const aniso = Math.min(Math.max(1, maxAnisotropy), 8);

  // 1. Weathered Wood Planks
  const [woodC, woodCtx] = makeCanvas(256);
  woodCtx.fillStyle = '#6f4e32';
  woodCtx.fillRect(0, 0, 256, 256);
  for (let p = 0; p < 8; p++) {
    const y = p * 32;
    const tone = 82 + ((p * 17) % 30);
    woodCtx.fillStyle = `rgb(${tone + 26}, ${tone}, ${Math.max(25, tone - 28)})`;
    woodCtx.fillRect(0, y + 1, 256, 30);
    woodCtx.fillStyle = '#291a0e';
    woodCtx.fillRect(0, y, 256, 2);
    for (let g = 0; g < 18; g++) {
      woodCtx.fillStyle = `rgba(32, 18, 8, ${0.06 + (g % 3) * 0.04})`;
      const gy = y + 3 + ((g * 7) % 24);
      woodCtx.fillRect(0, gy, 256, 1);
    }
    // Nail heads
    woodCtx.fillStyle = '#1e1915';
    woodCtx.fillRect(14, y + 8, 3, 3);
    woodCtx.fillRect(238, y + 22, 3, 3);
  }
  const woodWeathered = finalizeTexture(woodC, aniso, 2, 2, true);

  // 2. Dark Polished / Charred Timber
  const [darkC, darkCtx] = makeCanvas(256);
  darkCtx.fillStyle = '#3a2617';
  darkCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 64; i++) {
    darkCtx.fillStyle = i % 2 === 0 ? 'rgba(20,10,4,0.22)' : 'rgba(95,62,36,0.14)';
    darkCtx.fillRect(0, i * 4, 256, 2);
  }
  const woodDark = finalizeTexture(darkC, aniso, 2, 2, true);

  // 3. Industrial Brick (Blackwater Ridge)
  const [brickC, brickCtx] = makeCanvas(256);
  brickCtx.fillStyle = '#8b8378'; // mortar
  brickCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 16; row++) {
    const offset = (row % 2) * 16;
    for (let col = -1; col < 9; col++) {
      const shade = 110 + ((row * 13 + col * 29) % 38);
      brickCtx.fillStyle = `rgb(${shade + 22}, ${Math.floor(shade * 0.56)}, ${Math.floor(shade * 0.42)})`;
      brickCtx.fillRect(col * 32 + offset + 2, row * 16 + 2, 28, 12);
    }
  }
  const brickIndustrial = finalizeTexture(brickC, aniso, 3, 3, true);

  // 4. Sandstone / Cliff Rock
  const [rockC, rockCtx] = makeCanvas(256);
  rockCtx.fillStyle = '#7b6855';
  rockCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    const rx = (i * 73) % 256;
    const ry = (i * 137) % 256;
    const w = 10 + (i % 28);
    const h = 4 + (i % 10);
    rockCtx.fillStyle = i % 3 === 0 ? 'rgba(42,32,24,0.24)' : 'rgba(175,148,118,0.16)';
    rockCtx.fillRect(rx, ry, w, h);
  }
  const stoneCliff = finalizeTexture(rockC, aniso, 2, 2, true);

  // 5. Riveted Iron (Train Vault & Industrial Bridges)
  const [ironC, ironCtx] = makeCanvas(256);
  ironCtx.fillStyle = '#2d3136';
  ironCtx.fillRect(0, 0, 256, 256);
  ironCtx.strokeStyle = '#191c20';
  ironCtx.lineWidth = 3;
  ironCtx.strokeRect(4, 4, 248, 248);
  ironCtx.strokeRect(128, 4, 124, 248);
  for (let r = 16; r < 256; r += 32) {
    for (const c of [14, 118, 138, 242]) {
      ironCtx.fillStyle = '#4f565e';
      ironCtx.beginPath();
      ironCtx.arc(c, r, 3.2, 0, Math.PI * 2);
      ironCtx.fill();
    }
  }
  const ironRiveted = finalizeTexture(ironC, aniso, 2, 1, true);

  // 6. Redwood Bark
  const [barkC, barkCtx] = makeCanvas(256);
  barkCtx.fillStyle = '#4e2b1d';
  barkCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 6) {
    barkCtx.fillStyle = x % 12 === 0 ? 'rgba(26,12,7,0.45)' : 'rgba(118,67,42,0.28)';
    barkCtx.fillRect(x, 0, 3 + (x % 3), 256);
  }
  const barkRedwood = finalizeTexture(barkC, aniso, 1, 3, true);

  // 7. Saddle Leather
  const [leaC, leaCtx] = makeCanvas(128);
  leaCtx.fillStyle = '#5c3318';
  leaCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 200; i++) {
    leaCtx.fillStyle = i % 2 === 0 ? 'rgba(30,14,6,0.18)' : 'rgba(130,78,38,0.14)';
    leaCtx.fillRect((i * 19) % 128, (i * 37) % 128, 6, 4);
  }
  const leatherSaddle = finalizeTexture(leaC, aniso, 1, 1, true);

  // 8. Canvas Tent Fabric
  const [fabC, fabCtx] = makeCanvas(128);
  fabCtx.fillStyle = '#d2c3a7';
  fabCtx.fillRect(0, 0, 128, 128);
  fabCtx.fillStyle = 'rgba(90,75,55,0.08)';
  for (let i = 0; i < 128; i += 4) {
    fabCtx.fillRect(i, 0, 1, 128);
    fabCtx.fillRect(0, i, 128, 1);
  }
  const fabricCanvas = finalizeTexture(fabC, aniso, 2, 2, true);

  // 9. Cobblestone Street (Blackwater Ridge)
  const [cobC, cobCtx] = makeCanvas(256);
  cobCtx.fillStyle = '#3a3734';
  cobCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const shade = 78 + ((x * 23 + y * 41) % 34);
      cobCtx.fillStyle = `rgb(${shade}, ${shade - 3}, ${shade - 7})`;
      cobCtx.fillRect(x * 16 + (y % 2) * 4 + 1, y * 16 + 1, 13, 13);
    }
  }
  const cobblestone = finalizeTexture(cobC, aniso, 6, 6, true);

  // 10. Soft Contact Shadow Radial Texture
  const [shadC, shadCtx] = makeCanvas(128);
  const grad = shadCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.62)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  shadCtx.fillStyle = grad;
  shadCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shadC);
  contactShadow.needsUpdate = true;

  // 11. Terrain Micro-Noise Bump (linear)
  const [bumpC, bumpCtx] = makeCanvas(256);
  const img = bumpCtx.createImageData(256, 256);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = 105 + ((i * 73 + (i >> 2) * 37) % 60);
    img.data[i] = n;
    img.data[i + 1] = n;
    img.data[i + 2] = n;
    img.data[i + 3] = 255;
  }
  bumpCtx.putImageData(img, 0, 0);
  const terrainNoiseBump = finalizeTexture(bumpC, aniso, 40, 40, false);

  return {
    woodWeathered,
    woodDark,
    brickIndustrial,
    stoneCliff,
    ironRiveted,
    barkRedwood,
    leatherSaddle,
    fabricCanvas,
    cobblestone,
    contactShadow,
    terrainNoiseBump,
    dispose: () => {
      woodWeathered.dispose();
      woodDark.dispose();
      brickIndustrial.dispose();
      stoneCliff.dispose();
      ironRiveted.dispose();
      barkRedwood.dispose();
      leatherSaddle.dispose();
      fabricCanvas.dispose();
      cobblestone.dispose();
      contactShadow.dispose();
      terrainNoiseBump.dispose();
    }
  };
}
