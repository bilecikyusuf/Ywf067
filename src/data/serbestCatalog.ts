export type OutfitCategory =
  | 'tshirt'
  | 'jacket'
  | 'sport'
  | 'fantasy'
  | 'job'
  | 'royal';

export type OutfitRarity = 'Sıradan' | 'Nadir' | 'Destansı' | 'Efsanevi';

export interface OutfitItem {
  id: string;
  name: string;
  category: OutfitCategory;
  categoryLabel: string;
  rarity: OutfitRarity;
  primaryColor: string;
  accentColor: string;
  hatColor: string | null;
  hasCape: boolean;
  hasCrown: boolean;
  hasGlow: boolean;
  priceCoins: number;
  priceEps: number;
}

export const OUTFIT_CATEGORIES: { id: OutfitCategory | 'all'; label: string }[] = [
  { id: 'all', label: 'Tümü (300)' },
  { id: 'tshirt', label: 'Günlük & Tişört' },
  { id: 'jacket', label: 'Ceket & Mont' },
  { id: 'sport', label: 'Spor & Forma' },
  { id: 'fantasy', label: 'Kostüm & Kahraman' },
  { id: 'job', label: 'Meslekler' },
  { id: 'royal', label: 'Kraliyet & Özel' },
];

const PALETTE_PRIMARY = [
  '#ef4444', '#f97316', '#f59e0b', '#84cc16', '#22c55e',
  '#10b981', '#06b6d4', '#0ea5e9', '#3b82f6', '#6366f1',
  '#8b5cf6', '#a855f7', '#d946ef', '#ec4899', '#f43f5e',
  '#1e293b', '#334155', '#64748b', '#e2e8f0', '#b45309',
  '#0f766e', '#1d4ed8', '#7e22ce', '#be123c', '#ca8a04',
];

const PALETTE_ACCENT = [
  '#fef08a', '#ffffff', '#0f172a', '#38bdf8', '#4ade80',
  '#f472b6', '#fb923c', '#c084fc', '#fde68a', '#99f6e4',
];

const COLOR_WORDS = [
  'Kırmızı', 'Turuncu', 'Kehribar', 'Fıstık', 'Zümrüt',
  'Nane', 'Turkuaz', 'Gökyüzü', 'Mavi', 'Çivit',
  'Menekşe', 'Mor', 'Fuşya', 'Pembe', 'Gül',
  'Gece', 'Antrasit', 'Gümüş', 'Kar', 'Karamel',
  'Petrol', 'Lacivert', 'Lavanta', 'Yakut', 'Altın',
];

const CATEGORY_SPECS: {
  id: OutfitCategory;
  label: string;
  nouns: string[];
  basePrice: number;
}[] = [
  {
    id: 'tshirt',
    label: 'Günlük & Tişört',
    nouns: ['Tişört', 'Kazak', 'Sweatshirt', 'Kapüşonlu', 'Tunik', 'Gömlek', 'Hırka', 'Polo', 'Yelek', 'Takım'],
    basePrice: 0,
  },
  {
    id: 'jacket',
    label: 'Ceket & Mont',
    nouns: ['Ceket', 'Mont', 'Kolej Ceketi', 'Yağmurluk', 'Rüzgarlık', 'Kaban', 'Parka', 'Deri Ceket', 'Kot Ceket', 'Pelerinli Mont'],
    basePrice: 12,
  },
  {
    id: 'sport',
    label: 'Spor & Forma',
    nouns: ['Futbol Forması', 'Basketbol Forması', 'Koşu Takımı', 'Eşofman', 'Tenis Seti', 'Yüzücü Seti', 'Kayak Takımı', 'Bisiklet Forması', 'Kampçı Seti', 'Okul Spor Takımı'],
    basePrice: 20,
  },
  {
    id: 'fantasy',
    label: 'Kostüm & Kahraman',
    nouns: ['Şövalye Zırhı', 'Süper Kahraman', 'Büyücü Cübbesi', 'Astronot', 'Ninja Kostümü', 'Korsan Takımı', 'Ejderha Seti', 'Galaksi Zırhı', 'Yıldız Savaşçısı', 'Peri Kostümü'],
    basePrice: 45,
  },
  {
    id: 'job',
    label: 'Meslekler',
    nouns: ['Doktor Önlüğü', 'Polis Üniforması', 'İtfaiyeci Seti', 'Pilot Takımı', 'Aşçı Önlüğü', 'Mühendis Yeleği', 'Mimar Takımı', 'Öğretmen Takımı', 'Bilim İnsanı', 'Kaşif Seti'],
    basePrice: 30,
  },
  {
    id: 'royal',
    label: 'Kraliyet & Özel',
    nouns: ['Kral Pelerini', 'Kraliçe Tacı Seti', 'Sultan Kostümü', 'Elmas Zırh', 'Neon Cyber', 'Yıldırım Lordu', 'Zaman Yolcusu', 'İmparator Seti', 'Güneş Muhafızı', 'Ay Prensi'],
    basePrice: 80,
  },
];

function buildOutfitCatalog(): OutfitItem[] {
  const out: OutfitItem[] = [];
  let globalIdx = 0;
  for (const cat of CATEGORY_SPECS) {
    for (let i = 0; i < 50; i += 1) {
      const cIdx = (i + globalIdx * 3) % PALETTE_PRIMARY.length;
      const aIdx = (i * 2 + globalIdx) % PALETTE_ACCENT.length;
      const nIdx = i % cat.nouns.length;
      const tier = Math.floor(i / 10);
      const rarity: OutfitRarity =
        cat.id === 'royal' && tier >= 3
          ? 'Efsanevi'
          : cat.id === 'fantasy' && tier >= 3
          ? 'Destansı'
          : tier >= 4
          ? 'Efsanevi'
          : tier >= 3
          ? 'Destansı'
          : tier >= 2
          ? 'Nadir'
          : 'Sıradan';

      // First 15 casual outfits and first 2 of other starter sets are completely FREE!
      const isFree = (cat.id === 'tshirt' && i < 15) || (i < 2 && cat.id !== 'royal');
      const priceCoins = isFree ? 0 : cat.basePrice + i * 3 + tier * 15;
      const priceEps = rarity === 'Efsanevi' ? 25 : rarity === 'Destansı' ? 12 : rarity === 'Nadir' ? 5 : 0;

      out.push({
        id: `out_${cat.id}_${i + 1}`,
        name: `${COLOR_WORDS[cIdx]} ${cat.nouns[nIdx]}`,
        category: cat.id,
        categoryLabel: cat.label,
        rarity,
        primaryColor: PALETTE_PRIMARY[cIdx],
        accentColor: PALETTE_ACCENT[aIdx],
        hatColor: cat.id === 'royal' || cat.id === 'fantasy' || cat.id === 'job' || tier >= 3
          ? PALETTE_ACCENT[aIdx]
          : null,
        hasCape: cat.id === 'royal' || (cat.id === 'fantasy' && i % 2 === 0),
        hasCrown: cat.id === 'royal' && i % 2 === 0,
        hasGlow: rarity === 'Efsanevi' || rarity === 'Destansı',
        priceCoins,
        priceEps,
      });
      globalIdx += 1;
    }
  }
  return out;
}

export const OUTFIT_CATALOG: OutfitItem[] = buildOutfitCatalog(); // Exactly 300 outfits!

export interface CarDef {
  id: string;
  name: string;
  color: string;
  accent: string;
  speed: number;
  priceCoins: number;
  pricePsm: number;
  isHover?: boolean;
  isBus?: boolean;
  isPolice?: boolean;
}

export const CAR_CATALOG: CarDef[] = [
  { id: 'car_red', name: 'Kırmızı Spor', color: '#ef4444', accent: '#fef08a', speed: 16.5, priceCoins: 0, pricePsm: 0 },
  { id: 'car_police', name: 'Polis Devriyesi', color: '#1e3a8a', accent: '#38bdf8', speed: 19.0, priceCoins: 45, pricePsm: 2, isPolice: true },
  { id: 'car_bus', name: 'Okul Otobüsü', color: '#facc15', accent: '#1e293b', speed: 14.5, priceCoins: 60, pricePsm: 3, isBus: true },
  { id: 'car_jeep', name: 'Yeşil 4x4 Jeep', color: '#16a34a', accent: '#d97706', speed: 18.0, priceCoins: 85, pricePsm: 5 },
  { id: 'car_gold', name: 'Altın Süperaraba', color: '#eab308', accent: '#f97316', speed: 23.0, priceCoins: 180, pricePsm: 10 },
  { id: 'car_hover', name: 'Uzay Hovercar', color: '#06b6d4', accent: '#a855f7', speed: 26.5, priceCoins: 320, pricePsm: 18, isHover: true },
];

export interface DistrictDef {
  index: number;
  name: string;
  groundHex: string;
  accentHex: string;
  centerX: number;
  centerZ: number;
  unlockCostCoins: number;
  unlockCostEps: number;
  monsterColor: string;
  monsterName: string;
  themeColor: string;
}

export const TOTAL_NAMED_DISTRICTS = 30;

const THIRTY_BIOMES: {
  name: string;
  ground: string;
  accent: string;
  monster: string;
  mName: string;
  theme: string;
}[] = [
  { name: 'Başlangıç Köyü & Sahil', ground: '#4ade80', accent: '#22c55e', monster: '#3b82f6', mName: 'Mavi Slime', theme: '#22c55e' },
  { name: 'Kristal Şehir', ground: '#7dd3fc', accent: '#38bdf8', monster: '#0284c7', mName: 'Kristal Golem', theme: '#0ea5e9' },
  { name: 'Altın Çöl & Piramitler', ground: '#fcd34d', accent: '#f59e0b', monster: '#d97706', mName: 'Çöl Akrebi', theme: '#f59e0b' },
  { name: 'Buzul Krallığı', ground: '#e0f2fe', accent: '#bae6fd', monster: '#6366f1', mName: 'Buz Büyücüsü', theme: '#6366f1' },
  { name: 'Neon Vadisi', ground: '#34d399', accent: '#10b981', monster: '#ec4899', mName: 'Neon Ejderi', theme: '#06b6d4' },
  { name: 'Lav Şehri', ground: '#94a3b8', accent: '#64748b', monster: '#ef4444', mName: 'Kor Devi', theme: '#f97316' },
  { name: 'Sakura Parkı', ground: '#fbcfe8', accent: '#f472b6', monster: '#db2777', mName: 'Pembe Ruh', theme: '#ec4899' },
  { name: 'Gökkuşağı Yaylası', ground: '#a3e635', accent: '#65a30d', monster: '#8b5cf6', mName: 'Prizma Golem', theme: '#a855f7' },
  { name: 'Yıldız Limanı', ground: '#6ee7b7', accent: '#059669', monster: '#3b82f6', mName: 'Kaptan Slime', theme: '#2563eb' },
  { name: 'Zümrüt Orman', ground: '#22c55e', accent: '#15803d', monster: '#14532d', mName: 'Yosun Muhafızı', theme: '#16a34a' },
  { name: 'Bulut Kasabası', ground: '#f1f5f9', accent: '#cbd5e1', monster: '#0284c7', mName: 'Fırtına Kuşu', theme: '#38bdf8' },
  { name: 'Şeker Diyarı', ground: '#fda4af', accent: '#fb7185', monster: '#f43f5e', mName: 'Jelibon Devi', theme: '#f43f5e' },
  { name: 'Siber Metropol', ground: '#64748b', accent: '#334155', monster: '#06b6d4', mName: 'Lazer Robotu', theme: '#0891b2' },
  { name: 'Altın Kanyon', ground: '#fdba74', accent: '#fb923c', monster: '#9a3412', mName: 'Kanyon Kartalı', theme: '#ea580c' },
  { name: 'Ay Üssü', ground: '#cbd5e1', accent: '#94a3b8', monster: '#4f46e5', mName: 'Krater Robotu', theme: '#6366f1' },
  { name: 'Mercan Adası', ground: '#5eead4', accent: '#2dd4bf', monster: '#0f766e', mName: 'Mercan Yengeci', theme: '#14b8a6' },
  { name: 'Volkanik Kale', ground: '#78716c', accent: '#57534e', monster: '#dc2626', mName: 'Magma Şövalyesi', theme: '#dc2626' },
  { name: 'Mantar Vadisi', ground: '#c4b5fd', accent: '#a78bfa', monster: '#7c3aed', mName: 'Spor Büyücüsü', theme: '#8b5cf6' },
  { name: 'Kızıl Gezegen', ground: '#fca5a5', accent: '#ef4444', monster: '#7f1d1d', mName: 'Mars Gezgini', theme: '#b91c1c' },
  { name: 'Güneş Tapınağı', ground: '#fde047', accent: '#eab308', monster: '#ca8a04', mName: 'Güneş Anka', theme: '#eab308' },
  { name: 'Gece Feneri Koyu', ground: '#475569', accent: '#334155', monster: '#f59e0b', mName: 'Fener Hayaleti', theme: '#f59e0b' },
  { name: 'Bambu Bahçesi', ground: '#86efac', accent: '#4ade80', monster: '#166534', mName: 'Panda Ustası', theme: '#22c55e' },
  { name: 'Kraliyet Sarayı', ground: '#fde68a', accent: '#f59e0b', monster: '#9333ea', mName: 'Altın Şövalye', theme: '#a855f7' },
  { name: 'Korsan Körfezi', ground: '#93c5fd', accent: '#3b82f6', monster: '#1e3a8a', mName: 'Korsan Kralı', theme: '#1d4ed8' },
  { name: 'Dinazor Vadisi', ground: '#bef264', accent: '#84cc16', monster: '#4d7c0f', mName: 'Mini T-Rex', theme: '#65a30d' },
  { name: 'Büyülü Kütüphane', ground: '#d8b4fe', accent: '#c084fc', monster: '#6b21a8', mName: 'Bilge Baykuş', theme: '#9333ea' },
  { name: 'Hızlı Yarış Pisti', ground: '#a1a1aa', accent: '#71717a', monster: '#ef4444', mName: 'Turbo Bot', theme: '#dc2626' },
  { name: 'Çiçekli Tepe', ground: '#bbf7d0', accent: '#4ade80', monster: '#ec4899', mName: 'Papatya Perisi', theme: '#f472b6' },
  { name: 'Kuzey Işıkları', ground: '#67e8f9', accent: '#06b6d4', monster: '#4f46e5', mName: 'Aurora Ejderi', theme: '#06b6d4' },
  { name: 'Sonsuz Taht Zirvesi', ground: '#fef08a', accent: '#facc15', monster: '#7e22ce', mName: 'İmparator Boss', theme: '#9333ea' },
];

export function getDistrictDef(index: number): DistrictDef {
  const safeIdx = Math.max(1, Math.floor(index));
  if (safeIdx <= 30) {
    const b = THIRTY_BIOMES[safeIdx - 1];
    let centerX = 0;
    let centerZ = 0;
    if (safeIdx === 2) { centerX = 46; centerZ = 0; }
    else if (safeIdx === 3) { centerX = 0; centerZ = -48; }
    else if (safeIdx === 4) { centerX = -48; centerZ = -20; }
    else if (safeIdx >= 5) {
      // Neat concentric rings fitting comfortably inside the giant 3D open world
      const k = safeIdx - 5;
      const ring = Math.floor(k / 7) + 1;
      const slot = k % 7;
      const countInRing = Math.min(7, 30 - (4 + (ring - 1) * 7));
      const angle = (slot / Math.max(1, countInRing)) * Math.PI * 2 + ring * 0.45;
      const dist = 56 + ring * 38;
      centerX = Math.round(Math.cos(angle) * dist);
      centerZ = Math.round(Math.sin(angle) * dist);
    }
    return {
      index: safeIdx,
      name: b.name,
      groundHex: b.ground,
      accentHex: b.accent,
      centerX,
      centerZ,
      unlockCostCoins: safeIdx === 1 ? 0 : Math.round(25 + (safeIdx - 2) * 32),
      unlockCostEps: safeIdx === 1 ? 0 : Math.round(5 + (safeIdx - 2) * 6),
      monsterColor: b.monster,
      monsterName: b.mName,
      themeColor: b.theme,
    };
  }
  const b = THIRTY_BIOMES[(safeIdx - 1) % THIRTY_BIOMES.length];
  const ring = Math.floor((safeIdx - 31) / 8) + 5;
  const angle = ((safeIdx - 31) * Math.PI) / 4 + ring * 0.35;
  const dist = 56 + ring * 38;
  return {
    index: safeIdx,
    name: `${b.name} #${safeIdx - 30}`,
    groundHex: b.ground,
    accentHex: b.accent,
    centerX: Math.round(Math.cos(angle) * dist),
    centerZ: Math.round(Math.sin(angle) * dist),
    unlockCostCoins: 110 + (safeIdx - 4) * 35,
    unlockCostEps: 22 + (safeIdx - 4) * 8,
    monsterColor: b.monster,
    monsterName: b.mName,
    themeColor: b.theme,
  };
}

export type SubjectId = 'matematik' | 'turkce' | 'fen' | 'sosyal' | 'ingilizce' | 'genel';

export interface SubjectQuestion {
  subject: SubjectId;
  prompt: string;
  options: string[];
  answer: string;
  tip: string;
}

export const SUBJECT_LIST: { id: SubjectId; label: string; color: string }[] = [
  { id: 'matematik', label: 'Matematik', color: '#2563eb' },
  { id: 'turkce', label: 'Türkçe', color: '#dc2626' },
  { id: 'fen', label: 'Fen Bilimleri', color: '#16a34a' },
  { id: 'sosyal', label: 'Sosyal Bilgiler', color: '#d97706' },
  { id: 'ingilizce', label: 'İngilizce', color: '#7c3aed' },
  { id: 'genel', label: 'Genel Kültür', color: '#0891b2' },
];

const STATIC_SUBJECT_BANK: Record<Exclude<SubjectId, 'matematik'>, Omit<SubjectQuestion, 'subject'>[]> = {
  turkce: [
    { prompt: '"Hızlı" kelimesinin eş anlamlısı nedir?', options: ['Çabuk', 'Yavaş', 'Uzun', 'Küçük'], answer: 'Çabuk', tip: 'Eş anlamlı kelimeler aynı anlamı taşır.' },
    { prompt: '"Siyah" kelimesinin zıt anlamlısı nedir?', options: ['Beyaz', 'Karanlık', 'Kara', 'Gri'], answer: 'Beyaz', tip: 'Siyah × Beyaz zıt anlamlıdır.' },
    { prompt: '"Okul" kelimesi kaç hecelidir?', options: ['2', '1', '3', '4'], answer: '2', tip: 'O-kul: 2 sesli harf = 2 hece.' },
    { prompt: 'Hangisi özel isimdir?', options: ['Ankara', 'Masa', 'Kalem', 'Ağaç'], answer: 'Ankara', tip: 'Şehir isimleri özel isimdir.' },
    { prompt: '"Göz" kelimesinin sesteş anlamı olabilir mi?', options: ['Evet (masa gözü)', 'Hayır', 'Sadece fiil', 'Hiçbiri'], answer: 'Evet (masa gözü)', tip: 'Birden çok anlamı olan kelimeler sesteş/çok anlamlıdır.' },
    { prompt: 'Aşağıdakilerden hangisinin sonuna soru işareti (?) konur?', options: ['Eve geldin mi', 'Bugün hava güzel', 'Eyvah geç kaldım', 'Kitap okudum'], answer: 'Eve geldin mi', tip: 'Soru anlamı taşıyan cümleler ? ile biter.' },
    { prompt: '"Mutlu" kelimesinin zıt anlamlısı hangisidir?', options: ['Üzgün', 'Neşeli', 'Sevinçli', 'Güzel'], answer: 'Üzgün', tip: 'Mutlu × Üzgün zıt anlamlıdır.' },
    { prompt: '"Ev — Konut" ilişkisi hangisinde vardır?', options: ['Öğrenci — Talebe', 'Uzun — Kısa', 'Açık — Kapalı', 'Sıcak — Soğuk'], answer: 'Öğrenci — Talebe', tip: 'İkisi de eş anlamlıdır.' },
    { prompt: 'Hangisi bir fiildir (iş, oluş, hareket)?', options: ['Koşmak', 'Elma', 'Mavi', 'Defter'], answer: 'Koşmak', tip: '-mak/-mek eki alabilen sözcükler fiildir.' },
    { prompt: 'Alfabemizde kaç harf vardır?', options: ['29', '26', '28', '30'], answer: '29', tip: 'Türk alfabesinde 29 harf vardır (8 sesli, 21 sessiz).' },
    { prompt: '"Büyük" kelimesinin zıt anlamlısı nedir?', options: ['Küçük', 'İri', 'Geniş', 'Kocaman'], answer: 'Küçük', tip: 'Büyük × Küçük.' },
    { prompt: 'Hangisinde yazım hatası vardır?', options: ['Tükiye', 'İstanbul', 'İzmir', 'Bursa'], answer: 'Tükiye', tip: 'Doğrusu: Türkiye.' },
  ],
  fen: [
    { prompt: 'Dünya hangi gezegenle aynı yıldızın etrafında döner?', options: ['Güneş', 'Ay', 'Kutup Yıldızı', 'Samanyolu'], answer: 'Güneş', tip: 'Tüm gezegenler Güneş etrafında döner.' },
    { prompt: 'Suyun donma sıcaklığı kaç °C’dir?', options: ['0°C', '100°C', '10°C', '-10°C'], answer: '0°C', tip: 'Su 0°C’de donar, 100°C’de kaynar.' },
    { prompt: 'Bitkilerin besin üretmesine ne denir?', options: ['Fotosentez', 'Buharlaşma', 'Solunum', 'Erozyon'], answer: 'Fotosentez', tip: 'Yeşil yapraklar ışıkla fotosentez yapar.' },
    { prompt: 'Vücudumuzda kanı pompalayan organ hangisidir?', options: ['Kalp', 'Akciğer', 'Mide', 'Böbrek'], answer: 'Kalp', tip: 'Kalp hiç durmadan kan pompalar.' },
    { prompt: 'Hangisi yenilenebilir enerji kaynağıdır?', options: ['Güneş enerjisi', 'Kömür', 'Petrol', 'Doğalgaz'], answer: 'Güneş enerjisi', tip: 'Güneş ve rüzgar tükenmez enerjilerdir.' },
    { prompt: 'Güneş sistemindeki en büyük gezegen hangisidir?', options: ['Jüpiter', 'Mars', 'Venüs', 'Merkür'], answer: 'Jüpiter', tip: 'Jüpiter dev bir gaz gezegenidir.' },
    { prompt: 'Ses en hızlı hangi ortamda yayılır?', options: ['Katı', 'Sıvı', 'Gaz', 'Boşluk'], answer: 'Katı', tip: 'Tanecikler katıda birbirine en yakındır.' },
    { prompt: 'Kızıl gezegen olarak bilinen gezegen hangisidir?', options: ['Mars', 'Satürn', 'Neptün', 'Uranüs'], answer: 'Mars', tip: 'Demir oksit yüzeyi kırmızı gösterir.' },
    { prompt: 'Mıknatıs hangi maddeyi çeker?', options: ['Demir', 'Plastik', 'Cam', 'Tahta'], answer: 'Demir', tip: 'Mıknatıs demir, nikel, kobalt çeker.' },
    { prompt: 'Sıvı maddenin gaz haline geçmesine ne denir?', options: ['Buharlaşma', 'Donma', 'Erime', 'Yoğuşma'], answer: 'Buharlaşma', tip: 'Isı alan sıvı buharlaşır.' },
    { prompt: 'Kaç duyu organımız vardır?', options: ['5', '4', '6', '7'], answer: '5', tip: 'Göz, kulak, burun, dil, deri.' },
    { prompt: 'Dünya kendi ekseni etrafında 1 turunu ne kadar sürede tamamlar?', options: ['24 saat', '365 gün', '30 gün', '12 saat'], answer: '24 saat', tip: 'Bu hareket gece ve gündüzü oluşturur.' },
  ],
  sosyal: [
    { prompt: 'Türkiye’nin başkenti neresidir?', options: ['Ankara', 'İstanbul', 'İzmir', 'Bursa'], answer: 'Ankara', tip: 'Ankara 13 Ekim 1923’te başkent oldu.' },
    { prompt: 'Türkiye Cumhuriyeti kaç yılında kuruldu?', options: ['1923', '1919', '1920', '1938'], answer: '1923', tip: '29 Ekim 1923’te Cumhuriyet ilan edildi.' },
    { prompt: 'TBMM hangi tarihte açıldı?', options: ['23 Nisan 1920', '19 Mayıs 1919', '30 Ağustos 1922', '29 Ekim 1923'], answer: '23 Nisan 1920', tip: '23 Nisan Ulusal Egemenlik ve Çocuk Bayramı.' },
    { prompt: 'Güneş hangi yönden doğar?', options: ['Doğu', 'Batı', 'Kuzey', 'Güney'], answer: 'Doğu', tip: 'Güneş doğudan doğar, batıdan batar.' },
    { prompt: 'Türkiye’de kaç coğrafi bölge vardır?', options: ['7', '5', '8', '6'], answer: '7', tip: 'Marmara, Ege, Akdeniz, İç Anadolu, Karadeniz, Doğu ve Güneydoğu Anadolu.' },
    { prompt: 'İstanbul’u fetheden Osmanlı padişahı kimdir?', options: ['Fatih Sultan Mehmet', 'Kanuni Sultan Süleyman', 'Yavuz Sultan Selim', 'Orhan Gazi'], answer: 'Fatih Sultan Mehmet', tip: '1453 yılında İstanbul fethedildi.' },
    { prompt: 'İstiklal Marşı’mızın şairi kimdir?', options: ['Mehmet Akif Ersoy', 'Namık Kemal', 'Ziya Gökalp', 'Nazım Hikmet'], answer: 'Mehmet Akif Ersoy', tip: '12 Mart 1921’de kabul edilmiştir.' },
    { prompt: 'En büyük okyanus hangisidir?', options: ['Büyük (Pasifik)', 'Atlas', 'Hint', 'Kuzey Buz'], answer: 'Büyük (Pasifik)', tip: 'Pasifik Okyanusu dünyanın en genişidir.' },
    { prompt: 'Üç tarafı denizlerle çevrili kara parçasına ne denir?', options: ['Yarımada', 'Ada', 'Körfez', 'Boğaz'], answer: 'Yarımada', tip: 'Anadolu bir yarımadadır.' },
    { prompt: 'Türkiye’nin en yüksek dağı hangisidir?', options: ['Ağrı Dağı', 'Erciyes', 'Uludağ', 'Kaçkar'], answer: 'Ağrı Dağı', tip: 'Ağrı Dağı 5137 metredir.' },
  ],
  ingilizce: [
    { prompt: '"Elma" kelimesinin İngilizcesi nedir?', options: ['Apple', 'Orange', 'Banana', 'Pear'], answer: 'Apple', tip: 'An apple a day!' },
    { prompt: '"Good morning" ne demektir?', options: ['Günaydın', 'İyi geceler', 'Hoşça kal', 'Teşekkürler'], answer: 'Günaydın', tip: 'Morning = sabah.' },
    { prompt: '"Blue" hangi renktir?', options: ['Mavi', 'Kırmızı', 'Yeşil', 'Sarı'], answer: 'Mavi', tip: 'Blue sky = mavi gökyüzü.' },
    { prompt: '"Seven" hangi sayıdır?', options: ['7', '6', '8', '5'], answer: '7', tip: 'Five(5), Six(6), Seven(7).' },
    { prompt: '"School" ne demektir?', options: ['Okul', 'Ev', 'Park', 'Market'], answer: 'Okul', tip: 'I go to school = Okula gidiyorum.' },
    { prompt: '"Cat" hangi hayvandır?', options: ['Kedi', 'Köpek', 'Kuş', 'Tavşan'], answer: 'Kedi', tip: 'Cat = kedi, Dog = köpek, Rabbit = tavşan.' },
    { prompt: '"Thank you" ne demektir?', options: ['Teşekkür ederim', 'Özür dilerim', 'Lütfen', 'Merhaba'], answer: 'Teşekkür ederim', tip: 'Nezaket ifadesidir.' },
    { prompt: '"Happy" ne demektir?', options: ['Mutlu', 'Üzgün', 'Yorgun', 'Aç'], answer: 'Mutlu', tip: 'Happy birthday = Mutlu yıllar!' },
    { prompt: '"Water" ne demektir?', options: ['Su', 'Süt', 'Ekmek', 'Çay'], answer: 'Su', tip: 'Drink water = Su iç.' },
    { prompt: '"Book" ne demektir?', options: ['Kitap', 'Kalem', 'Masa', 'Sandalye'], answer: 'Kitap', tip: 'Open your book = Kitabını aç.' },
    { prompt: '"Friend" ne demektir?', options: ['Arkadaş', 'Öğretmen', 'Aile', 'Komşu'], answer: 'Arkadaş', tip: 'Best friend = En iyi arkadaş.' },
    { prompt: '"House" ne demektir?', options: ['Ev', 'Araba', 'Ağaç', 'Deniz'], answer: 'Ev', tip: 'My house = Benim evim.' },
  ],
  genel: [
    { prompt: 'Bir yılda kaç ay vardır?', options: ['12', '10', '14', '11'], answer: '12', tip: 'Ocak’tan Aralık’a 12 ay.' },
    { prompt: 'Bir haftada kaç gün vardır?', options: ['7', '5', '6', '8'], answer: '7', tip: 'Pazartesi’den Pazar’a 7 gün.' },
    { prompt: 'Türk bayrağındaki semboller nelerdir?', options: ['Ay ve Yıldız', 'Güneş ve Ay', 'Kartal', 'Taç'], answer: 'Ay ve Yıldız', tip: 'Kırmızı zemin üzerinde beyaz ay-yıldız.' },
    { prompt: 'Satranç tahtasında kaç kare vardır?', options: ['64', '32', '48', '100'], answer: '64', tip: '8 × 8 = 64 kare.' },
    { prompt: 'Trafik ışığında "Dur" anlamına gelen renk hangisidir?', options: ['Kırmızı', 'Yeşil', 'Sarı', 'Mavi'], answer: 'Kırmızı', tip: 'Kırmızı = Dur, Sarı = Hazırlan, Yeşil = Geç.' },
    { prompt: 'Bir futbol takımında sahada kaç oyuncu bulunur?', options: ['11', '9', '10', '7'], answer: '11', tip: '1 kaleci + 10 oyuncu.' },
    { prompt: 'Olimpiyat halkaları kaç tanedir?', options: ['5', '4', '6', '7'], answer: '5', tip: '5 kıtayı temsil eder.' },
    { prompt: 'Müzikte kaç temel nota vardır?', options: ['7', '5', '8', '10'], answer: '7', tip: 'Do, Re, Mi, Fa, Sol, La, Si.' },
    { prompt: 'Bir saat kaç dakikadır?', options: ['60', '30', '100', '90'], answer: '60', tip: '1 saat = 60 dakika.' },
    { prompt: 'Piramitler hangi ülkededir?', options: ['Mısır', 'İtalya', 'Çin', 'Brezilya'], answer: 'Mısır', tip: 'Gize Piramitleri Mısır’dadır.' },
  ],
};

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function getSubjectQuizQuestion(subject: SubjectId, difficultyLevel = 1): SubjectQuestion {
  if (subject === 'matematik') {
    const lvl = Math.max(1, Math.min(12, difficultyLevel));
    const mode = Math.floor(Math.random() * 4);
    if (mode === 0) {
      const a = 5 + Math.floor(Math.random() * (12 * lvl));
      const b = 3 + Math.floor(Math.random() * (10 * lvl));
      const ans = a + b;
      const opts = shuffle([ans, ans + 2, ans - 3, ans + 10]).map(String);
      return { subject: 'matematik', prompt: `${a} + ${b} = ?`, options: opts, answer: String(ans), tip: `${a} ile ${b} toplanır.` };
    }
    if (mode === 1) {
      const b = 4 + Math.floor(Math.random() * (8 * lvl));
      const ans = 2 + Math.floor(Math.random() * (10 * lvl));
      const a = ans + b;
      const opts = shuffle([ans, ans + 1, Math.max(0, ans - 2), ans + 5]).map(String);
      return { subject: 'matematik', prompt: `${a} − ${b} = ?`, options: opts, answer: String(ans), tip: `${a} sayısından ${b} çıkarılır.` };
    }
    if (mode === 2) {
      const a = 2 + Math.floor(Math.random() * (6 + lvl));
      const b = 2 + Math.floor(Math.random() * 9);
      const ans = a * b;
      const opts = shuffle([ans, ans + a, Math.max(1, ans - b), ans + 4]).map(String);
      return { subject: 'matematik', prompt: `${a} × ${b} = ?`, options: opts, answer: String(ans), tip: `${a} tane ${b} = ${ans}.` };
    }
    const b = 2 + Math.floor(Math.random() * 8);
    const ans = 2 + Math.floor(Math.random() * (6 + lvl));
    const a = b * ans;
    const opts = shuffle([ans, ans + 1, Math.max(1, ans - 1), ans + 3]).map(String);
    return { subject: 'matematik', prompt: `${a} ÷ ${b} = ?`, options: opts, answer: String(ans), tip: `${b} × ${ans} = ${a}.` };
  }

  const pool = STATIC_SUBJECT_BANK[subject];
  const pick = pool[Math.floor(Math.random() * pool.length)];
  return {
    subject,
    prompt: pick.prompt,
    options: shuffle(pick.options),
    answer: pick.answer,
    tip: pick.tip,
  };
}

export interface SerbestQuestDef {
  id: string;
  title: string;
  target: number;
  rewardCoins: number;
  rewardEps: number;
  rewardPsm: number;
  rewardGems: number;
}

export const SERBEST_QUESTS: SerbestQuestDef[] = [
  { id: 'q_quiz_3', title: 'Soru Arenasında 3 doğru yap', target: 3, rewardCoins: 20, rewardEps: 6, rewardPsm: 2, rewardGems: 1 },
  { id: 'q_quiz_10', title: 'Tüm derslerden 10 soru çöz', target: 10, rewardCoins: 55, rewardEps: 15, rewardPsm: 6, rewardGems: 3 },
  { id: 'q_mon_2', title: '2 Matematik Canavarı yen', target: 2, rewardCoins: 35, rewardEps: 10, rewardPsm: 5, rewardGems: 2 },
  { id: 'q_house', title: 'Bir binaya veya evine gir', target: 1, rewardCoins: 15, rewardEps: 4, rewardPsm: 2, rewardGems: 1 },
  { id: 'q_sleep', title: 'Yatakta uyu ve sabah yap', target: 1, rewardCoins: 18, rewardEps: 5, rewardPsm: 2, rewardGems: 1 },
  { id: 'q_car', title: 'Arabaya binip sürüş yap', target: 1, rewardCoins: 22, rewardEps: 6, rewardPsm: 3, rewardGems: 1 },
  { id: 'q_outfit', title: 'Dolaptan kıyafet değiştir', target: 1, rewardCoins: 16, rewardEps: 4, rewardPsm: 2, rewardGems: 1 },
  { id: 'q_block_5', title: 'Dünyaya 5 blok yerleştir', target: 5, rewardCoins: 25, rewardEps: 6, rewardPsm: 3, rewardGems: 1 },
  { id: 'q_dist', title: 'Yeni bir şehir bölgesi aç', target: 1, rewardCoins: 60, rewardEps: 18, rewardPsm: 10, rewardGems: 5 },
];

export const HOUSE_COLOR_PRESETS = [
  '#f8fafc', '#fef3c7', '#fecdd3', '#bae6fd', '#bbf7d0',
  '#ddd6fe', '#fed7aa', '#cbd5e1', '#fca5a5', '#67e8f9',
];

export const ROOF_COLOR_PRESETS = [
  '#ef4444', '#2563eb', '#16a34a', '#7c3aed', '#d97706',
  '#0f172a', '#ec4899', '#0891b2',
];
