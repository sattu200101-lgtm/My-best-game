import { REGION_LIST, REGIONS, WORLD_HALF_SIZE } from './constants';
import { RegionId, RegionInfo } from './types';

function hash2(x: number, z: number): number {
  const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm(x: number, z: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    sum += (valueNoise(x * freq, z * freq) * 2 - 1) * amp;
    freq *= 2.02;
    amp *= 0.5;
  }
  return sum;
}

function smoothFalloff(dist: number, radius: number): number {
  const t = Math.max(0, Math.min(1, 1 - dist / radius));
  return t * t * (3 - 2 * t);
}

export const WATER_LEVEL = -1.35;

/**
 * Returns the railway loop point and forward tangent for normalized parameter t in [0, 1).
 */
export function getRailwayPose(t: number): { x: number; z: number; yaw: number } {
  const angle = t * Math.PI * 2;
  // Grand frontier loop passing near Dusthaven, Golden Plains, Blackwater Ridge, and Silver Peak foothills
  const rx = 215;
  const rz = 165;
  const x = Math.cos(angle) * rx + 18 * Math.sin(angle * 2);
  const z = Math.sin(angle) * rz - 12;

  const eps = 0.002;
  const a2 = (t + eps) * Math.PI * 2;
  const x2 = Math.cos(a2) * rx + 18 * Math.sin(a2 * 2);
  const z2 = Math.sin(a2) * rz - 12;
  const yaw = Math.atan2(x2 - x, z2 - z);
  return { x, z, yaw };
}

/**
 * Distance to the nearest point on the railway track (sampled fast).
 */
export function distanceToRailway(x: number, z: number): number {
  let minD2 = Infinity;
  for (let i = 0; i < 64; i++) {
    const p = getRailwayPose(i / 64);
    const dx = x - p.x;
    const dz = z - p.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < minD2) minD2 = d2;
  }
  return Math.sqrt(minD2);
}

/**
 * Winding river running from Silver Peak waterfall through Redwood Valley to Dead Man's Swamp.
 */
export function riverCenterX(z: number): number {
  return -30 + Math.sin(z * 0.014) * 58 + Math.cos(z * 0.006) * 24;
}

export function getRegionAt(x: number, z: number): RegionInfo {
  let best = REGIONS.golden_plains;
  let bestScore = Infinity;
  for (const r of REGION_LIST) {
    const dx = x - r.center[0];
    const dz = z - r.center[1];
    const norm = Math.sqrt(dx * dx + dz * dz) / r.radius;
    if (norm < bestScore) {
      bestScore = norm;
      best = r;
    }
  }
  return best;
}

export function groundHeightAt(x: number, z: number): number {
  // Base rolling frontier hills
  let h = fbm(x * 0.0045, z * 0.0045, 4) * 6.5 + fbm(x * 0.018, z * 0.018, 2) * 1.1;

  // Silver Peak Mountains (far north)
  const spDx = x - REGIONS.silver_peak.center[0];
  const spDz = z - REGIONS.silver_peak.center[1];
  const spDist = Math.sqrt(spDx * spDx + spDz * spDz);
  const spWeight = smoothFalloff(spDist, 195);
  h += spWeight * (22 + Math.abs(fbm(x * 0.015, z * 0.015, 3)) * 18);

  // Borderlands red canyons & mesas (far west)
  const bdDx = x - REGIONS.the_borderlands.center[0];
  const bdDz = z - REGIONS.the_borderlands.center[1];
  const bdWeight = smoothFalloff(Math.sqrt(bdDx * bdDx + bdDz * bdDz), 165);
  const mesaRaw = fbm(x * 0.012 + 4.1, z * 0.012 - 2.3, 3);
  const terracedMesa = Math.round(mesaRaw * 3.5) * 3.8;
  h += bdWeight * (5.5 + terracedMesa);

  // Dead Man's Swamp depression (south-east)
  const swDx = x - REGIONS.dead_mans_swamp.center[0];
  const swDz = z - REGIONS.dead_mans_swamp.center[1];
  const swWeight = smoothFalloff(Math.sqrt(swDx * swDx + swDz * swDz), 165);
  h = h * (1 - swWeight * 0.8) - swWeight * 1.65;

  // Flatten town & camp pads smoothly so buildings sit flush
  const flatPads: Array<[number, number, number, number]> = [
    [REGIONS.blackwater_ridge.center[0], REGIONS.blackwater_ridge.center[1], 68, 2.2],
    [REGIONS.dusthaven.center[0], REGIONS.dusthaven.center[1], 56, 1.8],
    [REGIONS.redwood_valley.center[0], REGIONS.redwood_valley.center[1], 42, 3.2],
    [REGIONS.golden_plains.center[0], REGIONS.golden_plains.center[1], 44, 1.4],
    [REGIONS.the_borderlands.center[0], REGIONS.the_borderlands.center[1], 36, 4.0],
    [REGIONS.silver_peak.center[0], REGIONS.silver_peak.center[1], 30, 12.5]
  ];
  for (const [px, pz, rad, targetH] of flatPads) {
    const d = Math.hypot(x - px, z - pz);
    const w = smoothFalloff(d, rad);
    if (w > 0) {
      h = h * (1 - w) + targetH * w;
    }
  }

  // River channel carving
  const rx = riverCenterX(z);
  const rDist = Math.abs(x - rx);
  if (rDist < 20 && z > -240) {
    const rw = smoothFalloff(rDist, 20);
    h = h * (1 - rw * 0.85) + (WATER_LEVEL - 1.4) * (rw * 0.85);
  }

  // Keep railway bed level so the steam train rides cleanly over the land
  const railDist = distanceToRailway(x, z);
  if (railDist < 14) {
    const rw = smoothFalloff(railDist, 14);
    h = h * (1 - rw * 0.9) + 1.85 * (rw * 0.9);
  }

  // Natural perimeter mountain rim near world border (no artificial floating wall)
  const edgeDist = Math.max(Math.abs(x), Math.abs(z));
  if (edgeDist > WORLD_HALF_SIZE - 55) {
    const t = Math.min(1, (edgeDist - (WORLD_HALF_SIZE - 55)) / 55);
    h += t * t * 38;
  }

  return h;
}

export function getTerrainColor(x: number, z: number, height: number): [number, number, number] {
  const region: RegionId = getRegionAt(x, z).id;

  let r = 0.45;
  let g = 0.39;
  let b = 0.25;

  if (region === 'redwood_valley') {
    r = 0.19; g = 0.28; b = 0.14;
  } else if (region === 'silver_peak') {
    if (height > 11.5) {
      r = 0.86; g = 0.89; b = 0.93;
    } else {
      r = 0.46; g = 0.48; b = 0.5;
    }
  } else if (region === 'blackwater_ridge') {
    r = 0.33; g = 0.31; b = 0.28;
  } else if (region === 'dusthaven') {
    r = 0.68; g = 0.52; b = 0.34;
  } else if (region === 'golden_plains') {
    r = 0.55; g = 0.49; b = 0.24;
  } else if (region === 'dead_mans_swamp') {
    r = 0.21; g = 0.26; b = 0.18;
  } else if (region === 'the_borderlands') {
    r = 0.62; g = 0.33; b = 0.21;
  }

  // Snow line at high elevations
  if (height > 18) {
    const snowMix = Math.min(1, (height - 18) / 8);
    r = r * (1 - snowMix) + 0.88 * snowMix;
    g = g * (1 - snowMix) + 0.91 * snowMix;
    b = b * (1 - snowMix) + 0.95 * snowMix;
  }

  // Muddy / sandy riverbanks & railway ballast
  if (height < WATER_LEVEL + 0.65) {
    r = r * 0.4 + 0.28 * 0.6;
    g = g * 0.4 + 0.24 * 0.6;
    b = b * 0.4 + 0.17 * 0.6;
  }

  const micro = (hash2(Math.floor(x * 0.5), Math.floor(z * 0.5)) - 0.5) * 0.05;
  return [
    Math.max(0.05, Math.min(0.96, r + micro)),
    Math.max(0.05, Math.min(0.96, g + micro)),
    Math.max(0.05, Math.min(0.96, b + micro))
  ];
}
