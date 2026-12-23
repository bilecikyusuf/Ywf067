export type LauncherGameId = 'sayi-arenasi' | 'oyun-2' | 'oyun-3';

export type LauncherGameStatus = 'ready' | 'coming_soon';

export interface LauncherGameEntry {
  id: LauncherGameId;
  index: string;
  title: string;
  status: LauncherGameStatus;
  statusLabel: string;
  meta: string;
  summary: string;
  highlights: string[];
  coverAlt: string;
}

export const LAUNCHER_GAMES: LauncherGameEntry[] = [
  {
    id: 'sayi-arenasi',
    index: '01',
    title: 'Sayı Arenası',
    status: 'ready',
    statusLabel: 'Hazır',
    meta: 'Anaokulu & 1–12. Sınıf · 10 Oyun Modu',
    summary:
      'Akıllı tahtada iki takım hâlinde veya tek başına oynayabileceğin matematik yarışması. Görünümler & Kapanan Küp, Birim Merdiveni, Matematik Yılanı ve Turnuva Modu bir arada.',
    highlights: [
      'Görünümler (3B küp kurma, Kapanan Küp ve tüm sınıflara özel sınırsız Hızlı Test)',
      'Yeni Matematik Yılanı (temalar, hız, portal duvarlar ve çarpım tablosu)',
      '4/8 takımlı Turnuva Modu, Birim Merdiveni ve Yanlış Sorular Karnesi',
    ],
    coverAlt: 'Akıllı tahtada halat çekme matematik yarışı yapan öğrenciler illüstrasyonu',
  },
  {
    id: 'oyun-2',
    index: '02',
    title: 'Sayı Krallığı',
    status: 'ready',
    statusLabel: '3D · Beta',
    meta: 'Tam Ekran 3D · 15 Dünya · Otomatik Kayıt',
    summary:
      'Kız veya erkek 3D karakterini oluştur, evcil hayvanını seç, iksirlerini al, Bilge Dede’yle konuşup 15 dünyadaki botları ve Boss’ları yen.',
    highlights: [
      'Yendiğin botlar ve Boss’lar haritadan kalkar (ayarlardan yenilenebilir)',
      '3D evcil hayvan yoldaşlar, savaş iksirleri ve günlük görevler / başarımlar',
      '15 dünya portalı, tıklayarak yürüme ve canlı mini harita',
    ],
    coverAlt: 'Güneşli köyde genç kahraman, bilge dede, mavi slime ve kırmızı ejderha illüstrasyonu',
  },
  {
    id: 'oyun-3',
    index: '03',
    title: 'Bakımda',
    status: 'coming_soon',
    statusLabel: 'Bakımda',
    meta: 'Bakımda',
    summary: 'Bu oyun şu an bakımda.',
    highlights: ['Yakında tekrar açılacak'],
    coverAlt: 'Turuncu arka planda İngiliz anahtarı simgesi',
  },
];
