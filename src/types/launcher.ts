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
    statusLabel: '3D · Hazır',
    meta: 'Çevrimiçi Oda · Sohbet · 12.950+ Soru · 15 Dünya',
    summary:
      'Kız veya erkek 3D karakterini oluştur, arkadaşlarınla aynı oda kodunda buluş, sevimli tavşan-kedi-köpeklerle dolu dünyada savaş! Güçlü hasar ve büyü efektleri eklendi.',
    highlights: [
      'Canlı Çevrimiçi Oda & Sohbet: Sadece isimle veya şifreli hesapla gir',
      'Yeni savaş hasar sayıları, kılıç/büyü efektleri ve kritik vuruş auraları',
      'Tavşanlar, kediler, köpekler, kelebekler ve 12.950+ benzersiz soru',
    ],
    coverAlt: 'Güneşli köyde genç kahraman, bilge dede, mavi slime ve kırmızı ejderha illüstrasyonu',
  },
  {
    id: 'oyun-3',
    index: '03',
    title: 'Serbest Dünya',
    status: 'ready',
    statusLabel: '3D · Beta',
    meta: 'Çevrimiçi · Sohbet · 300 Kıyafet · Arabalar',
    summary:
      'Kendi 3D adanda veya arkadaşlarınla aynı oda kodunda buluşup gez! Göletin köprüsünden geç, tavşan-kedi-köpeklerle oyna, birlikte bloklarla evler ve kuleler inşa et.',
    highlights: [
      'Canlı Çevrimiçi Oda: Arkadaşlarınla aynı adada yürüyüp birlikte blok koy/kır',
      'Dokunmatik kol, WASD, zıplama (Space) ve hızlı mesaj balonları',
      '6 renkli blok, Gündüz / Gece modu ve FPS+ hızlandırma',
    ],
    coverAlt: 'Güneşli 3D adada gölet, köprü, evler, renkli bloklar, tavşan, kedi ve köpek illüstrasyonu',
  },
];
