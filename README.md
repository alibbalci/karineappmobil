# Karine Mobile

HMGS hazırlığı için Flutter tabanlı mobil uygulama.

Geliştirme Prompt Driven Development (PDD) yaklaşımıyla yürütülür. Gereksinimler, mimari kararlar, uygulama promptları ve test beklentileri `docs/` altında sürümlenir.

## Durum

Yalnız teknik Flutter temeli (PDD-SETUP-001) hazırdır: tek `/launch` rotası, etkileşimsiz bir kurulum ekranı ve kalite kontrolleri. Ürün ekranı, oturum açma, Firebase bağlantısı veya dağıtım yoktur. Uygulama yalnız debug modunda açılır; release ve profile başlatması bilinçli olarak `StateError` verir.

## Kurulum

Gereken sürümler `toolchain.json` dosyasındadır: Flutter 3.47.5 stable (Dart 3.13.4), Android SDK 36 ve NDK 28.2.13676358, JDK 17, iOS için macOS ve Xcode. Kalite scriptleri macOS ve Linux'ta çalışır; doküman kontrolü Python 3.12 veya üstünü ister.

```sh
flutter pub get --enforce-lockfile
flutter run
```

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
