import type { GradeId } from './curriculum';

export type HairStyle = 'short' | 'curly' | 'long' | 'spiky' | 'bun';

export const HAIR_STYLES: { id: HairStyle; label: string }[] = [
  { id: 'short', label: 'Kısa' },
  { id: 'curly', label: 'Kıvırcık' },
  { id: 'long', label: 'Uzun' },
  { id: 'spiky', label: 'Dikenli' },
  { id: 'bun', label: 'Topuz' },
];

export const HAIR_COLORS: { id: string; label: string; hex: string }[] = [
  { id: 'brown', label: 'Kestane', hex: '#6b3e26' },
  { id: 'blonde', label: 'Altın', hex: '#d99b26' },
  { id: 'black', label: 'Siyah', hex: '#1f2937' },
  { id: 'blue', label: 'Mavi', hex: '#1d4ed8' },
  { id: 'red', label: 'Kızıl', hex: '#dc2626' },
  { id: 'purple', label: 'Mor', hex: '#7c3aed' },
];

export const OUTFIT_COLORS: { id: string; label: string; hex: string }[] = [
  { id: 'emerald', label: 'Zümrüt', hex: '#059669' },
  { id: 'cobalt', label: 'Kobalt', hex: '#1d4ed8' },
  { id: 'crimson', label: 'Kırmızı', hex: '#dc2626' },
  { id: 'amber', label: 'Kehribar', hex: '#d97706' },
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
    description: '+35 Can, +%10 XP',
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

export type EnemyKind = 'slime' | 'imp' | 'bot' | 'boss';

export interface RpgEnemyTemplate {
  id: string;
  name: string;
  kind: EnemyKind;
  isBoss: boolean;
  x: number;
  y: number;
  baseHp: number;
  baseAtk: number;
  xpReward: number;
  coinReward: number;
  thinkSec: number;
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
  quest: RpgQuest;
}

export function xpNeededForLevel(level: number): number {
  return 60 + (level - 1) * 45;
}

export function computeHeroStats(hero: RpgHeroSave): {
  maxHp: number;
  atk: number;
  xpBonusPct: number;
  coinBonusPct: number;
} {
  let maxHp = 100 + (hero.level - 1) * 18;
  let atk = 24 + (hero.level - 1) * 5;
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
  return { maxHp, atk, xpBonusPct, coinBonusPct };
}

export function buildQuest(chapter: number, unitWord: string): RpgQuest {
  const isBossStep = chapter % 2 === 0;
  if (isBossStep) {
    return {
      chapter,
      targetType: 'boss',
      targetCount: 1,
      progress: 0,
      title: `Görev ${chapter}: Orman Muhafızı Boss’u`,
      description: `Bilge Dede diyor ki: "${unitWord} sorularıyla güçlenen Boss’u yen ve özel Yetenek Puanı kazan!"`,
      xpReward: 95 + chapter * 35,
      coinReward: 70 + chapter * 25,
      spReward: 1,
      claimed: false,
    };
  }
  const need = Math.min(4, 2 + Math.floor(chapter / 2));
  return {
    chapter,
    targetType: 'monster',
    targetCount: need,
    progress: 0,
    title: `Görev ${chapter}: ${need} Canavar Yen`,
    description: `Bilge Dede diyor ki: "${need} tane ${unitWord} canavarını yen; sonra bana dön ve ödülünü al!"`,
    xpReward: 55 + chapter * 25,
    coinReward: 45 + chapter * 18,
    spReward: 0,
    claimed: false,
  };
}
