export type EscapeChapterTheme =
  | 'library'
  | 'lab'
  | 'clockwork'
  | 'ward'
  | 'catacomb'
  | 'observatory'
  | 'cellar'
  | 'theater'
  | 'asylum'
  | 'vault';

export interface EscapeChapterMeta {
  id: number; // 1..10
  theme: EscapeChapterTheme;
  name: string;
  rangeLabel: string;
  difficultyName: string;
  difficultyTier: number; // 1..10
  fogColor: number;
  hemiSky: number;
  hemiGround: number;
  lanternColor: number;
  rimColor: number;
  accentHex: string;
  accentInt: number;
  wallKind: 'plaster' | 'stone';
  floorKind: 'wood' | 'marble';
}

export type EscapeLayoutType = 'corridor' | 'l-hall' | 'suite' | 'atrium' | 'chamber';

export interface EscapeRoomDef {
  id: number; // 1..100
  idx: number; // 0..99
  chapter: EscapeChapterMeta;
  name: string;
  subtitle: string;
  isVault: boolean;
  isFinale: boolean;
  layoutType: EscapeLayoutType;
  containerKind: 'chest' | 'safe';
  containerCode: string; // 2 or 3 digits (no leading 0)
  containerLabel: string;
  doorCode: string; // 3, 4, or 5 digits (composed of non-zero-leading parts)
  keyLabel: string;
  // Chained math-riddle clue texts
  clueToContainer: { label: string; title: string; body: string };
  clueA: { label: string; title: string; body: string };
  clueB: { label: string; title: string; body: string };
  containerRevealTitle: string;
  containerRevealBody: string;
  hints: string[];
  layoutVariant: number;
  scareAggression: number;
  stormFrequency: number;
}

export const ESCAPE_CHAPTERS: EscapeChapterMeta[] = [
  {
    id: 1,
    theme: 'library',
    name: 'Eski Kütüphane',
    rangeLabel: 'Oda 1–10',
    difficultyName: 'Kolay (+ / −)',
    difficultyTier: 1,
    fogColor: 0x101219,
    hemiSky: 0x7b96b8,
    hemiGround: 0x261a12,
    lanternColor: 0xffc97a,
    rimColor: 0x60a5fa,
    accentHex: '#d97706',
    accentInt: 0xd97706,
    wallKind: 'plaster',
    floorKind: 'wood',
  },
  {
    id: 2,
    theme: 'lab',
    name: 'Simyacı Laboratuvarı',
    rangeLabel: 'Oda 11–20',
    difficultyName: 'Orta-Kolay (× / −)',
    difficultyTier: 2,
    fogColor: 0x0b151a,
    hemiSky: 0x5ca4be,
    hemiGround: 0x162229,
    lanternColor: 0x38bdf8,
    rimColor: 0x2dd4bf,
    accentHex: '#0ea5e9',
    accentInt: 0x0ea5e9,
    wallKind: 'stone',
    floorKind: 'wood',
  },
  {
    id: 3,
    theme: 'clockwork',
    name: 'Saatçi Mahzeni',
    rangeLabel: 'Oda 21–30',
    difficultyName: 'Orta (× / ÷)',
    difficultyTier: 3,
    fogColor: 0x14100d,
    hemiSky: 0xa68960,
    hemiGround: 0x241911,
    lanternColor: 0xf59e0b,
    rimColor: 0xfb923c,
    accentHex: '#f59e0b',
    accentInt: 0xf59e0b,
    wallKind: 'stone',
    floorKind: 'marble',
  },
  {
    id: 4,
    theme: 'ward',
    name: 'Terk Edilmiş Koğuş',
    rangeLabel: 'Oda 31–40',
    difficultyName: 'Orta-Zor (2 Adım)',
    difficultyTier: 4,
    fogColor: 0x0f1614,
    hemiSky: 0x6ea096,
    hemiGround: 0x18211f,
    lanternColor: 0x99f6e4,
    rimColor: 0x34d399,
    accentHex: '#10b981',
    accentInt: 0x10b981,
    wallKind: 'plaster',
    floorKind: 'marble',
  },
  {
    id: 5,
    theme: 'catacomb',
    name: 'Karanlık Yeraltı',
    rangeLabel: 'Oda 41–50',
    difficultyName: 'Zor (Zincir İşlem)',
    difficultyTier: 5,
    fogColor: 0x120e14,
    hemiSky: 0x8a72a8,
    hemiGround: 0x1d1421,
    lanternColor: 0xc084fc,
    rimColor: 0x818cf8,
    accentHex: '#a855f7',
    accentInt: 0xa855f7,
    wallKind: 'stone',
    floorKind: 'marble',
  },
  {
    id: 6,
    theme: 'observatory',
    name: 'Gece Gözlemevi',
    rangeLabel: 'Oda 51–60',
    difficultyName: 'Çok Zor (Parantez)',
    difficultyTier: 6,
    fogColor: 0x0a0f1c,
    hemiSky: 0x6280c4,
    hemiGround: 0x131929,
    lanternColor: 0x93c5fd,
    rimColor: 0x38bdf8,
    accentHex: '#3b82f6',
    accentInt: 0x3b82f6,
    wallKind: 'plaster',
    floorKind: 'marble',
  },
  {
    id: 7,
    theme: 'cellar',
    name: 'Kızıl Mahzen',
    rangeLabel: 'Oda 61–70',
    difficultyName: 'Usta (Üslü + ÷)',
    difficultyTier: 7,
    fogColor: 0x160b0c,
    hemiSky: 0xa66266,
    hemiGround: 0x261213,
    lanternColor: 0xf87171,
    rimColor: 0xf43f5e,
    accentHex: '#ef4444',
    accentInt: 0xef4444,
    wallKind: 'stone',
    floorKind: 'wood',
  },
  {
    id: 8,
    theme: 'theater',
    name: 'Hayalet Tiyatro',
    rangeLabel: 'Oda 71–80',
    difficultyName: 'Kâbus (Karma)',
    difficultyTier: 8,
    fogColor: 0x140f17,
    hemiSky: 0x9f75a8,
    hemiGround: 0x241720,
    lanternColor: 0xf472b6,
    rimColor: 0xc084fc,
    accentHex: '#ec4899',
    accentInt: 0xec4899,
    wallKind: 'plaster',
    floorKind: 'wood',
  },
  {
    id: 9,
    theme: 'asylum',
    name: 'Sisli Arşiv',
    rangeLabel: 'Oda 81–90',
    difficultyName: 'Cehennem (Denklem)',
    difficultyTier: 9,
    fogColor: 0x0c1114,
    hemiSky: 0x6e8599,
    hemiGround: 0x181f24,
    lanternColor: 0xe2e8f0,
    rimColor: 0xef4444,
    accentHex: '#94a3b8',
    accentInt: 0x94a3b8,
    wallKind: 'stone',
    floorKind: 'marble',
  },
  {
    id: 10,
    theme: 'vault',
    name: 'Büyük Kasa Odası',
    rangeLabel: 'Oda 91–100',
    difficultyName: 'Efsane (Usta Zihin)',
    difficultyTier: 10,
    fogColor: 0x0b0b0f,
    hemiSky: 0xb8964e,
    hemiGround: 0x21190c,
    lanternColor: 0xfbbf24,
    rimColor: 0xef4444,
    accentHex: '#fbbf24',
    accentInt: 0xfbbf24,
    wallKind: 'stone',
    floorKind: 'marble',
  },
];

const ROOM_PREFIXES = [
  'Kilitli',
  'Sessiz',
  'Unutulmuş',
  'Gölgeli',
  'Terk Edilmiş',
  'Soğuk',
  'Gizli',
  'Fısıldayan',
  'Karanlık',
  'Mühürlü',
];

const CHAPTER_SUBROOMS: Record<EscapeChapterTheme, string[]> = {
  library: ['Okuma Salonu', 'Arşiv Köşesi', 'Yasak Raf', 'Katalog Odası', 'Kule Kitaplığı'],
  lab: ['Deney Odası', 'İksir Odası', 'Buhar Odası', 'Analiz Odası', 'Karantina'],
  clockwork: ['Çark Odası', 'Sarkaç Salonu', 'Zemberek Odası', 'Kule Saati', 'Dişli Deposu'],
  ward: ['Muayene Odası', 'Klinik', 'İlaç Deposu', 'Gece Nöbeti', 'Ayna Koridoru'],
  catacomb: ['Mezar Koridoru', 'Taş Mahzen', 'Kemik Kemeri', 'Sunak Odası', 'Derin Geçit'],
  observatory: ['Yıldız Kubbesi', 'Mercek Odası', 'Harita Odası', 'Usturlap Salonu', 'Teleskop Katı'],
  cellar: ['Şarap Mahzeni', 'Fıçı Odası', 'Kömür Deposu', 'Kör Kuyu', 'Kızıl Kemer'],
  theater: ['Kulis', 'Maske Odası', 'Loca', 'Sahne Arkası', 'Kukla Deposu'],
  asylum: ['Dosya Odası', 'Mühürlü Hücre', 'Sorgu Odası', 'Kayıt Odası', 'Demir Koridor'],
  vault: ['Altın Koridor', 'Kasa Öncesi', 'Güvenlik Odası', 'Çelik Kemer', 'Ana Kasa'],
};

const KEY_LABELS = [
  'Gümüş Anahtar',
  'Bakır Anahtar',
  'Bronz Anahtar',
  'Klinik Kartı',
  'Obsidyen Anahtar',
  'Yıldız Anahtarı',
  'Demir Anahtar',
  'Kızıl Anahtar',
  'Arşiv Anahtarı',
  'Altın Usta Anahtar',
];

const CLUE_SOURCES = [
  { label: 'Maun Masa Çekmecesini İncele', title: 'Yırtık Günlük Sayfası' },
  { label: 'Yağlı Boya Tabloyu İncele', title: 'Tablonun Arkasındaki Kazıma' },
  { label: 'Büyük Saati İncele', title: 'Sarkaç Altındaki Rakam' },
  { label: 'Eski Aynayı İncele', title: 'Buğulu Aynadaki İşaret' },
  { label: 'Simya Masasını İncele', title: 'Şişe Etiketindeki Kod' },
  { label: 'Kitaplıktaki Gizli Kitabı Aç', title: 'Kızıl Ciltli Not' },
  { label: 'Demir Masayı İncele', title: 'Kalıntı Raporundaki Sayı' },
  { label: 'Kadife Kaideyi İncele', title: 'Pirinç Plakadaki Şifre' },
];

function seededRand(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a code part with NO leading zero so exact math integer answers
 * match the digit string unambiguously (e.g. "47", "8", "39").
 */
function makeNonZeroPart(rng: () => number, len: number): string {
  let out = '';
  for (let i = 0; i < len; i += 1) {
    const min = i === 0 ? 1 : 0;
    out += String(min + Math.floor(rng() * (10 - min)));
  }
  return out;
}

interface MathRiddle {
  prompt: string;
  formula: string;
}

/**
 * Generates a Turkish math puzzle whose exact integer result equals `target`.
 * Difficulty escalates sharply every 10 rooms (`tier` = 1..10).
 */
function buildMathRiddle(target: number, tier: number, rng: () => number): MathRiddle {
  const pick = (min: number, max: number) => min + Math.floor(rng() * (max - min + 1));

  // Tier 1 (Oda 1-10): Addition & subtraction
  if (tier === 1) {
    if (rng() < 0.5 && target > 2) {
      const a = pick(1, target - 1);
      const b = target - a;
      return {
        prompt: `${a} ile ${b} sayılarını topla.`,
        formula: `${a} + ${b} = ?`,
      };
    }
    const sub = pick(4, 19);
    const total = target + sub;
    return {
      prompt: `${total} sayısından ${sub} çıkar.`,
      formula: `${total} − ${sub} = ?`,
    };
  }

  // Tier 2 (Oda 11-20): Multiplication or add/sub with bigger numbers
  if (tier === 2) {
    const mode = pick(0, 2);
    if (mode === 0) {
      const m = pick(2, 6);
      const n = pick(2, 6);
      const prod = m * n;
      const base = target + prod;
      return {
        prompt: `${base} sayısından (${m} × ${n}) çarpımını çıkar.`,
        formula: `${base} − (${m} × ${n}) = ?`,
      };
    }
    if (mode === 1) {
      const d = pick(2, 5);
      const num = target * d;
      return {
        prompt: `${num} sayısını ${d} sayısına böl.`,
        formula: `${num} ÷ ${d} = ?`,
      };
    }
    const a = pick(11, 37);
    return {
      prompt: `${target + a} sayısından ${a} çıkar.`,
      formula: `${target + a} − ${a} = ?`,
    };
  }

  // Tier 3 (Oda 21-30): Exact division & multiplication combos
  if (tier === 3) {
    if (rng() < 0.5) {
      const d = pick(3, 9);
      const add = pick(2, 12);
      const left = target + add;
      return {
        prompt: `${left * d} sayısını ${d} ile böl, sonra ${add} çıkar.`,
        formula: `(${left * d} ÷ ${d}) − ${add} = ?`,
      };
    }
    const m1 = pick(2, 9);
    const m2 = pick(3, 9);
    const prod = m1 * m2;
    const diff = target - prod;
    if (diff >= 0) {
      return {
        prompt: `${m1} ile ${m2} sayılarını çarp, sonucu ${diff} ile topla.`,
        formula: `(${m1} × ${m2}) + ${diff} = ?`,
      };
    }
    return {
      prompt: `${m1} ile ${m2} sayılarını çarp, sonuçtan ${Math.abs(diff)} çıkar.`,
      formula: `(${m1} × ${m2}) − ${Math.abs(diff)} = ?`,
    };
  }

  // Tier 4 (Oda 31-40): Two-step order of operations (× / ÷ / + / −)
  if (tier === 4) {
    const a = pick(3, 12);
    const b = pick(2, 9);
    const rem = target - a * b;
    if (rem >= 0) {
      return {
        prompt: `Önce ${a} × ${b} çarpımını bul, üzerine ${rem} ekle.`,
        formula: `(${a} × ${b}) + ${rem} = ?`,
      };
    }
    return {
      prompt: `Önce ${a} × ${b} çarpımını bul, sonuçtan ${Math.abs(rem)} çıkar.`,
      formula: `(${a} × ${b}) − ${Math.abs(rem)} = ?`,
    };
  }

  // Tier 5 (Oda 41-50): Chained multiply + divide + offset
  if (tier === 5) {
    const div = pick(3, 8);
    const mul = pick(2, 6);
    const offset = pick(5, 29);
    const inner = target + offset;
    if (inner % mul === 0) {
      const q = inner / mul;
      return {
        prompt: `${q * div} sayısını ${div}'e böl, ${mul} ile çarp, ${offset} çıkar.`,
        formula: `(${q * div} ÷ ${div}) × ${mul} − ${offset} = ?`,
      };
    }
    const base = pick(4, 9);
    const rhs = target - base * mul;
    return {
      prompt: `${base * div} ÷ ${div} sonucunu ${mul} ile çarp; ardından ${rhs >= 0 ? `${rhs} ekle` : `${Math.abs(rhs)} çıkar`}.`,
      formula: `(${base * div} ÷ ${div}) × ${mul} ${rhs >= 0 ? '+' : '−'} ${Math.abs(rhs)} = ?`,
    };
  }

  // Tier 6 (Oda 51-60): Parenthesized 3-term arithmetic
  if (tier === 6) {
    const k = pick(2, 7);
    const a = pick(5, 19);
    const b = pick(3, 14);
    const core = (a + b) * k;
    const diff = target - core;
    return {
      prompt: `(${a} + ${b}) toplamını ${k} ile çarp; sonra ${diff >= 0 ? `${diff} ekle` : `${Math.abs(diff)} çıkar`}.`,
      formula: `(${a} + ${b}) × ${k} ${diff >= 0 ? '+' : '−'} ${Math.abs(diff)} = ?`,
    };
  }

  // Tier 7 (Oda 61-70): Squares + multiplication + division
  if (tier === 7) {
    const sqBase = pick(4, 15);
    const sqVal = sqBase * sqBase;
    const d = pick(2, 6);
    const k = pick(2, 9);
    const adjust = target - (sqVal - k);
    return {
      prompt: `${sqBase} sayısının karesinden (${k * d} ÷ ${d}) sonucunu çıkar; ardından ${adjust >= 0 ? `${adjust} ekle` : `${Math.abs(adjust)} çıkar`}.`,
      formula: `${sqBase}² − (${k * d} ÷ ${d}) ${adjust >= 0 ? '+' : '−'} ${Math.abs(adjust)} = ?`,
    };
  }

  // Tier 8 (Oda 71-80): Multi-step powers + division + subtraction
  if (tier === 8) {
    const d = pick(2, 5);
    const sqBase = pick(5, 16);
    const sqVal = sqBase * sqBase;
    const needed = target * d;
    const delta = needed - sqVal;
    return {
      prompt: `${sqBase}² sayısını ${delta >= 0 ? `${delta} ile topla` : `alıp ${Math.abs(delta)} çıkar`}; tüm sonucu ${d}'e böl.`,
      formula: `(${sqBase}² ${delta >= 0 ? '+' : '−'} ${Math.abs(delta)}) ÷ ${d} = ?`,
    };
  }

  // Tier 9 (Oda 81-90): Linear algebra word equations ("x sayısını...")
  if (tier === 9) {
    const m = pick(2, 6);
    const add = pick(7, 35);
    const rhs = m * target + add;
    return {
      prompt: `Bir x sayısını ${m} ile çarpıp ${add} ekleyince ${rhs} elde ediliyor. x kaçtır?`,
      formula: `${m}x + ${add} = ${rhs}  →  x = ?`,
    };
  }

  // Tier 10 (Oda 91-100): Grandmaster multi-step equation with square + multiply + divide
  const m = pick(2, 7);
  const div = pick(2, 5);
  const q = pick(3, 9);
  const sq = pick(4, 12);
  const lhsPart = sq * sq;
  const rhs = m * target + lhsPart - q;
  return {
    prompt: `x sayısını ${m} ile çarp, ${sq}² ekle, (${div * q} ÷ ${div}) çıkarınca sonuç ${rhs} oluyor. Gizli x sayısını bul!`,
    formula: `${m}x + ${sq}² − (${div * q} ÷ ${div}) = ${rhs}  →  x = ?`,
  };
}

function buildRoomDef(id: number): EscapeRoomDef {
  const idx = id - 1;
  const chapterIdx = Math.floor(idx / 10);
  const inChapter = idx % 10;
  const chapter = ESCAPE_CHAPTERS[chapterIdx];
  const tier = chapter.difficultyTier;
  const isVault = id % 10 === 0;
  const isFinale = id === 100;

  const rng = seededRand(id * 7919 + 4219);
  const doorLen = id <= 30 ? 3 : id <= 75 ? 4 : 5;
  const contLen = id <= 30 ? 2 : 3;

  // Split exit door code into 3 non-zero-leading segments so every math answer matches verbatim!
  const split1 = Math.max(1, Math.min(doorLen - 2, Math.floor(doorLen / 2)));
  const remain = doorLen - split1;
  const split2 = Math.ceil(remain / 2);
  const split3 = remain - split2;

  const chestPart = makeNonZeroPart(rng, split1);
  const partA = makeNonZeroPart(rng, split2);
  const partB = makeNonZeroPart(rng, split3);
  const doorCode = `${chestPart}${partA}${partB}`;
  const containerCode = makeNonZeroPart(rng, contLen);

  // Build escalating math riddles for EVERY piece (no free answers!)
  const rCont = buildMathRiddle(parseInt(containerCode, 10), tier, rng);
  const rChest = buildMathRiddle(parseInt(chestPart, 10), tier, rng);
  const rA = buildMathRiddle(parseInt(partA, 10), tier, rng);
  const rB = buildMathRiddle(parseInt(partB, 10), tier, rng);

  const containerKind: 'chest' | 'safe' =
    isVault || (id + Math.floor(rng() * 2)) % 2 === 0 ? 'safe' : 'chest';
  const containerNoun = containerKind === 'safe' ? 'Duvar Kasası' : 'Demir Sandık';
  const containerLabel = `${containerNoun} (${contLen} Haneli Şifre)`;

  const prefix = ROOM_PREFIXES[(id * 3 + chapterIdx) % ROOM_PREFIXES.length];
  const subList = CHAPTER_SUBROOMS[chapter.theme];
  const baseName = isFinale
    ? 'Son Kasa · Özgürlük Kapısı'
    : isVault
    ? `${chapter.name} Ana Kasası`
    : `${prefix} ${subList[inChapter % subList.length]}`;

  const shuffled = [...CLUE_SOURCES].sort(() => rng() - 0.5);
  const sCont = shuffled[0];
  const sA = shuffled[1];
  const sB = shuffled[2];
  const keyLabel = isFinale ? 'Efsanevi Özgürlük Anahtarı' : KEY_LABELS[chapterIdx];

  const layoutCycle: EscapeLayoutType[] = ['corridor', 'suite', 'l-hall', 'atrium', 'chamber'];
  const layoutType: EscapeLayoutType = isFinale || isVault
    ? 'atrium'
    : layoutCycle[(id - 1 + Math.floor(chapterIdx / 2)) % layoutCycle.length];

  const layoutLabelMap: Record<EscapeLayoutType, string> = {
    corridor: 'Uzun Koridor',
    'l-hall': 'L-Koridor',
    suite: 'Çift Odalı Suit',
    atrium: 'Yüksek Salon',
    chamber: 'Yan Oyalı Oda',
  };

  return {
    id,
    idx,
    chapter,
    name: baseName,
    subtitle: `${layoutLabelMap[layoutType]} · Seviye ${tier}/10 (${chapter.difficultyName})`,
    isVault,
    isFinale,
    layoutType,
    containerKind,
    containerCode,
    containerLabel,
    doorCode,
    keyLabel,
    clueToContainer: {
      label: sCont.label,
      title: `${sCont.title} · ${containerNoun} Sorusu`,
      body: `Şifre artık doğrudan yazılı değil! ${containerNoun} kodunu bulmak için bu işlemi çöz:\n\n${rCont.formula}\n\n${rCont.prompt}\n(Sonuç: ${contLen} haneli ${containerNoun} şifresi)`,
    },
    clueA: {
      label: sA.label,
      title: `${sA.title} · Kapı (2. Parça)`,
      body: `Çıkış kapısının ORTA hanesini (${partA.length} hane) bulmak için çöz:\n\n${rA.formula}\n\n${rA.prompt}`,
    },
    clueB: {
      label: sB.label,
      title: `${sB.title} · Kapı (3. Parça)`,
      body: `Çıkış kapısının SON hanesini (${partB.length} hane) bulmak için çöz:\n\n${rB.formula}\n\n${rB.prompt}`,
    },
    containerRevealTitle: `${containerNoun} Açıldı!`,
    containerRevealBody: `İçinden ${keyLabel} ve kapının İLK parçası (${chestPart.length} hane) için bir denklem çıktı:\n\n${rChest.formula}\n\n${rChest.prompt}\n(Diğer 2 parçayı da çözüp soldan sağa birleştir!)`,
    hints: [
      `1) ${sCont.label} → İşlemi çöz: ${rCont.formula}`,
      `2) ${containerNoun} hesabı: ${rCont.formula.replace('?', containerCode)} · Şimdi içindeki soruyu çöz: ${rChest.formula}`,
      `3) Kapı birleşimi: [${rChest.formula.replace('?', chestPart)}] + [${rA.formula.replace('?', partA)}] + [${rB.formula.replace('?', partB)}] = ${doorCode}`,
    ],
    layoutVariant: (id + chapterIdx) % 4,
    scareAggression: Math.min(1, 0.28 + id * 0.0072),
    stormFrequency: Math.max(6, 18 - Math.floor(id / 10)),
  };
}

export const TOTAL_ESCAPE_ROOMS = 100;

export const ESCAPE_ROOMS: EscapeRoomDef[] = Array.from(
  { length: TOTAL_ESCAPE_ROOMS },
  (_, i) => buildRoomDef(i + 1)
);

export function getEscapeRoom(roomId: number): EscapeRoomDef {
  const clamped = Math.max(1, Math.min(TOTAL_ESCAPE_ROOMS, Math.round(roomId)));
  return ESCAPE_ROOMS[clamped - 1];
}

export function getRoomStoryNote(roomId: number): { title: string; body: string } {
  const room = getEscapeRoom(roomId);
  const tier = room.chapter.id;
  const templates: Record<number, string[]> = {
    1: [
      `Tozlu defterin köşesinde şöyle yazıyor: "Kütüphaneci son anahtarı sakladığında saat durmuştu. Oda ${room.id}, sayıları sıraya dizene kadar sessiz kalacak."`,
      `"Raflardaki eski işaretler rastgele değil. Kasanın kilidini açan akıl, koridorun sonundaki kapıyı da görür."`,
    ],
    2: [
      `"Simyacıların son deneyi başarısız oldu ama hesapları doğruydu. Oda ${room.id} içindeki buharlar yalnızca doğru şifreyle dağılır."`,
      `"Masadaki mavi şişe soğuk değil; yıllardır bekleyen bir kilidin izini taşıyor."`,
    ],
    3: [
      `"Her dişli tıkırtısı bir saniyeyi değil, bir ipucunu sayar. Saatçinin bıraktığı notta tek bir kural var: acele etme."`,
    ],
    4: [
      `"Koğuşun lambaları neden titriyor? Yerdeki kırmızı tuzak sensörlerine basmadan ilerle, ses yankılanırsa gölge uyanır."`,
    ],
    5: [
      `"Mahzenin duvarlarına kazınmış çizgiler önceki ziyaretçilerin izleri. Çakmağını yüksekte tut; karanlıkta hiçbir şey göründüğü gibi değil."`,
    ],
    6: [
      `"Gözlemevindeki mercek hâlâ kuzeye bakıyor. Yıldızların açısı yerine sayıların toplamına odaklan."`,
    ],
    7: [
      `"Şarap mahzeninin serinliğinde eski bir kasa fısıltısı var. Duvar mumlarını yakarsan köşedeki notlar ortaya çıkar."`,
    ],
    8: [
      `"Perde kapandığında tiyatro sahnesi bir labirente dönüştü. Oda ${room.id} alkışı değil, zekâyı ödüllendiriyor."`,
    ],
    9: [
      `"Terk edilmiş koridorlarda yankılanan her adım seni çıkışa yaklaştırıyor. Şarj istasyonunu bul ve pilini dolu tut."`,
    ],
    10: [
      `"Son bölüm — Oda ${room.id}. Büyük çelik kasa kapısının ardında NovaPlay'in en eski sırrı saklı. Tüm denklemleri birleştir ve çık!"`,
    ],
  };
  const pool = templates[tier] ?? templates[1];
  const body = pool[room.id % pool.length];
  return {
    title: `Oda ${room.id} Günlüğü · ${room.chapter.name}`,
    body,
  };
}

