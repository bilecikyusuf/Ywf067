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
    meta: 'Anaokulu & 1–12. Sınıf · 7 Oyun Modu',
    summary:
      'Akıllı tahtada iki takım hâlinde veya tek başına oynayabileceğin hızlı matematik yarışması. Özel ünite seç, kartlı Doğru/Yanlış ve Halat Çekme ile yarış.',
    highlights: [
      'Anaokulu, İlkokul (1–4), Ortaokul (5–8) ve Lise (9–12) tüm üniteler',
      'Halat Çekme’de yanlış cevap rakibe puan verir + yeni Kart Doğru/Yanlış',
      'Tek veya birden fazla ünite seçimi (örn. sadece 1 ve 3. ünite)',
    ],
    coverAlt: 'Akıllı tahtada halat çekme matematik yarışı yapan öğrenciler illüstrasyonu',
  },
  {
    id: 'oyun-2',
    index: '02',
    title: 'Sayı Krallığı',
    status: 'ready',
    statusLabel: 'Beta · Hazır',
    meta: 'Anaokulu & 1–12. Sınıf · Karakterli Macera',
    summary:
      'Kendi tatlı karakterini oluştur, Bilge Dede’den görev al, canavar ve Boss’larla ilk bilen saldırır düellolarında yarış, altınla kıyafet al ve yeni yetenekler aç.',
    highlights: [
      'Saç modeli, renk, isim ve kıyafet özelleştirme + Can/XP/Altın bonusları',
      'Bilge Dede görevleri, Boss’lardan özel Yetenek Puanı ve 5 güçlü yetenek',
      'Akıllı tahtada sanal joystick, bilgisayarda WASD / ok tuşları',
    ],
    coverAlt: 'Güneşli köyde genç kahraman, bilge dede, mavi slime ve kırmızı ejderha illüstrasyonu',
  },
];
