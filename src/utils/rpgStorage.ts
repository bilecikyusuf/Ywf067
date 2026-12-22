import {
  RPG_WORLDS,
  buildDailyQuests,
  buildQuest,
  getTodayDateKey,
  type RpgHeroSave,
} from '../types/rpg';

const RPG_SAVE_KEY = 'sayi_kralligi_save_v1';

export function createDefaultHero(): RpgHeroSave {
  return {
    created: false,
    name: 'Kahraman',
    gender: 'boy',
    hairStyle: 'short',
    hairColor: '#6b3e26',
    outfitColor: '#059669',
    grade: 7,
    selectedUnits: [],
    level: 1,
    xp: 0,
    coins: 30,
    skillPoints: 0,
    ownedItems: [],
    equippedOutfit: null,
    equippedHat: null,
    equippedWeapon: null,
    unlockedSkills: ['star_strike'],
    monstersDefeated: 0,
    bossesDefeated: 0,
    currentWorld: 1,
    unlockedWorld: 1,
    defeatedBossWorlds: [],
    defeatedEnemyIds: [],
    ownedPets: [],
    equippedPet: null,
    potions: {
      potion_hp: 2,
      potion_freeze: 1,
      potion_power: 1,
    },
    dailyDate: getTodayDateKey(),
    dailyQuests: buildDailyQuests(),
    claimedAchievements: [],
    lastX: -3.5,
    lastZ: 1.5,
    quest: buildQuest(1, 'Rasyonel & Tam Sayı', RPG_WORLDS[0].name),
  };
}

export function loadRpgHero(): RpgHeroSave {
  try {
    const raw = localStorage.getItem(RPG_SAVE_KEY);
    if (!raw) return createDefaultHero();
    const parsed = JSON.parse(raw) as Partial<RpgHeroSave>;
    const base = createDefaultHero();
    const today = getTodayDateKey();
    const sameDay = parsed.dailyDate === today && Array.isArray(parsed.dailyQuests);

    return {
      ...base,
      ...parsed,
      gender: parsed.gender === 'girl' || parsed.gender === 'boy' ? parsed.gender : 'boy',
      selectedUnits: Array.isArray(parsed.selectedUnits) ? parsed.selectedUnits : [],
      ownedItems: Array.isArray(parsed.ownedItems) ? parsed.ownedItems : [],
      ownedPets: Array.isArray(parsed.ownedPets) ? parsed.ownedPets : [],
      equippedPet: typeof parsed.equippedPet === 'string' ? parsed.equippedPet : null,
      potions: {
        potion_hp: parsed.potions?.potion_hp ?? base.potions.potion_hp,
        potion_freeze: parsed.potions?.potion_freeze ?? base.potions.potion_freeze,
        potion_power: parsed.potions?.potion_power ?? base.potions.potion_power,
      },
      dailyDate: today,
      dailyQuests: sameDay ? parsed.dailyQuests! : buildDailyQuests(),
      claimedAchievements: Array.isArray(parsed.claimedAchievements)
        ? parsed.claimedAchievements
        : [],
      unlockedSkills:
        Array.isArray(parsed.unlockedSkills) && parsed.unlockedSkills.length > 0
          ? parsed.unlockedSkills
          : ['star_strike'],
      defeatedBossWorlds: Array.isArray(parsed.defeatedBossWorlds)
        ? parsed.defeatedBossWorlds
        : [],
      defeatedEnemyIds: Array.isArray(parsed.defeatedEnemyIds)
        ? parsed.defeatedEnemyIds
        : [],
      currentWorld:
        typeof parsed.currentWorld === 'number'
          ? Math.max(1, Math.min(RPG_WORLDS.length, parsed.currentWorld))
          : 1,
      unlockedWorld:
        typeof parsed.unlockedWorld === 'number'
          ? Math.max(1, Math.min(RPG_WORLDS.length, parsed.unlockedWorld))
          : 1,
      lastX: typeof parsed.lastX === 'number' ? parsed.lastX : base.lastX,
      lastZ: typeof parsed.lastZ === 'number' ? parsed.lastZ : base.lastZ,
      quest: parsed.quest ?? base.quest,
    };
  } catch {
    return createDefaultHero();
  }
}

export function saveRpgHero(hero: RpgHeroSave): void {
  try {
    localStorage.setItem(RPG_SAVE_KEY, JSON.stringify(hero));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetRpgHero(): RpgHeroSave {
  try {
    localStorage.removeItem(RPG_SAVE_KEY);
  } catch {
    // Ignore storage errors
  }
  return createDefaultHero();
}
