export type LauncherGameId = 'sayi-arenasi' | 'oyun-2';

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
    meta: '5–8. Sınıf · 6 Oyun Modu · Çevrimdışı',
    summary:
      'Akıllı tahtada iki takım hâlinde veya tek başına oynayabileceğin hızlı matematik yarışması. Takım isimlerini kendin yaz, sınıfını seç ve hemen başla.',
    highlights: [
      'Halat Çekme, Hızlı Bas ve XOX Matematik takım modları',
      'Hızlı Çöz, Doğru / Yanlış ve Sayı Eşleştir tek oyunculu modları',
      'Dokunmatik tahta, fare–klavye ve 1–3. ünite soru havuzu',
    ],
    coverAlt: 'Akıllı tahtada halat çekme matematik yarışı yapan öğrenciler illüstrasyonu',
  },
  {
    id: 'oyun-2',
    index: '02',
    title: '2. Matematik Oyunu',
    status: 'coming_soon',
    statusLabel: 'Hazırlanıyor',
    meta: 'Yakında Eklenecek · Aynı Başlatıcıda',
    summary:
      'İkinci matematik projen için ayrılmış özel oyun yuvası. Yeni oyunu hazırladığımızda doğrudan bu listeden tek dokunuşla açılacak.',
    highlights: [
      'Sayı Arenası ile aynı başlatıcı içinde yer alacak',
      'Akıllı tahta ve bilgisayar desteği hazır olacak',
      'Aynı Windows (.exe) ve Pardus paketine otomatik dahil edilecek',
    ],
    coverAlt: 'Geometrik şekiller ve denge terazisi olan matematik laboratuvarı illüstrasyonu',
  },
];
