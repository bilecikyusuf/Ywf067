import escapeCoverImg from '../assets/images/escape_room_cover_1798569336411.jpg';
import escapeLabImg from '../assets/images/escape_alchemy_lab_1798569336226.jpg';
import escapeVaultImg from '../assets/images/escape_vault_final_1798569336914.jpg';

export type LauncherGameId = 'sayi-arenasi' | 'oyun-2' | 'oyun-3' | 'oyun-4';

export type LauncherGameStatus = 'ready' | 'coming_soon';

export interface NovaPlayBridge {
  isElectron?: boolean;
  createGameShortcut: (
    gameId: LauncherGameId,
    gameTitle: string
  ) => Promise<{ ok: boolean; path?: string; error?: string }>;
  removeGameShortcut: (
    gameId: LauncherGameId,
    gameTitle: string
  ) => Promise<{ ok: boolean }>;
}

declare global {
  interface Window {
    novaPlayAPI?: NovaPlayBridge;
  }
}

/**
 * Resolves public assets safely on BOTH web ('/') and Electron file:// ('./').
 */
export function resolvePublicAsset(relPath: string): string {
  const clean = relPath.replace(/^\/+/, '');
  const base = import.meta.env.BASE_URL || './';
  return `${base.endsWith('/') ? base : `${base}/`}${clean}`;
}

export interface GamePatchNote {
  version: string;
  date: string;
  title: string;
  items: string[];
}

export interface SystemSpecTier {
  os: string;
  cpu: string;
  ram: string;
  gpu: string;
  storage: string;
  input: string;
}

export interface GameSceneSlot {
  id: string;
  title: string;
  caption: string;
  imageSrc?: string;
  useCover?: boolean;
}

export interface LauncherGameEntry {
  id: LauncherGameId;
  index: string;
  title: string;
  status: LauncherGameStatus;
  statusLabel: string;
  meta: string;
  summary: string;
  fullDescription: string[];
  highlights: string[];
  controlsSummary: string[];
  scenes: GameSceneSlot[];
  patchNotes: GamePatchNote[];
  systemRequirements: {
    minimum: SystemSpecTier;
    recommended: SystemSpecTier;
  };
  coverAlt: string;
  accentColor: string;
  sizeLabel: string;
}

export const LAUNCHER_BRAND = 'NovaPlay Launcher';
export const LAUNCHER_VERSION = '4.0.0';

export const GLOBAL_PATCH_NOTES: GamePatchNote[] = [
  {
    version: '4.0.0',
    date: 'Güncel Sürüm',
    title: 'Dev 4.0.0 Güncellemesi: Parkur, Boss Rush, Kanıt Albümü, Müzik & Ctrl+K Arama',
    items: [
      'Serbest Dünya 3D: Hız Rampası ve 3 Uçma Halkası, İskele Balıkçılığı mini oyunu, Blok Eseri Şemaları (kaydet/yükle/sil), 3D Paraşüt (havadayken Space), 6 platformlu spiral Parkur Kulesi ve PNG Fotoğraf çekme butonu eklendi.',
      'Sayı Krallığı 3D: Demirci Ocağı (+1..+5 geliştirme), Canavar Ansiklopedisi, savaşta Süper Vuruş Barı, Boss Rush modu, Kahraman Ünvanları ve 5 dk 2x XP & Altın İksiri eklendi.',
      'Kilitli Oda (BETA): 1–3 Yıldız ve en iyi süre rekoru, Ses/Gürültü sensörü, oda bazlı Not Defteri, Flaşlı Kamera & Kanıt Albümü, Sakin / Normal / Kâbus korku modları ve Rastgele Oda butonu eklendi.',
      'Sayı Arenası & NovaPlay Launcher: %50 Joker, 2x ZOR puan çarpanı ve Günlük 10 Soru görevi; başlatıcıya Lo-Fi / Epik müzik çalar, canlı Oynama Süresi & Rekorlar paneli, Ctrl+K Komut Arama ve Hızlı Hedefler & Not Panosu eklendi.',
      'Not (Planlanan Yenileme): Kule Savunma (deneme sürümü) şimdilik kaldırıldı; ileride yenilenmiş olarak geri dönmek üzere fikir notlarında tutuldu.',
    ],
  },
  {
    version: '3.0.0',
    date: 'Önceki Sürüm',
    title: 'Dev 3.0.0 Güncellemesi: Altınlar, Trambolin, Mini Harita, Sandıklar & Profil Hub',
    items: [
      'Serbest Dünya 3D: Haritaya toplanabilir 12 dönen altın (45 sn sonra yeniden doğar), meydanda Süper Zıplama Pedi (Trambolin), araba Nitro + Korna, Mini Yarış Pisti, 60 sn Blok İnşaat Yarışması, canlı yağmur/kar hava durumu, hızlı seyahat ve yeni ada açıldığında otomatik havai fişek kutlaması eklendi.',
      'Serbest Dünya 3D Ev İçleri: Yemek masası/sandalye takımı ve TV ünitesi eklendi; TV, masa ve koltuk etkileşimleri ödül veriyor.',
      'Sayı Krallığı 3D: Büyük Dükkan Evi stüdyo kalitesinde PBR dokular ve dekorlarla yenilendi. Günlük Hazine Sandığı, 100 dünyanın her biri için ayrı Dünya Hazinesi, sol üstte hızlı geçiş çubuğu (Meydan / Dükkan / Portal), Kombo hasar çarpanı ve 100. Dünya Final Boss gösterisi eklendi.',
      'Kilitli Oda (BETA): Canlı Oda Krokisi (mini harita), hızlanan nabız (BPM) göstergesi, pil dolduran Şarj İstasyonu, kırmızı ışıklı Alarm Tuzağı, koşu enerjisi (Stamina), düşük pil gerilim efekti, oda hikâye notları ve co-op ipucu paylaşımı eklendi.',
      'Sayı Arenası & NovaPlay Launcher: Sayı Arenası’na maçta 1 kez +5sn Joker butonu eklendi. Başlatıcıya “Bugün Ne Oynasam?” rastgele oyun seçici, Avatar Seçici, Günlük Şans Çarkı, Başarımlar, Haftalık Sıralama, 1v1 Düello daveti ve 3 tema (Gece / Okyanus / Alev) eklendi.',
    ],
  },
  {
    version: '2.0.0',
    date: 'Önceki Sürüm',
    title: '0’dan Karakterler, Ada Evleri & Köprü Düzeltmesi, Kilitli Oda BETA',
    items: [
      'Sayı Krallığı ve Serbest Dünya’daki tüm oyuncu, bilge, düşman, yoldaş ve sevimli hayvan karakterleri sıfırdan yeniden modellendi.',
      'Serbest Dünya’da ada açıldığında yolların ana dünya içine taşması düzeltildi; artık sadece kıyıdan kıyıya ahşap köprüler kuruluyor.',
      'Serbest Dünya’da açılan TÜM adalardaki evlerin hepsine kapısından girilip çıkılabiliyor.',
      'Kilitli Oda artık BETA etiketli: her oda uzun koridor, L-koridor, çift odalı suit, yüksek salon veya yan oylu oda olarak değişiyor; Fener (F), pil toplama ve duvar mumlarını yakan Çakmak (G) eklendi.',
    ],
  },
  {
    version: '1.9.0',
    date: 'Önceki Sürüm',
    title: 'Kilitli Oda 100 Oda & Korku Modu, Arkadaşlar & Sunucular, PBR 3D Yenileme',
    items: [
      'Kilitli Oda artık 10 temalı bölümde toplam 100 odalı dev bir korku kaçış macerası! Zincirleme sandık→kapı bulmacaları, şimşek çakmaları, sönüp açılan ışıklar ve 3 hatalı denemede korkutma (jumpscare) eklendi.',
      'Kilitli Oda’ya hesap girişli ana menü ve çevrimiçi birlikte oynama (co-op) + sohbet eklendi.',
      'NovaPlay başlatıcıya Arkadaşlar listesi, anlık çevrimiçi oyuncular, Açık Sunucular tarayıcısı ve internet zorunluluğu eklendi.',
      'Sayı Krallığı ve Serbest Dünya’nın 3D grafikleri PBR dokular, yeni mimari evler, detaylı arabalar, ışıklandırma ve gölgelerle sıfırdan yenilendi.',
    ],
  },
  {
    version: '1.8.0',
    date: 'Önceki Sürüm',
    title: 'NovaPlay Başlatıcı, Kilitli Oda 3D & Doğrudan Kısayollar',
    items: [
      'Başlatıcı adı NovaPlay olarak yenilendi; yeni uygulama logosu ve arka plan tasarlandı.',
      '04. oyun “Kilitli Oda: Kaçış 3D” sıfırdan PBR 3D grafiklerle yayınlandı (3 oda, kasa ve şifre bulmacaları).',
      'Masaüstü uygulamasında oyun kurulduğunda doğrudan o oyunu başlatıcı olmadan açan masaüstü kısayolu oluşturuluyor.',
      'Masaüstü uygulamasında kaybolan tüm ekran görüntüleri düzeltildi.',
      'Sistem gereksinimlerinden tarayıcı şartı kaldırıldı; tüm değerler uygulama sürümüne göre güncellendi.',
    ],
  },
  {
    version: '1.7.0',
    date: 'Önceki Sürüm',
    title: 'Başlatıcı Yenilendi & Serbest Dünya Tam Sürüm',
    items: [
      'Ana Bölge ekranı, oyunlara göre filtrelenebilir 12 gerçek ekran görüntüsü ve tek oyun odaklı sayfalar eklendi.',
      'Serbest Dünya beta sürecinden çıkıp Tam Sürüm (30 bölge) olarak yayınlandı.',
      'Serbest Dünya’da koyduğun blokların üstüne çıkma ve zıplama eklendi.',
    ],
  },
  {
    version: '1.6.3',
    date: 'Eski Sürüm',
    title: '1. Şahıs Fare Kilidi, 30 Bölge & 100.000+ Soru Motoru',
    items: [
      'Sayı Krallığı ve Serbest Dünya’ya 1. Şahıs, 3. Şahıs ve Kuş Bakışı kamera modları eklendi.',
      'Tüm sınıflar için sınıf başına 100.000+ benzersiz soru üreten motor ve tekrar önleme hafızası eklendi.',
      'Koşu hızı, can ve hasar artıran 8 evcil hayvan eklendi.',
    ],
  },
];

export const LAUNCHER_GAMES: LauncherGameEntry[] = [
  {
    id: 'sayi-arenasi',
    index: '01',
    title: 'Sayı Arenası',
    status: 'ready',
    statusLabel: 'Hazır · Tam Sürüm',
    meta: 'Anaokulu & 1–12. Sınıf · 100.000+ Soru/Sınıf',
    summary:
      'Akıllı tahtada iki takım hâlinde veya tek başına oynayabileceğin matematik yarışması. Görünümler 3D, Birim Merdiveni, Matematik Yılanı ve Turnuva Modu bir arada.',
    fullDescription: [
      'Sayı Arenası, sınıf ortamında akıllı tahta veya bilgisayarda iki takım hâlinde ya da tek başına oynanabilen hızlı bir matematik yarışmasıdır. Anaokulundan 12. sınıfa kadar tüm müfredata uygun sorular içerir.',
      'Her sınıf seviyesi için 100.000’den fazla benzersiz soru kombinasyonu üretilir ve güçlü tekrar önleme hafızası sayesinde aynı sorular neredeyse hiç karşına çıkmaz.',
    ],
    highlights: [
      'Her sınıf için 100.000+ benzersiz soru kombinasyonu & tekrar önleme hafızası',
      'Matematik Yılanı, Görünümler 3D, Hızlı Bas, Halat Çekme ve XOX',
      '4/8 takımlı Turnuva Modu, Birim Merdiveni ve Yanlış Sorular Karnesi',
    ],
    controlsSummary: [
      'Dokunmatik / Akıllı Tahta: Takım butonlarına doğrudan dokun',
      'Klavye: Yön tuşları, WASD ve sayı/Enter kısayolları',
      'Duraklatma: Oyun içinde Esc veya Üst Menü',
    ],
    scenes: [
      {
        id: 'sa-1',
        title: 'Sınıf Seçimi',
        caption: 'Anaokulu, İlkokul, Ortaokul ve Lise seviyeleri',
        imageSrc: resolvePublicAsset('assets/aistudio/image_a8ad7dd5.png'),
      },
      {
        id: 'sa-2',
        title: 'Ana Menü & Mod Seçimi',
        caption: 'Takım isimleri, ünite seçimi, zorluk ve Turnuva Modu',
        imageSrc: resolvePublicAsset('assets/aistudio/image_94db0b6b.png'),
      },
      {
        id: 'sa-3',
        title: 'Tüm Oyun Modları',
        caption: 'Halat Çekme’den Matematik Yılanı’na 10 farklı mod',
        imageSrc: resolvePublicAsset('assets/aistudio/image_f743c5a9.png'),
      },
    ],
    patchNotes: [
      {
        version: '3.0.0',
        date: 'Güncel Sürüm',
        title: '+5sn Zaman Jokeri & NovaPlay Entegrasyonu',
        items: [
          'Tek kişilik yarışmaya maçta bir kez kullanılabilen +5sn Zaman Dondurma Jokeri eklendi.',
          'NovaPlay ana menüde rastgele oyun seçici ve 1v1 düello daveti ile doğrudan açılma desteği eklendi.',
        ],
      },
      {
        version: '1.8.0',
        date: 'Önceki Sürüm',
        title: 'Doğrudan Kısayol & Çevrimdışı Görsel Düzeltmesi',
        items: [
          'Kurulduğunda NovaPlay olmadan doğrudan açan masaüstü kısayolu desteği eklendi.',
          'Uygulama içi ekran görüntülerinin yüklenmeme sorunu giderildi.',
        ],
      },
      {
        version: '1.7.0',
        date: 'Önceki Sürüm',
        title: 'Başlatıcı Entegrasyonu & Oyun İçi Yama Notları',
        items: [
          'Başlatıcı üzerinden yükle/kaldır desteği eklendi.',
          'Oyun içine doğrudan açılan Yama Notları ve Sistem Gereksinimleri eklendi.',
        ],
      },
    ],
    systemRequirements: {
      minimum: {
        os: 'Windows 10 / Pardus 21 / macOS 12 / Android 10',
        cpu: 'Çift çekirdekli 1.6 GHz',
        ram: '2 GB RAM',
        gpu: 'Donanım hızlandırmalı 2D/WebGL',
        storage: '50 MB boş alan',
        input: 'Klavye, Fare veya Dokunmatik Ekran',
      },
      recommended: {
        os: 'Windows 11 / Pardus 23 / macOS 14',
        cpu: 'Dört çekirdekli 2.4 GHz+',
        ram: '4 GB RAM+',
        gpu: 'Harici veya güçlü dahili GPU',
        storage: '200 MB boş alan',
        input: 'Akıllı Tahta veya Fare + Klavye',
      },
    },
    coverAlt: 'Akıllı tahtada halat çekme matematik yarışı yapan öğrenciler illüstrasyonu',
    accentColor: '#2563eb',
    sizeLabel: '18 MB',
  },
  {
    id: 'oyun-2',
    index: '02',
    title: 'Sayı Krallığı',
    status: 'ready',
    statusLabel: '3D · Tam Sürüm',
    meta: '100 Dünya · Büyük Dükkan Evi · 8 Evcil Hayvan · FPS/TPS',
    summary:
      '3D kahramanını oluştur, 1. Şahıs (fare kilitli) veya 3. Şahıs kamerayla gez, dev Boss’larla gerilim müziği eşliğinde VS arenada savaş ve Büyük Dükkan Evi’ne gir!',
    fullDescription: [
      'Sayı Krallığı, 100 farklı 3D dünyada geçen aksiyon ve macera dolu bir matematik RPG oyunudur. Kendi kahramanını tasarlayıp görevler alır, düşmanlarla ve dev Boss’larla matematik sorularını çözerek savaşırsın.',
      'Yürünebilir Büyük 3D Dükkan Evi’nde zırhlar, kılıçlar, evcil hayvanlar ve iksirler ayrı reyonlarda seni bekler. 8 farklı evcil hayvan koşu hızını, canını ve saldırı gücünü artırır.',
    ],
    highlights: [
      'Yeni VS arena: uçan mermiler, vuruş günlüğü, Boss gerilim müziği ve efektler',
      'Yürünebilir Büyük 3D Dükkan Evi: Zırhlar, Kılıçlar, Pet Köşesi ve İksirler',
      '8 güçlü evcil hayvan (+%55 Hız, +150 Can, +45 Vurma) & çevrimiçi oda desteği',
    ],
    controlsSummary: [
      'Hareket: W / A / S / D veya Yön tuşları · Zıplama: Space',
      'Kamera: V tuşu (3. Şahıs / 1. Şahıs / Kuş Bakışı) · Fare ile döndür',
      'Etkileşim: E tuşu (Dükkan, Bilge Dede, Portal, Düşman)',
    ],
    scenes: [
      {
        id: 'sk-1',
        title: 'Altın Çöl 3D Dünya',
        caption: 'Dükkan Evi, Bilge Dede, Portal ve canavarlar',
        imageSrc: resolvePublicAsset('assets/aistudio/image_35029480.png'),
      },
      {
        id: 'sk-2',
        title: 'Boss VS Arenası',
        caption: 'Kum Firavunu Boss savaşı, yetenekler ve iksirler',
        imageSrc: resolvePublicAsset('assets/aistudio/image_6d980938.png'),
      },
      {
        id: 'sk-3',
        title: '100 Dünya Haritası',
        caption: 'Zümrüt Çayır’dan Mutlak Sayı Tanrısı Zirvesi’ne 100 bölge',
        imageSrc: resolvePublicAsset('assets/aistudio/image_c2e47665.png'),
      },
      {
        id: 'sk-4',
        title: 'Bilge Dede Görevleri',
        caption: 'Hikâye görevleri ve ödül sistemi',
        imageSrc: resolvePublicAsset('assets/aistudio/image_ea8d8a27.png'),
      },
    ],
    patchNotes: [
      {
        version: '3.0.0',
        date: 'Güncel Sürüm',
        title: 'PBR Dükkan İçi, Dünya Hazineleri, Hızlı Geçiş & Final Boss',
        items: [
          'Büyük Dükkan Evi stüdyo aydınlatması, yeni ahşap zemin, tablolar, halı, bitkiler ve parlak zırh/silah reyonlarıyla yenilendi.',
          '100 dünyanın her biri için ayrı Dünya Hazinesi sandığı ve her gün açılabilen Günlük Hazine Sandığı eklendi.',
          'Sol üste tek tıkla çalışan Meydan / Dükkan / Portal hızlı geçiş çubuğu eklendi.',
          'Savaşlarda yükselen Kombo hasar çarpanı ve 100. Dünya Final Boss özel açılış gösterisi eklendi.',
        ],
      },
      {
        version: '1.8.0',
        date: 'Önceki Sürüm',
        title: 'Doğrudan Kısayol & Çevrimdışı Görsel Düzeltmesi',
        items: [
          'Kurulduğunda doğrudan masaüstü kısayolu oluşturma desteği eklendi.',
          'Tüm ekran görüntüleri çevrimdışı masaüstü sürümünde görünür hâle getirildi.',
        ],
      },
      {
        version: '1.7.0',
        date: 'Önceki Sürüm',
        title: 'Yama Notları Penceresi & Kamera İyileştirmesi',
        items: [
          'Oyun içi üst bara doğrudan açılan Güncelleme Notları penceresi eklendi.',
          '1. Şahıs bakışta nişangâh ve fare kilidi iyileştirildi.',
        ],
      },
    ],
    systemRequirements: {
      minimum: {
        os: 'Windows 10 / Pardus 21 / macOS 12 / Android 10',
        cpu: 'Çift çekirdekli 2.0 GHz',
        ram: '4 GB RAM',
        gpu: 'Intel HD 4000 veya dengi 3D GPU',
        storage: '120 MB boş alan',
        input: 'Klavye + Fare (veya Dokunmatik)',
      },
      recommended: {
        os: 'Windows 11 / Pardus 23 / macOS 14',
        cpu: 'Dört çekirdekli 2.8 GHz+',
        ram: '8 GB RAM+',
        gpu: 'Donanım hızlandırmalı 3D GPU',
        storage: '300 MB boş alan',
        input: 'Klavye + Fare',
      },
    },
    coverAlt: 'Güneşli köyde genç kahraman, bilge dede, mavi slime ve kırmızı ejderha illüstrasyonu',
    accentColor: '#0ea5e9',
    sizeLabel: '42 MB',
  },
  {
    id: 'oyun-3',
    index: '03',
    title: 'Serbest Dünya',
    status: 'ready',
    statusLabel: '3D · Tam Sürüm',
    meta: '30 Özel Bölge · 300 Kıyafet · Arabalar · FPS/TPS',
    summary:
      'Beta’dan çıktı! 30 benzersiz bölgede arabalarla gez, binaların içine gir, blokların üstüne tırmanıp şehirler inşa et, evcil hayvanınla hızlan!',
    fullDescription: [
      'Serbest Dünya artık Tam Sürüm! 30 farklı isimli ve temalı açık dünya bölgesinde özgürce dolaşabilir, arabanı sürebilir, girilebilir evlerin içine girip yatakta uyuyabilir ve koyduğun blokların üstüne tırmanıp kendi yapılarını inşa edebilirsin.',
      '300 kıyafetli dolabından tarzını seçebilir, gündüz-gece döngüsünün tadını çıkarabilir ve Soru VS arenalarında ödüller kazanabilirsin.',
    ],
    highlights: [
      '30 özel isimli ve temalı açık dünya bölgesi (dev okyanus ve geniş görüş mesafesi)',
      'Koyduğun blokların üstüne çıkma, basamak tırmanma ve blok üzerinden zıplama',
      'Girilebilir evler, 300 kıyafet, arabalar, gündüz-gece döngüsü ve evcil hayvan desteği',
    ],
    controlsSummary: [
      'Hareket: W / A / S / D · Zıplama: Space · Hızlı koşu: Shift',
      'Kamera: V tuşu (3. Şahıs / 1. Şahıs / Kuş Bakışı) · Tekerlek ile yakınlaştır',
      'Etkileşim: E tuşu (Evlere gir, Araba, Soru VS) · İnşa: Blok modu',
    ],
    scenes: [
      {
        id: 'sd-1',
        title: 'Serbest Dünya Meydanı',
        caption: 'Evler, renkli bloklar (üstüne çıkılabilir!) ve evcil hayvanlar',
        imageSrc: resolvePublicAsset('assets/aistudio/image_fe09e051.png'),
      },
      {
        id: 'sd-2',
        title: 'Girilebilir 3D Ev İçi',
        caption: 'Benim Evim: yatak, zıplama alanı, TV, dolap ve boya',
        imageSrc: resolvePublicAsset('assets/aistudio/image_7d4e7efd.png'),
      },
      {
        id: 'sd-3',
        title: '30 Bölge Haritası',
        caption: 'Açık dünya bölgeleri ve kilit açma sistemi',
        imageSrc: resolvePublicAsset('assets/aistudio/image_513ef175.png'),
      },
      {
        id: 'sd-4',
        title: 'Soru VS Arenası',
        caption: 'Tüm derslerden canavarlarla VS soruları',
        imageSrc: resolvePublicAsset('assets/aistudio/image_dcf01313.png'),
      },
      {
        id: 'sd-5',
        title: 'Çevrimiçi Oda Sistemi',
        caption: '6 haneli oda koduyla arkadaşlarınla oyna',
        imageSrc: resolvePublicAsset('assets/aistudio/image_c232bf32.png'),
      },
    ],
    patchNotes: [
      {
        version: '3.0.0',
        date: 'Güncel Sürüm',
        title: 'Altınlar, Trambolin, Nitro, Yarış Pisti & Hava Durumu',
        items: [
          'Haritada toplanabilir 12 dönen altın (45 sn sonra yeniden doğar) ve meydanda Süper Zıplama Pedi (Trambolin) eklendi.',
          'Arabalara Nitro (Shift), Korna (H) ve 6 kapılı Mini Yarış Pisti + rekor kaydı eklendi.',
          '60 sn Blok İnşaat Yarışması, canlı Güneşli / Yağmurlu / Karlı hava durumu ve Hızlı Seyahat menüsü eklendi.',
          'Evlerin içine TV ünitesi, yemek takımı ve ödüllü etkileşimler eklendi; her yeni ada açılışında otomatik havai fişekler patlar.',
        ],
      },
      {
        version: '1.8.0',
        date: 'Önceki Sürüm',
        title: 'Doğrudan Kısayol & Çevrimdışı Görsel Düzeltmesi',
        items: [
          'Kurulduğunda doğrudan masaüstü kısayolu oluşturma desteği eklendi.',
          'Tüm ekran görüntüleri çevrimdışı masaüstü sürümünde görünür hâle getirildi.',
        ],
      },
      {
        version: '1.7.0',
        date: 'Önceki Sürüm',
        title: 'Beta’dan Çıktı · Bloklara Tırmanma!',
        items: [
          'Serbest Dünya beta etiketini kaldırıp 3D Tam Sürüm olarak yayınlandı.',
          'Koyduğun blokların üstüne çıkma ve basamak gibi tırmanma eklendi.',
        ],
      },
    ],
    systemRequirements: {
      minimum: {
        os: 'Windows 10 / Pardus 21 / macOS 12 / Android 10',
        cpu: 'Çift çekirdekli 2.2 GHz',
        ram: '4 GB RAM',
        gpu: 'Intel HD 5000 veya dengi 3D GPU',
        storage: '150 MB boş alan',
        input: 'Klavye + Fare (veya Dokunmatik)',
      },
      recommended: {
        os: 'Windows 11 / Pardus 23 / macOS 14',
        cpu: 'Dört çekirdekli 3.0 GHz+',
        ram: '8 GB RAM+',
        gpu: 'Harici veya güçlü dahili 3D GPU',
        storage: '400 MB boş alan',
        input: 'Klavye + Fare',
      },
    },
    coverAlt: 'Güneşli 3D adada gölet, köprü, evler, renkli bloklar, tavşan, kedi ve köpek illüstrasyonu',
    accentColor: '#10b981',
    sizeLabel: '54 MB',
  },
  {
    id: 'oyun-4',
    index: '04',
    title: 'Kilitli Oda (BETA)',
    status: 'ready',
    statusLabel: 'BETA · 3D Korku Kaçışı',
    meta: 'BETA · 100 Oda · Koridor/Suit · Fener & Çakmak',
    summary:
      'Geliştirilmeye devam eden BETA sürümü! Her oda uzun koridor, L-koridor, çift odalı suit veya yüksek salon olarak değişir. Karanlıkta Fener (F) ve Çakmak (G) kullan, şifreleri çöz ve kaç!',
    fullDescription: [
      'Kilitli Oda halen geliştirilen BETA sürümüyle NovaPlay’deki diğer oyunlardan tamamen farklı, karanlık ve gerilimli bir 3D korku kaçış oyunudur. Her odada mimari değişir: uzun koridorlar, L-koridorlar, iki odalı suitler, yan oylu odalar ve yüksek sütunlu salonlar.',
      '10 farklı temalı bölümde toplam 100 odanın her birinde önce kilitli sandığı veya kasayı matematik sorusunu çözerek açıp kapı şifresinin gizli parçalarını ve anahtarı bul. Karanlıkta Fener (F) ve pili, ayrıca duvar mumlarını yakabilen Çakmak (G) kullan!',
    ],
    highlights: [
      'BETA · Oda geçtikçe değişen 5 farklı mimari: Uzun Koridor, L-Koridor, Çift Odalı Suit, Yüksek Salon, Yan Oyalı Oda',
      'Fener (F) ve yedek pil toplama + Çakmak (G) ile karanlık duvar mumlarını yakma',
      'Korku müziği, şimşek çakması, sönüp açılan ışıklar, 3 yanlışta jumpscare ve Online Co-op',
    ],
    controlsSummary: [
      'Hareket: W / A / S / D veya Yön tuşları · Hızlı adım: Shift',
      'Araçlar: Fener (F) · Çakmak (G / C) · Etkileşim / Mum yakma: E veya tıkla',
      'Bakış: Sahneye tıkla veya sürükle · Alt panel: H tuşu',
    ],
    scenes: [
      {
        id: 'ko-1',
        title: 'Bölüm 1 · Eski Kütüphane (Oda 1–10)',
        caption: 'Uzun koridorlar, maun masa, çelik kasa ve kilitli meşe kapı',
        imageSrc: escapeCoverImg,
      },
      {
        id: 'ko-2',
        title: 'Bölüm 2 · Simyacı Laboratuvarı (Oda 11–20)',
        caption: 'Parlayan şişeler, mekanik saat, fener ışığı ve şifreli kapı',
        imageSrc: escapeLabImg,
      },
      {
        id: 'ko-3',
        title: 'Bölüm 10 · Büyük Kasa Odası (Oda 91–100)',
        caption: 'Yüksek sütunlu salon, dev çelik çark ve 100. oda Altın Usta Anahtar',
        imageSrc: escapeVaultImg,
      },
    ],
    patchNotes: [
      {
        version: '3.0.0',
        date: 'Güncel Sürüm (BETA)',
        title: 'Canlı Mini Harita, Nabız (BPM), Şarj İstasyonu & Tuzak Alarmı',
        items: [
          'Sağ üste oyuncu yön okunu, kapıyı, şarj istasyonunu ve tuzağı gösteren canlı Oda Krokisi (mini harita) eklendi.',
          'Pil azaldığında veya tuzağa basıldığında yükselen canlı nabız (BPM) göstergesi eklendi.',
          'Fener pilini %100 dolduran Şarj İstasyonu, zeminde Alarm Tuzağı, koşu enerjisi (Stamina) ve düşük pil gerilim efekti eklendi.',
          'Her oda için okunabilir hikâye notları ve çevrimiçi co-op ipucu paylaşım butonu eklendi.',
        ],
      },
      {
        version: '2.0.0',
        date: 'Önceki Sürüm (BETA)',
        title: 'BETA: Değişen Koridor & Odalar, Fener ve Çakmak',
        items: [
          'Her oda artık farklı mimariye sahip: uzun koridor, L-koridor, çift odalı suit, yüksek salon ve yan oylu oda.',
          'Elde taşınan 3D Fener (F), pil tüketimi, düşük pilde titreşim ve odadan toplanabilen yeşil yedek pil eklendi.',
          'Elde taşınan 3D Çakmak (G/C) ve karanlık duvar mumlarını yakma etkileşimi eklendi.',
          'Oyun tamamlanana kadar BETA etiketiyle işaretlendi; geri bildirimlerle geliştirilmeye devam ediyor.',
        ],
      },
      {
        version: '1.9.0',
        date: 'Önceki Sürüm',
        title: '100 Oda, Korku Atmosferi, Jumpscare & Online Co-op',
        items: [
          'Oyun 10 farklı temalı bölümde toplam 100 odaya genişletildi.',
          'Zincirleme sandık→kapı şifre sistemi, 3/4/5 haneli zorlaşan kodlar eklendi.',
          'Korku müziği, kalp atışı, şimşek çakması, ışık sönüp açılması ve 3 yanlış denemede korkutma figürü eklendi.',
          'Hesap girişli ana menü, çevrimiçi oda kurma/katılma ve canlı sohbet eklendi.',
        ],
      },
      {
        version: '1.8.0',
        date: 'Önceki Sürüm',
        title: 'Kilitli Oda: Kaçış 3D Yayınlandı!',
        items: [
          'Sıfırdan oluşturulan PBR 3D dokular ve çok parçalı mobilyalarla ilk sürüm eklendi.',
          'Masaüstü kısayoluyla doğrudan başlatıcı olmadan açılma desteği eklendi.',
        ],
      },
    ],
    systemRequirements: {
      minimum: {
        os: 'Windows 10 / Pardus 21 / macOS 12',
        cpu: 'Çift çekirdekli 2.4 GHz',
        ram: '4 GB RAM',
        gpu: 'WebGL 2 uyumlu 3D GPU',
        storage: '180 MB boş alan',
        input: 'Klavye + Fare',
      },
      recommended: {
        os: 'Windows 11 / Pardus 23 / macOS 14',
        cpu: 'Dört çekirdekli 3.0 GHz+',
        ram: '8 GB RAM+',
        gpu: 'Harici veya güçlü dahili 3D GPU',
        storage: '350 MB boş alan',
        input: 'Klavye + Fare',
      },
    },
    coverAlt: 'Sıcak masa lambası ve ay ışığıyla aydınlatılmış kilitli 3D kütüphane kaçış odası',
    accentColor: '#f59e0b',
    sizeLabel: '68 MB',
  },
];
