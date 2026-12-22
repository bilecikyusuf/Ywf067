import { buildQuest, type RpgHeroSave } from '../types/rpg';

const RPG_SAVE_KEY = 'sayi_kralligi_save_v1';

export function createDefaultHero(): RpgHeroSave {
  return {
    created: false,
    name: 'Kahraman',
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
    quest: buildQuest(1, 'Rasyonel & Tam Sayı'),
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
      selectedUnits: Array.isArray(parsed.selectedUnits) ? parsed.selectedUnits : [],
      ownedItems: Array.isArray(parsed.ownedItems) ? parsed.ownedItems : [],
      unlockedSkills:
        Array.isArray(parsed.unlockedSkills) && parsed.unlockedSkills.length > 0
          ? parsed.unlockedSkills
          : ['star_strike'],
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
