export type RegionId =
  | 'redwood_valley'
  | 'blackwater_ridge'
  | 'dusthaven'
  | 'silver_peak'
  | 'golden_plains'
  | 'dead_mans_swamp'
  | 'the_borderlands';

export interface RegionInfo {
  id: RegionId;
  name: string;
  subtitle: string;
  center: [number, number];
  radius: number;
  ambientColor: string;
  description: string;
}

export type WeaponId = 'revolver' | 'shotgun' | 'rifle' | 'bow' | 'knife' | 'dynamite';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  damage: number;
  range: number;
  fireRate: number; // shots per second
  magSize: number;
  reloadTime: number;
  spread: number;
  pellets: number;
  recoil: number;
  noiseRadius: number;
  isMelee?: boolean;
  isExplosive?: boolean;
}

export type WeatherType = 'clear' | 'rain' | 'thunderstorm' | 'snow' | 'fog' | 'dust';

export type GraphicsPreset = 'low' | 'medium' | 'high' | 'ultra' | 'cinematic';

export type HorseBreed = 'Mustang' | 'Thoroughbred' | 'Shire' | 'Arabian';

export interface HorseState {
  name: string;
  breed: HorseBreed;
  stamina: number;
  maxStamina: number;
  health: number;
  maxHealth: number;
  bonding: number; // 0 to 100
  bondingLevel: number; // 1 to 4
  cleanliness: number; // 0 to 100
  speedMult: number;
  mounted: boolean;
  scaredTimer: number;
}

export interface PlayerSurvivalState {
  health: number;
  maxHealth: number;
  stamina: number;
  maxStamina: number;
  deadEye: number;
  maxDeadEye: number;
  deadEyeActive: boolean;
  hunger: number; // 0-100 (100 = full)
  thirst: number; // 0-100 (100 = hydrated)
  fatigue: number; // 0-100 (0 = rested, 100 = exhausted)
  temperature: number; // degrees F, ~98.6 ideal
  dirtiness: number; // 0-100
  honor: number; // -100 to +100
  money: number;
  bounty: number;
  wantedLevel: number; // 0 to 5
  wantedTimer: number;
}

export interface WeaponRuntimeState {
  equipped: WeaponId;
  ammoInMag: Record<WeaponId, number>;
  reserveAmmo: Record<WeaponId, number>;
  cleanliness: Record<WeaponId, number>;
  reloading: boolean;
  reloadProgress: number;
}

export interface InventoryItem {
  id: string;
  name: string;
  category: 'food' | 'drink' | 'medicine' | 'hunting' | 'treasure' | 'gear';
  count: number;
  description: string;
  value: number;
}

export interface CampUpgrades {
  cookfire: number; // 1..3
  medical: number; // 1..3
  ammunition: number; // 1..3
  stables: number; // 1..3
  supplies: number; // 0..100
}

export interface GangMemberRelation {
  id: string;
  name: string;
  role: string;
  trust: number; // 0..100
  alive: boolean;
  bio: string;
}

export type ChapterId = 1 | 2 | 3 | 4 | 5 | 6;
export type EndingType = 'none' | 'good' | 'bad' | 'secret';

export interface StoryState {
  chapter: ChapterId;
  stepIndex: number;
  title: string;
  objective: string;
  targetPos: [number, number] | null;
  progress: number;
  goal: number;
  ledgerClues: number;
  sidedWithInnocents: boolean | null;
  ending: EndingType;
  completedSideMissions: string[];
}

export interface DialogueChoice {
  label: string;
  honorDelta?: number;
  trustDelta?: Record<string, number>;
  nextLineIndex?: number;
  action?: string;
}

export interface DialogueScript {
  speaker: string;
  role: string;
  lines: {
    speaker: string;
    text: string;
    choices?: DialogueChoice[];
  }[];
  onCompleteAction?: string;
}

export interface InteractPrompt {
  id: string;
  label: string;
  sublabel?: string;
  kind: 'npc' | 'horse' | 'camp' | 'loot' | 'saloon' | 'shop' | 'hunt' | 'fish' | 'train' | 'vault' | 'bounty' | 'bed';
}

export interface GameSettings {
  graphics: GraphicsPreset;
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
  mouseSensitivity: number;
  firstPerson: boolean;
  showControlsHint: boolean;
}

export interface HudSnapshot {
  screen: 'title' | 'playing' | 'paused' | 'map' | 'camp' | 'shop' | 'blackjack' | 'fishing' | 'gameover' | 'ending';
  region: RegionInfo;
  timeOfDay: number; // 0..24
  weather: WeatherType;
  player: PlayerSurvivalState;
  horse: HorseState;
  weapons: WeaponRuntimeState;
  story: StoryState;
  camp: CampUpgrades;
  gang: GangMemberRelation[];
  inventory: InventoryItem[];
  prompt: InteractPrompt | null;
  activeDialogue: DialogueScript | null;
  dialogueIndex: number;
  headingDeg: number;
  playerPos: [number, number, number];
  trainPos: [number, number];
  fps: number;
  notification: string | null;
  cinematicBanner: { title: string; subtitle: string } | null;
  hitMarkerTimer: number;
  damageFlash: number;
  isDeadEye: boolean;
  markedTargets: number;
  stats: {
    enemiesDefeated: number;
    animalsHunted: number;
    fishCaught: number;
    crimesCommitted: number;
    distanceRidden: number;
  };
}

export interface SaveSlotMeta {
  slot: number;
  savedAt: string;
  chapter: number;
  regionName: string;
  money: number;
  honor: number;
}
