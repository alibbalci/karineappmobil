# Karine Mobile

HMGS hazırlığı için Flutter tabanlı mobil uygulama.

Geliştirme Prompt Driven Development (PDD) yaklaşımıyla yürütülür. Gereksinimler, mimari kararlar, uygulama promptları ve test beklentileri `docs/` altında sürümlenir.

## Durum

E-posta ve şifreyle kayıt, profil oluşturma, e-posta doğrulama, giriş, oturumun korunması, şifre sıfırlama ve çıkış çalışır (PDD-AUTH-001). Uygulama gerçek Firebase SDK'larını kullanır ve bugün yalnız bilgisayardaki Firebase Emulator Suite ile çalışır; gerçek e-posta gönderilmez. Çevrimiçi `karine-dev` projesi için kod hazırdır (PDD-CLOUD-001), ama oraya hiçbir şey dağıtılmadı.

Girişten sonra gerçek ana sayfa açılır (PDD-HOME-001): ad, ders ilerlemesi, yarım kalan çalışma, lig durumu, davet ve bildirim sayısı `getHomeOverview` fonksiyonundan gelir. Çıkış, Profil sekmesindedir.

Soru çöz sekmesi çevrimiçi bireysel çalışmayı açar (PDD-PRACTICE-001): ders, konu ve 5 ya da 10 soruluk hedef seçilir, cevap kilitlenince doğru şık ve onaylı açıklama görünür, oturum yarıda kalırsa ana sayfadan sürdürülür ve sonunda sonuç özetiyle salt okunur inceleme açılır. Soru seçimini, doğruluğu ve sayaçları yalnız sunucu belirler. Çevrimdışı çözme ve yapay zekâ açıklaması henüz yoktur.

Düello sekmesi arkadaş düellosunu açar (PDD-DUEL-001): rakip tam kullanıcı adıyla bulunur, en az 5 uygun sorusu olan bir ders için davet gönderilir ve iki taraf aynı 5 soruyu farklı zamanlarda çözer. Her sorunun 30 saniyesini, doğruluğu ve kararı yalnız sunucu belirler; iki taraf da bitirmeden puan görünmez. Lig puanı değişmez. Bakım sırasında yeni çalışma ve düello başlamaz, ama başlamış olanlar bakım ekranından sürdürülüp bitirilebilir.

Lig sekmesi haftalık ligi gösterir (PDD-LEAGUE-001). Doğrulanmış her hesap ana sayfayı ilk açtığında Sulh Ligi'nde en çok 8 kişilik gerçek bir gruba 0 LP ile girer. "Ligden rakip" aynı ligde aynı dersi seçen bekleyen bir oyuncuyu bulur; arama 24 saat sürer ve iptal edilebilir. Lig düellosunda galibiyet 3, beraberlik 1, mağlubiyet 0 lig puanı verir; bireysel çalışma ve arkadaş düellosu puan vermez. Hafta pazartesi 00.00'da (İstanbul) kapanır: en az 6 kişilik grupta puanı olan ilk 3 yükselir, son 2 düşer. Kapanan haftalar "Geçmiş dönemler" ekranındadır.

Ana sayfadaki zil bildirim listesini açar (PDD-NOTIF-001). Bir satıra dokunmak bildirimi okundu yapar ve ilgili düelloyu, lig haftasını, profil bölümünü veya duyuruyu açar; liste tek dokunuşla da okundu işaretlenir. Bildirimler 90 gün görünür. Bitişine bir saatten az kalan düello için yerel çalışan tek bir hatırlatma yazar. Telefona anlık bildirim (push) ve duyuru yayınlama ekranı henüz yoktur.

Uygulama yalnız debug modunda ve açıkça seçilen ortamla açılır: yerel çalıştırma aşağıdaki iki `--dart-define` değerini, geliştirme ortamı kendi yapılandırma dosyasını ister. Değerler eksik, yanlış veya karışıksa Firebase'e bağlanmadan `StateError` verir. Yerel ortamda fiziksel cihaz desteklenmez.

## Kurulum

Gereken sürümler `toolchain.json` dosyasındadır: Flutter 3.47.5 stable (Dart 3.13.4), Android SDK 36 ve NDK 28.2.13676358, Gradle için JDK 17 veya 21, iOS için macOS ve Xcode. Backend için Node 22.24.0 (npm 10.9.9), emülatörler için `PATH` üzerinde Temurin 25.0.5+8 gerekir. Kalite scriptleri macOS ve Linux'ta çalışır; doküman kontrolü Python 3.12 veya üstünü ister.

```sh
flutter pub get --enforce-lockfile
npm --prefix functions ci
npm --prefix functions run build
```

## Yerel çalıştırma

Birinci terminalde emülatörler:

```sh
./functions/node_modules/.bin/firebase emulators:start --project demo-karine-test --only auth,firestore,functions,storage
```

İkinci terminalde, emülatörler her başladığında bir kez, sistem ayarı belgesi (`app_config/mobile`) oluşturulur. Bu belge yoksa uygulama Home ekranını açmaz. Aynı komut altı rozetin tanımını da (`badge_definitions`) ekler. Var olan belgeler değiştirilmez.

```sh
GCLOUD_PROJECT=demo-karine-test \
FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 \
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 \
npm --prefix functions run seed:local
```

Ana sayfada ders görmek ve soru çözmek için aynı değişkenlerle yapay ders listesi de eklenir: 5, 3 ve 0 test sorulu üç ders. Bu komut isteğe bağlıdır, yalnız eksik belgeleri oluşturur ve hesaplara dokunmaz.

```sh
GCLOUD_PROJECT=demo-karine-test \
FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 \
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 \
npm --prefix functions run seed:home:local
```

Ardından uygulama, iOS simülatöründe veya Android emülatöründe:

```sh
flutter run -d DEVICE_ID --dart-define=APP_ENV=local --dart-define=FIREBASE_PROJECT_ID=demo-karine-test
```

Doğrulama ve şifre sıfırlama bağlantıları e-postayla gelmez: emülatör onları birinci terminale yazar, hesaplar <http://127.0.0.1:4000/auth> adresinde görünür. Emülatörler kapanınca bütün veriler silinir.

### İki hesapla arkadaş düellosu

Yukarıdaki iki hazırlık komutundan sonra iki hesap gerekir. Bunlar iki ayrı simülatörde ya da tek simülatörde Profil sekmesinden çıkış yapılarak kullanılabilir.

1. İki hesap oluşturulur ve ikisi de doğrulama bağlantısıyla onaylanır.
2. Birinci hesap Düello sekmesinde Anayasa Hukuku dersini seçer, ikinci hesabın kullanıcı adını yazıp "Rakibi bul", sonra "Tebligat gönder" der. Kabulü beklemeden "Düelloya başla" ile çözebilir.
3. İkinci hesap ana sayfadaki tebligat sayısından lobiye geçer, daveti kabul eder ve kendi 5 sorusunu çözer. Test sorularında doğru şık her zaman A'dır.
4. İki taraf da bitirince karar iki hesapta da "Son düellolar" bölümünde görünür.

### İki hesapla lig düellosu

1. İki doğrulanmış hesap da ana sayfada sırasını ve 0 LP'yi görür.
2. Birinci hesap Lig sekmesinde "Rakip bul" der, Anayasa Hukuku dersini seçer ve aramayı başlatır. Bekleme ekranından çıkabilir.
3. İkinci hesap aynı dersi seçip "Rakip bul" deyince eşleşme hemen kurulur. İki hesap da düelloyu 24 saat içinde kendi zamanında çözer.
4. İki taraf bitirince karar ve lig puanı birlikte işlenir; Lig sekmesi ile ana sayfa aynı sırayı gösterir.

### Yerel çalışan

Mobil uygulama için tek bir çalışan yeterlidir. 15 saniyede bir biten haftaları kapatır, süresi dolan soruları, davetleri, düelloları ve aramaları sonuçlandırır, bekleyen lig kararlarını verir, bekleyenleri eşleştirir ve bitişine bir saatten az kalan düelloları henüz tamamlamamış oyunculara tek bir hatırlatma bildirimi yazar. `-- --once` ile bir kez çalışıp çıkar. Bulutta zamanlanmış bir görev henüz yoktur.

```sh
GCLOUD_PROJECT=demo-karine-test \
FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 \
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 \
npm --prefix functions run worker:league:local
```

Yönetim işlemlerinin arka plan işini ayrı bir çalışan yapar: askıya alınan kullanıcının açık çalışmalarını kapatır ve yayımlanan duyuruları kullanıcılara dağıtır. O çalışmadan askı "sürüyor" görünür ve hesap geri açılamaz, duyuru da kimseye ulaşmaz. Ortam değişkenleri aynıdır; `-- --once` ile bir kez çalışıp çıkar.

```sh
GCLOUD_PROJECT=demo-karine-test \
FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 \
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 \
npm --prefix functions run worker:admin:local
```

`worker:duel:local` yalnız düello sürelerini kapatan ve hatırlatma yazan eski çalışandır; ikisi birlikte de çalışabilir, ama gerekmez.

### Eski sonuçlardan unvan ve rozet

Yeni sonuçlar unvan ve rozeti sonuçla aynı işlemde verir. Rozetlerden önce oluşmuş yerel kayıtlar için aşağıdaki komut her hesabın gerçek sonuçlarını okur ve hak edilmiş olanları ekler. Tekrar çalıştırmak ikinci bir ödül veya bildirim oluşturmaz; yalnız `demo-karine-test` emülatörlerinde çalışır.

```sh
GCLOUD_PROJECT=demo-karine-test \
FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 \
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 \
npm --prefix functions run backfill:achievements:local
```

Logo SVG'leri `docs/design-reference/` kaynaklarıyla, Inter ve Playfair Display fontları sabitlenmiş Google Fonts commit'iyle bayt düzeyinde aynıdır; `check_toolchain.dart` hash'lerini doğrular. Font lisansları (SIL OFL) `assets/fonts/` altındadır.

### Yerel yönetici hesabı

Admin Web'in çağırdığı yönetim fonksiyonları (kullanıcılar, mobil ayarlar, duyurular, denetim kaydı) yalnız `APP_ADMIN` rolündeki doğrulanmış hesaba yanıt verir (ADMIN-API-AUTH-001, ADMIN-API-001; sözleşme [PDD-11 12.2](docs/11-api-contracts.md)). Uygulamada yönetici kaydı yoktur; yapay yönetici hesabı emülatörler açıkken şu komutla oluşturulur:

```sh
GCLOUD_PROJECT=demo-karine-test \
FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 \
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 \
npm --prefix functions run seed:local -- --admin \
  --email yonetici@example.test --username karine_yonetici \
  --first-name Ada --last-name Yönetici --verified-fixture
```

- Şifre komuta yazılmaz: komut onu terminalde gizli olarak sorar. CI'da standart girdiden tek satır verilir. Kural kayıt ekranıyla aynıdır: en az 8 karakter, büyük harf, küçük harf ve rakam.
- E-posta yalnız `.test` ile bitebilir. `--verified-fixture` e-postayı doğrulanmış sayar ve yalnız yapay test hesabı içindir; onsuz hesap, e-postası doğrulanana kadar `EMAIL_NOT_VERIFIED` alır.
- Komut her zaman yeni hesap açar. E-posta veya kullanıcı adı kullanılıyorsa hatayla çıkar ve hiçbir hesabı değiştirmez ya da yükseltmez.
- "provisioning did not finish" hatasında yarım hesap kullanılmaz ve kendiliğinden silinmez. Hesap <http://127.0.0.1:4000/auth> adresinden elle silinir veya emülatörler yeniden başlatılır.
- Yönetici hesabı mobil uygulamada çalışmaz; soru çözme, düello ve lig çağrıları `ROLE_NOT_ALLOWED` döner.

## Çevrimiçi geliştirme ortamı (hazırlık)

Yukarıdaki yerel komutlar değişmedi ve varsayılan proje hâlâ `demo-karine-test`. PDD-CLOUD-001 yalnız kodu hazırladı: `karine-dev` projesine dağıtım, veri yükleme ve bağlantı ayrı açık onay ister. O onaydan önce bu bölümdeki uygulama komutu çalıştırılmaz.

| | Yerel | Geliştirme |
|---|---|---|
| `APP_ENV` | `local` | `dev` |
| Firebase projesi | `demo-karine-test` | `karine-dev` |
| Functions bölgesi | `us-central1` | `europe-west3` |
| Sunucu | emülatörler | çevrimiçi proje |

Uygulamanın değerleri Git'in yok saydığı `config/karine-dev.local.json` dosyasında durur. Değerler Firebase Console'dan indirilen Android ve iOS yapılandırma dosyalarından elle alınır; o iki dosya repoya kopyalanmaz. Aşağıdakiler sahte yer tutuculardır ve uygulama bunları reddeder:

```json
{
  "APP_ENV": "dev",
  "FIREBASE_PROJECT_ID": "karine-dev",
  "FIREBASE_MESSAGING_SENDER_ID": "SENDER_ID",
  "FIREBASE_ANDROID_APP_ID": "ANDROID_APP_ID",
  "FIREBASE_ANDROID_API_KEY": "ANDROID_API_KEY",
  "FIREBASE_IOS_APP_ID": "IOS_APP_ID",
  "FIREBASE_IOS_API_KEY": "IOS_API_KEY",
  "FIREBASE_IOS_BUNDLE_ID": "tr.com.karineapp.mobile"
}
```

Dağıtım onaylanıp tamamlandıktan sonra uygulama şöyle açılır:

```sh
flutter run -d DEVICE_ID --dart-define-from-file=config/karine-dev.local.json
```

Sunucunun iki ayarı, yine yok sayılan `functions/.env.karine-dev` dosyasındadır: `KARINE_ENV=dev` ve `KARINE_FUNCTIONS_REGION=europe-west3`. `check_toolchain.dart` repoda hiçbir `.env` dosyasına izin vermediği için bu dosya dururken `check_flutter.sh` başarısız olur; dosya yalnız dağıtım sırasında oluşturulur.

- Her dağıtım komutu `--project karine-dev` içerir. Yalın `firebase deploy`, `firebase use` ile varsayılanı değiştirme, production hedefi ve CI'dan dağıtım yasaktır.
- Örnek veri, çalışan ve yönetici komutları yalnız emülatörlerde çalışır; `karine-dev` için reddedilir.
- Sonraki görev (PDD-CLOUD-002): bulut zamanlayıcısı, `karine-dev` başlangıç verisi ve yönetici hesabı, App Check, gerçek dağıtım ve iki hesapla çevrimiçi deneme. Bunlar bitmeden lig süreleri ve duyuru dağıtımı bulutta çalışmaz.

## Doğrulama

```sh
./scripts/check_flutter.sh
./scripts/check_backend.sh
./scripts/check_emulator.sh
./scripts/check_emulator.sh DEVICE_ID --suite notifications
./scripts/check_emulator.sh DEVICE_ID
python3 -m unittest discover -s scripts -p test_check_docs.py
python3 scripts/check_docs.py --base <base SHA> --head <head SHA>
flutter build apk --debug --no-pub --dart-define=APP_ENV=local --dart-define=FIREBASE_PROJECT_ID=demo-karine-test
flutter build ios --simulator --debug --no-pub --dart-define=APP_ENV=local --dart-define=FIREBASE_PROJECT_ID=demo-karine-test
```

- `check_flutter.sh`: sürüm ve lock kontrolü, format, analiz, mimari kontrolü, Flutter testleri ve domain/core için %80 coverage sınırı.
- `check_backend.sh`: temiz `npm ci`, tip kontrolü, lint, birim testleri (%80 sınırı) ve derleme.
- `check_emulator.sh`: kural ve callable testleri; cihaz kimliği verilirse yedi uçtan uca test (`auth`, `home`, `practice`, `duel`, `ranked`, `profile`, `notifications`), her biri boş emülatörlerle, o cihazda çalışır. `--suite` yalnız adı verilen testi çalıştırır; geliştirirken bu kullanılır.

CI aynı scriptleri kullanır. Yedi testin tamamı Android'de yalnız PR'ın CI koşusunda çalışır; yerelde tekrarlanmaz. iOS'ta yerelde yalnız değişen akışın testi çalışır. Ayrıntı: [PDD-08 4.5](docs/08-testing-strategy.md).

## Geliştirme akışı

Değişiklikler ayrı branch'lerde hazırlanır ve pull request üzerinden gözden geçirilir. Onaylanan değişiklikler `main` branch'ine alınır.
