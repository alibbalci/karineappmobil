# Karine Mobile

HMGS hazırlığı için Flutter tabanlı mobil uygulama.

Geliştirme Prompt Driven Development (PDD) yaklaşımıyla yürütülür. Gereksinimler, mimari kararlar, uygulama promptları ve test beklentileri `docs/` altında sürümlenir.

## Durum

Flutter temelinin (PDD-SETUP-001) üzerinde Karine marka varlıkları ve oturum ekranlarının yerel önizlemesi (PDD-UI-001) vardır: `/login`, `/register`, `/forgot-password` ve statik koyu açılış görünümü `/launch`. Formlar doldurulabilir ve ekranlar arasında gezilebilir. Giriş, kayıt ve şifre sıfırlama işlemleri henüz yoktur, bu yüzden gönderme butonları kapalıdır. Firebase bağlantısı ve dağıtım da yoktur. Uygulama yalnız debug modunda açılır; release ve profile başlatması bilinçli olarak `StateError` verir.

## Kurulum

Gereken sürümler `toolchain.json` dosyasındadır: Flutter 3.47.5 stable (Dart 3.13.4), Android SDK 36 ve NDK 28.2.13676358, JDK 17, iOS için macOS ve Xcode. Kalite scriptleri macOS ve Linux'ta çalışır; doküman kontrolü Python 3.12 veya üstünü ister.

```sh
flutter pub get --enforce-lockfile
flutter run
```

Uygulama giriş ekranıyla açılır. Statik açılış görünümü ayrı bir çalıştırmayla görülür:

```sh
flutter run --dart-define=KARINE_PREVIEW_LAUNCH=true
```

Logo SVG'leri `docs/design-reference/` kaynaklarıyla, Inter ve Playfair Display fontları sabitlenmiş Google Fonts commit'iyle bayt düzeyinde aynıdır; `check_toolchain.dart` hash'lerini doğrular. Font lisansları (SIL OFL) `assets/fonts/` altındadır.

## Doğrulama

```sh
./scripts/check_flutter.sh
python3 -m unittest discover -s scripts -p test_check_docs.py
python3 scripts/check_docs.py --base <base SHA> --head <head SHA>
flutter build apk --debug --no-pub
flutter build ios --simulator --debug --no-pub
```

`check_flutter.sh` sürüm ve lock kontrolünü, formatı, analizi, mimari kontrolü ve Flutter testlerini çalıştırır; CI aynı scripti kullanır. Native derlemeler CI'da değil, yerelde çalıştırılır.

## Geliştirme akışı

Değişiklikler ayrı branch'lerde hazırlanır ve pull request üzerinden gözden geçirilir. Onaylanan değişiklikler `main` branch'ine alınır.
