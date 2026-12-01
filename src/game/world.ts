import * as THREE from 'three';
import {
  BLACKWATER_POS,
  BORDERLANDS_FORT_POS,
  CAMP_POS,
  DUSTHAVEN_POS,
  GOLDEN_RANCH_POS,
  SILVER_PEAK_POS,
  SWAMP_CABIN_POS,
  WORLD_HALF_SIZE
} from './constants';
import { createWesternBuilding } from './models';
import { ProceduralTextureSet } from './textures';
import { getRailwayPose, getRegionAt, getTerrainColor, groundHeightAt, WATER_LEVEL } from './terrain';
import { GraphicsPreset, WeatherType } from './types';

export interface BuildingCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface WorldInteractable {
  id: string;
  label: string;
  sublabel?: string;
  kind: 'camp' | 'saloon' | 'shop' | 'fish' | 'loot' | 'bed' | 'bounty';
  x: number;
  z: number;
  radius: number;
  mesh?: THREE.Object3D;
  consumed?: boolean;
}

export interface BuiltWorld {
  group: THREE.Group;
  colliders: BuildingCollider[];
  interactables: WorldInteractable[];
  windmillBlades: THREE.Group;
  campfireLight: THREE.PointLight;
  campfireFlames: THREE.Mesh;
  lanternMeshes: THREE.Mesh[];
  skySun: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  moonMesh: THREE.Mesh;
  sunMesh: THREE.Mesh;
  starsPoints: THREE.Points;
  weatherPoints: THREE.Points;
  weatherGeo: THREE.BufferGeometry;
  waterMesh: THREE.Mesh;
  updateAtmosphere: (
    timeOfDay: number,
    weather: WeatherType,
    playerPos: THREE.Vector3,
    elapsed: number,
    dt: number,
    lightningFlash: number
  ) => void;
  setQuality: (preset: GraphicsPreset) => void;
}

export function buildFrontierWorld(
  scene: THREE.Scene,
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean
): BuiltWorld {
  const group = new THREE.Group();
  const colliders: BuildingCollider[] = [];
  const interactables: WorldInteractable[] = [];
  const lanternMeshes: THREE.Mesh[] = [];

  // 1. Continuous Open-World Terrain Mesh
  const segs = isSoftwareGl ? 130 : 180;
  const size = WORLD_HALF_SIZE * 2;
  const terrainGeo = new THREE.PlaneGeometry(size, size, segs, segs);
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const y = groundHeightAt(x, z);
    posAttr.setY(i, y);
    const [r, g, b] = getTerrainColor(x, z, y);
    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.02,
    bumpMap: textures.terrainNoiseBump,
    bumpScale: 0.14
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // 2. Water Plane (Rivers & Dead Man's Swamp)
  const waterGeo = new THREE.PlaneGeometry(size, size);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x26444b,
    roughness: 0.12,
    metalness: 0.15,
    transparent: true,
    opacity: 0.84,
    reflectivity: 0.9,
    clearcoat: 0.8
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = WATER_LEVEL;
  waterMesh.receiveShadow = true;
  group.add(waterMesh);

  // 3. Railway Track Loop (Instanced sleepers + segmented rails)
  const sleeperCount = 260;
  const sleeperGeo = new THREE.BoxGeometry(3.4, 0.16, 0.45);
  const sleeperMat = new THREE.MeshStandardMaterial({
    color: 0x3f2918,
    map: textures.woodDark,
    roughness: 0.86
  });
  const sleepers = new THREE.InstancedMesh(sleeperGeo, sleeperMat, sleeperCount);
  const railGeo = new THREE.BoxGeometry(0.14, 0.16, 5.8);
  const railMat = new THREE.MeshStandardMaterial({
    color: 0x555c63,
    roughness: 0.3,
    metalness: 0.88
  });
  const leftRails = new THREE.InstancedMesh(railGeo, railMat, sleeperCount);
  const rightRails = new THREE.InstancedMesh(railGeo, railMat, sleeperCount);

  const dummy = new THREE.Object3D();
  for (let i = 0; i < sleeperCount; i++) {
    const pose = getRailwayPose(i / sleeperCount);
    const y = groundHeightAt(pose.x, pose.z);
    dummy.position.set(pose.x, y + 0.08, pose.z);
    dummy.rotation.set(0, pose.yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    sleepers.setMatrixAt(i, dummy.matrix);

    const cosY = Math.cos(pose.yaw);
    const sinY = Math.sin(pose.yaw);
    dummy.position.set(pose.x - cosY * 1.15, y + 0.2, pose.z + sinY * 1.15);
    dummy.updateMatrix();
    leftRails.setMatrixAt(i, dummy.matrix);

    dummy.position.set(pose.x + cosY * 1.15, y + 0.2, pose.z - sinY * 1.15);
    dummy.updateMatrix();
    rightRails.setMatrixAt(i, dummy.matrix);
  }
  sleepers.computeBoundingSphere();
  leftRails.computeBoundingSphere();
  rightRails.computeBoundingSphere();
  group.add(sleepers, leftRails, rightRails);

  // 4. Instanced Vegetation & Rocks across all 7 biomes
  const treeTrunks: Array<{ x: number; y: number; z: number; s: number; color: number }> = [];
  const treeCrowns: Array<{ x: number; y: number; z: number; s: number; color: number }> = [];
  const cacti: Array<{ x: number; y: number; z: number; s: number; rot: number }> = [];
  const boulders: Array<{ x: number; y: number; z: number; s: number; rot: number; color: number }> = [];
  const grassTufts: Array<{ x: number; y: number; z: number; s: number; color: number }> = [];

  const townCenters = [
    BLACKWATER_POS,
    DUSTHAVEN_POS,
    CAMP_POS,
    GOLDEN_RANCH_POS,
    BORDERLANDS_FORT_POS,
    SILVER_PEAK_POS
  ];

  // Deterministic pseudo-random scatter
  let seed = 1898;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  for (let i = 0; i < 1650; i++) {
    const x = (rand() - 0.5) * (WORLD_HALF_SIZE * 1.88);
    const z = (rand() - 0.5) * (WORLD_HALF_SIZE * 1.88);
    const y = groundHeightAt(x, z);
    if (y < WATER_LEVEL + 0.25) continue;

    // Keep roads, towns & rail clear
    let nearTown = false;
    for (const [tx, tz] of townCenters) {
      if (Math.hypot(x - tx, z - tz) < 34) {
        nearTown = true;
        break;
      }
    }
    if (nearTown) continue;

    const reg = getRegionAt(x, z).id;
    const scale = 0.85 + rand() * 0.45;

    if (reg === 'redwood_valley' || reg === 'silver_peak') {
      if (treeTrunks.length < 440) {
        const isSnowy = reg === 'silver_peak' && y > 11;
        treeTrunks.push({
          x,
          y,
          z,
          s: reg === 'redwood_valley' ? scale * 1.35 : scale * 0.95,
          color: 0x4b2a19
        });
        treeCrowns.push({
          x,
          y: y + (reg === 'redwood_valley' ? 8.5 * scale : 5.5 * scale),
          z,
          s: reg === 'redwood_valley' ? scale * 1.35 : scale * 0.95,
          color: isSnowy ? 0xaec4cc : reg === 'redwood_valley' ? 0x1f4722 : 0x264a2e
        });
      }
    } else if (reg === 'dusthaven' || reg === 'the_borderlands') {
      if (rand() < 0.48 && cacti.length < 180) {
        cacti.push({ x, y, z, s: scale, rot: rand() * Math.PI * 2 });
      } else if (boulders.length < 240) {
        boulders.push({
          x,
          y,
          z,
          s: scale * (0.9 + rand() * 1.4),
          rot: rand() * Math.PI * 2,
          color: reg === 'the_borderlands' ? 0x994a2e : 0x866d53
        });
      }
    } else if (reg === 'dead_mans_swamp') {
      if (rand() < 0.55 && treeTrunks.length < 440) {
        treeTrunks.push({ x, y, z, s: scale * 0.85, color: 0x3b352e });
        treeCrowns.push({ x, y: y + 4.4 * scale, z, s: scale * 0.8, color: 0x3d4d2c });
      }
    } else {
      // Golden plains
      if (rand() < 0.18 && treeTrunks.length < 440) {
        treeTrunks.push({ x, y, z, s: scale * 0.8, color: 0x4d3420 });
        treeCrowns.push({ x, y: y + 4.5 * scale, z, s: scale * 0.85, color: 0x456328 });
      } else if (grassTufts.length < 620) {
        grassTufts.push({
          x,
          y,
          z,
          s: scale,
          color: rand() > 0.5 ? 0x8d7a36 : 0x76682c
        });
      }
    }
  }

  // Build Instanced Trunks & Crowns
  if (treeTrunks.length > 0) {
    const tGeo = new THREE.CylinderGeometry(0.28, 0.52, 7.5, 7);
    tGeo.translate(0, 3.75, 0);
    const tMat = new THREE.MeshStandardMaterial({ map: textures.barkRedwood, roughness: 0.92 });
    const tInst = new THREE.InstancedMesh(tGeo, tMat, treeTrunks.length);
    tInst.castShadow = !isSoftwareGl;

    const cGeo = new THREE.ConeGeometry(2.6, 6.8, 7);
    const cMat = new THREE.MeshStandardMaterial({ roughness: 0.86, metalness: 0.02 });
    const cInst = new THREE.InstancedMesh(cGeo, cMat, treeCrowns.length);
    cInst.castShadow = !isSoftwareGl;

    const col = new THREE.Color();
    treeTrunks.forEach((tr, idx) => {
      dummy.position.set(tr.x, tr.y, tr.z);
      dummy.rotation.set(0, idx * 1.1, 0);
      dummy.scale.set(tr.s, tr.s, tr.s);
      dummy.updateMatrix();
      tInst.setMatrixAt(idx, dummy.matrix);
      col.setHex(tr.color);
      tInst.setColorAt(idx, col);

      const cr = treeCrowns[idx];
      dummy.position.set(cr.x, cr.y, cr.z);
      dummy.scale.set(cr.s, cr.s, cr.s);
      dummy.updateMatrix();
      cInst.setMatrixAt(idx, dummy.matrix);
      col.setHex(cr.color).offsetHSL(0, 0, ((idx % 7) - 3) * 0.02);
      cInst.setColorAt(idx, col);
    });
    tInst.computeBoundingSphere();
    cInst.computeBoundingSphere();
    group.add(tInst, cInst);
  }

  // Build Instanced Cacti
  if (cacti.length > 0) {
    const cactusGeo = new THREE.CylinderGeometry(0.26, 0.3, 3.2, 7);
    cactusGeo.translate(0, 1.6, 0);
    const cactusMat = new THREE.MeshStandardMaterial({ color: 0x3b6c34, roughness: 0.78 });
    const cInst = new THREE.InstancedMesh(cactusGeo, cactusMat, cacti.length);
    cacti.forEach((c, idx) => {
      dummy.position.set(c.x, c.y, c.z);
      dummy.rotation.set(0, c.rot, 0);
      dummy.scale.set(c.s, c.s, c.s);
      dummy.updateMatrix();
      cInst.setMatrixAt(idx, dummy.matrix);
    });
    cInst.computeBoundingSphere();
    group.add(cInst);
  }

  // Build Instanced Boulders
  if (boulders.length > 0) {
    const bGeo = new THREE.DodecahedronGeometry(1.4, 0);
    const bMat = new THREE.MeshStandardMaterial({ map: textures.stoneCliff, roughness: 0.9 });
    const bInst = new THREE.InstancedMesh(bGeo, bMat, boulders.length);
    const col = new THREE.Color();
    boulders.forEach((b, idx) => {
      dummy.position.set(b.x, b.y + b.s * 0.45, b.z);
      dummy.rotation.set(b.rot, b.rot * 0.7, 0);
      dummy.scale.set(b.s * 1.2, b.s * 0.75, b.s);
      dummy.updateMatrix();
      bInst.setMatrixAt(idx, dummy.matrix);
      col.setHex(b.color);
      bInst.setColorAt(idx, col);
    });
    bInst.computeBoundingSphere();
    group.add(bInst);
  }

  // Build Instanced Prairie Grass Tufts
  if (grassTufts.length > 0) {
    const gGeo = new THREE.ConeGeometry(0.45, 0.9, 4);
    gGeo.translate(0, 0.45, 0);
    const gMat = new THREE.MeshStandardMaterial({ roughness: 0.92 });
    const gInst = new THREE.InstancedMesh(gGeo, gMat, grassTufts.length);
    const col = new THREE.Color();
    grassTufts.forEach((g, idx) => {
      dummy.position.set(g.x, g.y, g.z);
      dummy.rotation.set(0, idx * 0.8, 0);
      dummy.scale.set(g.s, g.s * 1.1, g.s);
      dummy.updateMatrix();
      gInst.setMatrixAt(idx, dummy.matrix);
      col.setHex(g.color);
      gInst.setColorAt(idx, col);
    });
    gInst.computeBoundingSphere();
    group.add(gInst);
  }

  // Helper to place a building + register collider
  const placeBuilding = (
    x: number,
    z: number,
    rotY: number,
    opts: Parameters<typeof createWesternBuilding>[0]
  ) => {
    const y = groundHeightAt(x, z);
    const { group: bGroup } = createWesternBuilding(opts, textures);
    bGroup.position.set(x, y, z);
    bGroup.rotation.y = rotY;
    group.add(bGroup);

    const hw = (Math.abs(Math.cos(rotY)) * opts.width + Math.abs(Math.sin(rotY)) * opts.depth) / 2;
    const hd = (Math.abs(Math.sin(rotY)) * opts.width + Math.abs(Math.cos(rotY)) * opts.depth) / 2;
    colliders.push({
      minX: x - hw - 0.6,
      maxX: x + hw + 0.6,
      minZ: z - hd - 0.6,
      maxZ: z + hd + 0.6
    });
  };

  // 5. BLACKWATER RIDGE (Industrial Metropolis)
  const [bwX, bwZ] = BLACKWATER_POS;
  const cobblePad = new THREE.Mesh(
    new THREE.PlaneGeometry(78, 72),
    new THREE.MeshStandardMaterial({ map: textures.cobblestone, roughness: 0.85 })
  );
  cobblePad.rotation.x = -Math.PI / 2;
  cobblePad.position.set(bwX, groundHeightAt(bwX, bwZ) + 0.04, bwZ);
  cobblePad.receiveShadow = true;
  group.add(cobblePad);

  placeBuilding(bwX - 20, bwZ - 18, 0, {
    width: 14, depth: 11, height: 8.5, wallColor: 0x9b8f7e, roofColor: 0x2f2d2a, style: 'bank', signText: 'BLACKWATER BANK'
  });
  placeBuilding(bwX + 18, bwZ - 18, 0, {
    width: 13, depth: 11, height: 8.0, wallColor: 0x8b4634, roofColor: 0x27201c, style: 'saloon', signText: 'GRAND SALOON'
  });
  placeBuilding(bwX - 20, bwZ + 18, Math.PI, {
    width: 12, depth: 10, height: 7.2, wallColor: 0x7d3a2c, roofColor: 0x252424, style: 'brick', signText: 'POLICE DEPT'
  });
  placeBuilding(bwX + 18, bwZ + 18, Math.PI, {
    width: 12, depth: 10, height: 7.5, wallColor: 0x8d5b3e, roofColor: 0x332820, style: 'brick', signText: 'HARGROVE HOTEL'
  });
  placeBuilding(bwX + 36, bwZ, -Math.PI / 2, {
    width: 11, depth: 15, height: 7.0, wallColor: 0xb6a992, roofColor: 0x3a2e28, style: 'church', signText: 'CHAPEL'
  });

  interactables.push(
    { id: 'bw_saloon', label: 'Play Blackjack at Grand Saloon', sublabel: 'Blackwater Ridge', kind: 'saloon', x: bwX + 18, z: bwZ - 9, radius: 4.5 },
    { id: 'bw_bounty', label: 'Pay Bounty / Clear Record', sublabel: 'Blackwater Police Dept', kind: 'bounty', x: bwX - 20, z: bwZ + 10, radius: 4.5 }
  );

  // 6. DUSTHAVEN (Desert Town)
  const [dhX, dhZ] = DUSTHAVEN_POS;
  placeBuilding(dhX - 15, dhZ - 14, 0, {
    width: 12, depth: 9, height: 6.5, wallColor: 0xa2744a, roofColor: 0x453222, style: 'saloon', signText: 'DRY GULCH SALOON'
  });
  placeBuilding(dhX + 14, dhZ - 14, 0, {
    width: 11, depth: 9, height: 5.5, wallColor: 0x8f6b47, roofColor: 0x3d2b1d, style: 'cabin', signText: 'GENERAL STORE'
  });
  placeBuilding(dhX - 15, dhZ + 14, Math.PI, {
    width: 13, depth: 9, height: 5.2, wallColor: 0x7b5334, roofColor: 0x382719, style: 'stable', signText: 'DUSTHAVEN STABLES'
  });
  placeBuilding(dhX + 14, dhZ + 14, Math.PI, {
    width: 10, depth: 8, height: 5.4, wallColor: 0x9b7954, roofColor: 0x3a2b1d, style: 'cabin', signText: 'SHERIFF OFFICE'
  });

  interactables.push(
    { id: 'dh_saloon', label: 'Play Blackjack at Dry Gulch Saloon', sublabel: 'Dusthaven', kind: 'saloon', x: dhX - 15, z: dhZ - 7, radius: 4.2 },
    { id: 'dh_shop', label: 'Open General Store & Stables', sublabel: 'Buy Supplies & Weapons', kind: 'shop', x: dhX + 14, z: dhZ - 7, radius: 4.2 },
    { id: 'dh_bounty', label: 'Pay Bounty at Dusthaven Sheriff', sublabel: 'Clear Law Status', kind: 'bounty', x: dhX + 14, z: dhZ + 7, radius: 4.2 }
  );

  // 7. REDWOOD VALLEY GANG CAMP
  const [cX, cZ] = CAMP_POS;
  const campY = groundHeightAt(cX, cZ);
  const tentMat = new THREE.MeshStandardMaterial({
    map: textures.fabricCanvas,
    color: 0xd9cbb0,
    roughness: 0.9,
    side: THREE.DoubleSide
  });
  const tentOffsets: Array<[number, number, number]> = [
    [-9, -6, 0.4],
    [9, -5, -0.5],
    [-8, 8, 2.5],
    [10, 7, -2.3]
  ];
  for (const [ox, oz, rot] of tentOffsets) {
    const ty = groundHeightAt(cX + ox, cZ + oz);
    const tent = new THREE.Mesh(new THREE.ConeGeometry(2.6, 2.7, 4), tentMat);
    tent.position.set(cX + ox, ty + 1.35, cZ + oz);
    tent.rotation.y = rot + Math.PI / 4;
    tent.castShadow = true;
    tent.receiveShadow = true;
    group.add(tent);
  }

  // Campfire logs + glowing flame + pointLight
  const fireLogs = new THREE.Mesh(
    new THREE.CylinderGeometry(0.65, 0.85, 0.35, 8),
    new THREE.MeshStandardMaterial({ color: 0x2a1a10, roughness: 0.95 })
  );
  fireLogs.position.set(cX, campY + 0.16, cZ);
  const campfireFlames = new THREE.Mesh(
    new THREE.ConeGeometry(0.45, 0.95, 7),
    new THREE.MeshBasicMaterial({ color: 0xff8a2b })
  );
  campfireFlames.position.set(cX, campY + 0.65, cZ);
  const campfireLight = new THREE.PointLight(0xff8429, 8.5, 28, 1.5);
  campfireLight.position.set(cX, campY + 1.3, cZ);
  group.add(fireLogs, campfireFlames, campfireLight);

  interactables.push(
    { id: 'camp_fire', label: 'Manage Camp, Upgrades & Rest', sublabel: 'Redwood Valley Campfire', kind: 'camp', x: cX, z: cZ, radius: 3.6 },
    { id: 'camp_fish', label: 'Go Fishing in Redwood River', sublabel: 'Catch Trout & Bass', kind: 'fish', x: -34, z: -120, radius: 9.0 }
  );

  // 8. GOLDEN PLAINS RANCH & WINDMILL
  const [gpX, gpZ] = GOLDEN_RANCH_POS;
  placeBuilding(gpX - 10, gpZ - 8, 0.2, {
    width: 11, depth: 9, height: 5.2, wallColor: 0x9b724b, roofColor: 0x452f20, style: 'cabin', signText: 'VANCE RANCH'
  });

  const windmillGroup = new THREE.Group();
  const wmY = groundHeightAt(gpX + 12, gpZ - 6);
  windmillGroup.position.set(gpX + 12, wmY, gpZ - 6);
  const wmTower = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 1.25, 10, 4),
    new THREE.MeshStandardMaterial({ map: textures.woodWeathered, color: 0x775436, roughness: 0.85 })
  );
  wmTower.position.y = 5;
  wmTower.castShadow = true;
  const windmillBlades = new THREE.Group();
  windmillBlades.position.set(0, 9.6, 0.6);
  for (let b = 0; b < 6; b++) {
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 2.8, 0.05),
      new THREE.MeshStandardMaterial({ color: 0x899299, metalness: 0.7, roughness: 0.4 })
    );
    const pivot = new THREE.Group();
    pivot.rotation.z = (b / 6) * Math.PI * 2;
    blade.position.y = 1.6;
    pivot.add(blade);
    windmillBlades.add(pivot);
  }
  windmillGroup.add(wmTower, windmillBlades);
  group.add(windmillGroup);

  // 9. SILVER PEAK MINE & SECRET CLUE CHEST #1
  const [spX, spZ] = SILVER_PEAK_POS;
  placeBuilding(spX - 12, spZ + 6, 0.3, {
    width: 9, depth: 7, height: 4.5, wallColor: 0x5c4635, roofColor: 0x8d9aa4, style: 'cabin', signText: 'SILVER MINE'
  });

  const makeTreasureChest = (id: string, label: string, sublabel: string, x: number, z: number) => {
    const y = groundHeightAt(x, z);
    const chest = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.72, 0.7),
      new THREE.MeshStandardMaterial({ color: 0x5f381b, map: textures.woodDark, roughness: 0.6 })
    );
    chest.position.set(x, y + 0.36, z);
    chest.castShadow = true;
    const band = new THREE.Mesh(
      new THREE.BoxGeometry(1.14, 0.14, 0.74),
      new THREE.MeshStandardMaterial({ color: 0xd4a442, metalness: 0.9, roughness: 0.25 })
    );
    chest.add(band);
    group.add(chest);
    interactables.push({ id, label, sublabel, kind: 'loot', x, z, radius: 3.4, mesh: chest });
  };

  makeTreasureChest('clue_silver_peak', 'Inspect Hargrove Mining Strongbox', 'Secret Ledger Clue & Gold', spX + 4, spZ - 2);

  // 10. DEAD MAN'S SWAMP STILT CABIN & SECRET CLUE CHEST #2
  const [swX, swZ] = SWAMP_CABIN_POS;
  placeBuilding(swX, swZ, -0.4, {
    width: 8.5, depth: 7, height: 4.4, wallColor: 0x4c4438, roofColor: 0x2b3328, style: 'cabin', signText: 'BAYOU SHACK'
  });
  makeTreasureChest('clue_swamp_chest', 'Open Sunken Bayou Strongbox', 'Carter Homestead Deed & $120', swX + 11, swZ + 8);

  // 11. THE BORDERLANDS BANDIT FORT
  const [bdX, bdZ] = BORDERLANDS_FORT_POS;
  placeBuilding(bdX, bdZ - 14, 0, {
    width: 14, depth: 9, height: 6.2, wallColor: 0x8e5638, roofColor: 0x472a1c, style: 'cabin', signText: 'RED CANYON FORT'
  });
  makeTreasureChest('treasure_borderlands', 'Loot Outlaw Fort Paychest', 'Frontier Gold ($180)', bdX + 10, bdZ + 6);

  // 12. SKY DOME, SUN, MOON, STARS & WEATHER PARTICLES
  const skySun = new THREE.DirectionalLight(0xfff0d6, 2.1);
  skySun.castShadow = !isSoftwareGl;
  skySun.shadow.mapSize.set(2048, 2048);
  skySun.shadow.camera.near = 1;
  skySun.shadow.camera.far = 220;
  const d = 75;
  skySun.shadow.camera.left = -d;
  skySun.shadow.camera.right = d;
  skySun.shadow.camera.top = d;
  skySun.shadow.camera.bottom = -d;
  skySun.shadow.bias = -0.0005;
  skySun.shadow.normalBias = 0.02;
  group.add(skySun, skySun.target);

  const hemiLight = new THREE.HemisphereLight(0x9bc4e2, 0x5c442c, 0.72);
  group.add(hemiLight);

  const sunMesh = new THREE.Mesh(
    new THREE.SphereGeometry(14, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xffdf9a, fog: false })
  );
  const moonMesh = new THREE.Mesh(
    new THREE.SphereGeometry(9, 14, 14),
    new THREE.MeshBasicMaterial({ color: 0xdbe6ff, fog: false })
  );
  group.add(sunMesh, moonMesh);

  // Night Starfield
  const starCount = 700;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = rand() * Math.PI * 2;
    const phi = rand() * Math.PI * 0.45;
    const rad = 520;
    starPos[i * 3] = Math.cos(theta) * Math.cos(phi) * rad;
    starPos[i * 3 + 1] = Math.sin(phi) * rad + 40;
    starPos[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * rad;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 1.5, transparent: true, opacity: 0.85, fog: false });
  const starsPoints = new THREE.Points(starGeo, starMat);
  group.add(starsPoints);

  // Dynamic Weather Particle System (rain / snow / dust around player)
  const wCount = 900;
  const wPos = new Float32Array(wCount * 3);
  for (let i = 0; i < wCount; i++) {
    wPos[i * 3] = (rand() - 0.5) * 70;
    wPos[i * 3 + 1] = rand() * 28;
    wPos[i * 3 + 2] = (rand() - 0.5) * 70;
  }
  const weatherGeo = new THREE.BufferGeometry();
  weatherGeo.setAttribute('position', new THREE.BufferAttribute(wPos, 3));
  const weatherMat = new THREE.PointsMaterial({
    color: 0xcfdce8,
    size: 0.22,
    transparent: true,
    opacity: 0.0
  });
  const weatherPoints = new THREE.Points(weatherGeo, weatherMat);
  weatherPoints.frustumCulled = false;
  group.add(weatherPoints);

  scene.add(group);

  const skyColor = new THREE.Color();
  const fogColor = new THREE.Color();
  const nightSky = new THREE.Color(0x0b101d);
  const dawnSky = new THREE.Color(0xd98055);
  const noonSky = new THREE.Color(0x7fb4dc);
  const duskSky = new THREE.Color(0xc96338);

  const updateAtmosphere = (
    timeOfDay: number,
    weather: WeatherType,
    playerPos: THREE.Vector3,
    elapsed: number,
    dt: number,
    lightningFlash: number
  ) => {
    // 24-hour sun angle: 6:00 sunrise, 12:00 zenith, 18:00 sunset
    const sunAngle = ((timeOfDay - 6) / 24) * Math.PI * 2;
    const sunElev = Math.sin(sunAngle);
    const sunHoriz = Math.cos(sunAngle);

    sunMesh.position.set(playerPos.x + sunHoriz * 420, sunElev * 380, playerPos.z - 160);
    moonMesh.position.set(playerPos.x - sunHoriz * 420, -sunElev * 380, playerPos.z + 160);
    sunMesh.visible = sunElev > -0.1;
    moonMesh.visible = sunElev < 0.15;

    // Key light tracks sun during day, soft moonlight at night
    const isDay = sunElev > 0;
    const lightDirY = Math.max(0.22, Math.abs(sunElev));
    const dirX = isDay ? sunHoriz : -sunHoriz;
    skySun.position.set(playerPos.x + dirX * 90, playerPos.y + lightDirY * 110, playerPos.z - 45);
    skySun.target.position.copy(playerPos);
    skySun.target.updateMatrixWorld();

    // Sky color interpolation
    if (timeOfDay >= 5 && timeOfDay < 8) {
      skyColor.copy(nightSky).lerp(dawnSky, (timeOfDay - 5) / 3);
    } else if (timeOfDay >= 8 && timeOfDay < 11) {
      skyColor.copy(dawnSky).lerp(noonSky, (timeOfDay - 8) / 3);
    } else if (timeOfDay >= 11 && timeOfDay < 16.5) {
      skyColor.copy(noonSky);
    } else if (timeOfDay >= 16.5 && timeOfDay < 19.5) {
      skyColor.copy(noonSky).lerp(duskSky, (timeOfDay - 16.5) / 3);
    } else if (timeOfDay >= 19.5 && timeOfDay < 22) {
      skyColor.copy(duskSky).lerp(nightSky, (timeOfDay - 19.5) / 2.5);
    } else {
      skyColor.copy(nightSky);
    }

    // Weather tinting & fog density
    let fogDensity = 0.0032;
    if (weather === 'rain' || weather === 'thunderstorm') {
      skyColor.lerp(new THREE.Color(0x28323c), 0.62);
      fogDensity = 0.0068;
    } else if (weather === 'fog') {
      skyColor.lerp(new THREE.Color(0x8e9591), 0.72);
      fogDensity = 0.014;
    } else if (weather === 'dust') {
      skyColor.lerp(new THREE.Color(0xb37f4c), 0.68);
      fogDensity = 0.011;
    } else if (weather === 'snow') {
      skyColor.lerp(new THREE.Color(0xb4c4d0), 0.55);
      fogDensity = 0.0085;
    }

    if (lightningFlash > 0) {
      skyColor.lerp(new THREE.Color(0xeef6ff), lightningFlash * 0.7);
    }

    fogColor.copy(skyColor);
    scene.background = skyColor;
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.copy(fogColor);
      scene.fog.density = fogDensity;
    }

    // Sun & Hemi light intensities
    const dayFactor = Math.max(0, Math.min(1, (sunElev + 0.12) * 1.4));
    skySun.intensity = (0.38 + dayFactor * 1.85) * (weather === 'thunderstorm' ? 0.55 : 1) + lightningFlash * 3.5;
    skySun.color.setHex(dayFactor > 0.35 ? 0xfff0d4 : dayFactor > 0.08 ? 0xff9b54 : 0x7a96c4);
    hemiLight.intensity = 0.28 + dayFactor * 0.52;
    starMat.opacity = Math.max(0, 1 - dayFactor * 2.5);
    starsPoints.position.set(playerPos.x, 0, playerPos.z);

    // Campfire flicker & Windmill spin
    campfireLight.intensity = 7.5 + Math.sin(elapsed * 14) * 1.6 + Math.cos(elapsed * 9) * 1.1;
    campfireFlames.scale.set(1, 0.88 + Math.sin(elapsed * 16) * 0.18, 1);
    windmillBlades.rotation.z += dt * 1.25;

    // Weather particles fall around player
    weatherPoints.position.set(playerPos.x, playerPos.y, playerPos.z);
    if (weather === 'clear') {
      weatherMat.opacity = 0;
    } else if (weather === 'fog') {
      weatherMat.opacity = 0.18;
      weatherMat.size = 0.55;
      weatherMat.color.setHex(0xd5ded8);
    } else {
      weatherMat.opacity = weather === 'rain' || weather === 'thunderstorm' ? 0.58 : 0.72;
      weatherMat.size = weather === 'snow' ? 0.26 : weather === 'dust' ? 0.32 : 0.18;
      weatherMat.color.setHex(
        weather === 'snow' ? 0xffffff : weather === 'dust' ? 0xd29c64 : 0xb5cbe0
      );

      const arr = weatherGeo.attributes.position as THREE.BufferAttribute;
      const fallSpeed = weather === 'snow' ? 4.2 : weather === 'dust' ? 1.5 : 22.0;
      const windX = weather === 'dust' ? 14.0 : 2.5;
      for (let i = 0; i < arr.count; i++) {
        let px = arr.getX(i) + windX * dt;
        let py = arr.getY(i) - fallSpeed * dt;
        if (py < -2) py += 28;
        if (px > 35) px -= 70;
        arr.setXY(i, px, py);
      }
      arr.needsUpdate = true;
    }
  };

  const setQuality = (preset: GraphicsPreset) => {
    const shadowRes =
      preset === 'low' ? 512 : preset === 'medium' ? 1024 : preset === 'high' ? 1536 : 2048;
    skySun.castShadow = !isSoftwareGl && preset !== 'low';
    if (skySun.shadow.mapSize.width !== shadowRes) {
      skySun.shadow.mapSize.set(shadowRes, shadowRes);
      skySun.shadow.map?.dispose();
      skySun.shadow.map = null;
    }
  };

  return {
    group,
    colliders,
    interactables,
    windmillBlades,
    campfireLight,
    campfireFlames,
    lanternMeshes,
    skySun,
    hemiLight,
    moonMesh,
    sunMesh,
    starsPoints,
    weatherPoints,
    weatherGeo,
    waterMesh,
    updateAtmosphere,
    setQuality
  };
}
