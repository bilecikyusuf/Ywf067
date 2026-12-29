import type { GradeId } from './curriculum';

export type HeroGender = 'girl' | 'boy';

export type HairStyle =
  | 'short'
  | 'curly'
  | 'long'
  | 'spiky'
  | 'bun'
  | 'ponytail'
  | 'buns';

export const HAIR_STYLES: { id: HairStyle; label: string }[] = [
  { id: 'short', label: 'Kısa' },
  { id: 'curly', label: 'Kıvırcık' },
  { id: 'long', label: 'Uzun' },
  { id: 'spiky', label: 'Dikenli' },
  { id: 'bun', label: 'Topuz' },
  { id: 'ponytail', label: 'At Kuyruğu' },
  { id: 'buns', label: 'Çift Topuz' },
];

export const HAIR_COLORS: { id: string; label: string; hex: string }[] = [
  { id: 'brown', label: 'Kestane', hex: '#6b3e26' },
  { id: 'blonde', label: 'Altın', hex: '#d99b26' },
  { id: 'black', label: 'Siyah', hex: '#1f2937' },
  { id: 'blue', label: 'Mavi', hex: '#1d4ed8' },
  { id: 'red', label: 'Kızıl', hex: '#dc2626' },
  { id: 'purple', label: 'Mor', hex: '#7c3aed' },
  { id: 'pink', label: 'Pembe', hex: '#db2777' },
];

export const OUTFIT_COLORS: { id: string; label: string; hex: string }[] = [
  { id: 'emerald', label: 'Zümrüt', hex: '#059669' },
  { id: 'cobalt', label: 'Kobalt', hex: '#1d4ed8' },
  { id: 'crimson', label: 'Kırmızı', hex: '#dc2626' },
  { id: 'amber', label: 'Kehribar', hex: '#d97706' },
  { id: 'rose', label: 'Gül', hex: '#e11d48' },
  { id: 'violet', label: 'Mor', hex: '#7c3aed' },
];

export interface ShopItem {
  id: string;
  slot: 'outfit' | 'hat' | 'weapon';
  name: string;
  description: string;
  price: number;
  color: string;
  bonusHp: number;
  xpPct: number;
  coinPct: number;
  bonusAtk: number;
}

export const SHOP_ITEMS: ShopItem[] = [
  {
    id: 'outfit_knight',
    slot: 'outfit',
    name: 'Mavi Şövalye Zırhı',
    description: '+35 Can, +%10 XP, +3 Güç',
    price: 80,
    color: '#1e40af',
    bonusHp: 35,
    xpPct: 10,
    coinPct: 0,
    bonusAtk: 3,
  },
  {
    id: 'outfit_royal',
    slot: 'outfit',
    name: 'Kraliyet Pelerini',
    description: '+65 Can, +%25 XP, +%15 Altın',
    price: 180,
    color: '#b91c1c',
    bonusHp: 65,
    xpPct: 25,
    coinPct: 15,
    bonusAtk: 6,
  },
  {
    id: 'outfit_star',
    slot: 'outfit',
    name: 'Yıldız Muhafızı Seti',
    description: '+110 Can, +%40 XP, +%25 Altın',
    price: 360,
    color: '#7c3aed',
    bonusHp: 110,
    xpPct: 40,
    coinPct: 25,
    bonusAtk: 12,
  },
  {
    id: 'hat_wizard',
    slot: 'hat',
    name: 'Bilge Büyücü Şapkası',
    description: '+20 Can, +%20 XP',
    price: 90,
    color: '#1d4ed8',
    bonusHp: 20,
    xpPct: 20,
    coinPct: 0,
    bonusAtk: 4,
  },
  {
    id: 'hat_crown',
    slot: 'hat',
    name: 'Altın Taç',
    description: '+40 Can, +%30 Altın',
    price: 160,
    color: '#f59e0b',
    bonusHp: 40,
    xpPct: 10,
    coinPct: 30,
    bonusAtk: 5,
  },
  {
    id: 'hat_celestial',
    slot: 'hat',
    name: 'Galaksi Tacı',
    description: '+75 Can, +%35 XP, +%35 Altın',
    price: 420,
    color: '#0ea5e9',
    bonusHp: 75,
    xpPct: 35,
    coinPct: 35,
    bonusAtk: 10,
  },
  {
    id: 'weapon_crystal',
    slot: 'weapon',
    name: 'Kristal Sayı Asası',
    description: '+10 Saldırı, +%15 XP',
    price: 110,
    color: '#0284c7',
    bonusHp: 0,
    xpPct: 15,
    coinPct: 0,
    bonusAtk: 10,
  },
  {
    id: 'weapon_sun',
    slot: 'weapon',
    name: 'Güneş Kılıcı',
    description: '+18 Saldırı, +%20 Altın',
    price: 220,
    color: '#ea580c',
    bonusHp: 15,
    xpPct: 0,
    coinPct: 20,
    bonusAtk: 18,
  },
  {
    id: 'weapon_rainbow',
    slot: 'weapon',
    name: 'Efsanevi Yıldız Kılıcı',
    description: '+32 Saldırı, +%30 XP, +%25 Altın',
    price: 480,
    color: '#ec4899',
    bonusHp: 35,
    xpPct: 30,
    coinPct: 25,
    bonusAtk: 32,
  },
];

export type PetKind = 'owl' | 'cat' | 'dragon_pet' | 'fairy';

export interface PetDef {
  id: string;
  kind: PetKind;
  name: string;
  description: string;
  price: number;
  color: string;
  accent: string;
  bonusHp: number;
  bonusAtk: number;
  speedPct: number;
  xpPct: number;
  coinPct: number;
}

export const PETS: PetDef[] = [
  {
    id: 'pet_owl',
    kind: 'owl',
    name: 'Minik Baykuş',
    description: '+%15 Hız · +20 Can · +5 Vurma · +%15 XP',
    price: 120,
    color: '#6366f1',
    accent: '#fef08a',
    bonusHp: 20,
    bonusAtk: 5,
    speedPct: 15,
    xpPct: 15,
    coinPct: 0,
  },
  {
    id: 'pet_cat',
    kind: 'cat',
    name: 'Şanslı Kedi',
    description: '+%25 Hız · +15 Can · +8 Vurma · +%20 Altın',
    price: 150,
    color: '#f59e0b',
    accent: '#fef3c7',
    bonusHp: 15,
    bonusAtk: 8,
    speedPct: 25,
    xpPct: 0,
    coinPct: 20,
  },
  {
    id: 'pet_dragon',
    kind: 'dragon_pet',
    name: 'Yavru Ejder',
    description: '+%22 Hız · +40 Can · +18 Vurma · +%15 Altın',
    price: 260,
    color: '#ef4444',
    accent: '#fbbf24',
    bonusHp: 40,
    bonusAtk: 18,
    speedPct: 22,
    xpPct: 10,
    coinPct: 15,
  },
  {
    id: 'pet_fairy',
    kind: 'fairy',
    name: 'Yıldız Perisi',
    description: '+%30 Hız · +65 Can · +12 Vurma · +%25 XP',
    price: 380,
    color: '#ec4899',
    accent: '#fde047',
    bonusHp: 65,
    bonusAtk: 12,
    speedPct: 30,
    xpPct: 25,
    coinPct: 15,
  },
  {
    id: 'pet_thunder_cat',
    kind: 'cat',
    name: 'Yıldırım Kedisi',
    description: '+%45 Hız · +50 Can · +22 Vurma · +%25 Altın',
    price: 540,
    color: '#06b6d4',
    accent: '#facc15',
    bonusHp: 50,
    bonusAtk: 22,
    speedPct: 45,
    xpPct: 15,
    coinPct: 25,
  },
  {
    id: 'pet_storm_owl',
    kind: 'owl',
    name: 'Fırtına Baykuşu',
    description: '+%38 Hız · +85 Can · +26 Vurma · +%30 XP',
    price: 720,
    color: '#0284c7',
    accent: '#38bdf8',
    bonusHp: 85,
    bonusAtk: 26,
    speedPct: 38,
    xpPct: 30,
    coinPct: 20,
  },
  {
    id: 'pet_fire_dragon',
    kind: 'dragon_pet',
    name: 'Ateş Ejderi',
    description: '+%40 Hız · +110 Can · +38 Vurma · +%30 Altın',
    price: 980,
    color: '#dc2626',
    accent: '#fb923c',
    bonusHp: 110,
    bonusAtk: 38,
    speedPct: 40,
    xpPct: 25,
    coinPct: 30,
  },
  {
    id: 'pet_cosmic_fairy',
    kind: 'fairy',
    name: 'Kozmik Peri',
    description: '+%55 Hız · +150 Can · +45 Vurma · +%40 XP',
    price: 1350,
    color: '#9333ea',
    accent: '#fde047',
    bonusHp: 150,
    bonusAtk: 45,
    speedPct: 55,
    xpPct: 40,
    coinPct: 35,
  },
];

export type PotionId = 'potion_hp' | 'potion_freeze' | 'potion_power';

export interface PotionDef {
  id: PotionId;
  name: string;
  description: string;
  price: number;
  color: string;
}

export const POTIONS: PotionDef[] = [
  {
    id: 'potion_hp',
    name: 'Can İksiri',
    description: 'Savaşta anında +60 can yeniler.',
    price: 30,
    color: '#10b981',
  },
  {
    id: 'potion_freeze',
    name: 'Buz İksiri',
    description: 'Rakibin düşünme hızını yavaşlatır.',
    price: 45,
    color: '#0284c7',
  },
  {
    id: 'potion_power',
    name: 'Güç İksiri',
    description: 'Bir sonraki saldırı hasarını 2 katına çıkarır.',
    price: 50,
    color: '#f97316',
  },
];

export interface DailyQuest {
  id: string;
  title: string;
  target: number;
  progress: number;
  kind: 'win' | 'boss' | 'coins';
  xpReward: number;
  coinReward: number;
  claimed: boolean;
}

export function getTodayDateKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export function buildDailyQuests(): DailyQuest[] {
  return [
    {
      id: 'dq_win3',
      title: 'Günde 3 savaş kazan',
      target: 3,
      progress: 0,
      kind: 'win',
      xpReward: 75,
      coinReward: 55,
      claimed: false,
    },
    {
      id: 'dq_boss1',
      title: 'Bugün 1 Boss yen',
      target: 1,
      progress: 0,
      kind: 'boss',
      xpReward: 110,
      coinReward: 85,
      claimed: false,
    },
    {
      id: 'dq_coins100',
      title: 'Bugün 100 altın topla',
      target: 100,
      progress: 0,
      kind: 'coins',
      xpReward: 65,
      coinReward: 60,
      claimed: false,
    },
  ];
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  coinReward: number;
  check: (hero: RpgHeroSave) => boolean;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'ach_first_win',
    title: 'İlk Zafer',
    description: 'İlk canavarını yen.',
    coinReward: 40,
    check: (h) => h.monstersDefeated + h.bossesDefeated >= 1,
  },
  {
    id: 'ach_hunter_10',
    title: 'Canavar Avcısı',
    description: 'Toplam 10 canavar yen.',
    coinReward: 100,
    check: (h) => h.monstersDefeated >= 10,
  },
  {
    id: 'ach_boss_3',
    title: 'Boss Fatihi',
    description: 'Toplam 3 Boss yen.',
    coinReward: 150,
    check: (h) => h.bossesDefeated >= 3,
  },
  {
    id: 'ach_collector',
    title: 'Koleksiyoncu',
    description: '3 ekipman veya evcil hayvan al.',
    coinReward: 90,
    check: (h) => h.ownedItems.length + h.ownedPets.length >= 3,
  },
  {
    id: 'ach_world_3',
    title: 'Diyar Gezgini',
    description: '3. Dünyanın portalını aç.',
    coinReward: 120,
    check: (h) => h.unlockedWorld >= 3,
  },
  {
    id: 'ach_level_5',
    title: 'Sayı Ustası',
    description: 'Seviye 5’e ulaş.',
    coinReward: 140,
    check: (h) => h.level >= 5,
  },
];

export interface PlayerSkill {
  id: string;
  name: string;
  description: string;
  costSp: number;
  damageMult: number;
  heal: number;
  slowEnemy: boolean;
  coinBonusPct: number;
  color: string;
}

export const PLAYER_SKILLS: PlayerSkill[] = [
  {
    id: 'star_strike',
    name: 'Yıldız Vuruşu',
    description: 'Standart güçlü saldırı.',
    costSp: 0,
    damageMult: 1.0,
    heal: 0,
    slowEnemy: false,
    coinBonusPct: 0,
    color: '#1d4ed8',
  },
  {
    id: 'fire_wave',
    name: 'Ateş Dalgası',
    description: '%50 daha fazla hasar verir.',
    costSp: 1,
    damageMult: 1.5,
    heal: 0,
    slowEnemy: false,
    coinBonusPct: 0,
    color: '#dc2626',
  },
  {
    id: 'heal_light',
    name: 'Şifa Işığı',
    description: 'Saldırırken +24 can yeniler.',
    costSp: 1,
    damageMult: 0.95,
    heal: 24,
    slowEnemy: false,
    coinBonusPct: 0,
    color: '#059669',
  },
  {
    id: 'time_freeze',
    name: 'Zaman Dondurma',
    description: 'Rakibin bir sonraki düşünme süresini uzatır.',
    costSp: 2,
    damageMult: 1.15,
    heal: 8,
    slowEnemy: true,
    coinBonusPct: 0,
    color: '#0284c7',
  },
  {
    id: 'gold_lightning',
    name: 'Altın Şimşek',
    description: 'Dev hasar verir ve +%50 ekstra altın kazandırır.',
    costSp: 2,
    damageMult: 1.85,
    heal: 0,
    slowEnemy: false,
    coinBonusPct: 50,
    color: '#d97706',
  },
];

export interface EnemySkill {
  id: string;
  name: string;
  damageMult: number;
  healSelf: number;
  color: string;
}

export const ENEMY_SKILLS: EnemySkill[] = [
  { id: 'fireball', name: 'Ateş Topu', damageMult: 1.15, healSelf: 0, color: '#dc2626' },
  { id: 'frost', name: 'Buz Dalgası', damageMult: 1.0, healSelf: 0, color: '#0284c7' },
  { id: 'double_claw', name: 'Çifte Pençe', damageMult: 1.3, healSelf: 0, color: '#9333ea' },
  { id: 'dark_bolt', name: 'Karanlık Şimşek', damageMult: 1.4, healSelf: 0, color: '#334155' },
  { id: 'drain', name: 'Can Emme', damageMult: 0.9, healSelf: 14, color: '#059669' },
];

export type EnemyKind = 'slime' | 'imp' | 'bot' | 'golem' | 'knight' | 'boss';

export type BiomeTreeType =
  | 'pine'
  | 'cactus'
  | 'snow'
  | 'candy'
  | 'mushroom'
  | 'lava'
  | 'cloud'
  | 'coral'
  | 'tower'
  | 'bamboo'
  | 'crystal'
  | 'sun'
  | 'space'
  | 'rainbow'
  | 'royal';

export interface RpgWorldDef {
  id: number;
  name: string;
  subtitle: string;
  skyColor: string;
  fogColor: string;
  groundColor: string;
  pathColor: string;
  hillColor: string;
  roofColor: string;
  treeType: BiomeTreeType;
  treeColor: string;
  treeAccent: string;
  portalColor: string;
  enemyTint: string;
  bossName: string;
  bossTint: string;
  enemyScale: number;
  rewardScale: number;
}

export const RPG_WORLDS: RpgWorldDef[] = [
  {
    id: 1,
    name: 'Zümrüt Çayır',
    subtitle: 'Başlangıç köyü ve neşeli çayırlar',
    skyColor: '#8ad8ff',
    fogColor: '#bfeaff',
    groundColor: '#69c972',
    pathColor: '#f3d999',
    hillColor: '#48b361',
    roofColor: '#d9483b',
    treeType: 'pine',
    treeColor: '#1f8f4e',
    treeAccent: '#166534',
    portalColor: '#38bdf8',
    enemyTint: '#3b82f6',
    bossName: 'Kızıl Ejder',
    bossTint: '#dc2626',
    enemyScale: 1.0,
    rewardScale: 1.0,
  },
  {
    id: 2,
    name: 'Altın Çöl',
    subtitle: 'Sıcak kum tepeleri ve kaktüs vahası',
    skyColor: '#ffd485',
    fogColor: '#ffe4ad',
    groundColor: '#e8c068',
    pathColor: '#f5e2ad',
    hillColor: '#d4a348',
    roofColor: '#0284c7',
    treeType: 'cactus',
    treeColor: '#2d8a4e',
    treeAccent: '#fbbf24',
    portalColor: '#f59e0b',
    enemyTint: '#d97706',
    bossName: 'Kum Firavunu Ejder',
    bossTint: '#b45309',
    enemyScale: 1.25,
    rewardScale: 1.3,
  },
  {
    id: 3,
    name: 'Buzul Diyarı',
    subtitle: 'Parlak kar ormanları ve buz tepeleri',
    skyColor: '#99d5ff',
    fogColor: '#d9f0ff',
    groundColor: '#dbeafe',
    pathColor: '#93c5fd',
    hillColor: '#bae6fd',
    roofColor: '#2563eb',
    treeType: 'snow',
    treeColor: '#38bdf8',
    treeAccent: '#f8fafc',
    portalColor: '#06b6d4',
    enemyTint: '#0284c7',
    bossName: 'Buz Kralı Ejder',
    bossTint: '#0369a1',
    enemyScale: 1.5,
    rewardScale: 1.55,
  },
  {
    id: 4,
    name: 'Şeker Vadisi',
    subtitle: 'Pamuk şeker ağaçları ve renkli yollar',
    skyColor: '#fbcfe8',
    fogColor: '#fce7f3',
    groundColor: '#f9a8d4',
    pathColor: '#fef3c7',
    hillColor: '#f472b6',
    roofColor: '#7c3aed',
    treeType: 'candy',
    treeColor: '#ec4899',
    treeAccent: '#fef08a',
    portalColor: '#ec4899',
    enemyTint: '#db2777',
    bossName: 'Şeker Canavarı',
    bossTint: '#be185d',
    enemyScale: 1.75,
    rewardScale: 1.8,
  },
  {
    id: 5,
    name: 'Mantar Ormanı',
    subtitle: 'Dev benekli mantarların büyülü gölgesi',
    skyColor: '#a7f3d0',
    fogColor: '#d1fae5',
    groundColor: '#34d399',
    pathColor: '#fde68a',
    hillColor: '#059669',
    roofColor: '#ef4444',
    treeType: 'mushroom',
    treeColor: '#ef4444',
    treeAccent: '#fef9c3',
    portalColor: '#10b981',
    enemyTint: '#7c3aed',
    bossName: 'Dev Mantar Ejder',
    bossTint: '#6d28d9',
    enemyScale: 2.0,
    rewardScale: 2.1,
  },
  {
    id: 6,
    name: 'Lav Kalesi',
    subtitle: 'Ateş dağları ve sıcak bazalt yollar',
    skyColor: '#fca5a5',
    fogColor: '#fed7aa',
    groundColor: '#78350f',
    pathColor: '#fb923c',
    hillColor: '#451a03',
    roofColor: '#f97316',
    treeType: 'lava',
    treeColor: '#dc2626',
    treeAccent: '#facc15',
    portalColor: '#f97316',
    enemyTint: '#ea580c',
    bossName: 'Alev Sultanı',
    bossTint: '#991b1b',
    enemyScale: 2.3,
    rewardScale: 2.4,
  },
  {
    id: 7,
    name: 'Bulut Adası',
    subtitle: 'Gökyüzünün üzerinde pamuk gibi ada',
    skyColor: '#60a5fa',
    fogColor: '#dbeafe',
    groundColor: '#f1f5f9',
    pathColor: '#bae6fd',
    hillColor: '#e2e8f0',
    roofColor: '#f59e0b',
    treeType: 'cloud',
    treeColor: '#93c5fd',
    treeAccent: '#fbbf24',
    portalColor: '#60a5fa',
    enemyTint: '#0ea5e9',
    bossName: 'Fırtına Ejderi',
    bossTint: '#1d4ed8',
    enemyScale: 2.6,
    rewardScale: 2.75,
  },
  {
    id: 8,
    name: 'Mercan Resifi',
    subtitle: 'Parıldayan deniz altı mercan bahçesi',
    skyColor: '#22d3ee',
    fogColor: '#67e8f9',
    groundColor: '#0e7490',
    pathColor: '#67e8f9',
    hillColor: '#155e75',
    roofColor: '#fb7185',
    treeType: 'coral',
    treeColor: '#f43f5e',
    treeAccent: '#fde047',
    portalColor: '#14b8a6',
    enemyTint: '#06b6d4',
    bossName: 'Mercan Muhafızı',
    bossTint: '#e11d48',
    enemyScale: 2.95,
    rewardScale: 3.1,
  },
  {
    id: 9,
    name: 'Gece Kulesi',
    subtitle: 'Yıldızlı gece göğünde mor çayırlar',
    skyColor: '#312e81',
    fogColor: '#4338ca',
    groundColor: '#4c1d95',
    pathColor: '#c4b5fd',
    hillColor: '#3730a3',
    roofColor: '#fbbf24',
    treeType: 'tower',
    treeColor: '#6366f1',
    treeAccent: '#fde047',
    portalColor: '#a855f7',
    enemyTint: '#8b5cf6',
    bossName: 'Ay Gölgesi Ejderi',
    bossTint: '#4f46e5',
    enemyScale: 3.3,
    rewardScale: 3.45,
  },
  {
    id: 10,
    name: 'Bambu Tepesi',
    subtitle: 'Huzurlu sisli bambu korusu',
    skyColor: '#bef264',
    fogColor: '#ecfccb',
    groundColor: '#84cc16',
    pathColor: '#fef08a',
    hillColor: '#4d7c0f',
    roofColor: '#dc2626',
    treeType: 'bamboo',
    treeColor: '#15803d',
    treeAccent: '#a3e635',
    portalColor: '#22c55e',
    enemyTint: '#16a34a',
    bossName: 'Yeşim Ejderha',
    bossTint: '#166534',
    enemyScale: 3.7,
    rewardScale: 3.85,
  },
  {
    id: 11,
    name: 'Kristal Mağara',
    subtitle: 'Parlayan elmas ve safir sütunlar',
    skyColor: '#7dd3fc',
    fogColor: '#a5f3fc',
    groundColor: '#334155',
    pathColor: '#7dd3fc',
    hillColor: '#1e293b',
    roofColor: '#06b6d4',
    treeType: 'crystal',
    treeColor: '#38bdf8',
    treeAccent: '#e0f2fe',
    portalColor: '#0ea5e9',
    enemyTint: '#06b6d4',
    bossName: 'Elmas Golem Boss',
    bossTint: '#0284c7',
    enemyScale: 4.1,
    rewardScale: 4.3,
  },
  {
    id: 12,
    name: 'Güneş Tapınağı',
    subtitle: 'Altın sütunlu görkemli güneş vadisi',
    skyColor: '#fde047',
    fogColor: '#fef9c3',
    groundColor: '#f59e0b',
    pathColor: '#fef3c7',
    hillColor: '#b45309',
    roofColor: '#dc2626',
    treeType: 'sun',
    treeColor: '#fbbf24',
    treeAccent: '#f97316',
    portalColor: '#eab308',
    enemyTint: '#ea580c',
    bossName: 'Güneş Anka Boss',
    bossTint: '#c2410c',
    enemyScale: 4.55,
    rewardScale: 4.75,
  },
  {
    id: 13,
    name: 'Uzay İstasyonu',
    subtitle: 'Galaksi manzaralı yıldız platformu',
    skyColor: '#0f172a',
    fogColor: '#1e293b',
    groundColor: '#475569',
    pathColor: '#94a3b8',
    hillColor: '#334155',
    roofColor: '#38bdf8',
    treeType: 'space',
    treeColor: '#38bdf8',
    treeAccent: '#f472b6',
    portalColor: '#22d3ee',
    enemyTint: '#0ea5e9',
    bossName: 'Galaksi Robot Boss',
    bossTint: '#ec4899',
    enemyScale: 5.05,
    rewardScale: 5.3,
  },
  {
    id: 14,
    name: 'Gökkuşağı Şatosu',
    subtitle: 'Tüm renklerin dans ettiği masal diyarı',
    skyColor: '#c4b5fd',
    fogColor: '#fae8ff',
    groundColor: '#a7f3d0',
    pathColor: '#fef08a',
    hillColor: '#f9a8d4',
    roofColor: '#f43f5e',
    treeType: 'rainbow',
    treeColor: '#a855f7',
    treeAccent: '#22d3ee',
    portalColor: '#f43f5e',
    enemyTint: '#ec4899',
    bossName: 'Prizma Ejder',
    bossTint: '#9333ea',
    enemyScale: 5.6,
    rewardScale: 5.9,
  },
  {
    id: 15,
    name: 'Sonsuz Taç Sarayı',
    subtitle: 'Büyük final! Bilge Krallığın zirvesi',
    skyColor: '#fef08a',
    fogColor: '#fde68a',
    groundColor: '#e2e8f0',
    pathColor: '#fbbf24',
    hillColor: '#cbd5e1',
    roofColor: '#b91c1c',
    treeType: 'royal',
    treeColor: '#eab308',
    treeAccent: '#b91c1c',
    portalColor: '#fbbf24',
    enemyTint: '#b91c1c',
    bossName: 'Sonsuz Sayı İmparatoru',
    bossTint: '#991b1b',
    enemyScale: 6.3,
    rewardScale: 6.8,
  },
];

// Expand Sayı Krallığı seamlessly from 16 to 100 worlds with rich cycling biomes & unique Turkish names
const EXTRA_WORLD_THEMES: {
  treeType: BiomeTreeType;
  sky: string;
  fog: string;
  ground: string;
  path: string;
  hill: string;
  roof: string;
  tree: string;
  accent: string;
  portal: string;
  enemy: string;
  bossTint: string;
  regionLabel: string;
}[] = [
  { treeType: 'pine', sky: '#7dd3fc', fog: '#bae6fd', ground: '#3f9b5b', path: '#e8d29d', hill: '#2b7040', roof: '#c2410c', tree: '#14532d', accent: '#16a34a', portal: '#22c55e', enemy: '#15803d', bossTint: '#166534', regionLabel: 'Zümrüt Orman' },
  { treeType: 'cactus', sky: '#fdba74', fog: '#fed7aa', ground: '#d6a456', path: '#f5e1b5', hill: '#b37e32', roof: '#0369a1', tree: '#2f855a', accent: '#f59e0b', portal: '#d97706', enemy: '#b45309', bossTint: '#92400e', regionLabel: 'Kızıl Çöl' },
  { treeType: 'snow', sky: '#93c5fd', fog: '#dbeafe', ground: '#cbd5e1', path: '#94a3b8', hill: '#93c5fd', roof: '#1d4ed8', tree: '#0ea5e9', accent: '#f8fafc', portal: '#38bdf8', enemy: '#0284c7', bossTint: '#0369a1', regionLabel: 'Kuzey Buzulu' },
  { treeType: 'candy', sky: '#f9a8d4', fog: '#fce7f3', ground: '#f472b6', path: '#fef3c7', hill: '#db2777', roof: '#6d28d9', tree: '#ec4899', accent: '#fde047', portal: '#f43f5e', enemy: '#be185d', bossTint: '#9d174d', regionLabel: 'Pamuk Şeker' },
  { treeType: 'mushroom', sky: '#6ee7b7', fog: '#a7f3d0', ground: '#10b981', path: '#fde68a', hill: '#047857', roof: '#dc2626', tree: '#ef4444', accent: '#fef08a', portal: '#059669', enemy: '#7c3aed', bossTint: '#5b21b6', regionLabel: 'Mantar Vadisi' },
  { treeType: 'lava', sky: '#fb7185', fog: '#fda4af', ground: '#5c2d16', path: '#f97316', hill: '#3b1808', roof: '#ea580c', tree: '#b91c1c', accent: '#facc15', portal: '#f97316', enemy: '#dc2626', bossTint: '#7f1d1d', regionLabel: 'Magma Kalesi' },
  { treeType: 'cloud', sky: '#60a5fa', fog: '#dbeafe', ground: '#e2e8f0', path: '#bae6fd', hill: '#cbd5e1', roof: '#d97706', tree: '#60a5fa', accent: '#fbbf24', portal: '#38bdf8', enemy: '#2563eb', bossTint: '#1e3a8a', regionLabel: 'Gökyüzü Adası' },
  { treeType: 'coral', sky: '#06b6d4', fog: '#67e8f9', ground: '#0f766e', path: '#5eead4', hill: '#115e59', roof: '#e11d48', tree: '#fb7185', accent: '#fde047', portal: '#14b8a6', enemy: '#0d9488', bossTint: '#be123c', regionLabel: 'Mercan Derini' },
  { treeType: 'tower', sky: '#1e1b4b', fog: '#312e81', ground: '#3b0764', path: '#a78bfa', hill: '#2e1065', roof: '#eab308', tree: '#6366f1', accent: '#fde047', portal: '#a855f7', enemy: '#7c3aed', bossTint: '#4c1d95', regionLabel: 'Yıldız Kulesi' },
  { treeType: 'bamboo', sky: '#a3e635', fog: '#d9f99d', ground: '#65a30d', path: '#fef08a', hill: '#3f6212', roof: '#b91c1c', tree: '#15803d', accent: '#bef264', portal: '#22c55e', enemy: '#166534', bossTint: '#14532d', regionLabel: 'Yeşim Koru' },
  { treeType: 'crystal', sky: '#38bdf8', fog: '#bae6fd', ground: '#1e293b', path: '#7dd3fc', hill: '#0f172a', roof: '#0891b2', tree: '#22d3ee', accent: '#e0f2fe', portal: '#06b6d4', enemy: '#0284c7', bossTint: '#0c4a6e', regionLabel: 'Safir Mağara' },
  { treeType: 'sun', sky: '#facc15', fog: '#fef08a', ground: '#d97706', path: '#fde68a', hill: '#92400e', roof: '#b91c1c', tree: '#f59e0b', accent: '#ea580c', portal: '#eab308', enemy: '#c2410c', bossTint: '#7c2d12', regionLabel: 'Altın Tapınak' },
  { treeType: 'space', sky: '#020617', fog: '#0f172a', ground: '#334155', path: '#64748b', hill: '#1e293b', roof: '#0ea5e9', tree: '#38bdf8', accent: '#e879f9', portal: '#22d3ee', enemy: '#6366f1', bossTint: '#db2777', regionLabel: 'Galaksi Üssü' },
  { treeType: 'rainbow', sky: '#a78bfa', fog: '#e9d5ff', ground: '#6ee7b7', path: '#fde047', hill: '#f472b6', roof: '#e11d48', tree: '#9333ea', accent: '#22d3ee', portal: '#ec4899', enemy: '#8b5cf6', bossTint: '#7e22ce', regionLabel: 'Prizma Şatosu' },
  { treeType: 'royal', sky: '#fde047', fog: '#fef9c3', ground: '#cbd5e1', path: '#f59e0b', hill: '#94a3b8', roof: '#991b1b', tree: '#ca8a04', accent: '#dc2626', portal: '#f59e0b', enemy: '#b91c1c', bossTint: '#7f1d1d', regionLabel: 'Taç Sarayı' },
];

const EXTRA_WORLD_PREFIXES = [
  'Kadim', 'Büyülü', 'Gizemli', 'Işıklı', 'Gölge', 'Efsane',
  'Sonsuz', 'Fırtına', 'Zaman', 'Kozmik', 'Kraliyet', 'Rüya',
];

const EXTRA_BOSS_TITLES = [
  'Hükümdar', 'Ejderi', 'Muhafızı', 'Golemi', 'İmparatoru', 'Titanı',
  'Şövalyesi', 'Büyücüsü', 'Lordu', 'Ankası',
];

for (let id = 16; id <= 100; id += 1) {
  const theme = EXTRA_WORLD_THEMES[(id - 16) % EXTRA_WORLD_THEMES.length];
  const tier = Math.floor((id - 16) / EXTRA_WORLD_THEMES.length);
  const prefix = EXTRA_WORLD_PREFIXES[(id * 3 + tier) % EXTRA_WORLD_PREFIXES.length];
  const bossTitle = EXTRA_BOSS_TITLES[(id * 7 + tier) % EXTRA_BOSS_TITLES.length];
  const isMilestone = id % 10 === 0;
  const step = id - 15;
  RPG_WORLDS.push({
    id,
    name: `${prefix} ${theme.regionLabel} ${id === 100 ? 'Zirvesi' : id > 30 ? `#${id}` : ''}`.trim(),
    subtitle: isMilestone
      ? `${id}. Dünya — Büyük Bölüm Boss Arenası!`
      : `${prefix} ${theme.regionLabel.toLowerCase()} toprakları (${id}/100)`,
    skyColor: theme.sky,
    fogColor: theme.fog,
    groundColor: theme.ground,
    pathColor: theme.path,
    hillColor: theme.hill,
    roofColor: theme.roof,
    treeType: theme.treeType,
    treeColor: theme.tree,
    treeAccent: theme.accent,
    portalColor: theme.portal,
    enemyTint: theme.enemy,
    bossName: id === 100 ? 'Mutlak Sayı Tanrısı' : `${prefix} ${theme.regionLabel.split(' ')[0]} ${bossTitle}`,
    bossTint: theme.bossTint,
    enemyScale: Number((6.3 + step * 0.55 + Math.floor(step / 10) * 1.4).toFixed(2)),
    rewardScale: Number((6.8 + step * 0.62 + Math.floor(step / 10) * 1.5).toFixed(2)),
  });
}

export interface RpgEnemyTemplate {
  id: string;
  name: string;
  kind: EnemyKind;
  isBoss: boolean;
  x: number;
  z: number;
  tint: string;
  baseHp: number;
  baseAtk: number;
  xpReward: number;
  coinReward: number;
  thinkSec: number;
  worldId: number;
}

export function getEnemiesForWorld(world: RpgWorldDef): RpgEnemyTemplate[] {
  const s = world.enemyScale;
  const r = world.rewardScale;
  return [
    {
      id: `w${world.id}_slime`,
      name: `Kesir Slime`,
      kind: 'slime',
      isBoss: false,
      x: 2,
      z: -6.5,
      tint: world.enemyTint,
      baseHp: Math.round(58 * s),
      baseAtk: Math.round(13 * (0.85 + s * 0.15)),
      xpReward: Math.round(28 * r),
      coinReward: Math.round(24 * r),
      thinkSec: Math.max(6.2, 11.2 - world.id * 0.25),
      worldId: world.id,
    },
    {
      id: `w${world.id}_imp`,
      name: `Sayı Cini`,
      kind: 'imp',
      isBoss: false,
      x: 6.5,
      z: 3.5,
      tint: '#8b5cf6',
      baseHp: Math.round(68 * s),
      baseAtk: Math.round(15 * (0.85 + s * 0.15)),
      xpReward: Math.round(34 * r),
      coinReward: Math.round(28 * r),
      thinkSec: Math.max(6, 10.6 - world.id * 0.25),
      worldId: world.id,
    },
    {
      id: `w${world.id}_bot`,
      name: `İşlem Botu`,
      kind: 'bot',
      isBoss: false,
      x: 1.5,
      z: 8.5,
      tint: '#64748b',
      baseHp: Math.round(78 * s),
      baseAtk: Math.round(16 * (0.85 + s * 0.15)),
      xpReward: Math.round(38 * r),
      coinReward: Math.round(32 * r),
      thinkSec: Math.max(5.8, 10.2 - world.id * 0.25),
      worldId: world.id,
    },
    {
      id: `w${world.id}_golem`,
      name: `Taş Golem`,
      kind: 'golem',
      isBoss: false,
      x: 9.2,
      z: -5.2,
      tint: '#78716c',
      baseHp: Math.round(92 * s),
      baseAtk: Math.round(18 * (0.85 + s * 0.15)),
      xpReward: Math.round(45 * r),
      coinReward: Math.round(38 * r),
      thinkSec: Math.max(5.6, 9.8 - world.id * 0.22),
      worldId: world.id,
    },
    {
      id: `w${world.id}_knight`,
      name: `Zeka Şövalyesi`,
      kind: 'knight',
      isBoss: false,
      x: 8.8,
      z: 8.6,
      tint: '#334155',
      baseHp: Math.round(102 * s),
      baseAtk: Math.round(19 * (0.85 + s * 0.15)),
      xpReward: Math.round(52 * r),
      coinReward: Math.round(44 * r),
      thinkSec: Math.max(5.5, 9.5 - world.id * 0.22),
      worldId: world.id,
    },
    {
      id: `w${world.id}_slime2`,
      name: `Mini Bölme Slime`,
      kind: 'slime',
      isBoss: false,
      x: -4.2,
      z: 9.5,
      tint: world.portalColor,
      baseHp: Math.round(62 * s),
      baseAtk: Math.round(14 * (0.85 + s * 0.15)),
      xpReward: Math.round(31 * r),
      coinReward: Math.round(26 * r),
      thinkSec: Math.max(6.2, 11 - world.id * 0.25),
      worldId: world.id,
    },
    {
      id: `w${world.id}_boss`,
      name: `${world.bossName} (Boss)`,
      kind: 'boss',
      isBoss: true,
      x: 13.5,
      z: 0.4,
      tint: world.bossTint,
      baseHp: Math.round(150 * s),
      baseAtk: Math.round(22 * (0.85 + s * 0.16)),
      xpReward: Math.round(100 * r),
      coinReward: Math.round(80 * r),
      thinkSec: Math.max(5.0, 8.8 - world.id * 0.22),
      worldId: world.id,
    },
  ];
}

export interface RpgQuest {
  chapter: number;
  targetType: 'monster' | 'boss';
  targetCount: number;
  progress: number;
  title: string;
  description: string;
  xpReward: number;
  coinReward: number;
  spReward: number;
  claimed: boolean;
}

export interface RpgHeroSave {
  created: boolean;
  name: string;
  gender: HeroGender;
  hairStyle: HairStyle;
  hairColor: string;
  outfitColor: string;
  grade: GradeId;
  selectedUnits: string[];
  level: number;
  xp: number;
  coins: number;
  skillPoints: number;
  ownedItems: string[];
  equippedOutfit: string | null;
  equippedHat: string | null;
  equippedWeapon: string | null;
  unlockedSkills: string[];
  monstersDefeated: number;
  bossesDefeated: number;
  currentWorld: number;
  unlockedWorld: number;
  defeatedBossWorlds: number[];
  defeatedEnemyIds: string[];
  ownedPets: string[];
  equippedPet: string | null;
  potions: Record<PotionId, number>;
  dailyDate: string;
  dailyQuests: DailyQuest[];
  claimedAchievements: string[];
  lastX: number;
  lastZ: number;
  quest: RpgQuest;
}

export function xpNeededForLevel(level: number): number {
  return 60 + (level - 1) * 45;
}

export function computeHeroStats(hero: RpgHeroSave): {
  maxHp: number;
  atk: number;
  speedPct: number;
  xpBonusPct: number;
  coinBonusPct: number;
} {
  let maxHp = 100 + (hero.level - 1) * 20;
  let atk = 24 + (hero.level - 1) * 6;
  let speedPct = 0;
  let xpBonusPct = 0;
  let coinBonusPct = 0;

  const equippedIds = [hero.equippedOutfit, hero.equippedHat, hero.equippedWeapon].filter(
    (id): id is string => Boolean(id)
  );
  for (const id of equippedIds) {
    const item = SHOP_ITEMS.find((i) => i.id === id);
    if (item) {
      maxHp += item.bonusHp;
      atk += item.bonusAtk;
      xpBonusPct += item.xpPct;
      coinBonusPct += item.coinPct;
    }
  }

  if (hero.equippedPet) {
    const pet = PETS.find((p) => p.id === hero.equippedPet);
    if (pet) {
      maxHp += pet.bonusHp;
      atk += pet.bonusAtk;
      speedPct += pet.speedPct;
      xpBonusPct += pet.xpPct;
      coinBonusPct += pet.coinPct;
    }
  }
  return { maxHp, atk, speedPct, xpBonusPct, coinBonusPct };
}

export function buildQuest(chapter: number, unitWord: string, worldName?: string): RpgQuest {
  const isBossStep = chapter % 2 === 0;
  const where = worldName ? `${worldName} diyarındaki` : 'bu diyardaki';
  if (isBossStep) {
    return {
      chapter,
      targetType: 'boss',
      targetCount: 1,
      progress: 0,
      title: `Görev ${chapter}: Diyar Boss’unu Yen`,
      description: `Hoş geldin cesur kahraman! ${where} dev Boss’u ${unitWord} sorularıyla yen. Böylece hem +1 özel Yetenek Puanı kazanacaksın hem de bir sonraki dünyanın portalı açılacak!`,
      xpReward: 95 + chapter * 35,
      coinReward: 75 + chapter * 28,
      spReward: 1,
      claimed: false,
    };
  }
  const need = Math.min(5, 2 + Math.floor(chapter / 2));
  return {
    chapter,
    targetType: 'monster',
    targetCount: need,
    progress: 0,
    title: `Görev ${chapter}: ${need} Canavar Yen`,
    description: `Dinle beni küçük bilgin! ${where} ${need} tane canavarı ${unitWord} sorularıyla yenip bana dön. Seni güzel bir ödül bekliyor!`,
    xpReward: 55 + chapter * 25,
    coinReward: 45 + chapter * 20,
    spReward: 0,
    claimed: false,
  };
}
