# NovaPlay Launcher — Windows (.exe), Pardus (Linux) ve Android (.apk) Kurulum Rehberi

Bu proje iki farklı şekilde akıllı tahtada ve bilgisayarda çalıştırılabilir:

---

## 1. En Kolay ve Otomatik Güncellenen Yol: Uygulama Olarak Kur (PWA)

Hem **Pardus (ETAP)** hem de **Windows** akıllı tahtalarda hiçbir dosya indirmeden çalışır ve **ben yeni ünite eklediğimde otomatik güncellenir**:

1. Oyunun web linkini **Chrome / Chromium** tarayıcısında aç.
2. Ayarlar menüsündeki **“Uygulamayı Kur”** butonuna bas (veya adres çubuğundaki yükleme simgesine tıkla).
3. Masaüstüne **NovaPlay Launcher** kısayolu gelir ve tek tıkla açılır.
4. Yeni güncelleme geldiğinde uygulama otomatik güncellenir.

---

## 2. Gerçek `.exe` (Windows) ve `.AppImage` / `.deb` (Pardus) Dosyası Alma

Projeye hazır **Electron** ve **GitHub Actions** kurulumu eklendi.

### A) En Kolay: GitHub Actions ile Bulutta Üretme (Kendi bilgisayarında program kurmana gerek yok)
1. Projeyi kendi **GitHub** hesabına gönder (AI Studio’daki GitHub seçeneğiyle).
2. GitHub’da **Actions** sekmesine gir.
3. Soldan **“NovaPlay Launcher — Masaustu ve Android Paketleri (EXE, Pardus, APK)”** seç ve sağdaki **Run workflow** butonuna bas.
4. Birkaç dakika sonra indirme kısmında hazır paketler çıkar:
   - **NovaPlay-Launcher-Windows-EXE** → `.exe` (Windows kurulum + taşınabilir dosya)
   - **NovaPlay-Launcher-Pardus-Linux** → `.AppImage` ve `.deb` (Pardus ETAP akıllı tahta)
   - **NovaPlay-Launcher-Android-APK** → `.apk` (Android telefon / tablet)

### B) Kendi Bilgisayarında Üretme (Terminal ile)
Önce bir kez Electron paketlerini kur:
```bash
npm install -D electron electron-builder
```

**Windows `.exe` üretmek için:**
```bash
npm run build:desktop
npm run dist:win
```

**Pardus (Linux) `.AppImage` ve `.deb` üretmek için:**
```bash
npm run build:desktop
npm run dist:linux
```

Üretilen dosyalar `release/` klasöründe oluşur.

### C) Pardus Akıllı Tahtada `.AppImage` Çalıştırma
1. `NovaPlay-Launcher-Linux-...AppImage` dosyasını akıllı tahtaya kopyala.
2. Sağ tık → **Özellikler → İzinler → “Program olarak çalıştır”** kutucuğunu işaretle (yönetici şifresi istemez!).
3. Çift tıkla ve doğrudan tam ekran oyna.

> `.deb` dosyasını kurmak istersen terminalde: `sudo dpkg -i NovaPlay-Launcher-Linux-*.deb`

---

## 3. İleride Güncelleme Gelince Ne Yapacaksın?
- **Web / PWA kullanıyorsan:** Hiçbir şey! Güncelleme otomatik gelir.
- **`.exe` / `.AppImage` kullanıyorsan:** GitHub’a yeni kodu gönderip Actions’tan tekrar **Run workflow** çalıştır, yeni dosyayı indirip eskisinin yerine koy.
