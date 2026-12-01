import { GangMemberRelation, HorseBreed, InventoryItem, RegionId, RegionInfo, WeaponDef, WeaponId } from './types';

export const WORLD_HALF_SIZE = 440; // 880m x 880m continuous frontier

export const REGIONS: Record<RegionId, RegionInfo> = {
  redwood_valley: {
    id: 'redwood_valley',
    name: 'Redwood Valley',
    subtitle: 'Timberland & Gang Sanctuary',
    center: [-140, -140],
    radius: 170,
    ambientColor: '#2d4428',
    description: 'Towering ancient redwoods, rushing cold rivers, waterfalls, and the hidden outlaw camp.'
  },
  silver_peak: {
    id: 'silver_peak',
    name: 'Silver Peak Mountains',
    subtitle: 'Frozen Ridges & Old Mines',
    center: [30, -280],
    radius: 165,
    ambientColor: '#6f7e8e',
    description: 'Snow-laden granite peaks, frozen alpine lakes, and abandoned silver mining shafts.'
  },
  blackwater_ridge: {
    id: 'blackwater_ridge',
    name: 'Blackwater Ridge',
    subtitle: 'Industrial Rail Metropolis',
    center: [210, -40],
    radius: 145,
    ambientColor: '#4c463d',
    description: 'Victor Hargrove’s brick-and-iron stronghold: banks, hotels, saloons, police barracks, and railyards.'
  },
  golden_plains: {
    id: 'golden_plains',
    name: 'Golden Plains',
    subtitle: 'Open Prairies & Ranches',
    center: [10, 40],
    radius: 155,
    ambientColor: '#8d7540',
    description: 'Wind-swept tallgrass meadows, cattle ranches, and endless amber frontier horizons.'
  },
  dusthaven: {
    id: 'dusthaven',
    name: 'Dusthaven',
    subtitle: 'High-Noon Frontier Town',
    center: [-160, 140],
    radius: 140,
    ambientColor: '#9c7244',
    description: 'Sun-bleached timber saloons, livery stables, dusty boardwalks, and a lone railway depot.'
  },
  dead_mans_swamp: {
    id: 'dead_mans_swamp',
    name: "Dead Man's Swamp",
    subtitle: 'Foggy Bayou & Lost Loot',
    center: [210, 195],
    radius: 150,
    ambientColor: '#364438',
    description: 'Cypress knees rising from murky waters, stilt shacks, dangerous predators, and sunken gold.'
  },
  the_borderlands: {
    id: 'the_borderlands',
    name: 'The Borderlands',
    subtitle: 'Red Canyons & Outlaw Forts',
    center: [-260, -10],
    radius: 155,
    ambientColor: '#8e4c30',
    description: 'Sun-baked sandstone mesas, narrow canyon passes, and heavily armed bandit redoubts.'
  }
};

export const REGION_LIST: RegionInfo[] = Object.values(REGIONS);

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  revolver: {
    id: 'revolver',
    name: 'Cattleman Revolver',
    damage: 38,
    range: 75,
    fireRate: 2.8,
    magSize: 6,
    reloadTime: 1.5,
    spread: 0.018,
    pellets: 1,
    recoil: 0.045,
    noiseRadius: 95
  },
  shotgun: {
    id: 'shotgun',
    name: 'Coach Double-Barrel',
    damage: 19,
    range: 34,
    fireRate: 1.4,
    magSize: 2,
    reloadTime: 1.8,
    spread: 0.095,
    pellets: 7,
    recoil: 0.09,
    noiseRadius: 120
  },
  rifle: {
    id: 'rifle',
    name: 'Carbine Repeater',
    damage: 54,
    range: 145,
    fireRate: 1.8,
    magSize: 7,
    reloadTime: 2.0,
    spread: 0.008,
    pellets: 1,
    recoil: 0.05,
    noiseRadius: 130
  },
  bow: {
    id: 'bow',
    name: 'Frontier Hunting Bow',
    damage: 62,
    range: 90,
    fireRate: 1.1,
    magSize: 1,
    reloadTime: 0.85,
    spread: 0.006,
    pellets: 1,
    recoil: 0.02,
    noiseRadius: 10
  },
  knife: {
    id: 'knife',
    name: 'Bowie Hunting Knife',
    damage: 55,
    range: 3.4,
    fireRate: 2.2,
    magSize: 1,
    reloadTime: 0,
    spread: 0,
    pellets: 1,
    recoil: 0.02,
    noiseRadius: 6,
    isMelee: true
  },
  dynamite: {
    id: 'dynamite',
    name: 'Blasting Dynamite',
    damage: 180,
    range: 42,
    fireRate: 0.7,
    magSize: 1,
    reloadTime: 1.0,
    spread: 0.01,
    pellets: 1,
    recoil: 0.04,
    noiseRadius: 190,
    isExplosive: true
  }
};

export const WEAPON_ORDER: WeaponId[] = ['revolver', 'shotgun', 'rifle', 'bow', 'knife', 'dynamite'];

export const HORSE_BREEDS: Record<HorseBreed, { speedMult: number; maxStamina: number; maxHealth: number; coatHex: number; maneHex: number; desc: string }> = {
  Mustang: {
    speedMult: 1.05,
    maxStamina: 115,
    maxHealth: 130,
    coatHex: 0x6f4329,
    maneHex: 0x1c140e,
    desc: 'Balanced wild frontier steed with high grit and steady handling.'
  },
  Thoroughbred: {
    speedMult: 1.24,
    maxStamina: 105,
    maxHealth: 110,
    coatHex: 0x3b2316,
    maneHex: 0x150e0a,
    desc: 'Long-legged racing bloodline built for blistering gallops.'
  },
  Shire: {
    speedMult: 0.9,
    maxStamina: 145,
    maxHealth: 175,
    coatHex: 0x26211e,
    maneHex: 0xd8d0c3,
    desc: 'Massive draft warhorse fearless around gunfire and predators.'
  },
  Arabian: {
    speedMult: 1.28,
    maxStamina: 135,
    maxHealth: 120,
    coatHex: 0xe6dfd3,
    maneHex: 0x2b2623,
    desc: 'Swift desert thoroughbred prized for agility and endurance.'
  }
};

export const INITIAL_GANG: GangMemberRelation[] = [
  {
    id: 'silas',
    name: 'Silas Blackwood',
    role: 'Gang Leader',
    trust: 62,
    alive: true,
    bio: 'Charismatic visionary whose obsession with destroying Victor Hargrove grows ever more reckless.'
  },
  {
    id: 'clara',
    name: 'Clara Hayes',
    role: 'Field Doctor & Strategist',
    trust: 74,
    alive: true,
    bio: 'Sharp-minded surgeon keeping the gang alive while quietly questioning Silas’s path.'
  },
  {
    id: 'thomas',
    name: 'Thomas Reed',
    role: 'Veteran Gunslinger',
    trust: 68,
    alive: true,
    bio: 'Quiet, steady-handed mentor who taught Elias how to survive with a six-shooter.'
  },
  {
    id: 'benjamin',
    name: 'Benjamin Cole',
    role: 'Former Railwayman',
    trust: 65,
    alive: true,
    bio: 'Knows every switchyard, schedule, and weak iron vault along Hargrove’s Pacific line.'
  },
  {
    id: 'samuel',
    name: 'Samuel Brooks',
    role: 'Young Scout',
    trust: 70,
    alive: true,
    bio: 'Eager nineteen-year-old tracker hoping the next score buys him a quiet ranch.'
  },
  {
    id: 'margaret',
    name: 'Margaret Hayes',
    role: 'Informant',
    trust: 56,
    alive: true,
    bio: 'Keeps her true loyalties veiled in smoke, yet always brings the right ledger at the right hour.'
  }
];

export const INITIAL_INVENTORY: InventoryItem[] = [
  { id: 'salted_beef', name: 'Salted Venison', category: 'food', count: 4, description: 'Restores 35 Hunger & 20 Health.', value: 6 },
  { id: 'trail_biscuits', name: 'Hardtack & Beans', category: 'food', count: 3, description: 'Restores 25 Hunger & 15 Stamina.', value: 4 },
  { id: 'canteen_water', name: 'Spring Canteen', category: 'drink', count: 4, description: 'Restores 45 Thirst & 25 Stamina.', value: 3 },
  { id: 'kentucky_bourbon', name: 'Kentucky Bourbon', category: 'drink', count: 2, description: 'Restores 40 Dead Eye & numbs pain.', value: 12 },
  { id: 'tonic', name: "Clara's Herbal Tonic", category: 'medicine', count: 3, description: 'Restores 65 Health immediately.', value: 15 },
  { id: 'gun_oil', name: 'Refined Gun Oil', category: 'gear', count: 3, description: 'Cleans active firearm to 100% condition.', value: 8 },
  { id: 'oatcake', name: 'Wild Oatcakes', category: 'gear', count: 4, description: 'Feeds your horse & restores Horse Stamina.', value: 5 }
];

export const CAMP_POS: [number, number] = [-135, -135];
export const DUSTHAVEN_POS: [number, number] = [-160, 140];
export const BLACKWATER_POS: [number, number] = [210, -40];
export const SILVER_PEAK_POS: [number, number] = [30, -280];
export const GOLDEN_RANCH_POS: [number, number] = [15, 45];
export const SWAMP_CABIN_POS: [number, number] = [210, 195];
export const BORDERLANDS_FORT_POS: [number, number] = [-260, -10];
