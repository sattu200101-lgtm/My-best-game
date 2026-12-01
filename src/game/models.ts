import * as THREE from 'three';
import { HORSE_BREEDS } from './constants';
import { ProceduralTextureSet } from './textures';
import { HorseBreed } from './types';

export interface CharacterRig {
  root: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  weaponMesh: THREE.Group;
  hatMesh: THREE.Group;
}

export interface HorseRig {
  root: THREE.Group;
  body: THREE.Group;
  neckPivot: THREE.Group;
  headPivot: THREE.Group;
  tailPivot: THREE.Group;
  legs: {
    flUpper: THREE.Group;
    flLower: THREE.Group;
    frUpper: THREE.Group;
    frLower: THREE.Group;
    blUpper: THREE.Group;
    blLower: THREE.Group;
    brUpper: THREE.Group;
    brLower: THREE.Group;
  };
  coatMat: THREE.MeshStandardMaterial;
  maneMat: THREE.MeshStandardMaterial;
}

export interface WildlifeRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  legs: THREE.Group[];
  wings?: THREE.Group[];
}

export interface TrainAssembly {
  cars: THREE.Group[];
  wheels: THREE.Mesh[];
  vaultDoor: THREE.Mesh;
  headlight: THREE.SpotLight;
  smokeOrigin: THREE.Object3D;
}

export function createContactShadow(tex: THREE.CanvasTexture, radius = 1.1): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(radius * 2, radius * 2);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    opacity: 0.45
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.03;
  return mesh;
}

export interface CharacterStyle {
  coatColor: number;
  shirtColor: number;
  pantsColor: number;
  skinColor: number;
  hatColor: number;
  hasHat?: boolean;
  hasBandana?: boolean;
  bandanaColor?: number;
  hasBadge?: boolean;
  isFemale?: boolean;
}

export function createHumanoidRig(
  style: CharacterStyle,
  textures: ProceduralTextureSet
): CharacterRig {
  const root = new THREE.Group();

  const coatMat = new THREE.MeshStandardMaterial({
    color: style.coatColor,
    roughness: 0.88,
    metalness: 0.04,
    map: textures.fabricCanvas
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: style.shirtColor,
    roughness: 0.85,
    metalness: 0.02
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: style.pantsColor,
    roughness: 0.9,
    metalness: 0.02
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x2c1b10,
    roughness: 0.52,
    metalness: 0.1,
    map: textures.leatherSaddle
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: style.skinColor,
    roughness: 0.72,
    metalness: 0.0
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x3b4046,
    roughness: 0.28,
    metalness: 0.88
  });

  // Legs (pivoted at hip y = 0.92)
  const makeLeg = (xOffset: number) => {
    const leg = new THREE.Group();
    leg.position.set(xOffset, 0.92, 0);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.48, 8), pantsMat);
    thigh.position.y = -0.24;
    thigh.castShadow = true;
    leg.add(thigh);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.075, 0.34, 8), pantsMat);
    shin.position.y = -0.62;
    shin.castShadow = true;
    leg.add(shin);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.24), leatherMat);
    boot.position.set(0, -0.84, 0.04);
    boot.castShadow = true;
    leg.add(boot);

    return leg;
  };

  const leftLeg = makeLeg(-0.13);
  const rightLeg = makeLeg(0.13);
  root.add(leftLeg, rightLeg);

  // Torso group (pivoted at waist y = 0.94)
  const torso = new THREE.Group();
  torso.position.y = 0.94;
  root.add(torso);

  // Shirt chest + Duster coat
  const chest = new THREE.Mesh(
    new THREE.CylinderGeometry(style.isFemale ? 0.19 : 0.23, 0.19, 0.58, 10),
    shirtMat
  );
  chest.position.y = 0.29;
  chest.scale.set(1.15, 1, 0.75);
  chest.castShadow = true;
  torso.add(chest);

  const coat = new THREE.Mesh(
    new THREE.CylinderGeometry(style.isFemale ? 0.21 : 0.25, 0.27, 0.72, 10, 1, true),
    coatMat
  );
  coat.material.side = THREE.DoubleSide;
  coat.position.y = 0.16;
  coat.scale.set(1.18, 1, 0.8);
  coat.castShadow = true;
  torso.add(coat);

  // Gunbelt + brass buckle + holster
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 12), leatherMat);
  belt.position.y = 0.04;
  belt.scale.set(1.15, 1, 0.82);
  torso.add(belt);

  const buckle = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.07, 0.03),
    new THREE.MeshStandardMaterial({ color: 0xc99c42, roughness: 0.25, metalness: 0.92 })
  );
  buckle.position.set(0, 0.04, 0.19);
  torso.add(buckle);

  const holster = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.18, 0.11), leatherMat);
  holster.position.set(0.26, -0.06, 0.02);
  torso.add(holster);

  if (style.hasBadge) {
    const badge = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 0.015, 6),
      new THREE.MeshStandardMaterial({ color: 0xe6c15a, roughness: 0.2, metalness: 0.95 })
    );
    badge.rotation.x = Math.PI / 2;
    badge.position.set(-0.12, 0.42, 0.18);
    torso.add(badge);
  }

  // Head + Facial anatomy + Bandana + Stetson Hat
  const head = new THREE.Group();
  head.position.set(0, 0.64, 0);
  torso.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.12, 8), skinMat);
  neck.position.y = 0.03;
  head.add(neck);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 12), skinMat);
  skull.position.y = 0.18;
  skull.scale.set(0.92, 1.08, 0.96);
  skull.castShadow = true;
  head.add(skull);

  // Brow & Eyes
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x161210, roughness: 0.2 });
  const lEye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), eyeMat);
  lEye.position.set(-0.045, 0.2, 0.118);
  const rEye = lEye.clone();
  rEye.position.x = 0.045;
  head.add(lEye, rEye);

  // Nose bridge
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.06, 5), skinMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 0.175, 0.138);
  head.add(nose);

  // Hair / Beard
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x261a12, roughness: 0.85 });
  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), hairMat);
  hairBack.position.set(0, 0.2, -0.02);
  head.add(hairBack);

  if (!style.isFemale) {
    const beard = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8), hairMat);
    beard.position.set(0, 0.11, 0.03);
    beard.scale.set(0.9, 0.85, 0.88);
    head.add(beard);
  }

  if (style.hasBandana) {
    const bandana = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.14, 0.11, 10),
      new THREE.MeshStandardMaterial({ color: style.bandanaColor ?? 0x8f2018, roughness: 0.85 })
    );
    bandana.position.set(0, 0.06, 0.02);
    head.add(bandana);
  }

  const hatMesh = new THREE.Group();
  hatMesh.position.set(0, 0.28, 0);
  if (style.hasHat !== false) {
    const hatMat = new THREE.MeshStandardMaterial({ color: style.hatColor, roughness: 0.78 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.29, 0.022, 16), hatMat);
    brim.scale.set(0.95, 1, 1.12);
    brim.castShadow = true;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.145, 0.14, 12), hatMat);
    crown.position.y = 0.075;
    crown.castShadow = true;
    const hatBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.148, 0.148, 0.025, 12),
      leatherMat
    );
    hatBand.position.y = 0.02;
    hatMesh.add(brim, crown, hatBand);
  }
  head.add(hatMesh);

  // Arms (pivoted at shoulders)
  const makeArm = (xOffset: number) => {
    const arm = new THREE.Group();
    arm.position.set(xOffset, 0.54, 0);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.058, 0.3, 8), coatMat);
    upper.position.y = -0.15;
    upper.castShadow = true;
    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.28, 8), coatMat);
    fore.position.y = -0.41;
    fore.castShadow = true;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), skinMat);
    hand.position.y = -0.57;
    arm.add(upper, fore, hand);
    return arm;
  };

  const leftArm = makeArm(-0.29);
  const rightArm = makeArm(0.29);
  torso.add(leftArm, rightArm);

  // Weapon held in right hand
  const weaponMesh = new THREE.Group();
  weaponMesh.position.set(0, -0.58, 0.08);
  const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.04, 0.34), steelMat);
  barrel.position.set(0, 0.02, 0.16);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.12, 0.055), leatherMat);
  grip.rotation.x = 0.32;
  grip.position.set(0, -0.04, 0.0);
  weaponMesh.add(barrel, grip);
  rightArm.add(weaponMesh);

  root.add(createContactShadow(textures.contactShadow, 0.55));

  return { root, torso, head, leftArm, rightArm, leftLeg, rightLeg, weaponMesh, hatMesh };
}

export function createHorseRig(
  breed: HorseBreed,
  textures: ProceduralTextureSet
): HorseRig {
  const spec = HORSE_BREEDS[breed];
  const root = new THREE.Group();

  const coatMat = new THREE.MeshStandardMaterial({
    color: spec.coatHex,
    roughness: 0.62,
    metalness: 0.04
  });
  const maneMat = new THREE.MeshStandardMaterial({
    color: spec.maneHex,
    roughness: 0.92,
    metalness: 0.02
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x4b2814,
    roughness: 0.48,
    metalness: 0.08,
    map: textures.leatherSaddle
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd1a447,
    roughness: 0.25,
    metalness: 0.9
  });
  const hoofMat = new THREE.MeshStandardMaterial({ color: 0x1a1715, roughness: 0.4 });

  const body = new THREE.Group();
  body.position.y = 1.24;
  root.add(body);

  // Barrel ribcage, chest, hindquarters
  const barrel = new THREE.Mesh(new THREE.CapsuleGeometry(0.37, 0.98, 8, 14), coatMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.scale.set(0.92, 1.0, 1.05);
  barrel.castShadow = true;
  barrel.receiveShadow = true;
  body.add(barrel);

  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.39, 12, 12), coatMat);
  chest.position.set(0, -0.02, 0.48);
  chest.scale.set(0.9, 1.02, 0.95);
  chest.castShadow = true;
  body.add(chest);

  const rump = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 12), coatMat);
  rump.position.set(0, 0.02, -0.52);
  rump.scale.set(0.92, 1.0, 1.0);
  rump.castShadow = true;
  body.add(rump);

  // Saddle, Blanket, Stirrups & Saddlebags
  const blanket = new THREE.Mesh(
    new THREE.BoxGeometry(0.74, 0.06, 0.66),
    new THREE.MeshStandardMaterial({ color: 0x7a281d, roughness: 0.92 })
  );
  blanket.position.set(0, 0.36, -0.02);
  body.add(blanket);

  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.14, 0.52), leatherMat);
  saddle.position.set(0, 0.41, -0.02);
  saddle.castShadow = true;
  body.add(saddle);

  const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.14, 8), leatherMat);
  pommel.position.set(0, 0.5, 0.2);
  body.add(pommel);

  const bagL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.28), leatherMat);
  bagL.position.set(-0.36, 0.22, -0.26);
  const bagR = bagL.clone();
  bagR.position.x = 0.36;
  body.add(bagL, bagR);

  // Neck & Mane
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.16, 0.62);
  neckPivot.rotation.x = 0.45;
  body.add(neckPivot);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.27, 0.78, 10), coatMat);
  neck.position.set(0, 0.34, 0.08);
  neck.castShadow = true;
  neckPivot.add(neck);

  const mane = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.68, 0.14), maneMat);
  mane.position.set(0, 0.35, -0.11);
  neckPivot.add(mane);

  // Head & Muzzle & Ears & Bridle
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.72, 0.14);
  headPivot.rotation.x = 0.48;
  neckPivot.add(headPivot);

  const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.36), coatMat);
  cranium.position.set(0, 0, 0.1);
  cranium.castShadow = true;
  headPivot.add(cranium);

  const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.12, 0.32, 8), coatMat);
  muzzle.rotation.x = Math.PI / 2;
  muzzle.position.set(0, -0.04, 0.36);
  muzzle.castShadow = true;
  headPivot.add(muzzle);

  const earL = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.13, 5), coatMat);
  earL.position.set(-0.08, 0.17, -0.02);
  const earR = earL.clone();
  earR.position.x = 0.08;
  headPivot.add(earL, earR);

  const bridle = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.014, 6, 12), leatherMat);
  bridle.position.set(0, -0.04, 0.42);
  const bitRing = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.006, 6, 10), brassMat);
  bitRing.rotation.y = Math.PI / 2;
  bitRing.position.set(0.11, -0.04, 0.42);
  headPivot.add(bridle, bitRing);

  // Tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.18, -0.84);
  body.add(tailPivot);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.85, 7), maneMat);
  tail.position.set(0, -0.4, -0.06);
  tail.rotation.x = 0.2;
  tailPivot.add(tail);

  // 4 Articulated Legs (upper + lower + hoof)
  const makeHorseLeg = (x: number, z: number) => {
    const upper = new THREE.Group();
    upper.position.set(x, -0.15, z);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.075, 0.56, 8), coatMat);
    thigh.position.y = -0.28;
    thigh.castShadow = true;
    upper.add(thigh);

    const lower = new THREE.Group();
    lower.position.set(0, -0.56, 0);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.052, 0.5, 8), coatMat);
    shin.position.y = -0.25;
    shin.castShadow = true;
    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.072, 0.09, 8), hoofMat);
    hoof.position.y = -0.52;
    lower.add(shin, hoof);

    upper.add(lower);
    body.add(upper);
    return { upper, lower };
  };

  const fl = makeHorseLeg(-0.22, 0.56);
  const fr = makeHorseLeg(0.22, 0.56);
  const bl = makeHorseLeg(-0.22, -0.58);
  const br = makeHorseLeg(0.22, -0.58);

  root.add(createContactShadow(textures.contactShadow, 1.3));

  return {
    root,
    body,
    neckPivot,
    headPivot,
    tailPivot,
    legs: {
      flUpper: fl.upper,
      flLower: fl.lower,
      frUpper: fr.upper,
      frLower: fr.lower,
      blUpper: bl.upper,
      blLower: bl.lower,
      brUpper: br.upper,
      brLower: br.lower
    },
    coatMat,
    maneMat
  };
}

export function createWildlifeRig(
  species: 'deer' | 'wolf' | 'bear' | 'eagle',
  textures: ProceduralTextureSet
): WildlifeRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  if (species === 'eagle') {
    const featherMat = new THREE.MeshStandardMaterial({ color: 0x3b2818, roughness: 0.85 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xede6d8, roughness: 0.8 });
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.36, 6, 8), featherMat);
    torso.rotation.x = Math.PI / 2;
    body.add(torso);

    const head = new THREE.Group();
    head.position.set(0, 0.06, 0.28);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), whiteMat);
    const beak = new THREE.Mesh(
      new THREE.ConeGeometry(0.045, 0.13, 5),
      new THREE.MeshStandardMaterial({ color: 0xe2a829, roughness: 0.4 })
    );
    beak.rotation.x = Math.PI / 2;
    beak.position.z = 0.13;
    head.add(skull, beak);
    body.add(head);

    const wingL = new THREE.Group();
    wingL.position.set(-0.14, 0.04, 0.05);
    const wMeshL = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.03, 0.34), featherMat);
    wMeshL.position.x = -0.47;
    wingL.add(wMeshL);

    const wingR = new THREE.Group();
    wingR.position.set(0.14, 0.04, 0.05);
    const wMeshR = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.03, 0.34), featherMat);
    wMeshR.position.x = 0.47;
    wingR.add(wMeshR);

    body.add(wingL, wingR);
    return { root, body, head, legs: [], wings: [wingL, wingR] };
  }

  const colorMap = {
    deer: 0x8b5e3c,
    wolf: 0x5c6064,
    bear: 0x362419
  };
  const scaleMap = {
    deer: { h: 0.95, r: 0.24, l: 0.68 },
    wolf: { h: 0.65, r: 0.2, l: 0.56 },
    bear: { h: 1.15, r: 0.44, l: 0.9 }
  };
  const s = scaleMap[species];
  const furMat = new THREE.MeshStandardMaterial({ color: colorMap[species], roughness: 0.88 });

  body.position.y = s.h;
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(s.r, s.l, 6, 10), furMat);
  torso.rotation.x = Math.PI / 2;
  torso.castShadow = true;
  body.add(torso);

  const head = new THREE.Group();
  head.position.set(0, s.r * 0.7, s.l * 0.55);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(s.r * 0.62, 8, 8), furMat);
  const snout = new THREE.Mesh(new THREE.CylinderGeometry(s.r * 0.25, s.r * 0.4, s.r * 0.8, 6), furMat);
  snout.rotation.x = Math.PI / 2;
  snout.position.set(0, -s.r * 0.1, s.r * 0.6);
  head.add(skull, snout);

  if (species === 'deer') {
    const antlerMat = new THREE.MeshStandardMaterial({ color: 0xc9b89b, roughness: 0.65 });
    for (const side of [-1, 1]) {
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.025, 0.42, 5), antlerMat);
      ant.position.set(side * 0.12, 0.28, -0.02);
      ant.rotation.z = side * -0.45;
      head.add(ant);
    }
  }
  body.add(head);

  const legs: THREE.Group[] = [];
  const legOffsets: Array<[number, number]> = [
    [-s.r * 0.6, s.l * 0.4],
    [s.r * 0.6, s.l * 0.4],
    [-s.r * 0.6, -s.l * 0.4],
    [s.r * 0.6, -s.l * 0.4]
  ];
  for (const [lx, lz] of legOffsets) {
    const lg = new THREE.Group();
    lg.position.set(lx, -s.r * 0.4, lz);
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(s.r * 0.22, s.r * 0.16, s.h - s.r * 0.35, 6),
      furMat
    );
    mesh.position.y = -(s.h - s.r * 0.35) / 2;
    mesh.castShadow = true;
    lg.add(mesh);
    body.add(lg);
    legs.push(lg);
  }

  root.add(createContactShadow(textures.contactShadow, s.r * 2.5));
  return { root, body, head, legs };
}

export function createSteamTrain(textures: ProceduralTextureSet): TrainAssembly {
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x202327,
    roughness: 0.42,
    metalness: 0.78,
    map: textures.ironRiveted
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xcfa246,
    roughness: 0.22,
    metalness: 0.92
  });
  const woodCarMat = new THREE.MeshStandardMaterial({
    color: 0x5c271c,
    roughness: 0.72,
    metalness: 0.08,
    map: textures.woodWeathered
  });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x2c2926, roughness: 0.8 });

  const cars: THREE.Group[] = [];
  const wheels: THREE.Mesh[] = [];

  const addWheelPair = (car: THREE.Group, zPos: number, radius: number) => {
    const geo = new THREE.CylinderGeometry(radius, radius, 0.14, 14);
    geo.rotateZ(Math.PI / 2);
    const wL = new THREE.Mesh(geo, ironMat);
    wL.position.set(-1.35, radius, zPos);
    const wR = new THREE.Mesh(geo, ironMat);
    wR.position.set(1.35, radius, zPos);
    car.add(wL, wR);
    wheels.push(wL, wR);
  };

  // Car 0: Locomotive
  const loco = new THREE.Group();
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.5, 11.2), ironMat);
  chassis.position.y = 1.05;
  chassis.castShadow = true;
  loco.add(chassis);

  const boiler = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 6.8, 16), ironMat);
  boiler.rotation.x = Math.PI / 2;
  boiler.position.set(0, 2.3, 1.2);
  boiler.castShadow = true;
  loco.add(boiler);

  const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.28, 1.5, 12), ironMat);
  stack.position.set(0, 3.65, 3.6);
  stack.castShadow = true;
  loco.add(stack);

  const smokeOrigin = new THREE.Object3D();
  smokeOrigin.position.set(0, 4.45, 3.6);
  loco.add(smokeOrigin);

  const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.4, 10), brassMat);
  bell.position.set(0, 3.55, 1.6);
  loco.add(bell);

  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.85, 2.5, 3.1), woodCarMat);
  cab.position.set(0, 2.55, -3.7);
  cab.castShadow = true;
  loco.add(cab);

  const cowcatcher = new THREE.Mesh(new THREE.ConeGeometry(1.45, 1.7, 4), ironMat);
  cowcatcher.rotation.x = Math.PI / 2;
  cowcatcher.rotation.y = Math.PI / 4;
  cowcatcher.position.set(0, 0.85, 5.9);
  loco.add(cowcatcher);

  const lampHousing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.28, 0.4, 10),
    new THREE.MeshStandardMaterial({ color: 0xffd27d, emissive: 0xffb347, emissiveIntensity: 2.2 })
  );
  lampHousing.rotation.x = Math.PI / 2;
  lampHousing.position.set(0, 2.75, 4.75);
  loco.add(lampHousing);

  const headlight = new THREE.SpotLight(0xffd280, 14, 55, Math.PI / 5, 0.45, 1.4);
  headlight.position.set(0, 2.8, 4.9);
  headlight.target.position.set(0, 0.5, 24);
  loco.add(headlight, headlight.target);

  for (const wz of [-3.6, -1.2, 1.4, 3.6]) addWheelPair(loco, wz, wz > 0 ? 0.72 : 0.85);
  cars.push(loco);

  // Car 1: Coal Tender
  const tender = new THREE.Group();
  const tBase = new THREE.Mesh(new THREE.BoxGeometry(2.7, 1.6, 7.6), ironMat);
  tBase.position.y = 1.6;
  tBase.castShadow = true;
  const coal = new THREE.Mesh(
    new THREE.DodecahedronGeometry(1.2, 0),
    new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.95 })
  );
  coal.scale.set(1.0, 0.45, 2.4);
  coal.position.set(0, 2.45, 0);
  tender.add(tBase, coal);
  for (const wz of [-2.4, 2.4]) addWheelPair(tender, wz, 0.62);
  cars.push(tender);

  // Car 2: Passenger / Guard Carriage
  const passenger = new THREE.Group();
  const pFloor = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.45, 11.4), ironMat);
  pFloor.position.y = 1.05;
  const pBody = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.45, 11.0), woodCarMat);
  pBody.position.y = 2.5;
  pBody.castShadow = true;
  pBody.receiveShadow = true;
  const pRoof = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.3, 11.4), roofMat);
  pRoof.position.y = 3.85;
  pRoof.castShadow = true;
  passenger.add(pFloor, pBody, pRoof);
  for (const wz of [-3.8, 3.8]) addWheelPair(passenger, wz, 0.62);
  cars.push(passenger);

  // Car 3: Armored Vault Carriage (Chapter 1 Target)
  const vaultCar = new THREE.Group();
  const vFloor = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.45, 10.6), ironMat);
  vFloor.position.y = 1.05;
  const vBody = new THREE.Mesh(new THREE.BoxGeometry(2.85, 2.5, 10.2), ironMat);
  vBody.position.y = 2.52;
  vBody.castShadow = true;
  const vRoof = new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.32, 10.6), roofMat);
  vRoof.position.y = 3.9;
  const vaultDoor = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.8, 1.5), brassMat);
  vaultDoor.position.set(1.48, 2.45, 0);
  vaultCar.add(vFloor, vBody, vRoof, vaultDoor);
  for (const wz of [-3.4, 3.4]) addWheelPair(vaultCar, wz, 0.62);
  cars.push(vaultCar);

  return { cars, wheels, vaultDoor, headlight, smokeOrigin };
}

export interface BuildingOptions {
  width: number;
  depth: number;
  height: number;
  wallColor: number;
  roofColor: number;
  style: 'saloon' | 'bank' | 'brick' | 'cabin' | 'church' | 'stable';
  signText?: string;
}

function createSignTexture(text: string, bg: string, fg: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#c89e4b';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 112);
  ctx.fillStyle = fg;
  ctx.font = 'bold 54px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWesternBuilding(
  opts: BuildingOptions,
  textures: ProceduralTextureSet
): { group: THREE.Group; lanternLights: THREE.PointLight[] } {
  const group = new THREE.Group();
  const lanternLights: THREE.PointLight[] = [];

  const wallMap =
    opts.style === 'brick'
      ? textures.brickIndustrial
      : opts.style === 'bank'
        ? textures.stoneCliff
        : textures.woodWeathered;

  const wallMat = new THREE.MeshStandardMaterial({
    color: opts.wallColor,
    map: wallMap,
    roughness: 0.82,
    metalness: 0.05
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x3b2416,
    map: textures.woodDark,
    roughness: 0.72
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: opts.roofColor,
    roughness: 0.88
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xffe4a8,
    emissive: 0xffa63b,
    emissiveIntensity: 0.45,
    roughness: 0.18,
    metalness: 0.1
  });

  // Main structure
  const body = new THREE.Mesh(new THREE.BoxGeometry(opts.width, opts.height, opts.depth), wallMat);
  body.position.y = opts.height / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Wooden Boardwalk Porch at front (+Z)
  const porch = new THREE.Mesh(
    new THREE.BoxGeometry(opts.width + 1.4, 0.34, 2.8),
    trimMat
  );
  porch.position.set(0, 0.17, opts.depth / 2 + 1.4);
  porch.receiveShadow = true;
  group.add(porch);

  // Porch overhang roof + posts
  const overhang = new THREE.Mesh(
    new THREE.BoxGeometry(opts.width + 1.2, 0.22, 3.0),
    roofMat
  );
  overhang.position.set(0, 3.55, opts.depth / 2 + 1.45);
  overhang.rotation.x = 0.12;
  overhang.castShadow = true;
  group.add(overhang);

  for (const px of [-opts.width * 0.44, -opts.width * 0.15, opts.width * 0.15, opts.width * 0.44]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 3.3, 8), trimMat);
    post.position.set(px, 1.85, opts.depth / 2 + 2.6);
    post.castShadow = true;
    group.add(post);
  }

  // Western False Front Parapet or Pitched Roof
  if (opts.style === 'saloon' || opts.style === 'bank' || opts.style === 'brick') {
    const parapet = new THREE.Mesh(
      new THREE.BoxGeometry(opts.width + 0.3, 1.8, 0.45),
      wallMat
    );
    parapet.position.set(0, opts.height + 0.85, opts.depth / 2 - 0.1);
    parapet.castShadow = true;
    group.add(parapet);
  }

  if (opts.style === 'church') {
    const steeple = new THREE.Mesh(new THREE.BoxGeometry(2.6, 4.2, 2.6), wallMat);
    steeple.position.set(0, opts.height + 2.0, opts.depth / 2 - 2.0);
    steeple.castShadow = true;
    const spire = new THREE.Mesh(new THREE.ConeGeometry(1.9, 4.2, 4), roofMat);
    spire.rotation.y = Math.PI / 4;
    spire.position.set(0, opts.height + 6.1, opts.depth / 2 - 2.0);
    spire.castShadow = true;
    group.add(steeple, spire);
  }

  // Front Door + Glowing Windows
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.5, 0.16), trimMat);
  door.position.set(0, 1.55, opts.depth / 2 + 0.04);
  group.add(door);

  for (const wx of [-opts.width * 0.3, opts.width * 0.3]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.45, 0.12), glassMat);
    win.position.set(wx, 2.15, opts.depth / 2 + 0.04);
    group.add(win);
    if (opts.height > 6) {
      const upperWin = win.clone();
      upperWin.position.y = 5.1;
      group.add(upperWin);
    }
  }

  // Signboard
  if (opts.signText) {
    const signTex = createSignTexture(opts.signText, '#23160d', '#f1d8a8');
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(Math.min(opts.width * 0.82, 7.5), 1.35, 0.18),
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.65 })
    );
    sign.position.set(0, opts.height > 6 ? 4.3 : opts.height + 0.75, opts.depth / 2 + 0.25);
    group.add(sign);
  }

  // Warm Porch Lantern
  const lanternBulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xffd27a, emissive: 0xff9d2e, emissiveIntensity: 1.8 })
  );
  lanternBulb.position.set(1.4, 3.05, opts.depth / 2 + 2.45);
  group.add(lanternBulb);

  return { group, lanternLights };
}
