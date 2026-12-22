import { RPG_WORLDS, buildQuest, type RpgHeroSave } from '../types/rpg';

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
    return {
      ...base,
      ...parsed,
      gender: parsed.gender === 'girl' || parsed.gender === 'boy' ? parsed.gender : 'boy',
      selectedUnits: Array.isArray(parsed.selectedUnits) ? parsed.selectedUnits : [],
      ownedItems: Array.isArray(parsed.ownedItems) ? parsed.ownedItems : [],
      unlockedSkills:
        Array.isArray(parsed.unlockedSkills) && parsed.unlockedSkills.length > 0
          ? parsed.unlockedSkills
          : ['star_strike'],
      defeatedBossWorlds: Array.isArray(parsed.defeatedBossWorlds)
        ? parsed.defeatedBossWorlds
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
