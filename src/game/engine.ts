import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { WesternAudioEngine } from './audio';
import {
  BLACKWATER_POS,
  BORDERLANDS_FORT_POS,
  CAMP_POS,
  DUSTHAVEN_POS,
  GOLDEN_RANCH_POS,
  HORSE_BREEDS,
  INITIAL_GANG,
  INITIAL_INVENTORY,
  SILVER_PEAK_POS,
  SWAMP_CABIN_POS,
  WEAPON_ORDER,
  WEAPONS,
  WORLD_HALF_SIZE
} from './constants';
import {
  CharacterRig,
  createHorseRig,
  createHumanoidRig,
  createSteamTrain,
  createWildlifeRig,
  HorseRig,
  TrainAssembly,
  WildlifeRig
} from './models';
import {
  createInitialStoryState,
  GANG_DIALOGUES,
  getChapterIntroBanner,
  getStrangerDialogue,
  resolveEnding
} from './story';
import { getRailwayPose, getRegionAt, groundHeightAt, WATER_LEVEL } from './terrain';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import {
  CampUpgrades,
  ChapterId,
  DialogueChoice,
  DialogueScript,
  GameSettings,
  GangMemberRelation,
  GraphicsPreset,
  HorseBreed,
  HorseState,
  HudSnapshot,
  InteractPrompt,
  InventoryItem,
  PlayerSurvivalState,
  SaveSlotMeta,
  StoryState,
  WeaponId,
  WeaponRuntimeState,
  WeatherType
} from './types';
import { buildFrontierWorld, BuiltWorld } from './world';

// Module-scoped math helpers (zero GC inside frame loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _ndcCenter = new THREE.Vector2(0, 0);

interface NpcEntity {
  id: string;
  name: string;
  role: 'gang' | 'civilian' | 'law' | 'bandit' | 'train_guard' | 'hargrove_army' | 'stranger';
  rig: CharacterRig;
  pos: THREE.Vector3;
  homePos: THREE.Vector3;
  yaw: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  hostile: boolean;
  fireCooldown: number;
  patrolPhase: number;
  gangId?: string;
  strangerId?: string;
  onTrainCar?: number; // index if train guard
  localOffset?: THREE.Vector3;
}

interface AnimalEntity {
  id: string;
  species: 'deer' | 'wolf' | 'bear' | 'eagle';
  rig: WildlifeRig;
  pos: THREE.Vector3;
  homePos: THREE.Vector3;
  yaw: number;
  hp: number;
  alive: boolean;
  skinned: boolean;
  hostile: boolean;
  attackCooldown: number;
  phase: number;
}

interface TracerEffect {
  line: THREE.Line;
  life: number;
}

interface ParticleBurst {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

const SAVE_KEY_PREFIX = 'tlf_save_slot_';

export class GameEngine {
  private container: HTMLElement;
  private onHudUpdate: (snap: HudSnapshot) => void;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private isSoftwareGl = false;
  private textures!: ProceduralTextureSet;
  private world!: BuiltWorld;
  private audio = new WesternAudioEngine();

  private frameId = 0;
  private lastTime = performance.now();
  private elapsed = 0;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private currentFps = 60;
  private hudEmitAccum = 0;

  // Player & Horse
  private eliasRig!: CharacterRig;
  private horseRig!: HorseRig;
  private playerPos = new THREE.Vector3(215, 3, -45);
  private playerVel = new THREE.Vector3();
  private playerYaw = 0;
  private camYaw = 0;
  private camPitch = 0.22;
  private horsePos = new THREE.Vector3(218, 3, -47);
  private horseYaw = 0;
  private horseSpeed = 0;
  private isGrounded = true;
  private isCrouching = false;
  private walkCycle = 0;
  private hoofTimer = 0;
  private fireCooldown = 0;
  private hitstopTimer = 0;
  private cameraShake = 0;
  private muzzleLight!: THREE.PointLight;
  private muzzleTimer = 0;

  // Train
  private train!: TrainAssembly;
  private trainProgress = 0.96; // starts near Chapter 1 ambush point!
  private trainSpeed = 0.0082; // normalized loop/sec
  private trainVaultLooted = false;
  private trainWhistleTimer = 14;

  // World Actors & Effects
  private npcs: NpcEntity[] = [];
  private animals: AnimalEntity[] = [];
  private tracers: TracerEffect[] = [];
  private particles: ParticleBurst[] = [];

  // Input
  private keys: Record<string, boolean> = {};
  private mouseDownLeft = false;
  private mouseDownRight = false;
  private isPointerLocked = false;

  // Game State
  private screen: HudSnapshot['screen'] = 'title';
  private timeOfDay = 21.8; // Starts in moody moonlight for Chapter 1 Train Robbery!
  private weather: WeatherType = 'clear';
  private weatherTimer = 95;
  private lightningFlash = 0;

  private settings: GameSettings = {
    graphics: 'high',
    masterVolume: 0.8,
    musicVolume: 0.65,
    sfxVolume: 0.85,
    muted: false,
    mouseSensitivity: 0.0024,
    firstPerson: false,
    showControlsHint: true
  };

  private playerState: PlayerSurvivalState = {
    health: 100,
    maxHealth: 100,
    stamina: 100,
    maxStamina: 100,
    deadEye: 100,
    maxDeadEye: 100,
    deadEyeActive: false,
    hunger: 88,
    thirst: 86,
    fatigue: 12,
    temperature: 98.6,
    dirtiness: 18,
    honor: 10,
    money: 85,
    bounty: 0,
    wantedLevel: 0,
    wantedTimer: 0
  };

  private horseState: HorseState = {
    name: 'Roan',
    breed: 'Mustang',
    stamina: 115,
    maxStamina: 115,
    health: 130,
    maxHealth: 130,
    bonding: 35,
    bondingLevel: 2,
    cleanliness: 82,
    speedMult: 1.05,
    mounted: true,
    scaredTimer: 0
  };

  private weaponsState: WeaponRuntimeState = {
    equipped: 'revolver',
    ammoInMag: { revolver: 6, shotgun: 2, rifle: 7, bow: 1, knife: 1, dynamite: 1 },
    reserveAmmo: { revolver: 48, shotgun: 16, rifle: 35, bow: 14, knife: 1, dynamite: 4 },
    cleanliness: { revolver: 92, shotgun: 90, rifle: 88, bow: 100, knife: 100, dynamite: 100 },
    reloading: false,
    reloadProgress: 0
  };

  private story: StoryState = createInitialStoryState();
  private camp: CampUpgrades = { cookfire: 1, medical: 1, ammunition: 1, stables: 1, supplies: 55 };
  private gang: GangMemberRelation[] = JSON.parse(JSON.stringify(INITIAL_GANG));
  private inventory: InventoryItem[] = JSON.parse(JSON.stringify(INITIAL_INVENTORY));

  private activeDialogue: DialogueScript | null = null;
  private dialogueIndex = 0;
  private currentPrompt: InteractPrompt | null = null;
  private notification: string | null = null;
  private notificationTimer = 0;
  private cinematicBanner: { title: string; subtitle: string } | null = null;
  private bannerTimer = 0;
  private hitMarkerTimer = 0;
  private damageFlash = 0;

  private stats = {
    enemiesDefeated: 0,
    animalsHunted: 0,
    fishCaught: 0,
    crimesCommitted: 0,
    distanceRidden: 0
  };

  constructor(container: HTMLElement, onHudUpdate: (snap: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.initScene();
    this.bindEvents();
    this.emitHud();
    this.startLoop();
  }

  private initScene(): void {
    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance'
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(this.container.clientWidth || window.innerWidth, this.container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x18202c, 0.0036);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(62, w / h, 0.25, 950);

    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.world = buildFrontierWorld(this.scene, this.textures, this.isSoftwareGl);

    // Elias Carter protagonist rig
    this.eliasRig = createHumanoidRig(
      {
        coatColor: 0x3b2a1e,
        shirtColor: 0xcfc4b0,
        pantsColor: 0x26292e,
        skinColor: 0xd4a481,
        hatColor: 0x241911,
        hasHat: true
      },
      this.textures
    );
    this.scene.add(this.eliasRig.root);

    // Horse companion rig
    this.horseRig = createHorseRig(this.horseState.breed, this.textures);
    this.scene.add(this.horseRig.root);

    // Muzzle flash light
    this.muzzleLight = new THREE.PointLight(0xffb44c, 0, 14, 2);
    this.scene.add(this.muzzleLight);

    // Moving Steam Train
    this.train = createSteamTrain(this.textures);
    this.train.cars.forEach((c) => this.scene.add(c));

    // Spawn Gang, Civilians, Lawmen, Bandits & Wildlife
    this.spawnWorldActors();

    // Place Elias & Horse near the Chapter 1 Train Ambush overlook
    this.resetPositionForChapter(1);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private spawnWorldActors(): void {
    // 1. Gang Members at Redwood Camp
    const [cx, cz] = CAMP_POS;
    const gangConfigs: Array<{ id: string; name: string; dx: number; dz: number; coat: number; hat: number; female?: boolean }> = [
      { id: 'silas', name: 'Silas Blackwood', dx: -4, dz: -3, coat: 0x221d1a, hat: 0x1a1512 },
      { id: 'clara', name: 'Clara Hayes', dx: 4.5, dz: -2.5, coat: 0x6f3229, hat: 0x452d20, female: true },
      { id: 'thomas', name: 'Thomas Reed', dx: -5.5, dz: 4, coat: 0x5c4a38, hat: 0x33261b },
      { id: 'benjamin', name: 'Benjamin Cole', dx: 5.5, dz: 3.5, coat: 0x3b4954, hat: 0x25282c },
      { id: 'samuel', name: 'Samuel Brooks', dx: 0.5, dz: -6, coat: 0x7a5b3b, hat: 0x523922 },
      { id: 'margaret', name: 'Margaret Hayes', dx: 1.5, dz: 6.5, coat: 0x38283e, hat: 0x211824, female: true }
    ];

    for (const g of gangConfigs) {
      const rig = createHumanoidRig(
        {
          coatColor: g.coat,
          shirtColor: 0xd8cdb8,
          pantsColor: 0x2b2926,
          skinColor: 0xd4a684,
          hatColor: g.hat,
          hasHat: !g.female,
          isFemale: g.female
        },
        this.textures
      );
      const px = cx + g.dx;
      const pz = cz + g.dz;
      const py = groundHeightAt(px, pz);
      rig.root.position.set(px, py, pz);
      this.scene.add(rig.root);
      this.npcs.push({
        id: `gang_${g.id}`,
        name: g.name,
        role: 'gang',
        gangId: g.id,
        rig,
        pos: new THREE.Vector3(px, py, pz),
        homePos: new THREE.Vector3(px, py, pz),
        yaw: Math.atan2(cx - px, cz - pz),
        hp: 200,
        maxHp: 200,
        alive: true,
        hostile: false,
        fireCooldown: 0,
        patrolPhase: Math.random() * 6
      });
    }

    // 2. Train Guards on Passenger & Vault Cars (Chapter 1)
    const guardOffsets: Array<[number, number]> = [
      [2, 0.2],
      [2, -2.5],
      [3, 1.8],
      [3, -1.6]
    ];
    guardOffsets.forEach(([carIdx, zOff], idx) => {
      const rig = createHumanoidRig(
        {
          coatColor: 0x263547,
          shirtColor: 0xc2c8ce,
          pantsColor: 0x1c2128,
          skinColor: 0xd2a483,
          hatColor: 0x181c20,
          hasBadge: true
        },
        this.textures
      );
      this.scene.add(rig.root);
      this.npcs.push({
        id: `train_guard_${idx}`,
        name: "Hargrove's Rail Guard",
        role: 'train_guard',
        rig,
        pos: new THREE.Vector3(),
        homePos: new THREE.Vector3(),
        yaw: 0,
        hp: 65,
        maxHp: 65,
        alive: true,
        hostile: true,
        fireCooldown: 1 + idx * 0.4,
        patrolPhase: idx,
        onTrainCar: carIdx,
        localOffset: new THREE.Vector3(idx % 2 === 0 ? -0.5 : 0.5, 3.92, zOff)
      });
    });

    // 3. Civilians & Lawmen in Blackwater Ridge & Dusthaven
    const spawnTownNpc = (
      id: string,
      name: string,
      role: NpcEntity['role'],
      cx0: number,
      cz0: number,
      coat: number,
      hasBadge = false
    ) => {
      const rig = createHumanoidRig(
        {
          coatColor: coat,
          shirtColor: 0xd8d0c0,
          pantsColor: 0x332d27,
          skinColor: 0xd3a584,
          hatColor: 0x2c2119,
          hasBadge
        },
        this.textures
      );
      const y = groundHeightAt(cx0, cz0);
      rig.root.position.set(cx0, y, cz0);
      this.scene.add(rig.root);
      this.npcs.push({
        id,
        name,
        role,
        rig,
        pos: new THREE.Vector3(cx0, y, cz0),
        homePos: new THREE.Vector3(cx0, y, cz0),
        yaw: Math.random() * Math.PI * 2,
        hp: role === 'law' ? 90 : 60,
        maxHp: role === 'law' ? 90 : 60,
        alive: true,
        hostile: false,
        fireCooldown: 0.8,
        patrolPhase: Math.random() * 10
      });
    };

    const [bwX, bwZ] = BLACKWATER_POS;
    for (let i = 0; i < 6; i++) {
      spawnTownNpc(`bw_civ_${i}`, 'Blackwater Citizen', 'civilian', bwX + (i - 2.5) * 9, bwZ + (i % 2 === 0 ? 4 : -5), 0x5c4c3f);
    }
    for (let i = 0; i < 4; i++) {
      spawnTownNpc(`bw_law_${i}`, 'Blackwater Officer', 'law', bwX - 10 + i * 7, bwZ + 8, 0x24334a, true);
    }

    const [dhX, dhZ] = DUSTHAVEN_POS;
    for (let i = 0; i < 4; i++) {
      spawnTownNpc(`dh_civ_${i}`, 'Dusthaven Settler', 'civilian', dhX + (i - 1.5) * 8, dhZ + (i % 2 === 0 ? 3 : -4), 0x856649);
    }
    for (let i = 0; i < 2; i++) {
      spawnTownNpc(`dh_law_${i}`, 'Dusthaven Deputy', 'law', dhX + 6 + i * 6, dhZ + 6, 0x2c3b4c, true);
    }

    // 4. Stranger Mission Givers
    spawnTownNpc('stranger_rancher', 'Arthur Vance', 'stranger', GOLDEN_RANCH_POS[0] - 4, GOLDEN_RANCH_POS[1] + 2, 0x735235);
    this.npcs[this.npcs.length - 1].strangerId = 'stranger_rancher';
    spawnTownNpc('stranger_prospector', 'Old Prospector', 'stranger', SILVER_PEAK_POS[0] - 6, SILVER_PEAK_POS[1] + 10, 0x5c5347);
    this.npcs[this.npcs.length - 1].strangerId = 'stranger_prospector';

    // 5. Outlaw Bandits at Borderlands Fort & Hargrove Army Patrols
    const [bdX, bdZ] = BORDERLANDS_FORT_POS;
    for (let i = 0; i < 6; i++) {
      const rig = createHumanoidRig(
        {
          coatColor: 0x542c1f,
          shirtColor: 0x998772,
          pantsColor: 0x2b241e,
          skinColor: 0xc99672,
          hatColor: 0x291a12,
          hasBandana: true,
          bandanaColor: 0x992018
        },
        this.textures
      );
      const px = bdX + (i - 2.5) * 7;
      const pz = bdZ + (i % 2 === 0 ? 5 : -3);
      const py = groundHeightAt(px, pz);
      rig.root.position.set(px, py, pz);
      this.scene.add(rig.root);
      this.npcs.push({
        id: `bandit_${i}`,
        name: 'Red Canyon Outlaw',
        role: 'bandit',
        rig,
        pos: new THREE.Vector3(px, py, pz),
        homePos: new THREE.Vector3(px, py, pz),
        yaw: 0,
        hp: 85,
        maxHp: 85,
        alive: true,
        hostile: true,
        fireCooldown: 1 + i * 0.25,
        patrolPhase: i
      });
    }

    // 6. Wildlife across biomes (Deer, Wolves, Bears, Eagles)
    const wildlifeSpawns: Array<{ species: AnimalEntity['species']; x: number; z: number; hostile: boolean }> = [
      { species: 'deer', x: -110, z: -100, hostile: false },
      { species: 'deer', x: -95, z: -155, hostile: false },
      { species: 'deer', x: 35, z: 75, hostile: false },
      { species: 'deer', x: -20, z: 25, hostile: false },
      { species: 'deer', x: -165, z: -185, hostile: false },
      { species: 'wolf', x: -75, z: -205, hostile: true },
      { species: 'wolf', x: 175, z: 165, hostile: true },
      { species: 'wolf', x: -220, z: 45, hostile: true },
      { species: 'bear', x: 10, z: -235, hostile: true },
      { species: 'bear', x: -195, z: -120, hostile: true },
      { species: 'eagle', x: -120, z: -140, hostile: false },
      { species: 'eagle', x: 20, z: -260, hostile: false },
      { species: 'eagle', x: -240, z: -20, hostile: false }
    ];

    wildlifeSpawns.forEach((w, idx) => {
      const rig = createWildlifeRig(w.species, this.textures);
      const y = w.species === 'eagle' ? groundHeightAt(w.x, w.z) + 34 : groundHeightAt(w.x, w.z);
      rig.root.position.set(w.x, y, w.z);
      this.scene.add(rig.root);
      this.animals.push({
        id: `animal_${idx}`,
        species: w.species,
        rig,
        pos: new THREE.Vector3(w.x, y, w.z),
        homePos: new THREE.Vector3(w.x, y, w.z),
        yaw: Math.random() * Math.PI * 2,
        hp: w.species === 'bear' ? 145 : w.species === 'wolf' ? 65 : 50,
        alive: true,
        skinned: false,
        hostile: w.hostile,
        attackCooldown: 0,
        phase: idx * 1.4
      });
    });
  }

  private resetPositionForChapter(chapter: ChapterId): void {
    if (chapter === 1) {
      const p = getRailwayPose(0.95);
      this.playerPos.set(p.x - 10, groundHeightAt(p.x - 10, p.z + 8), p.z + 8);
      this.horsePos.copy(this.playerPos);
      this.horseState.mounted = true;
      this.playerYaw = p.yaw;
      this.camYaw = p.yaw;
      this.trainProgress = 0.94;
      this.timeOfDay = 22.0;
    } else if (chapter === 2) {
      this.playerPos.set(CAMP_POS[0], groundHeightAt(CAMP_POS[0], CAMP_POS[1] + 6), CAMP_POS[1] + 6);
      this.horsePos.set(CAMP_POS[0] + 6, groundHeightAt(CAMP_POS[0] + 6, CAMP_POS[1] + 6), CAMP_POS[1] + 6);
      this.horseState.mounted = false;
      this.timeOfDay = 8.5;
    }
  }

  // --- Public Control Methods called by React UI ---

  public startNewGame(): void {
    this.audio.unlock();
    this.audio.playUiClick();
    this.story = createInitialStoryState();
    this.playerState = {
      health: 100,
      maxHealth: 100,
      stamina: 100,
      maxStamina: 100,
      deadEye: 100,
      maxDeadEye: 100,
      deadEyeActive: false,
      hunger: 90,
      thirst: 90,
      fatigue: 10,
      temperature: 98.6,
      dirtiness: 15,
      honor: 10,
      money: 85,
      bounty: 0,
      wantedLevel: 0,
      wantedTimer: 0
    };
    this.weaponsState.ammoInMag = { revolver: 6, shotgun: 2, rifle: 7, bow: 1, knife: 1, dynamite: 1 };
    this.weaponsState.reserveAmmo = { revolver: 48, shotgun: 16, rifle: 35, bow: 14, knife: 1, dynamite: 4 };
    this.inventory = JSON.parse(JSON.stringify(INITIAL_INVENTORY));
    this.gang = JSON.parse(JSON.stringify(INITIAL_GANG));
    this.trainVaultLooted = false;
    this.npcs.forEach((n) => {
      n.alive = true;
      n.hp = n.maxHp;
      n.rig.root.visible = true;
      n.rig.root.rotation.set(0, n.yaw, 0);
    });
    this.resetPositionForChapter(1);
    this.screen = 'playing';
    this.showBanner(getChapterIntroBanner(1));
    this.notify('Ride beside the train (E to dismount / Space to jump aboard) and raid the rear Vault Car!');
    this.emitHud();
  }

  public resumeGame(): void {
    this.audio.unlock();
    this.audio.playUiClick();
    this.screen = 'playing';
    this.emitHud();
  }

  public openScreen(screen: HudSnapshot['screen']): void {
    this.audio.playUiClick();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
    this.screen = screen;
    this.emitHud();
  }

  public selectWeapon(w: WeaponId): void {
    this.weaponsState.equipped = w;
    this.weaponsState.reloading = false;
    this.audio.playUiClick();
    this.emitHud();
  }

  public updateSettings(next: Partial<GameSettings>): void {
    this.settings = { ...this.settings, ...next };
    this.audio.setVolumes(
      this.settings.masterVolume,
      this.settings.musicVolume,
      this.settings.sfxVolume,
      this.settings.muted
    );
    if (next.graphics) {
      this.applyGraphicsPreset(next.graphics);
    }
    this.emitHud();
  }

  private applyGraphicsPreset(preset: GraphicsPreset): void {
    if (this.isSoftwareGl) return;
    const prMap: Record<GraphicsPreset, number> = {
      low: 0.75,
      medium: 1.0,
      high: Math.min(window.devicePixelRatio, 1.5),
      ultra: Math.min(window.devicePixelRatio, 2.0),
      cinematic: Math.min(window.devicePixelRatio, 2.0)
    };
    this.renderer.setPixelRatio(prMap[preset]);
    this.world.setQuality(preset);
  }

  public setWeather(w: WeatherType): void {
    this.weather = w;
    this.notify(`Weather shifted to ${w}`);
    this.emitHud();
  }

  public setTimeOfDay(hour: number): void {
    this.timeOfDay = ((hour % 24) + 24) % 24;
    this.emitHud();
  }

  public fastTravelTo(x: number, z: number, label: string): void {
    const y = groundHeightAt(x, z);
    this.playerPos.set(x, y, z);
    this.horsePos.set(x + 3, groundHeightAt(x + 3, z), z);
    this.timeOfDay = (this.timeOfDay + 2.5) % 24;
    this.screen = 'playing';
    this.notify(`Traveled to ${label}`);
    this.emitHud();
  }

  public useInventoryItem(itemId: string): void {
    const item = this.inventory.find((i) => i.id === itemId && i.count > 0);
    if (!item) return;
    item.count -= 1;
    this.audio.playUiClick();

    if (itemId === 'salted_beef') {
      this.playerState.hunger = Math.min(100, this.playerState.hunger + 35);
      this.playerState.health = Math.min(this.playerState.maxHealth, this.playerState.health + 20);
    } else if (itemId === 'trail_biscuits') {
      this.playerState.hunger = Math.min(100, this.playerState.hunger + 25);
      this.playerState.stamina = Math.min(this.playerState.maxStamina, this.playerState.stamina + 25);
    } else if (itemId === 'canteen_water') {
      this.playerState.thirst = Math.min(100, this.playerState.thirst + 45);
      this.playerState.stamina = Math.min(this.playerState.maxStamina, this.playerState.stamina + 25);
    } else if (itemId === 'kentucky_bourbon') {
      this.playerState.deadEye = Math.min(this.playerState.maxDeadEye, this.playerState.deadEye + 45);
      this.playerState.thirst = Math.max(0, this.playerState.thirst - 5);
    } else if (itemId === 'tonic') {
      this.playerState.health = Math.min(this.playerState.maxHealth, this.playerState.health + 65);
    } else if (itemId === 'gun_oil') {
      this.weaponsState.cleanliness[this.weaponsState.equipped] = 100;
    } else if (itemId === 'oatcake') {
      this.horseState.stamina = this.horseState.maxStamina;
      this.horseState.health = this.horseState.maxHealth;
      this.gainHorseBonding(8);
    }
    this.notify(`Used ${item.name}`);
    this.emitHud();
  }

  public brushHorse(): void {
    this.horseState.cleanliness = 100;
    this.gainHorseBonding(6);
    this.audio.playHorseWhinny();
    this.notify(`Brushed ${this.horseState.name} (+Bonding)`);
    this.emitHud();
  }

  public changeHorseBreed(breed: HorseBreed): void {
    const spec = HORSE_BREEDS[breed];
    this.horseState.breed = breed;
    this.horseState.speedMult = spec.speedMult;
    this.horseState.maxStamina = spec.maxStamina;
    this.horseState.stamina = spec.maxStamina;
    this.horseState.maxHealth = spec.maxHealth;
    this.horseState.health = spec.maxHealth;
    this.horseRig.coatMat.color.setHex(spec.coatHex);
    this.horseRig.maneMat.color.setHex(spec.maneHex);
    this.audio.playHorseWhinny();
    this.notify(`Saddled ${breed} steed`);
    this.emitHud();
  }

  public upgradeCamp(part: keyof Omit<CampUpgrades, 'supplies'>): void {
    const cost = this.camp[part] * 45;
    if (this.camp[part] >= 3 || this.playerState.money < cost) return;
    this.playerState.money -= cost;
    this.camp[part] += 1;
    this.camp.supplies = Math.min(100, this.camp.supplies + 18);
    if (part === 'medical') this.playerState.maxHealth += 15;
    if (part === 'ammunition') {
      this.weaponsState.reserveAmmo.revolver += 24;
      this.weaponsState.reserveAmmo.rifle += 20;
    }
    if (part === 'stables') {
      this.horseState.maxStamina += 15;
    }
    this.audio.playUiClick();
    this.notify(`Upgraded camp ${part} to Tier ${this.camp[part]}`);

    if (this.story.chapter === 2 && this.story.progress < this.story.goal) {
      this.advanceChapter2Progress();
    }
    this.emitHud();
  }

  public donateToCamp(): void {
    if (this.playerState.money < 20) return;
    this.playerState.money -= 20;
    this.camp.supplies = Math.min(100, this.camp.supplies + 25);
    this.playerState.honor = Math.min(100, this.playerState.honor + 5);
    this.gang.forEach((g) => (g.trust = Math.min(100, g.trust + 4)));
    this.notify('Donated $20 in supplies to the gang camp (+Honor)');
    if (this.story.chapter === 2) {
      this.advanceChapter2Progress();
    }
    this.emitHud();
  }

  public restAtCamp(): void {
    this.playerState.health = this.playerState.maxHealth;
    this.playerState.stamina = this.playerState.maxStamina;
    this.playerState.fatigue = 0;
    this.playerState.dirtiness = 0;
    this.timeOfDay = (this.timeOfDay + 8) % 24;
    this.notify('Rested by the campfire until morning.');
    this.screen = 'playing';
    this.emitHud();
  }

  public buyShopItem(itemId: string, price: number): void {
    if (this.playerState.money < price) return;
    this.playerState.money -= price;
    this.audio.playUiClick();
    if (itemId === 'ammo_pack') {
      this.weaponsState.reserveAmmo.revolver += 24;
      this.weaponsState.reserveAmmo.shotgun += 8;
      this.weaponsState.reserveAmmo.rifle += 20;
      this.weaponsState.reserveAmmo.dynamite += 2;
      this.notify('Purchased Frontier Ammunition Pack');
    } else {
      const existing = this.inventory.find((i) => i.id === itemId);
      if (existing) existing.count += 1;
      else {
        this.inventory.push({
          id: itemId,
          name: itemId === 'tonic' ? "Clara's Herbal Tonic" : 'Salted Venison',
          category: itemId === 'tonic' ? 'medicine' : 'food',
          count: 1,
          description: 'Frontier store supply.',
          value: price
        });
      }
      this.notify('Purchased supply');
    }
    this.emitHud();
  }

  public resolveBlackjackResult(deltaMoney: number): void {
    this.playerState.money = Math.max(0, this.playerState.money + deltaMoney);
    if (deltaMoney > 0) this.notify(`Won $${deltaMoney} at the saloon table!`);
    else if (deltaMoney < 0) this.notify(`Lost $${Math.abs(deltaMoney)} at the table.`);
    this.emitHud();
  }

  public resolveFishingCatch(caught: boolean): void {
    if (caught) {
      this.stats.fishCaught += 1;
      const ven = this.inventory.find((i) => i.id === 'salted_beef');
      if (ven) ven.count += 1;
      this.playerState.money += 12;
      this.notify('Caught a silver river trout! (+$12 & rations)');
      if (this.story.chapter === 2) {
        this.advanceChapter2Progress();
      }
    } else {
      this.notify('The line snapped—fish slipped downstream.');
    }
    this.screen = 'playing';
    this.emitHud();
  }

  public advanceDialogue(choice?: DialogueChoice): void {
    if (!this.activeDialogue) return;
    this.audio.playUiClick();

    if (choice) {
      if (choice.honorDelta) {
        this.playerState.honor = Math.max(-100, Math.min(100, this.playerState.honor + choice.honorDelta));
      }
      if (choice.trustDelta) {
        for (const [gid, d] of Object.entries(choice.trustDelta)) {
          const member = this.gang.find((g) => g.id === gid);
          if (member) member.trust = Math.max(0, Math.min(100, member.trust + d));
        }
      }
      if (choice.action) {
        this.handleStoryAction(choice.action);
      }
    }

    if (this.dialogueIndex + 1 < this.activeDialogue.lines.length) {
      this.dialogueIndex += 1;
    } else {
      const doneAction = this.activeDialogue.onCompleteAction;
      this.activeDialogue = null;
      this.dialogueIndex = 0;
      if (doneAction) this.handleStoryAction(doneAction);
    }
    this.emitHud();
  }

  private handleStoryAction(action: string): void {
    if (action === 'advance_to_ch3_prep') {
      if (this.story.chapter === 2 && this.story.progress >= this.story.goal) {
        this.enterChapter(3);
      } else {
        this.notify('Gather supplies, hunt, or upgrade camp (1 more activity), then ride to Blackwater Ridge.');
      }
    } else if (action === 'ch4_side_innocents') {
      this.story.sidedWithInnocents = true;
      this.story.objective = 'Ride to Golden Plains Ranch and defeat Hargrove’s raiders before they harm the settlers.';
      this.story.targetPos = GOLDEN_RANCH_POS;
      this.spawnQuestEnemiesAt(GOLDEN_RANCH_POS[0], GOLDEN_RANCH_POS[1], 5, 'hargrove_army');
      this.story.progress = 0;
      this.story.goal = 5;
      this.notify('Chapter 4: Ride to Golden Plains Ranch to protect the settlers!');
    } else if (action === 'ch4_side_silas') {
      this.story.sidedWithInnocents = false;
      this.story.objective = 'Join Silas’s ruthless ambush on Hargrove’s convoy near Blackwater Bridge.';
      this.story.targetPos = [125, 10];
      this.spawnQuestEnemiesAt(125, 10, 5, 'hargrove_army');
      this.story.progress = 0;
      this.story.goal = 5;
      this.notify('Chapter 4: Ride to Blackwater Bridge and crush the convoy!');
    } else if (action === 'side_ranch_aid') {
      this.spawnQuestEnemiesAt(GOLDEN_RANCH_POS[0] + 24, GOLDEN_RANCH_POS[1] + 15, 3, 'bandit');
      this.notify('Eliminate the cattle rustlers east of Vance Ranch!');
    } else if (action === 'side_ranch_paid') {
      this.playerState.money += 45;
      this.spawnQuestEnemiesAt(GOLDEN_RANCH_POS[0] + 24, GOLDEN_RANCH_POS[1] + 15, 3, 'bandit');
      this.notify('Took $45 advance. Clear the rustlers east of Vance Ranch!');
    }
  }

  private spawnQuestEnemiesAt(cx: number, cz: number, count: number, role: NpcEntity['role']): void {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const px = cx + Math.cos(angle) * 14;
      const pz = cz + Math.sin(angle) * 14;
      const py = groundHeightAt(px, pz);
      const rig = createHumanoidRig(
        {
          coatColor: role === 'hargrove_army' ? 0x1e2530 : 0x542c1f,
          shirtColor: 0xbcb6aa,
          pantsColor: 0x1e1e1e,
          skinColor: 0xc99672,
          hatColor: 0x191716,
          hasBandana: true,
          bandanaColor: role === 'hargrove_army' ? 0x264b73 : 0x992018
        },
        this.textures
      );
      rig.root.position.set(px, py, pz);
      this.scene.add(rig.root);
      this.npcs.push({
        id: `quest_${role}_${Date.now()}_${i}`,
        name: role === 'hargrove_army' ? "Hargrove's Enforcer" : 'Frontier Raider',
        role,
        rig,
        pos: new THREE.Vector3(px, py, pz),
        homePos: new THREE.Vector3(px, py, pz),
        yaw: 0,
        hp: 90,
        maxHp: 90,
        alive: true,
        hostile: true,
        fireCooldown: 1.0 + i * 0.3,
        patrolPhase: i
      });
    }
  }

  private enterChapter(ch: ChapterId): void {
    this.story.chapter = ch;
    this.story.progress = 0;
    this.showBanner(getChapterIntroBanner(ch));

    if (ch === 2) {
      this.story.title = 'Chapter 2: The Hidden Camp';
      this.story.objective = 'Establish Redwood Valley Camp: Hunt, fish, upgrade camp, or speak with Silas Blackwood.';
      this.story.targetPos = CAMP_POS;
      this.story.goal = 2;
    } else if (ch === 3) {
      this.story.title = 'Chapter 3: The City of Gold';
      this.story.objective = 'Ride to Blackwater Ridge and confront Hargrove’s corrupt enforcers near Blackwater Bank.';
      this.story.targetPos = BLACKWATER_POS;
      this.story.goal = 4;
      this.spawnQuestEnemiesAt(BLACKWATER_POS[0], BLACKWATER_POS[1] - 4, 4, 'hargrove_army');
    } else if (ch === 4) {
      this.story.title = 'Chapter 4: The Price of Freedom';
      this.story.objective = 'Return to Redwood Camp and speak with Silas Blackwood about the Golden Plains raid.';
      this.story.targetPos = CAMP_POS;
      this.story.goal = 5;
    } else if (ch === 5) {
      this.story.title = 'Chapter 5: The Final Frontier';
      this.story.objective = 'Ride to The Borderlands Canyon Fort and defeat Hargrove’s private army.';
      this.story.targetPos = BORDERLANDS_FORT_POS;
      this.story.goal = 6;
      this.spawnQuestEnemiesAt(BORDERLANDS_FORT_POS[0], BORDERLANDS_FORT_POS[1], 6, 'hargrove_army');
    } else if (ch === 6) {
      const res = resolveEnding(this.story, this.playerState.honor);
      this.story.title = res.title;
      this.story.objective = res.epilogue;
      this.story.ending = res.ending;
      this.audio.setMood('emotional');
      this.screen = 'ending';
    }
    this.emitHud();
  }

  private advanceChapter2Progress(): void {
    if (this.story.chapter !== 2) return;
    this.story.progress += 1;
    if (this.story.progress >= this.story.goal) {
      this.enterChapter(3);
    }
  }

  // --- Save / Load via LocalStorage ---

  public listSaveSlots(): SaveSlotMeta[] {
    const out: SaveSlotMeta[] = [];
    for (let slot = 1; slot <= 3; slot++) {
      try {
        const raw = localStorage.getItem(`${SAVE_KEY_PREFIX}${slot}`);
        if (raw) {
          const parsed = JSON.parse(raw);
          out.push(parsed.meta);
        }
      } catch {
        // ignore storage errors
      }
    }
    return out;
  }

  public saveToSlot(slot: number): void {
    const reg = getRegionAt(this.playerPos.x, this.playerPos.z);
    const meta: SaveSlotMeta = {
      slot,
      savedAt: new Date().toLocaleString(),
      chapter: this.story.chapter,
      regionName: reg.name,
      money: this.playerState.money,
      honor: this.playerState.honor
    };
    const payload = {
      meta,
      playerPos: [this.playerPos.x, this.playerPos.y, this.playerPos.z],
      horsePos: [this.horsePos.x, this.horsePos.y, this.horsePos.z],
      timeOfDay: this.timeOfDay,
      weather: this.weather,
      playerState: this.playerState,
      horseState: this.horseState,
      weaponsState: this.weaponsState,
      story: this.story,
      camp: this.camp,
      gang: this.gang,
      inventory: this.inventory,
      stats: this.stats
    };
    try {
      localStorage.setItem(`${SAVE_KEY_PREFIX}${slot}`, JSON.stringify(payload));
      this.notify(`Saved progress to Slot ${slot}`);
    } catch {
      this.notify('Unable to write local save slot');
    }
    this.emitHud();
  }

  public loadFromSlot(slot: number): boolean {
    try {
      const raw = localStorage.getItem(`${SAVE_KEY_PREFIX}${slot}`);
      if (!raw) return false;
      const data = JSON.parse(raw);
      this.playerPos.set(data.playerPos[0], data.playerPos[1], data.playerPos[2]);
      this.horsePos.set(data.horsePos[0], data.horsePos[1], data.horsePos[2]);
      this.timeOfDay = data.timeOfDay;
      this.weather = data.weather;
      this.playerState = data.playerState;
      this.horseState = data.horseState;
      this.weaponsState = data.weaponsState;
      this.story = data.story;
      this.camp = data.camp;
      this.gang = data.gang;
      this.inventory = data.inventory;
      this.stats = data.stats;
      this.changeHorseBreed(this.horseState.breed);
      this.screen = 'playing';
      this.notify(`Loaded Slot ${slot} — ${this.story.title}`);
      this.emitHud();
      return true;
    } catch {
      return false;
    }
  }

  // --- Event Binding & Input ---

  private bindEvents(): void {
    const onResize = () => {
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      this.keys[e.code] = true;

      if (e.code === 'Escape') {
        if (this.activeDialogue) {
          this.activeDialogue = null;
          this.emitHud();
          return;
        }
        if (this.screen === 'playing') this.openScreen('paused');
        else if (['paused', 'map', 'camp', 'shop', 'blackjack', 'fishing'].includes(this.screen)) {
          this.resumeGame();
        }
        return;
      }

      if (this.screen === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        this.startNewGame();
        return;
      }

      if (this.screen !== 'playing') return;

      if (this.activeDialogue) {
        if (e.code === 'Space' || e.code === 'KeyE') {
          this.advanceDialogue();
        }
        return;
      }

      if (e.code === 'KeyE') this.handleInteract();
      if (e.code === 'KeyF') this.toggleMountHorse();
      if (e.code === 'KeyH') this.whistleForHorse();
      if (e.code === 'KeyQ') this.toggleDeadEye();
      if (e.code === 'KeyR') this.startReload();
      if (e.code === 'KeyC') this.isCrouching = !this.isCrouching;
      if (e.code === 'KeyV') {
        this.settings.firstPerson = !this.settings.firstPerson;
        this.notify(this.settings.firstPerson ? 'First-Person Perspective' : 'Third-Person Perspective');
      }
      if (e.code === 'KeyM') this.openScreen('map');
      if (e.code === 'Tab' || e.code === 'KeyI') {
        e.preventDefault();
        this.openScreen('camp');
      }

      const numIdx = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6'].indexOf(e.code);
      if (numIdx !== -1) {
        this.selectWeapon(WEAPON_ORDER[numIdx]);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      this.keys[e.code] = false;
    };

    const onBlur = () => {
      this.keys = {};
      this.mouseDownLeft = false;
      this.mouseDownRight = false;
    };

    const onMouseDown = (e: MouseEvent) => {
      if (this.screen !== 'playing' || this.activeDialogue) return;
      this.audio.unlock();
      if (e.button === 0) {
        this.mouseDownLeft = true;
        if (!this.isPointerLocked && document.pointerLockElement !== this.renderer.domElement) {
          this.renderer.domElement.requestPointerLock?.();
        }
        this.tryAttack();
      } else if (e.button === 2) {
        this.mouseDownRight = true;
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 0) this.mouseDownLeft = false;
      if (e.button === 2) this.mouseDownRight = false;
    };

    const onMouseMove = (e: MouseEvent) => {
      if (this.screen !== 'playing' || this.activeDialogue) return;
      if (this.isPointerLocked || this.mouseDownRight) {
        this.camYaw -= e.movementX * this.settings.mouseSensitivity;
        this.camPitch = THREE.MathUtils.clamp(
          this.camPitch + e.movementY * this.settings.mouseSensitivity,
          -0.48,
          0.95
        );
      }
    };

    const onPointerLockChange = () => {
      this.isPointerLocked = document.pointerLockElement === this.renderer.domElement;
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    this.renderer.domElement.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('mousemove', onMouseMove);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    this.renderer.domElement.addEventListener('contextmenu', onContextMenu);

    this.cleanupEvents = () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      this.renderer.domElement.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      this.renderer.domElement.removeEventListener('contextmenu', onContextMenu);
    };
  }

  private cleanupEvents: () => void = () => {};

  // --- Gameplay Actions ---

  private toggleMountHorse(): void {
    if (this.horseState.mounted) {
      this.horseState.mounted = false;
      this.horseSpeed = 0;
      this.playerPos.set(
        this.horsePos.x + Math.cos(this.horseYaw) * 1.4,
        groundHeightAt(this.horsePos.x + 1.4, this.horsePos.z),
        this.horsePos.z - Math.sin(this.horseYaw) * 1.4
      );
      this.notify(`Dismounted ${this.horseState.name}`);
    } else if (this.playerPos.distanceTo(this.horsePos) < 4.5) {
      this.horseState.mounted = true;
      this.isCrouching = false;
      this.gainHorseBonding(1);
      this.notify(`Mounted ${this.horseState.name}`);
    }
    this.emitHud();
  }

  private whistleForHorse(): void {
    this.audio.playHorseWhinny();
    if (this.horseState.mounted) return;
    if (this.playerPos.distanceTo(this.horsePos) > 65) {
      // Teleport nearby out of sight if too far across map
      const rx = this.playerPos.x - Math.sin(this.camYaw) * 18;
      const rz = this.playerPos.z - Math.cos(this.camYaw) * 18;
      this.horsePos.set(rx, groundHeightAt(rx, rz), rz);
    }
    this.notify(`Whistled for ${this.horseState.name}`);
  }

  private toggleDeadEye(): void {
    if (this.playerState.deadEyeActive) {
      this.playerState.deadEyeActive = false;
      this.audio.playDeadEyeCue(false);
    } else if (this.playerState.deadEye > 12) {
      this.playerState.deadEyeActive = true;
      this.audio.playDeadEyeCue(true);
    }
    this.emitHud();
  }

  private startReload(): void {
    const wId = this.weaponsState.equipped;
    const def = WEAPONS[wId];
    if (def.isMelee || this.weaponsState.reloading) return;
    if (this.weaponsState.ammoInMag[wId] >= def.magSize || this.weaponsState.reserveAmmo[wId] <= 0) return;
    this.weaponsState.reloading = true;
    this.weaponsState.reloadProgress = 0;
    this.audio.playReload();
  }

  private tryAttack(): void {
    if (this.fireCooldown > 0 || this.weaponsState.reloading) return;
    const wId = this.weaponsState.equipped;
    const def = WEAPONS[wId];

    if (!def.isMelee && this.weaponsState.ammoInMag[wId] <= 0) {
      this.startReload();
      return;
    }

    if (!def.isMelee) {
      this.weaponsState.ammoInMag[wId] -= 1;
      this.weaponsState.cleanliness[wId] = Math.max(20, this.weaponsState.cleanliness[wId] - 0.6);
      if (this.weaponsState.ammoInMag[wId] === 0 && this.weaponsState.reserveAmmo[wId] > 0) {
        this.startReload();
      }
    }

    this.fireCooldown = 1 / def.fireRate;
    const reg = getRegionAt(this.playerPos.x, this.playerPos.z);
    const inTown = reg.id === 'blackwater_ridge' || reg.id === 'dusthaven';
    this.audio.playGunshot(wId, 0, inTown);

    // Recoil & Muzzle Flash
    this.camPitch = Math.max(-0.48, this.camPitch - def.recoil);
    this.cameraShake = Math.min(0.45, this.cameraShake + def.recoil * 2.2);
    if (!def.isMelee && wId !== 'bow') {
      this.muzzleLight.position.copy(this.playerPos).add(new THREE.Vector3(0, 1.6, 0));
      this.muzzleLight.intensity = 10;
      this.muzzleTimer = 0.06;
    }

    // Scare nearby deer & horses
    this.alertNearbyOnGunshot(def.noiseRadius);

    // Raycast from screen center
    _raycaster.setFromCamera(_ndcCenter, this.camera);
    const baseDir = _raycaster.ray.direction.clone();
    const origin = _raycaster.ray.origin.clone();

    if (def.isExplosive) {
      const impactPos = origin.clone().add(baseDir.multiplyScalar(22));
      impactPos.y = groundHeightAt(impactPos.x, impactPos.z);
      this.triggerExplosion(impactPos);
      return;
    }

    const condMult = 0.65 + (this.weaponsState.cleanliness[wId] / 100) * 0.35;

    for (let p = 0; p < def.pellets; p++) {
      const dir = baseDir.clone();
      dir.x += (Math.random() - 0.5) * def.spread;
      dir.y += (Math.random() - 0.5) * def.spread;
      dir.z += (Math.random() - 0.5) * def.spread;
      dir.normalize();

      let closestDist = def.range;
      let hitNpc: NpcEntity | null = null;
      let hitAnimal: AnimalEntity | null = null;
      let hitPoint = origin.clone().addScaledVector(dir, def.range);

      // Check NPCs
      for (const npc of this.npcs) {
        if (!npc.alive) continue;
        _v1.copy(npc.pos).add(new THREE.Vector3(0, 1.15, 0));
        const toNpc = _v1.clone().sub(origin);
        const proj = toNpc.dot(dir);
        if (proj < 0 || proj > closestDist) continue;
        const perpSq = toNpc.lengthSq() - proj * proj;
        if (perpSq < 0.68 * 0.68) {
          closestDist = proj;
          hitNpc = npc;
          hitAnimal = null;
          hitPoint = origin.clone().addScaledVector(dir, proj);
        }
      }

      // Check Wildlife
      for (const ani of this.animals) {
        if (!ani.alive) continue;
        _v1.copy(ani.pos).add(new THREE.Vector3(0, ani.species === 'eagle' ? 0 : 0.75, 0));
        const toAni = _v1.clone().sub(origin);
        const proj = toAni.dot(dir);
        if (proj < 0 || proj > closestDist) continue;
        const hitRad = ani.species === 'bear' ? 1.15 : 0.72;
        if (toAni.lengthSq() - proj * proj < hitRad * hitRad) {
          closestDist = proj;
          hitAnimal = ani;
          hitNpc = null;
          hitPoint = origin.clone().addScaledVector(dir, proj);
        }
      }

      if (!def.isMelee) {
        const muzzleOrigin = this.playerPos.clone().add(new THREE.Vector3(0, 1.55, 0));
        this.spawnTracer(muzzleOrigin, hitPoint);
      }

      if (hitNpc) {
        this.damageNpc(hitNpc, def.damage * condMult);
        this.spawnBurst(hitPoint, 0xaa261e, 6);
      } else if (hitAnimal) {
        this.damageAnimal(hitAnimal, def.damage * condMult);
        this.spawnBurst(hitPoint, 0x99241c, 5);
      } else {
        this.spawnBurst(hitPoint, 0xc7a97e, 3);
      }
    }
  }

  private triggerExplosion(center: THREE.Vector3): void {
    this.audio.playExplosion();
    this.cameraShake = 0.65;
    this.spawnBurst(center, 0xff7b24, 24);
    this.spawnBurst(center, 0x3b3530, 14);
    for (const npc of this.npcs) {
      if (npc.alive && npc.pos.distanceTo(center) < 11) {
        this.damageNpc(npc, 180);
      }
    }
    for (const ani of this.animals) {
      if (ani.alive && ani.pos.distanceTo(center) < 11) {
        this.damageAnimal(ani, 180);
      }
    }
  }

  private damageNpc(npc: NpcEntity, dmg: number): void {
    if (npc.role === 'gang' || npc.role === 'stranger') {
      this.notify("You won't shoot your own allies.");
      return;
    }
    npc.hp -= dmg;
    this.hitMarkerTimer = 0.16;

    if (npc.role === 'civilian' || npc.role === 'law') {
      npc.hostile = true;
      this.commitCrime(npc.role === 'law' ? 40 : 25);
    } else {
      npc.hostile = true;
    }

    if (npc.hp <= 0 && npc.alive) {
      npc.alive = false;
      npc.rig.root.rotation.x = -Math.PI / 2;
      npc.rig.root.position.y += 0.15;
      this.hitstopTimer = 0.04;
      this.stats.enemiesDefeated += 1;

      if (npc.role === 'train_guard') {
        this.playerState.money += 14;
      } else if (npc.role === 'bandit' || npc.role === 'hargrove_army') {
        this.playerState.money += 18;
        this.playerState.honor = Math.min(100, this.playerState.honor + 2);
      }

      // Check quest progress
      if (this.story.chapter === 3 && npc.role === 'hargrove_army') {
        this.story.progress += 1;
        if (this.story.progress >= this.story.goal) {
          this.enterChapter(4);
        }
      } else if (this.story.chapter === 4 && npc.role === 'hargrove_army') {
        this.story.progress += 1;
        if (this.story.progress >= this.story.goal) {
          this.enterChapter(5);
        }
      } else if (this.story.chapter === 5 && npc.role === 'hargrove_army') {
        this.story.progress += 1;
        if (this.story.progress >= this.story.goal) {
          this.enterChapter(6);
        }
      }
    }
  }

  private damageAnimal(ani: AnimalEntity, dmg: number): void {
    ani.hp -= dmg;
    this.hitMarkerTimer = 0.16;
    if (ani.hp <= 0 && ani.alive) {
      ani.alive = false;
      ani.rig.root.rotation.z = Math.PI / 2;
      if (ani.species === 'eagle') {
        ani.pos.y = groundHeightAt(ani.pos.x, ani.pos.z) + 0.25;
        ani.rig.root.position.copy(ani.pos);
      }
      this.stats.animalsHunted += 1;
      this.notify(`Downed ${ani.species}. Approach and press [E] to skin.`);
    }
  }

  private commitCrime(bountyAdd: number): void {
    this.stats.crimesCommitted += 1;
    this.playerState.bounty += bountyAdd;
    this.playerState.wantedLevel = Math.min(5, Math.max(1, Math.ceil(this.playerState.bounty / 40)));
    this.playerState.wantedTimer = 32;
    this.playerState.honor = Math.max(-100, this.playerState.honor - 8);

    // Alert nearby lawmen
    for (const n of this.npcs) {
      if (n.alive && n.role === 'law' && n.pos.distanceTo(this.playerPos) < 120) {
        n.hostile = true;
      }
    }
  }

  private alertNearbyOnGunshot(radius: number): void {
    for (const ani of this.animals) {
      if (ani.alive && !ani.hostile && ani.species !== 'eagle' && ani.pos.distanceTo(this.playerPos) < radius) {
        ani.phase = 99; // flee trigger
      }
    }
    if (this.horsePos.distanceTo(this.playerPos) < 25 && this.horseState.breed !== 'Shire' && radius > 60) {
      this.horseState.scaredTimer = 1.6;
    }
  }

  private handleInteract(): void {
    const prompt = this.currentPrompt;
    if (!prompt) return;

    if (prompt.kind === 'horse') {
      this.toggleMountHorse();
      return;
    }

    if (prompt.kind === 'vault') {
      this.trainVaultLooted = true;
      this.playerState.money += 240;
      this.notify('Cracked the Midnight Express Vault! Seized $240 & Hargrove’s Railway Ledger.');
      this.audio.playUiClick();
      if (this.story.chapter === 1) {
        this.enterChapter(2);
      }
      this.emitHud();
      return;
    }

    if (prompt.kind === 'npc') {
      const npc = this.npcs.find((n) => n.id === prompt.id);
      if (!npc) return;
      if (npc.gangId && GANG_DIALOGUES[npc.gangId]) {
        this.activeDialogue = GANG_DIALOGUES[npc.gangId](
          this.story.chapter,
          this.playerState.honor,
          this.story.ledgerClues
        );
        this.dialogueIndex = 0;
      } else if (npc.strangerId) {
        this.activeDialogue = getStrangerDialogue(npc.strangerId);
        this.dialogueIndex = 0;
      }
      this.emitHud();
      return;
    }

    if (prompt.kind === 'hunt') {
      const ani = this.animals.find((a) => a.id === prompt.id);
      if (ani && !ani.alive && !ani.skinned) {
        ani.skinned = true;
        const meat = this.inventory.find((i) => i.id === 'salted_beef');
        if (meat) meat.count += 2;
        this.playerState.money += ani.species === 'bear' ? 35 : 18;
        this.notify(`Collected ${ani.species} pelt & prime meat.`);
        if (this.story.chapter === 2) {
          this.advanceChapter2Progress();
        }
        this.emitHud();
      }
      return;
    }

    if (prompt.kind === 'camp') {
      this.openScreen('camp');
      return;
    }
    if (prompt.kind === 'saloon') {
      this.openScreen('blackjack');
      return;
    }
    if (prompt.kind === 'shop') {
      this.openScreen('shop');
      return;
    }
    if (prompt.kind === 'fish') {
      this.openScreen('fishing');
      return;
    }
    if (prompt.kind === 'bounty') {
      if (this.playerState.bounty === 0) {
        this.notify('You have no active bounty in this territory.');
      } else if (this.playerState.money >= this.playerState.bounty) {
        this.playerState.money -= this.playerState.bounty;
        this.playerState.bounty = 0;
        this.playerState.wantedLevel = 0;
        this.npcs.forEach((n) => {
          if (n.role === 'law' || n.role === 'civilian') n.hostile = false;
        });
        this.notify('Bounty paid in full. Lawmen stand down.');
      } else {
        this.notify(`Need $${this.playerState.bounty} to clear your bounty.`);
      }
      this.emitHud();
      return;
    }
    if (prompt.kind === 'loot') {
      const inter = this.world.interactables.find((i) => i.id === prompt.id);
      if (inter && !inter.consumed) {
        inter.consumed = true;
        if (inter.mesh) inter.mesh.visible = false;
        if (inter.id === 'clue_silver_peak' || inter.id === 'clue_swamp_chest') {
          this.story.ledgerClues += 1;
          this.playerState.money += 120;
          this.notify(`Discovered Secret Family Deed Clue (${this.story.ledgerClues}/2) & $120!`);
        } else {
          this.playerState.money += 180;
          this.notify('Looted $180 from Red Canyon Strongbox!');
        }
        this.emitHud();
      }
    }
  }

  private gainHorseBonding(amount: number): void {
    this.horseState.bonding = Math.min(100, this.horseState.bonding + amount);
    this.horseState.bondingLevel = 1 + Math.floor(this.horseState.bonding / 25);
  }

  private spawnTracer(from: THREE.Vector3, to: THREE.Vector3): void {
    const geo = new THREE.BufferGeometry().setFromPoints([from, to]);
    const mat = new THREE.LineBasicMaterial({ color: 0xffd57a, transparent: true, opacity: 0.85 });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.tracers.push({ line, life: 0.08 });
  }

  private spawnBurst(pos: THREE.Vector3, colorHex: number, count: number): void {
    const geo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(pos);
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vel: new THREE.Vector3((Math.random() - 0.5) * 8, Math.random() * 6 + 1, (Math.random() - 0.5) * 8),
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8
      });
    }
  }

  private notify(msg: string): void {
    this.notification = msg;
    this.notificationTimer = 5.2;
  }

  private showBanner(banner: { title: string; subtitle: string }): void {
    this.cinematicBanner = banner;
    this.bannerTimer = 4.6;
  }

  // --- Main Simulation Loop ---

  private startLoop(): void {
    const tick = () => {
      const now = performance.now();
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(rawDt, 0.05);

      this.fpsAccum += rawDt;
      this.fpsFrames += 1;
      if (this.fpsAccum >= 0.5) {
        this.currentFps = Math.round(this.fpsFrames / this.fpsAccum);
        this.fpsAccum = 0;
        this.fpsFrames = 0;
      }

      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
      } else {
        this.stepSimulation(dt);
      }

      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private stepSimulation(rawDt: number): void {
    this.elapsed += rawDt;

    if (this.screen === 'title') {
      // Live atmospheric frontier camera pan around Redwood Valley & Plains
      const angle = this.elapsed * 0.09;
      const cx = -60 + Math.cos(angle) * 75;
      const cz = -40 + Math.sin(angle) * 75;
      const cy = groundHeightAt(cx, cz) + 22;
      this.camera.position.set(cx, cy, cz);
      this.camera.lookAt(-135, groundHeightAt(-135, -135) + 4, -135);
      this.world.updateAtmosphere(17.8, 'clear', this.camera.position, this.elapsed, rawDt, 0);
      this.updateTrain(rawDt);
      this.audio.setMood('title');
      this.audio.update('clear', 0.25, false);
      return;
    }

    if (this.screen !== 'playing') {
      this.world.updateAtmosphere(this.timeOfDay, this.weather, this.playerPos, this.elapsed, rawDt * 0.1, 0);
      return;
    }

    const simScale = this.playerState.deadEyeActive ? 0.28 : 1.0;
    const dt = rawDt * simScale;

    // 1. Time & Weather progression
    this.timeOfDay = (this.timeOfDay + dt * 0.055) % 24;
    this.weatherTimer -= rawDt;
    if (this.weatherTimer <= 0) {
      this.weatherTimer = 65 + Math.random() * 55;
      const reg = getRegionAt(this.playerPos.x, this.playerPos.z).id;
      const pool: WeatherType[] =
        reg === 'silver_peak'
          ? ['clear', 'snow', 'fog']
          : reg === 'dusthaven' || reg === 'the_borderlands'
            ? ['clear', 'clear', 'dust']
            : reg === 'dead_mans_swamp'
              ? ['fog', 'rain', 'thunderstorm']
              : ['clear', 'clear', 'rain', 'thunderstorm', 'fog'];
      this.weather = pool[Math.floor(Math.random() * pool.length)];
    }

    if (this.weather === 'thunderstorm' && Math.random() < rawDt * 0.09) {
      this.lightningFlash = 1.0;
      this.audio.playThunder();
    }
    this.lightningFlash = Math.max(0, this.lightningFlash - rawDt * 3.5);

    // 2. Timers & Survival stats
    if (this.fireCooldown > 0) this.fireCooldown -= rawDt;
    if (this.muzzleTimer > 0) {
      this.muzzleTimer -= rawDt;
      if (this.muzzleTimer <= 0) this.muzzleLight.intensity = 0;
    }
    if (this.hitMarkerTimer > 0) this.hitMarkerTimer -= rawDt;
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - rawDt * 2.2);
    if (this.notificationTimer > 0) {
      this.notificationTimer -= rawDt;
      if (this.notificationTimer <= 0) this.notification = null;
    }
    if (this.bannerTimer > 0) {
      this.bannerTimer -= rawDt;
      if (this.bannerTimer <= 0) this.cinematicBanner = null;
    }

    // Reloading
    if (this.weaponsState.reloading) {
      const wId = this.weaponsState.equipped;
      const def = WEAPONS[wId];
      this.weaponsState.reloadProgress += rawDt / Math.max(0.1, def.reloadTime);
      if (this.weaponsState.reloadProgress >= 1) {
        const needed = def.magSize - this.weaponsState.ammoInMag[wId];
        const take = Math.min(needed, this.weaponsState.reserveAmmo[wId]);
        this.weaponsState.ammoInMag[wId] += take;
        this.weaponsState.reserveAmmo[wId] -= take;
        this.weaponsState.reloading = false;
        this.weaponsState.reloadProgress = 0;
      }
    }

    // Dead Eye meter
    if (this.playerState.deadEyeActive) {
      this.playerState.deadEye -= rawDt * 18;
      if (this.playerState.deadEye <= 0) {
        this.playerState.deadEye = 0;
        this.playerState.deadEyeActive = false;
        this.audio.playDeadEyeCue(false);
      }
    } else {
      this.playerState.deadEye = Math.min(this.playerState.maxDeadEye, this.playerState.deadEye + rawDt * 3.8);
    }

    // Survival drift
    this.playerState.hunger = Math.max(0, this.playerState.hunger - dt * 0.14);
    this.playerState.thirst = Math.max(0, this.playerState.thirst - dt * 0.18);
    this.playerState.fatigue = Math.min(100, this.playerState.fatigue + dt * 0.08);
    const regId = getRegionAt(this.playerPos.x, this.playerPos.z).id;
    const targetTemp = regId === 'silver_peak' ? 96.4 : regId === 'dusthaven' || regId === 'the_borderlands' ? 100.2 : 98.6;
    this.playerState.temperature = THREE.MathUtils.damp(this.playerState.temperature, targetTemp, 0.5, rawDt);

    if (this.playerState.wantedTimer > 0) {
      this.playerState.wantedTimer -= dt;
      if (this.playerState.wantedTimer <= 0 && this.playerState.wantedLevel > 0) {
        this.playerState.wantedLevel = 0;
        this.notify('Escaped law enforcement search area.');
      }
    }

    // 3. Movement (Mounted vs On-Foot) + Keyboard Camera Look fallback
    if (this.keys['ArrowLeft']) this.camYaw += rawDt * 2.1;
    if (this.keys['ArrowRight']) this.camYaw -= rawDt * 2.1;
    if (this.keys['ArrowUp']) this.camPitch = Math.max(-0.45, this.camPitch - rawDt * 1.4);
    if (this.keys['ArrowDown']) this.camPitch = Math.min(0.9, this.camPitch + rawDt * 1.4);

    if (!this.activeDialogue) {
      if (this.horseState.mounted) {
        this.stepHorseRiding(dt, rawDt);
      } else {
        this.stepOnFoot(dt, rawDt);
      }
    }

    // 4. Train, NPCs, Wildlife, Projectiles
    this.updateTrain(dt);
    this.updateNpcs(dt);
    this.updateAnimals(dt);
    this.updateEffects(rawDt);

    // 5. Interaction prompt scan
    this.scanInteractables();

    // 6. Camera follow & Atmosphere
    this.updateCamera(rawDt);
    this.world.updateAtmosphere(this.timeOfDay, this.weather, this.playerPos, this.elapsed, rawDt, this.lightningFlash);

    // 7. Dynamic Western Music Mood
    const anyCombat = this.npcs.some((n) => n.alive && n.hostile && n.pos.distanceTo(this.playerPos) < 55);
    const inTown = regId === 'blackwater_ridge' || regId === 'dusthaven';
    const mood =
      this.story.chapter === 1 && !this.trainVaultLooted
        ? 'heist'
        : anyCombat
          ? 'combat'
          : this.horseState.mounted && this.horseSpeed > 7
            ? 'riding'
            : inTown
              ? 'town'
              : 'exploration';
    this.audio.setMood(mood);
    this.audio.update(this.weather, this.weather === 'dust' ? 0.9 : 0.35, this.playerState.deadEyeActive);

    // 8. Throttled HUD state emission (~15Hz so React never stalls WebGL)
    this.hudEmitAccum += rawDt;
    if (this.hudEmitAccum >= 0.066) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private stepOnFoot(dt: number, rawDt: number): void {
    const fwdInput = (this.keys['KeyW'] ? 1 : 0) - (this.keys['KeyS'] ? 1 : 0);
    const sideInput = (this.keys['KeyD'] ? 1 : 0) - (this.keys['KeyA'] ? 1 : 0);
    const sprinting = (this.keys['ShiftLeft'] || this.keys['ShiftRight']) && fwdInput > 0 && this.playerState.stamina > 4;

    if (sprinting) {
      this.playerState.stamina = Math.max(0, this.playerState.stamina - rawDt * 18);
    } else {
      this.playerState.stamina = Math.min(this.playerState.maxStamina, this.playerState.stamina + rawDt * 14);
    }

    const baseSpeed = this.isCrouching ? 3.2 : sprinting ? 9.2 : 5.4;
    const forwardX = -Math.sin(this.camYaw);
    const forwardZ = -Math.cos(this.camYaw);
    const rightX = Math.cos(this.camYaw);
    const rightZ = -Math.sin(this.camYaw);

    _v1.set(forwardX * fwdInput + rightX * sideInput, 0, forwardZ * fwdInput + rightZ * sideInput);
    const moving = _v1.lengthSq() > 0.001;
    if (moving) {
      _v1.normalize();
      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, _v1.x * baseSpeed, 12, dt);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, _v1.z * baseSpeed, 12, dt);
      const targetYaw = Math.atan2(_v1.x, _v1.z);
      let diff = targetYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * Math.min(1, dt * 10);
    } else {
      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, 0, 12, dt);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, 0, 12, dt);
    }

    if (this.mouseDownRight || this.playerState.deadEyeActive) {
      this.playerYaw = this.camYaw + Math.PI;
    }

    if (this.keys['Space'] && this.isGrounded) {
      this.playerVel.y = 7.4;
      this.isGrounded = false;
    }

    this.playerVel.y -= 19.5 * dt;
    this.playerPos.addScaledVector(this.playerVel, dt);
    this.resolveBuildingCollisions(this.playerPos, 0.55);

    // Clamp to playable world bounds
    this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x, -WORLD_HALF_SIZE + 12, WORLD_HALF_SIZE - 12);
    this.playerPos.z = THREE.MathUtils.clamp(this.playerPos.z, -WORLD_HALF_SIZE + 12, WORLD_HALF_SIZE - 12);

    const floorY = this.getSupportHeightAt(this.playerPos.x, this.playerPos.z, this.playerPos.y);
    if (this.playerPos.y <= floorY) {
      this.playerPos.y = floorY;
      this.playerVel.y = 0;
      this.isGrounded = true;
    }

    // Animate Elias Rig
    this.eliasRig.root.visible = !this.settings.firstPerson;
    this.eliasRig.root.position.copy(this.playerPos);
    this.eliasRig.root.rotation.y = this.playerYaw;

    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    if (horizSpeed > 0.3 && this.isGrounded) {
      this.walkCycle += dt * horizSpeed * 1.45;
      const swing = Math.sin(this.walkCycle) * 0.55;
      this.eliasRig.leftLeg.rotation.x = swing;
      this.eliasRig.rightLeg.rotation.x = -swing;
      this.eliasRig.leftArm.rotation.x = -swing * 0.6;
      this.eliasRig.rightArm.rotation.x = this.mouseDownRight ? -1.4 : swing * 0.6;
    } else {
      this.eliasRig.leftLeg.rotation.x = THREE.MathUtils.damp(this.eliasRig.leftLeg.rotation.x, 0, 10, dt);
      this.eliasRig.rightLeg.rotation.x = THREE.MathUtils.damp(this.eliasRig.rightLeg.rotation.x, 0, 10, dt);
      this.eliasRig.rightArm.rotation.x = THREE.MathUtils.damp(
        this.eliasRig.rightArm.rotation.x,
        this.mouseDownRight ? -1.4 : 0,
        12,
        dt
      );
    }
    this.eliasRig.torso.position.y = this.isCrouching ? 0.72 : 0.94;

    // Horse walks toward Elias if whistled / far away? Keep horse idle unless near
    this.animateHorseRig(0, rawDt);
  }

  private stepHorseRiding(dt: number, rawDt: number): void {
    const accel = (this.keys['KeyW'] ? 1 : 0) - (this.keys['KeyS'] ? 0.6 : 0);
    const turn = (this.keys['KeyA'] ? 1 : 0) - (this.keys['KeyD'] ? 1 : 0);
    const galloping = (this.keys['ShiftLeft'] || this.keys['ShiftRight']) && accel > 0 && this.horseState.stamina > 5;

    if (galloping) {
      this.horseState.stamina = Math.max(0, this.horseState.stamina - rawDt * 13);
    } else {
      this.horseState.stamina = Math.min(this.horseState.maxStamina, this.horseState.stamina + rawDt * 12);
    }

    const maxSpd = (galloping ? 19.5 : 10.5) * this.horseState.speedMult;
    const targetSpd = accel > 0 ? maxSpd : accel < 0 ? -4.2 : 0;
    this.horseSpeed = THREE.MathUtils.damp(this.horseSpeed, targetSpd, 4.5, dt);

    const turnRate = (this.horseSpeed > 12 ? 1.55 : 2.2) * turn;
    this.horseYaw += turnRate * dt;

    const dirX = Math.sin(this.horseYaw);
    const dirZ = Math.cos(this.horseYaw);

    this.horsePos.x += dirX * this.horseSpeed * dt;
    this.horsePos.z += dirZ * this.horseSpeed * dt;
    this.resolveBuildingCollisions(this.horsePos, 1.1);

    this.horsePos.x = THREE.MathUtils.clamp(this.horsePos.x, -WORLD_HALF_SIZE + 14, WORLD_HALF_SIZE - 14);
    this.horsePos.z = THREE.MathUtils.clamp(this.horsePos.z, -WORLD_HALF_SIZE + 14, WORLD_HALF_SIZE - 14);

    if (this.keys['Space'] && this.isGrounded) {
      this.playerVel.y = 8.4;
      this.isGrounded = false;
    }

    this.playerVel.y -= 20 * dt;
    this.horsePos.y += this.playerVel.y * dt;

    const groundY = Math.max(WATER_LEVEL - 0.55, groundHeightAt(this.horsePos.x, this.horsePos.z));
    if (this.horsePos.y <= groundY) {
      this.horsePos.y = groundY;
      this.playerVel.y = 0;
      this.isGrounded = true;
    }

    this.stats.distanceRidden += Math.abs(this.horseSpeed) * dt;
    this.playerPos.copy(this.horsePos);
    this.playerYaw = this.horseYaw;

    // Synchronize camera gently behind horse if turning unless mouse overrides
    if (!this.isPointerLocked && !this.mouseDownRight) {
      const desiredCamYaw = this.horseYaw + Math.PI;
      let d = desiredCamYaw - this.camYaw;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      this.camYaw += d * Math.min(1, dt * 2.2);
    }

    // Hoofbeat audio
    const absSpd = Math.abs(this.horseSpeed);
    if (absSpd > 1.8 && this.isGrounded) {
      this.hoofTimer -= rawDt * (absSpd > 12 ? 3.8 : 2.1);
      if (this.hoofTimer <= 0) {
        this.hoofTimer = 1;
        this.audio.playHoofbeat(absSpd > 12);
      }
    }

    // Position horse & seated Elias
    this.horseRig.root.position.copy(this.horsePos);
    this.horseRig.root.rotation.y = this.horseYaw;
    this.animateHorseRig(absSpd, dt);

    this.eliasRig.root.visible = !this.settings.firstPerson;
    this.eliasRig.root.position.set(this.horsePos.x, this.horsePos.y + 0.92, this.horsePos.z);
    this.eliasRig.root.rotation.y = this.horseYaw;
    this.eliasRig.leftLeg.rotation.x = -0.52;
    this.eliasRig.rightLeg.rotation.x = -0.52;
    this.eliasRig.leftLeg.rotation.z = 0.28;
    this.eliasRig.rightLeg.rotation.z = -0.28;
    this.eliasRig.rightArm.rotation.x = this.mouseDownRight ? -1.4 : -0.45;
  }

  private animateHorseRig(speed: number, dt: number): void {
    this.horseRig.root.position.copy(this.horsePos);
    this.horseRig.root.rotation.y = this.horseYaw;

    if (speed > 0.4) {
      const gallop = speed > 11.5;
      this.walkCycle += dt * (gallop ? speed * 0.85 : speed * 1.15);
      const p = this.walkCycle;
      const amp = gallop ? 0.68 : 0.42;

      // Realistic asymmetric gallop / 4-beat walk leg phases
      const fl = Math.sin(p) * amp;
      const fr = Math.sin(p + (gallop ? 0.55 : Math.PI)) * amp;
      const bl = Math.sin(p + (gallop ? 2.6 : Math.PI * 0.5)) * amp;
      const br = Math.sin(p + (gallop ? 3.15 : Math.PI * 1.5)) * amp;

      this.horseRig.legs.flUpper.rotation.x = fl;
      this.horseRig.legs.flLower.rotation.x = Math.max(0, -fl * 0.85);
      this.horseRig.legs.frUpper.rotation.x = fr;
      this.horseRig.legs.frLower.rotation.x = Math.max(0, -fr * 0.85);
      this.horseRig.legs.blUpper.rotation.x = bl;
      this.horseRig.legs.blLower.rotation.x = Math.max(0, bl * 0.65);
      this.horseRig.legs.brUpper.rotation.x = br;
      this.horseRig.legs.brLower.rotation.x = Math.max(0, br * 0.65);

      this.horseRig.body.position.y = 1.24 + Math.sin(p * 2) * (gallop ? 0.09 : 0.035);
      this.horseRig.body.rotation.x = Math.cos(p) * (gallop ? 0.08 : 0.02);
      this.horseRig.neckPivot.rotation.x = 0.45 + Math.sin(p) * (gallop ? 0.14 : 0.05);
      this.horseRig.tailPivot.rotation.x = 0.25 + Math.sin(p * 1.5) * 0.16;
    } else {
      // Gentle breathing & tail swish while idle
      const idleT = this.elapsed;
      this.horseRig.body.position.y = 1.24 + Math.sin(idleT * 1.8) * 0.014;
      this.horseRig.neckPivot.rotation.x = 0.45 + Math.sin(idleT * 1.1) * 0.04;
      this.horseRig.tailPivot.rotation.z = Math.sin(idleT * 2.2) * 0.12;
      if (this.horseState.scaredTimer > 0) {
        this.horseState.scaredTimer -= dt;
        this.horseRig.neckPivot.rotation.x = 0.15;
      }
      const legs = this.horseRig.legs;
      legs.flUpper.rotation.x = THREE.MathUtils.damp(legs.flUpper.rotation.x, 0, 8, dt);
      legs.frUpper.rotation.x = THREE.MathUtils.damp(legs.frUpper.rotation.x, 0, 8, dt);
      legs.blUpper.rotation.x = THREE.MathUtils.damp(legs.blUpper.rotation.x, 0, 8, dt);
      legs.brUpper.rotation.x = THREE.MathUtils.damp(legs.brUpper.rotation.x, 0, 8, dt);
    }
  }

  private getSupportHeightAt(x: number, z: number, curY: number): number {
    let h = groundHeightAt(x, z);
    // Allow jumping onto train carriage roofs!
    for (const car of this.train.cars) {
      const dx = Math.abs(x - car.position.x);
      const dz = Math.abs(z - car.position.z);
      if (dx < 1.8 && dz < 5.6 && curY >= car.position.y + 3.1) {
        h = Math.max(h, car.position.y + 3.95);
      }
    }
    return Math.max(WATER_LEVEL - 0.65, h);
  }

  private resolveBuildingCollisions(pos: THREE.Vector3, radius: number): void {
    for (const box of this.world.colliders) {
      if (
        pos.x > box.minX - radius &&
        pos.x < box.maxX + radius &&
        pos.z > box.minZ - radius &&
        pos.z < box.maxZ + radius
      ) {
        const dLeft = Math.abs(pos.x - (box.minX - radius));
        const dRight = Math.abs(box.maxX + radius - pos.x);
        const dTop = Math.abs(pos.z - (box.minZ - radius));
        const dBot = Math.abs(box.maxZ + radius - pos.z);
        const m = Math.min(dLeft, dRight, dTop, dBot);
        if (m === dLeft) pos.x = box.minX - radius;
        else if (m === dRight) pos.x = box.maxX + radius;
        else if (m === dTop) pos.z = box.minZ - radius;
        else pos.z = box.maxZ + radius;
      }
    }
  }

  private updateTrain(dt: number): void {
    this.trainProgress = (this.trainProgress + this.trainSpeed * dt) % 1;
    const carSpacing = [0, -0.0085, -0.0175, -0.0272];
    this.train.cars.forEach((car, idx) => {
      const t = (this.trainProgress + carSpacing[idx] + 1) % 1;
      const pose = getRailwayPose(t);
      const y = groundHeightAt(pose.x, pose.z);
      car.position.set(pose.x, y + 0.25, pose.z);
      car.rotation.set(0, pose.yaw, 0);
    });

    for (const w of this.train.wheels) {
      w.rotation.x += dt * 7.5;
    }

    this.trainWhistleTimer -= dt;
    if (this.trainWhistleTimer <= 0) {
      this.trainWhistleTimer = 18 + Math.random() * 14;
      const dist = this.playerPos.distanceTo(this.train.cars[0].position);
      if (dist < 220) {
        this.audio.playTrainWhistle(dist);
      }
    }
  }

  private updateNpcs(dt: number): void {
    for (const npc of this.npcs) {
      if (!npc.alive) continue;

      if (npc.onTrainCar !== undefined && npc.localOffset) {
        const car = this.train.cars[npc.onTrainCar];
        _v1.copy(npc.localOffset).applyAxisAngle(_v2.set(0, 1, 0), car.rotation.y);
        npc.pos.copy(car.position).add(_v1);
        npc.rig.root.position.copy(npc.pos);
      }

      const distToPlayer = npc.pos.distanceTo(this.playerPos);

      if (npc.hostile && distToPlayer < 48) {
        // Face & engage player with tactical strafing
        const dx = this.playerPos.x - npc.pos.x;
        const dz = this.playerPos.z - npc.pos.z;
        npc.yaw = Math.atan2(dx, dz);
        npc.rig.root.rotation.y = npc.yaw;
        npc.rig.rightArm.rotation.x = -1.35;

        if (npc.onTrainCar === undefined && distToPlayer > 11) {
          const strafe = Math.sin(this.elapsed * 1.7 + npc.patrolPhase) * 1.8;
          const moveSpd = 3.2;
          npc.pos.x += (dx / distToPlayer) * moveSpd * dt + Math.cos(npc.yaw) * strafe * dt;
          npc.pos.z += (dz / distToPlayer) * moveSpd * dt - Math.sin(npc.yaw) * strafe * dt;
          npc.pos.y = groundHeightAt(npc.pos.x, npc.pos.z);
          npc.rig.root.position.copy(npc.pos);
        }

        npc.fireCooldown -= dt;
        if (npc.fireCooldown <= 0) {
          npc.fireCooldown = 1.6 + Math.random() * 1.1;
          this.audio.playGunshot('revolver', distToPlayer, false);
          const origin = npc.pos.clone().add(new THREE.Vector3(0, 1.5, 0));
          const aimAt = this.playerPos.clone().add(new THREE.Vector3(0, 1.4, 0));
          const miss = (Math.random() - 0.5) * 1.8;
          aimAt.x += miss;
          aimAt.z += miss;
          this.spawnTracer(origin, aimAt);

          if (Math.random() < 0.48 && distToPlayer < 38) {
            this.applyPlayerDamage(9 + this.story.chapter * 1.5);
          }
        }
      } else if (npc.onTrainCar === undefined) {
        // Ambient town / camp idle & schedule behavior
        const isNight = this.timeOfDay > 21 || this.timeOfDay < 5.5;
        if (npc.role === 'civilian' && !isNight && distToPlayer < 120) {
          const p = this.elapsed * 0.45 + npc.patrolPhase;
          const tx = npc.homePos.x + Math.cos(p) * 6;
          const tz = npc.homePos.z + Math.sin(p) * 6;
          const vx = tx - npc.pos.x;
          const vz = tz - npc.pos.z;
          const d = Math.hypot(vx, vz);
          if (d > 0.4) {
            npc.pos.x += (vx / d) * 1.5 * dt;
            npc.pos.z += (vz / d) * 1.5 * dt;
            npc.pos.y = groundHeightAt(npc.pos.x, npc.pos.z);
            npc.yaw = Math.atan2(vx, vz);
            npc.rig.root.position.copy(npc.pos);
            npc.rig.root.rotation.y = npc.yaw;
            const swing = Math.sin(this.elapsed * 5 + npc.patrolPhase) * 0.35;
            npc.rig.leftLeg.rotation.x = swing;
            npc.rig.rightLeg.rotation.x = -swing;
          }
        } else {
          npc.rig.root.rotation.y = npc.yaw;
          npc.rig.leftLeg.rotation.x = 0;
          npc.rig.rightLeg.rotation.x = 0;
        }
      }
    }
  }

  private applyPlayerDamage(dmg: number): void {
    this.playerState.health -= dmg;
    this.damageFlash = 0.75;
    this.cameraShake = Math.min(0.45, this.cameraShake + 0.18);
    if (this.playerState.health <= 0) {
      this.playerState.health = 0;
      this.screen = 'gameover';
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock();
      }
      this.emitHud();
    }
  }

  private updateAnimals(dt: number): void {
    for (const ani of this.animals) {
      if (!ani.alive) continue;

      if (ani.species === 'eagle') {
        const ang = this.elapsed * 0.32 + ani.phase;
        ani.pos.x = ani.homePos.x + Math.cos(ang) * 28;
        ani.pos.z = ani.homePos.z + Math.sin(ang) * 28;
        ani.rig.root.position.copy(ani.pos);
        ani.rig.root.rotation.y = -ang;
        if (ani.rig.wings) {
          const flap = Math.sin(this.elapsed * 6 + ani.phase) * 0.26;
          ani.rig.wings[0].rotation.z = flap;
          ani.rig.wings[1].rotation.z = -flap;
        }
        continue;
      }

      const dist = ani.pos.distanceTo(this.playerPos);
      let speed = 1.6;
      let moveX = 0;
      let moveZ = 0;

      if (ani.hostile && dist < 24) {
        // Predator chases player
        speed = ani.species === 'wolf' ? 7.2 : 6.0;
        moveX = (this.playerPos.x - ani.pos.x) / Math.max(0.1, dist);
        moveZ = (this.playerPos.z - ani.pos.z) / Math.max(0.1, dist);
        if (dist < 2.2) {
          ani.attackCooldown -= dt;
          if (ani.attackCooldown <= 0) {
            ani.attackCooldown = 1.5;
            this.applyPlayerDamage(ani.species === 'bear' ? 24 : 13);
            this.notify(`Attacked by a wild ${ani.species}!`);
          }
        }
      } else if (!ani.hostile && (dist < 16 || ani.phase === 99)) {
        // Deer flees away from Elias
        speed = 8.4;
        moveX = (ani.pos.x - this.playerPos.x) / Math.max(0.1, dist);
        moveZ = (ani.pos.z - this.playerPos.z) / Math.max(0.1, dist);
        if (dist > 55) ani.phase = 1;
      } else {
        // Gentle grazing roam
        const a = this.elapsed * 0.35 + ani.phase;
        const tx = ani.homePos.x + Math.cos(a) * 14;
        const tz = ani.homePos.z + Math.sin(a) * 14;
        moveX = tx - ani.pos.x;
        moveZ = tz - ani.pos.z;
        const d = Math.hypot(moveX, moveZ);
        if (d > 0.2) {
          moveX /= d;
          moveZ /= d;
        }
      }

      ani.pos.x += moveX * speed * dt;
      ani.pos.z += moveZ * speed * dt;
      ani.pos.y = groundHeightAt(ani.pos.x, ani.pos.z);
      ani.yaw = Math.atan2(moveX, moveZ);
      ani.rig.root.position.copy(ani.pos);
      ani.rig.root.rotation.y = ani.yaw;

      const legSwing = Math.sin(this.elapsed * speed * 2.1 + ani.phase) * 0.45;
      ani.rig.legs.forEach((lg, idx) => {
        lg.rotation.x = idx % 2 === 0 ? legSwing : -legSwing;
      });
    }
  }

  private updateEffects(dt: number): void {
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.life -= dt;
      if (tr.life <= 0) {
        this.scene.remove(tr.line);
        tr.line.geometry.dispose();
        (tr.line.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vel.y -= 14 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.scale.setScalar(Math.max(0.05, p.life / p.maxLife));
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
      }
    }
  }

  private scanInteractables(): void {
    this.currentPrompt = null;

    // 1. Train Vault Carriage (Chapter 1 or repeatable heist!)
    const vaultCar = this.train.cars[3];
    if (!this.trainVaultLooted && this.playerPos.distanceTo(vaultCar.position) < 6.5) {
      this.currentPrompt = {
        id: 'train_vault',
        label: 'Crack Armored Vault & Steal Railway Ledger',
        sublabel: 'Midnight Express',
        kind: 'vault'
      };
      return;
    }

    // 2. Nearby Gang / Stranger NPCs
    for (const npc of this.npcs) {
      if (!npc.alive || npc.hostile) continue;
      if ((npc.role === 'gang' || npc.role === 'stranger') && npc.pos.distanceTo(this.playerPos) < 3.6) {
        this.currentPrompt = {
          id: npc.id,
          label: `Speak with ${npc.name}`,
          kind: 'npc'
        };
        return;
      }
    }

    // 3. Downed Wildlife to Skin
    for (const ani of this.animals) {
      if (!ani.alive && !ani.skinned && ani.pos.distanceTo(this.playerPos) < 3.5) {
        this.currentPrompt = {
          id: ani.id,
          label: `Skin ${ani.species}`,
          kind: 'hunt'
        };
        return;
      }
    }

    // 4. World Locations (Campfire, Saloons, Shop, Fishing, Treasure Chests)
    for (const inter of this.world.interactables) {
      if (inter.consumed) continue;
      const d = Math.hypot(this.playerPos.x - inter.x, this.playerPos.z - inter.z);
      if (d < inter.radius) {
        this.currentPrompt = {
          id: inter.id,
          label: inter.label,
          sublabel: inter.sublabel,
          kind: inter.kind
        };
        return;
      }
    }

    // 5. Mount Horse
    if (!this.horseState.mounted && this.playerPos.distanceTo(this.horsePos) < 4.2) {
      this.currentPrompt = {
        id: 'mount_horse',
        label: `Mount ${this.horseState.name} (${this.horseState.breed})`,
        kind: 'horse'
      };
    }
  }

  private updateCamera(dt: number): void {
    const targetFov = this.playerState.deadEyeActive
      ? 52
      : this.mouseDownRight
        ? 48
        : this.horseState.mounted && this.horseSpeed > 13
          ? 70
          : 62;
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 8, dt);
    this.camera.updateProjectionMatrix();

    if (this.settings.firstPerson) {
      const eyeH = this.horseState.mounted ? 2.45 : this.isCrouching ? 1.15 : 1.68;
      this.camera.position.set(this.playerPos.x, this.playerPos.y + eyeH, this.playerPos.z);
      const lookX = this.playerPos.x - Math.sin(this.camYaw) * Math.cos(this.camPitch) * 10;
      const lookY = this.playerPos.y + eyeH - Math.sin(this.camPitch) * 10;
      const lookZ = this.playerPos.z - Math.cos(this.camYaw) * Math.cos(this.camPitch) * 10;
      this.camera.lookAt(lookX, lookY, lookZ);
    } else {
      const dist = this.mouseDownRight ? 2.4 : this.horseState.mounted ? 5.8 : 4.2;
      const shoulderOffset = this.mouseDownRight ? 0.65 : 0.35;
      const pivotH = this.horseState.mounted ? 2.2 : 1.55;

      _camTarget.set(
        this.playerPos.x + Math.cos(this.camYaw) * shoulderOffset,
        this.playerPos.y + pivotH,
        this.playerPos.z - Math.sin(this.camYaw) * shoulderOffset
      );

      _camDesired.set(
        _camTarget.x + Math.sin(this.camYaw) * Math.cos(this.camPitch) * dist,
        _camTarget.y + Math.sin(this.camPitch) * dist + 0.45,
        _camTarget.z + Math.cos(this.camYaw) * Math.cos(this.camPitch) * dist
      );

      const minGroundY = groundHeightAt(_camDesired.x, _camDesired.z) + 0.6;
      if (_camDesired.y < minGroundY) _camDesired.y = minGroundY;

      this.camera.position.lerp(_camDesired, 1 - Math.exp(-14 * dt));
      this.camera.lookAt(_camTarget);
    }

    if (this.cameraShake > 0) {
      this.camera.position.x += (Math.random() - 0.5) * this.cameraShake;
      this.camera.position.y += (Math.random() - 0.5) * this.cameraShake;
      this.cameraShake = Math.max(0, this.cameraShake - dt * 2.6);
    }
  }

  public getSettings(): GameSettings {
    return this.settings;
  }

  private emitHud(): void {
    const region = getRegionAt(this.playerPos.x, this.playerPos.z);
    const trainLoc = this.train.cars[0].position;
    const heading = (((-this.camYaw * 180) / Math.PI) % 360 + 360) % 360;

    this.onHudUpdate({
      screen: this.screen,
      region,
      timeOfDay: this.timeOfDay,
      weather: this.weather,
      player: { ...this.playerState },
      horse: { ...this.horseState },
      weapons: {
        ...this.weaponsState,
        ammoInMag: { ...this.weaponsState.ammoInMag },
        reserveAmmo: { ...this.weaponsState.reserveAmmo },
        cleanliness: { ...this.weaponsState.cleanliness }
      },
      story: { ...this.story },
      camp: { ...this.camp },
      gang: this.gang.map((g) => ({ ...g })),
      inventory: this.inventory.map((i) => ({ ...i })),
      prompt: this.currentPrompt ? { ...this.currentPrompt } : null,
      activeDialogue: this.activeDialogue,
      dialogueIndex: this.dialogueIndex,
      headingDeg: heading,
      playerPos: [this.playerPos.x, this.playerPos.y, this.playerPos.z],
      trainPos: [trainLoc.x, trainLoc.z],
      fps: this.currentFps,
      notification: this.notification,
      cinematicBanner: this.cinematicBanner,
      hitMarkerTimer: this.hitMarkerTimer,
      damageFlash: this.damageFlash,
      isDeadEye: this.playerState.deadEyeActive,
      markedTargets: 0,
      stats: { ...this.stats }
    });
  }

  public dispose(): void {
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.cleanupEvents();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
