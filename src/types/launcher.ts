export type LauncherGameId = 'sayi-arenasi' | 'oyun-2' | 'oyun-3' | 'oyun-4';

export type LauncherGameStatus = 'ready' | 'coming_soon';

export interface GamePatchNote {
  version: string;
  date: string;
  title: string;
  items: string[];
}

export interface SystemSpecTier {
  os: string;
  browser: string;
  cpu: string;
  ram: string;
  gpu: string;
  storage: string;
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

export const LAUNCHER_VERSION = '1.7.0';

export const GLOBAL_PATCH_NOTES: GamePatchNote[] = [
  {
    version: '1.7.0',
    date: 'Güncel Sürüm',
    title: 'Başlatıcı Yenilendi & Serbest Dünya Tam Sürüm',
    items: [
      'Riot Client tarzı tek oyun odaklı yeni Başlatıcı arayüzü eklendi; tüm oyunlar artık Başlatıcı üzerinden yüklenip kaldırılabiliyor.',
      'Serbest Dünya beta sürecinden çıkıp Tam Sürüm (30 bölge) olarak yayınlandı.',
      'Her oyun için detaylı oyun anlatımı, Güncelleme ve Yama Notları ve Sistem Gereksinimleri eklendi.',
      'Oyunların içine doğrudan açılabilen Güncelleme Notları penceresi eklendi.',
      'Serbest Dünya’da koyduğun blokların üstüne çıkma, merdiven tırmanma ve blok üzerinden zıplama eklendi.',
      '04. Yeni Oyun kartı (turuncu arka plan + anahtar simgesi) kütüphaneye eklendi.',
      'Başlatıcı ekranındaki FPS sayacı gizlendi; oyun içi FPS ölçümü sınırsız olarak çalışmaya devam ediyor.',
    ],
  },
  {
    version: '1.6.3',
    date: 'Önceki Sürüm',
    title: '1. Şahıs Fare Kilidi, 30 Bölge & 100.000+ Soru Motoru',
    items: [
      '2. ve 3. oyuna 3. Şahıs, 1. Şahıs (fare kilitli) ve Kuş Bakışı kamera modları eklendi.',
      'Ayarlara fare hassasiyet çubuğu (0.2x–3.0x) eklendi.',
      'Tüm sınıflara sınıf başına 100.000+ benzersiz soru üreten motor ve tekrar önleme hafızası eklendi.',
      'Koşu hızı, can ve hasar artıran 8 evcil hayvan eklendi.',
    ],
  },
  {
    version: '1.6.0',
    date: 'Önceki Sürüm',
    title: 'Yeni VS Arena, Büyük Dükkan Evi & Hibrit Hesap',
    items: [
      'Boss savaşlarına gerilim müziği, vuruş günlüğü ve yeni efektler eklendi.',
      'Yürünebilir Büyük 3D Dükkan Evi (Zırhlar, Kılıçlar, Petler, İksirler) inşa edildi.',
      'Google gerektirmeyen yerel + sunucu hibrit hesap sistemi eklendi.',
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
      'Her sınıf seviyesi için 100.000’den fazla benzersiz soru kombinasyonu üretilir ve güçlü tekrar önleme hafızası sayesinde aynı sorular neredeyse hiç karşına çıkmaz. İstersen zorluk seviyesini seçip halat çekme, hızlı bas, XOX, matematik yılanı veya turnuva modlarını oynayabilirsin.',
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
        imageSrc: '/assets/aistudio/image_a8ad7dd5.png',
      },
      {
        id: 'sa-2',
        title: 'Ana Menü & Mod Seçimi',
        caption: 'Takım isimleri, ünite seçimi, zorluk ve Turnuva Modu',
        imageSrc: '/assets/aistudio/image_94db0b6b.png',
      },
      {
        id: 'sa-3',
        title: 'Tüm Oyun Modları',
        caption: 'Halat Çekme’den Matematik Yılanı’na 10 farklı mod',
        imageSrc: '/assets/aistudio/image_f743c5a9.png',
      },
    ],
    patchNotes: [
      {
        version: '1.7.0',
        date: 'Güncel Sürüm',
        title: 'Başlatıcı Entegrasyonu & Oyun İçi Yama Notları',
        items: [
          'Başlatıcı üzerinden yükle/kaldır desteği eklendi.',
          'Oyun içine doğrudan açılan Yama Notları ve Sistem Gereksinimleri eklendi.',
          'Klavye otomatik doldurma hatasına karşı ek koruma sağlandı.',
        ],
      },
      {
        version: '1.6.3',
        date: 'Önceki Sürüm',
        title: '100.000+ Soru Motoru & Tekrar Önleme',
        items: [
          'Tüm sınıf seviyelerinde (0–12) sınıf başına 100.000+ soru kombinasyonu aktif edildi.',
          '8.000 kayıtlık hızlı tekrar önleme hafızası eklendi.',
        ],
      },
      {
        version: '1.5.0',
        date: 'Eski Sürüm',
        title: 'Turnuva Modu & Yeni Oyunlar',
        items: [
          '4 ve 8 takımlı Turnuva Modu ve Yanlış Sorular Karnesi eklendi.',
          'Görünümler & Kapanan Küp 3D ve Birim Merdiveni modları geliştirildi.',
        ],
      },
    ],
    systemRequirements: {
      minimum: {
        os: 'Windows 10 / macOS 12 / Android 10 / Akıllı Tahta',
        browser: 'Chrome, Edge veya Firefox (güncel)',
        cpu: 'Çift çekirdekli 1.6 GHz',
        ram: '2 GB RAM',
        gpu: 'Temel WebGL desteği',
        storage: '50 MB boş alan',
      },
      recommended: {
        os: 'Windows 11 / macOS 14 / Güncel Tablet',
        browser: 'Chrome veya Masaüstü Uygulaması (v1.7.0)',
        cpu: 'Dört çekirdekli 2.4 GHz+',
        ram: '4 GB RAM+',
        gpu: 'Donanım hızlandırmalı WebGL 2',
        storage: '200 MB boş alan',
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
    meta: '15 Dünya · Büyük Dükkan Evi · 8 Evcil Hayvan · FPS/TPS',
    summary:
      '3D kahramanını oluştur, 1. Şahıs (fare kilitli) veya 3. Şahıs kamerayla gez, dev Boss’larla gerilim müziği eşliğinde VS arenada savaş ve Büyük Dükkan Evi’ne gir!',
    fullDescription: [
      'Sayı Krallığı, 15 farklı 3D dünyada geçen aksiyon ve macera dolu bir matematik RPG oyunudur. Kendi kahramanını tasarlayıp görevler alır, düşmanlarla ve dev Boss’larla matematik sorularını çözerek savaşırsın.',
      'Yürünebilir Büyük 3D Dükkan Evi’nde zırhlar, kılıçlar, evcil hayvanlar ve iksirler ayrı reyonlarda seni bekler. 8 farklı evcil hayvan koşu hızını, canını ve saldırı gücünü artırır; 1. Şahıs fare kilitli bakış açısıyla dünyayı bizzat içeriden gezebilirsin.',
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
        imageSrc: '/assets/aistudio/image_35029480.png',
      },
      {
        id: 'sk-2',
        title: 'Boss VS Arenası',
        caption: 'Kum Firavunu Boss savaşı, yetenekler ve iksirler',
        imageSrc: '/assets/aistudio/image_6d980938.png',
      },
      {
        id: 'sk-3',
        title: '15 Dünya Haritası',
        caption: 'Zümrüt Çayır’dan Sonsuz Taç Sarayı’na 15 bölge',
        imageSrc: '/assets/aistudio/image_c2e47665.png',
      },
      {
        id: 'sk-4',
        title: 'Bilge Dede Görevleri',
        caption: 'Hikâye görevleri ve ödül sistemi',
        imageSrc: '/assets/aistudio/image_ea8d8a27.png',
      },
    ],
    patchNotes: [
      {
        version: '1.7.0',
        date: 'Güncel Sürüm',
        title: 'Yama Notları Penceresi & Başlatıcı Kurulumu',
        items: [
          'Oyun içi üst bara doğrudan açılan Güncelleme Notları penceresi eklendi.',
          'Başlatıcıdan yükleme/kaldırma desteği tamamlandı.',
          '1. Şahıs bakışta nişangâh ve fare kilidi iyileştirildi.',
        ],
      },
      {
        version: '1.6.3',
        date: 'Önceki Sürüm',
        title: 'Kamera Modları, Fare Hassasiyeti & Evcil Hayvan Güçleri',
        items: [
          '3. Şahıs, 1. Şahıs (fare kilitli) ve Kuş Bakışı kamera modları eklendi.',
          'Ayarlara 0.2x–3.0x fare hassasiyeti eklendi.',
          '8 evcil hayvana koşu hızı (+%55’e kadar), can ve saldırı bonusu eklendi.',
        ],
      },
      {
        version: '1.6.0',
        date: 'Eski Sürüm',
        title: 'Büyük Dükkan Evi & Yeni VS Arena',
        items: [
          'Yürünebilir Büyük 3D Dükkan Evi (4 ayrı bölüm) eklendi.',
          'Boss savaşlarına gerilim müziği, uçan mermiler ve canlı vuruş günlüğü eklendi.',
          'Google gerektirmeyen yerel + sunucu hibrit hesap sistemi eklendi.',
        ],
      },
    ],
    systemRequirements: {
      minimum: {
        os: 'Windows 10 / macOS 12 / Android 10',
        browser: 'Chrome / Edge (WebGL aktif)',
        cpu: 'Çift çekirdekli 2.0 GHz',
        ram: '4 GB RAM',
        gpu: 'Intel HD 4000 veya dengi WebGL GPU',
        storage: '120 MB boş alan',
      },
      recommended: {
        os: 'Windows 11 / macOS 14',
        browser: 'Chrome veya Masaüstü Uygulaması (v1.7.0)',
        cpu: 'Dört çekirdekli 2.8 GHz+',
        ram: '8 GB RAM+',
        gpu: 'Donanım hızlandırmalı WebGL 2 GPU',
        storage: '300 MB boş alan',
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
      'Beta’dan çıktı! 30 benzersiz bölgede arabalarla gez, binaların içine gir, bloklarla şehirler inşa et, evcil hayvanınla hızlanıp arkadaşlarınla çevrimiçi oyna.',
    fullDescription: [
      'Serbest Dünya artık Tam Sürüm! 30 farklı isimli ve temalı açık dünya bölgesinde özgürce dolaşabilir, arabanı sürebilir, girilebilir evlerin içine girip yatakta uyuyabilir ve renkli bloklarla kendi yapılarını inşa edebilirsin.',
      '300 kıyafetli dolabından tarzını seçebilir, gündüz-gece döngüsünün tadını çıkarabilir ve Soru VS arenalarında ödüller kazanabilirsin. Evcil hayvanın yanında dolaşarak hem hızını hem canını hem de saldırı gücünü artırır; arkadaşlarınla oda kurup çevrimiçi oynayabilirsin.',
    ],
    highlights: [
      '30 özel isimli ve temalı açık dünya bölgesi (dev okyanus ve geniş görüş mesafesi)',
      '1. Şahıs (fare kilitli + hassasiyet), 3. Şahıs ve Kuş Bakışı kamera modları',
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
        imageSrc: '/assets/aistudio/image_fe09e051.png',
      },
      {
        id: 'sd-2',
        title: 'Girilebilir 3D Ev İçi',
        caption: 'Benim Evim: yatak, zıplama alanı, TV, dolap ve boya',
        imageSrc: '/assets/aistudio/image_7d4e7efd.png',
      },
      {
        id: 'sd-3',
        title: '30 Bölge Haritası',
        caption: 'Açık dünya bölgeleri ve kilit açma sistemi',
        imageSrc: '/assets/aistudio/image_513ef175.png',
      },
      {
        id: 'sd-4',
        title: 'Soru VS Arenası',
        caption: 'Tüm derslerden canavarlarla VS soruları',
        imageSrc: '/assets/aistudio/image_dcf01313.png',
      },
      {
        id: 'sd-5',
        title: 'Çevrimiçi Oda Sistemi',
        caption: '6 haneli oda koduyla arkadaşlarınla oyna',
        imageSrc: '/assets/aistudio/image_c232bf32.png',
      },
    ],
    patchNotes: [
      {
        version: '1.7.0',
        date: 'Güncel Sürüm',
        title: 'Beta’dan Çıktı · Tam Sürüm & Bloklara Tırmanma!',
        items: [
          'Serbest Dünya beta etiketini kaldırıp 3D Tam Sürüm olarak yayınlandı.',
          'Koyduğun blokların üstüne çıkma, basamak gibi tırmanma ve blok üzerinden zıplama eklendi.',
          'Oyun içine doğrudan açılan Yama Notları penceresi eklendi.',
          'Otomatik doldurma kaynaklı klavye hatası tamamen giderildi.',
        ],
      },
      {
        version: '1.6.3',
        date: 'Önceki Sürüm',
        title: '30 Bölge, Uzak Görüş & 1. Şahıs Fare Kilidi',
        items: [
          'Özel isimli ve temalı 30 benzersiz açık dünya bölgesi eklendi.',
          'Geniş okyanus (660×660) ve 560m görüş mesafesi ayarlandı.',
          '3. Şahıs, 1. Şahıs (fare kilitli) ve Kuş Bakışı kamera modları eklendi.',
          'Evcil hayvan hız, can ve saldırı bonusları aktif edildi.',
        ],
      },
      {
        version: '1.5.0',
        date: 'Eski Sürüm',
        title: 'Girilebilir Evler, Arabalar & 300 Kıyafet',
        items: [
          'İçine girilebilen evler, yatak, zıplama yatağı ve dolap eklendi.',
          'Araba sürme, blok inşa sistemi ve çevrimiçi oda desteği eklendi.',
        ],
      },
    ],
    systemRequirements: {
      minimum: {
        os: 'Windows 10 / macOS 12 / Android 10',
        browser: 'Chrome / Edge (WebGL aktif)',
        cpu: 'Çift çekirdekli 2.2 GHz',
        ram: '4 GB RAM',
        gpu: 'Intel HD 5000 veya dengi WebGL GPU',
        storage: '150 MB boş alan',
      },
      recommended: {
        os: 'Windows 11 / macOS 14',
        browser: 'Chrome veya Masaüstü Uygulaması (v1.7.0)',
        cpu: 'Dört çekirdekli 3.0 GHz+',
        ram: '8 GB RAM+',
        gpu: 'Harici veya güçlü dahili WebGL 2 GPU',
        storage: '400 MB boş alan',
      },
    },
    coverAlt: 'Güneşli 3D adada gölet, köprü, evler, renkli bloklar, tavşan, kedi ve köpek illüstrasyonu',
    accentColor: '#10b981',
    sizeLabel: '54 MB',
  },
  {
    id: 'oyun-4',
    index: '04',
    title: 'Yeni Oyun',
    status: 'coming_soon',
    statusLabel: 'Yakında Geliyor',
    meta: 'Gizli Proje · Çok Yakında Açılacak',
    summary:
      'Oyun Merkezi evrenine 4. dev oyun geliyor! Çok yakında kilidi açılacak ve doğrudan bu başlatıcıdan tek tıkla yükleyip oynayabileceksin.',
    fullDescription: [
      '4. oyun şu anda geliştirme aşamasında. Açıldığında bu sayfada tüm detayları, gerçek oyun içi ekran görüntülerini, yama notlarını ve oynama tuşunu bulabileceksin.',
      'Kilidi açıldığında yeni güncelleme otomatik olarak başlatıcıda görünecek — o güne kadar takipte kal!',
    ],
    highlights: [
      'Tamamen yeni mekanikler ve sürpriz ödül sistemi hazırlanıyor',
      'Oyun Merkezi v1.7+ başlatıcı üzerinden güncellenecek',
      'Kilidi açıldığında burada doğrudan Yükle butonu aktif olacak',
    ],
    controlsSummary: [
      'Klavye, fare ve dokunmatik ekran desteği planlanıyor',
    ],
    scenes: [
      {
        id: 'ny-1',
        title: 'Gizli Sahne 1',
        caption: 'Oyun açıldığında ekran görüntüsü eklenecek',
      },
      {
        id: 'ny-2',
        title: 'Gizli Sahne 2',
        caption: 'Oyun açıldığında ekran görüntüsü eklenecek',
      },
      {
        id: 'ny-3',
        title: 'Gizli Sahne 3',
        caption: 'Oyun açıldığında ekran görüntüsü eklenecek',
      },
    ],
    patchNotes: [
      {
        version: '1.7.0',
        date: 'Hazırlık',
        title: '4. Oyun Yuvası Açıldı',
        items: [
          'Başlatıcıda 04. Yeni Oyun sayfası turuncu kilit anahtarı temasıyla eklendi.',
          'Yeni oyun bilgileri ve yama notları yayınlandığında burada listelenecek.',
        ],
      },
    ],
    systemRequirements: {
      minimum: {
        os: 'Windows 10 / macOS 12 / Android 10 (tahmini)',
        browser: 'Güncel Chrome / Edge',
        cpu: 'Çift çekirdekli 2.2 GHz (tahmini)',
        ram: '4 GB RAM (tahmini)',
        gpu: 'WebGL 2 desteği (tahmini)',
        storage: 'Bilinmiyor',
      },
      recommended: {
        os: 'Windows 11 / macOS 14 (tahmini)',
        browser: 'Masaüstü Uygulaması (v1.7.0+)',
        cpu: 'Dört çekirdekli 3.0 GHz+ (tahmini)',
        ram: '8 GB RAM+ (tahmini)',
        gpu: 'Donanım hızlandırmalı WebGL 2 GPU',
        storage: 'Bilinmiyor',
      },
    },
    coverAlt: 'Turuncu arka plan üzerinde kilit anahtarı simgesi olan yeni oyun kartı',
    accentColor: '#f97316',
    sizeLabel: '???',
  },
];
