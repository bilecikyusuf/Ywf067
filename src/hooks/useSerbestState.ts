import { useCallback, useEffect, useRef, useState } from 'react';
import { apiFetch, setAppSession, type AppAuthUser } from '../lib/appAuth';
import { OUTFIT_CATALOG, SERBEST_QUESTS } from '../data/serbestCatalog';

export type FloorStyle = 'wood' | 'marble' | 'carpet' | 'checker';

export interface SerbestSaveData {
  username: string;
  coins: number;
  xp: number;
  level: number;
  eps: number;
  psm: number;
  gems: number;
  quizScore: number;
  monstersDefeated: number;
  unlockedDistrict: number;
  selectedOutfitId: string;
  ownedOutfits: string[];
  selectedCarId: string;
  ownedCars: string[];
  questProgress: Record<string, number>;
  claimedQuests: string[];
  houseName: string;
  houseWallColor: string;
  houseRoofColor: string;
  houseBedColor: string;
  houseFloorStyle: FloorStyle;
  houseLevel: number;
}

const SAVE_KEY = 'serbest_dunya_save_v2';

function defaultOwnedOutfits(): string[] {
  return OUTFIT_CATALOG.filter((o) => o.priceCoins === 0 && o.priceEps === 0).map((o) => o.id);
}

export function createDefaultSerbestSave(): SerbestSaveData {
  return {
    username: 'Oyuncu',
    coins: 40,
    xp: 0,
    level: 1,
    eps: 5,
    psm: 2,
    gems: 2,
    quizScore: 0,
    monstersDefeated: 0,
    unlockedDistrict: 1,
    selectedOutfitId: OUTFIT_CATALOG[0].id,
    ownedOutfits: defaultOwnedOutfits(),
    selectedCarId: 'car_red',
    ownedCars: ['car_red'],
    questProgress: {},
    claimedQuests: [],
    houseName: 'Benim Evim',
    houseWallColor: '#fef3c7',
    houseRoofColor: '#ef4444',
    houseBedColor: '#3b82f6',
    houseFloorStyle: 'wood',
    houseLevel: 1,
  };
}

function loadLocalSave(): SerbestSaveData {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SerbestSaveData>;
      const base = createDefaultSerbestSave();
      return {
        ...base,
        ...parsed,
        ownedOutfits:
          Array.isArray(parsed.ownedOutfits) && parsed.ownedOutfits.length > 0
            ? parsed.ownedOutfits
            : base.ownedOutfits,
        ownedCars:
          Array.isArray(parsed.ownedCars) && parsed.ownedCars.length > 0
            ? parsed.ownedCars
            : base.ownedCars,
      };
    }
  } catch {
    // ignore storage errors
  }
  return createDefaultSerbestSave();
}

function saveLocal(data: SerbestSaveData): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
}

function sanitizeUsername(raw: string): string {
  return raw.trim().slice(0, 24).replace(/[^\p{L}\p{N}_\- ]/gu, '') || 'Oyuncu';
}

interface AuthResp {
  token?: string;
  user?: AppAuthUser;
  error?: string;
}

export function useSerbestState(authUser: AppAuthUser | null) {
  const [data, setData] = useState<SerbestSaveData>(() => loadLocalSave());
  const [cloudStatus, setCloudStatus] = useState<'local' | 'syncing' | 'synced' | 'error'>('local');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const dataRef = useRef(data);
  dataRef.current = data;
  const saveTimerRef = useRef<number | null>(null);

  // Strictly verified server-side Founder status (only the claimed Ywf067 account!)
  const isAdmin = Boolean(authUser?.isFounder);
  const founderLabel = isAdmin ? 'Kurucu (Ywf067)' : null;

  const pushToCloud = useCallback(async (next: SerbestSaveData) => {
    setCloudStatus('syncing');
    try {
      const res = await apiFetch('/api/profile', {
        method: 'PUT',
        body: JSON.stringify(next),
      });
      setCloudStatus(res.ok ? 'synced' : 'error');
    } catch {
      setCloudStatus('error');
    }
  }, []);

  const updateSave = useCallback(
    (updater: (prev: SerbestSaveData) => SerbestSaveData) => {
      setData((prev) => {
        const next = updater(prev);
        dataRef.current = next;
        saveLocal(next);
        if (authUser && !authUser.isAnonymous) {
          if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
          saveTimerRef.current = window.setTimeout(() => {
            void pushToCloud(dataRef.current);
          }, 1200);
        }
        return next;
      });
    },
    [authUser, pushToCloud]
  );

  // Pull server profile on sign-in (PC <-> Smartboard sync, zero Firebase!)
  useEffect(() => {
    if (!authUser) {
      setCloudStatus('local');
      return;
    }
    if (authUser.isAnonymous) {
      setCloudStatus('local');
      setData((prev) => {
        const next = { ...prev, username: sanitizeUsername(authUser.displayName) };
        dataRef.current = next;
        saveLocal(next);
        return next;
      });
      return;
    }
    let active = true;
    const pull = async () => {
      setCloudStatus('syncing');
      try {
        const res = await apiFetch<{ profile?: Partial<SerbestSaveData> | null }>('/api/profile');
        if (!active) return;
        const p = res.data.profile;
        if (res.ok && p) {
          setData((prev) => {
            const merged: SerbestSaveData = {
              ...prev,
              username: typeof p.username === 'string' ? p.username : authUser.displayName || prev.username,
              coins: typeof p.coins === 'number' ? Math.max(prev.coins, p.coins) : prev.coins,
              xp: typeof p.xp === 'number' ? Math.max(prev.xp, p.xp) : prev.xp,
              level: typeof p.level === 'number' ? Math.max(prev.level, p.level) : prev.level,
              eps: typeof p.eps === 'number' ? Math.max(prev.eps, p.eps) : prev.eps,
              psm: typeof p.psm === 'number' ? Math.max(prev.psm, p.psm) : prev.psm,
              gems: typeof p.gems === 'number' ? Math.max(prev.gems, p.gems) : prev.gems,
              quizScore: typeof p.quizScore === 'number' ? Math.max(prev.quizScore, p.quizScore) : prev.quizScore,
              monstersDefeated:
                typeof p.monstersDefeated === 'number'
                  ? Math.max(prev.monstersDefeated, p.monstersDefeated)
                  : prev.monstersDefeated,
              unlockedDistrict:
                typeof p.unlockedDistrict === 'number'
                  ? Math.max(prev.unlockedDistrict, p.unlockedDistrict)
                  : prev.unlockedDistrict,
              selectedOutfitId:
                typeof p.selectedOutfitId === 'string' ? p.selectedOutfitId : prev.selectedOutfitId,
              ownedOutfits:
                Array.isArray(p.ownedOutfits) && p.ownedOutfits.length > 0
                  ? Array.from(new Set([...prev.ownedOutfits, ...p.ownedOutfits]))
                  : prev.ownedOutfits,
              selectedCarId: typeof p.selectedCarId === 'string' ? p.selectedCarId : prev.selectedCarId,
              ownedCars:
                Array.isArray(p.ownedCars) && p.ownedCars.length > 0
                  ? Array.from(new Set([...prev.ownedCars, ...p.ownedCars]))
                  : prev.ownedCars,
              questProgress:
                p.questProgress && typeof p.questProgress === 'object'
                  ? { ...prev.questProgress, ...p.questProgress }
                  : prev.questProgress,
              claimedQuests: Array.isArray(p.claimedQuests)
                ? Array.from(new Set([...prev.claimedQuests, ...p.claimedQuests]))
                : prev.claimedQuests,
              houseName: typeof p.houseName === 'string' ? p.houseName : prev.houseName,
              houseWallColor: typeof p.houseWallColor === 'string' ? p.houseWallColor : prev.houseWallColor,
              houseRoofColor: typeof p.houseRoofColor === 'string' ? p.houseRoofColor : prev.houseRoofColor,
              houseBedColor: typeof p.houseBedColor === 'string' ? p.houseBedColor : prev.houseBedColor,
              houseFloorStyle:
                p.houseFloorStyle === 'wood' ||
                p.houseFloorStyle === 'marble' ||
                p.houseFloorStyle === 'carpet' ||
                p.houseFloorStyle === 'checker'
                  ? p.houseFloorStyle
                  : prev.houseFloorStyle,
              houseLevel: typeof p.houseLevel === 'number' ? Math.max(prev.houseLevel, p.houseLevel) : prev.houseLevel,
            };
            dataRef.current = merged;
            saveLocal(merged);
            return merged;
          });
          setCloudStatus('synced');
        } else if (res.ok) {
          const next = { ...dataRef.current, username: sanitizeUsername(authUser.displayName) };
          dataRef.current = next;
          setData(next);
          saveLocal(next);
          await pushToCloud(next);
        } else {
          setCloudStatus('error');
        }
      } catch {
        if (active) setCloudStatus('error');
      }
    };
    void pull();
    return () => {
      active = false;
    };
  }, [authUser, pushToCloud]);

  const registerWithUsername = useCallback(
    async (rawIdentifier: string, password: string) => {
      const rawTrim = rawIdentifier.trim();
      if (rawTrim.length < 2) {
        setAuthError('Kullanıcı adı veya e-posta en az 2 karakter olmalı.');
        return false;
      }
      if (password.length < 6) {
        setAuthError('Şifre en az 6 karakter olmalı.');
        return false;
      }
      setAuthError(null);
      setAuthBusy(true);
      try {
        const res = await apiFetch<AuthResp>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({ identifier: rawTrim, password }),
        });
        if (!res.ok || !res.data.token || !res.data.user) {
          setAuthError(res.data.error || 'Hesap oluşturulamadı.');
          return false;
        }
        setAppSession(res.data.token, res.data.user);
        updateSave((prev) => ({ ...prev, username: res.data.user!.displayName }));
        return true;
      } catch {
        setAuthError('Sunucuya ulaşılamadı. Tekrar dene.');
        return false;
      } finally {
        setAuthBusy(false);
      }
    },
    [updateSave]
  );

  const loginWithUsername = useCallback(async (rawUsername: string, password: string) => {
    const clean = rawUsername.trim();
    if (clean.length < 2 || password.length < 6) {
      setAuthError('Kullanıcı adını (veya e-postanı) ve en az 6 haneli şifreni gir.');
      return false;
    }
    setAuthError(null);
    setAuthBusy(true);
    try {
      const res = await apiFetch<AuthResp>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier: clean, password }),
      });
      if (!res.ok || !res.data.token || !res.data.user) {
        setAuthError(res.data.error || 'Kullanıcı adı veya şifre hatalı.');
        return false;
      }
      setAppSession(res.data.token, res.data.user);
      return true;
    } catch {
      setAuthError('Sunucuya ulaşılamadı. Tekrar dene.');
      return false;
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const trackQuest = useCallback(
    (questId: string, delta = 1) => {
      updateSave((prev) => ({
        ...prev,
        questProgress: {
          ...prev.questProgress,
          [questId]: (prev.questProgress[questId] ?? 0) + delta,
        },
      }));
    },
    [updateSave]
  );

  const grantReward = useCallback(
    (opts: {
      coins?: number;
      xp?: number;
      eps?: number;
      psm?: number;
      gems?: number;
      quizPoint?: number;
      monsterKill?: number;
    }) => {
      updateSave((prev) => {
        let xp = prev.xp + (opts.xp ?? 0);
        let level = prev.level;
        while (xp >= level * 20) {
          xp -= level * 20;
          level += 1;
        }
        const nextQuest = { ...prev.questProgress };
        if (opts.quizPoint) {
          nextQuest.q_quiz_3 = (nextQuest.q_quiz_3 ?? 0) + opts.quizPoint;
          nextQuest.q_quiz_10 = (nextQuest.q_quiz_10 ?? 0) + opts.quizPoint;
        }
        if (opts.monsterKill) {
          nextQuest.q_mon_2 = (nextQuest.q_mon_2 ?? 0) + opts.monsterKill;
        }
        return {
          ...prev,
          coins: prev.coins + (opts.coins ?? 0),
          xp,
          level,
          eps: prev.eps + (opts.eps ?? 0),
          psm: prev.psm + (opts.psm ?? 0),
          gems: prev.gems + (opts.gems ?? 0),
          quizScore: prev.quizScore + (opts.quizPoint ?? 0),
          monstersDefeated: prev.monstersDefeated + (opts.monsterKill ?? 0),
          questProgress: nextQuest,
        };
      });
    },
    [updateSave]
  );

  const claimQuest = useCallback(
    (questId: string) => {
      const def = SERBEST_QUESTS.find((q) => q.id === questId);
      if (!def) return false;
      const cur = dataRef.current;
      if (cur.claimedQuests.includes(questId) || (cur.questProgress[questId] ?? 0) < def.target) return false;
      updateSave((prev) => ({
        ...prev,
        coins: prev.coins + def.rewardCoins,
        eps: prev.eps + def.rewardEps,
        psm: prev.psm + def.rewardPsm,
        gems: prev.gems + def.rewardGems,
        claimedQuests: [...prev.claimedQuests, questId],
      }));
      return true;
    },
    [updateSave]
  );

  const buyOrEquipOutfit = useCallback(
    (outfitId: string): 'equipped' | 'bought' | 'insufficient' => {
      const item = OUTFIT_CATALOG.find((o) => o.id === outfitId);
      if (!item) return 'insufficient';
      const cur = dataRef.current;
      if (cur.ownedOutfits.includes(outfitId)) {
        updateSave((prev) => ({
          ...prev,
          selectedOutfitId: outfitId,
          questProgress: { ...prev.questProgress, q_outfit: (prev.questProgress.q_outfit ?? 0) + 1 },
        }));
        return 'equipped';
      }
      if (cur.coins < item.priceCoins || cur.eps < item.priceEps) return 'insufficient';
      updateSave((prev) => ({
        ...prev,
        coins: prev.coins - item.priceCoins,
        eps: prev.eps - item.priceEps,
        ownedOutfits: [...prev.ownedOutfits, outfitId],
        selectedOutfitId: outfitId,
        questProgress: { ...prev.questProgress, q_outfit: (prev.questProgress.q_outfit ?? 0) + 1 },
      }));
      return 'bought';
    },
    [updateSave]
  );

  const unlockNextDistrict = useCallback(
    (costCoins: number, costEps: number): boolean => {
      const cur = dataRef.current;
      if (cur.coins < costCoins || cur.eps < costEps) return false;
      updateSave((prev) => ({
        ...prev,
        coins: prev.coins - costCoins,
        eps: prev.eps - costEps,
        unlockedDistrict: prev.unlockedDistrict + 1,
        questProgress: { ...prev.questProgress, q_dist: (prev.questProgress.q_dist ?? 0) + 1 },
      }));
      return true;
    },
    [updateSave]
  );

  const buyOrSelectCar = useCallback(
    (carId: string, priceCoins: number, pricePsm: number): 'selected' | 'bought' | 'insufficient' => {
      const cur = dataRef.current;
      if (cur.ownedCars.includes(carId)) {
        updateSave((prev) => ({ ...prev, selectedCarId: carId }));
        return 'selected';
      }
      if (cur.coins < priceCoins || cur.psm < pricePsm) return 'insufficient';
      updateSave((prev) => ({
        ...prev,
        coins: prev.coins - priceCoins,
        psm: prev.psm - pricePsm,
        ownedCars: [...prev.ownedCars, carId],
        selectedCarId: carId,
      }));
      return 'bought';
    },
    [updateSave]
  );

  const updateHouse = useCallback(
    (
      patch: Partial<
        Pick<
          SerbestSaveData,
          'houseName' | 'houseWallColor' | 'houseRoofColor' | 'houseBedColor' | 'houseFloorStyle' | 'houseLevel'
        >
      >
    ) => {
      updateSave((prev) => ({ ...prev, ...patch }));
    },
    [updateSave]
  );

  const adminGrantResources = useCallback(() => {
    if (!isAdmin) return false;
    updateSave((prev) => ({
      ...prev,
      coins: Math.min(10000000, prev.coins + 1000),
      eps: Math.min(10000000, prev.eps + 250),
      psm: Math.min(10000000, prev.psm + 100),
      gems: Math.min(10000000, prev.gems + 50),
      level: Math.min(999, prev.level + 2),
    }));
    return true;
  }, [isAdmin, updateSave]);

  const adminUnlockAllOutfits = useCallback(() => {
    if (!isAdmin) return false;
    updateSave((prev) => ({
      ...prev,
      ownedOutfits: OUTFIT_CATALOG.map((o) => o.id),
    }));
    return true;
  }, [isAdmin, updateSave]);

  const adminUnlockAllCars = useCallback(() => {
    if (!isAdmin) return false;
    updateSave((prev) => ({
      ...prev,
      ownedCars: ['car_red', 'car_police', 'car_bus', 'car_jeep', 'car_gold', 'car_hover'],
    }));
    return true;
  }, [isAdmin, updateSave]);

  const adminUnlockDistricts = useCallback(
    (count = 5) => {
      if (!isAdmin) return false;
      updateSave((prev) => ({
        ...prev,
        unlockedDistrict: Math.min(100, prev.unlockedDistrict + count),
      }));
      return true;
    },
    [isAdmin, updateSave]
  );

  const adminAddStats = useCallback(
    (delta: {
      coins?: number;
      eps?: number;
      psm?: number;
      gems?: number;
      level?: number;
      unlockedDistrict?: number;
    }) => {
      if (!isAdmin) return false;
      updateSave((prev) => ({
        ...prev,
        coins: Math.max(0, Math.min(10000000, prev.coins + Math.round(delta.coins ?? 0))),
        eps: Math.max(0, Math.min(10000000, prev.eps + Math.round(delta.eps ?? 0))),
        psm: Math.max(0, Math.min(10000000, prev.psm + Math.round(delta.psm ?? 0))),
        gems: Math.max(0, Math.min(10000000, prev.gems + Math.round(delta.gems ?? 0))),
        level: Math.max(1, Math.min(999, prev.level + Math.round(delta.level ?? 0))),
        unlockedDistrict: Math.max(
          1,
          Math.min(100, prev.unlockedDistrict + Math.round(delta.unlockedDistrict ?? 0))
        ),
      }));
      return true;
    },
    [isAdmin, updateSave]
  );

  const adminSetStats = useCallback(
    (patch: {
      coins?: number;
      eps?: number;
      psm?: number;
      gems?: number;
      level?: number;
      unlockedDistrict?: number;
    }) => {
      if (!isAdmin) return false;
      updateSave((prev) => ({
        ...prev,
        coins: patch.coins !== undefined ? Math.max(0, Math.min(10000000, Math.round(patch.coins))) : prev.coins,
        eps: patch.eps !== undefined ? Math.max(0, Math.min(10000000, Math.round(patch.eps))) : prev.eps,
        psm: patch.psm !== undefined ? Math.max(0, Math.min(10000000, Math.round(patch.psm))) : prev.psm,
        gems: patch.gems !== undefined ? Math.max(0, Math.min(10000000, Math.round(patch.gems))) : prev.gems,
        level: patch.level !== undefined ? Math.max(1, Math.min(999, Math.round(patch.level))) : prev.level,
        unlockedDistrict:
          patch.unlockedDistrict !== undefined
            ? Math.max(1, Math.min(100, Math.round(patch.unlockedDistrict)))
            : prev.unlockedDistrict,
      }));
      return true;
    },
    [isAdmin, updateSave]
  );

  return {
    data,
    isAdmin,
    founderLabel,
    cloudStatus,
    authBusy,
    authError,
    setAuthError,
    emailProviderDisabled: false,
    registerWithUsername,
    loginWithUsername,
    updateSave,
    trackQuest,
    grantReward,
    claimQuest,
    buyOrEquipOutfit,
    unlockNextDistrict,
    buyOrSelectCar,
    updateHouse,
    adminGrantResources,
    adminUnlockAllOutfits,
    adminUnlockAllCars,
    adminUnlockDistricts,
    adminAddStats,
    adminSetStats,
    forceCloudSave: () => authUser && !authUser.isAnonymous && pushToCloud(dataRef.current),
  };
}
