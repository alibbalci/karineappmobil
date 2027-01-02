# Karine Mobile

HMGS hazırlığı için Flutter tabanlı mobil uygulama.

Geliştirme Prompt Driven Development (PDD) yaklaşımıyla yürütülür. Gereksinimler, mimari kararlar, uygulama promptları ve test beklentileri `docs/` altında sürümlenir.

## Durum

E-posta ve şifreyle kayıt, profil oluşturma, e-posta doğrulama, giriş, oturumun korunması, şifre sıfırlama ve çıkış çalışır (PDD-AUTH-001). Uygulama gerçek Firebase SDK'larını kullanır. Günlük geliştirme bilgisayardaki Firebase Emulator Suite ile yapılır ve orada gerçek e-posta gönderilmez. Çevrimiçi `karine-dev` projesine sunucu 1–2 Ocak 2027'de dağıtıldı ve iOS'ta gerçek hesaplarla denendi (PDD-CLOUD-002 B aşaması). İki zamanlayıcı kurulu ama duraklatılmıştır, App Check zorunluluğu kapalıdır; sonuçlar ve denenmeyenler [PDD-09](docs/09-requirements-traceability.md) içindedir.

Girişten sonra gerçek ana sayfa açılır (PDD-HOME-001): ad, ders ilerlemesi, yarım kalan çalışma, lig durumu, davet ve bildirim sayısı `getHomeOverview` fonksiyonundan gelir. Çıkış, Profil sekmesindedir.

Soru çöz sekmesi çevrimiçi bireysel çalışmayı açar (PDD-PRACTICE-001): ders, konu ve 5 ya da 10 soruluk hedef seçilir, cevap kilitlenince doğru şık ve onaylı açıklama görünür, oturum yarıda kalırsa ana sayfadan sürdürülür ve sonunda sonuç özetiyle salt okunur inceleme açılır. Soru seçimini, doğruluğu ve sayaçları yalnız sunucu belirler. Çevrimdışı çözme ve yapay zekâ açıklaması henüz yoktur.

Düello sekmesi arkadaş düellosunu açar (PDD-DUEL-001): rakip tam kullanıcı adıyla bulunur, en az 5 uygun sorusu olan bir ders için davet gönderilir ve iki taraf aynı 5 soruyu farklı zamanlarda çözer. Her sorunun 30 saniyesini, doğruluğu ve kararı yalnız sunucu belirler; iki taraf da bitirmeden puan görünmez. Lig puanı değişmez. Bakım sırasında yeni çalışma ve düello başlamaz, ama başlamış olanlar bakım ekranından sürdürülüp bitirilebilir.

Lig sekmesi haftalık ligi gösterir (PDD-LEAGUE-001). Doğrulanmış her hesap ana sayfayı ilk açtığında Sulh Ligi'nde en çok 8 kişilik gerçek bir gruba 0 LP ile girer. "Ligden rakip" aynı ligde aynı dersi seçen bekleyen bir oyuncuyu bulur; arama 24 saat sürer ve iptal edilebilir. Lig düellosunda galibiyet 3, beraberlik 1, mağlubiyet 0 lig puanı verir; bireysel çalışma ve arkadaş düellosu puan vermez. Hafta pazartesi 00.00'da (İstanbul) kapanır: en az 6 kişilik grupta puanı olan ilk 3 yükselir, son 2 düşer. Kapanan haftalar "Geçmiş dönemler" ekranındadır.

Ana sayfadaki zil bildirim listesini açar (PDD-NOTIF-001). Bir satıra dokunmak bildirimi okundu yapar ve ilgili düelloyu, lig haftasını, profil bölümünü veya duyuruyu açar; liste tek dokunuşla da okundu işaretlenir. Bildirimler 90 gün görünür. Bitişine bir saatten az kalan düello için yerel çalışan tek bir hatırlatma yazar. Telefona anlık bildirim (push) ve duyuru yayınlama ekranı henüz yoktur.

Uygulama yalnız açıkça seçilen ortamla açılır; yerel ortam yalnız debug, geliştirme ortamı debug veya profile derlemesini kabul eder, release reddedilir: yerel çalıştırma aşağıdaki iki `--dart-define` değerini, geliştirme ortamı kendi yapılandırma dosyasını ister. Değerler eksik, yanlış veya karışıksa Firebase'e bağlanmadan `StateError` verir. Yerel ortamda fiziksel cihaz desteklenmez.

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

Mobil uygulama için tek bir çalışan yeterlidir. 15 saniyede bir biten haftaları kapatır, süresi dolan soruları, davetleri, düelloları ve aramaları sonuçlandırır, bekleyen lig kararlarını verir, bekleyenleri eşleştirir ve bitişine bir saatten az kalan düelloları henüz tamamlamamış oyunculara tek bir hatırlatma bildirimi yazar. `-- --once` ile bir kez çalışıp çıkar. Çevrimiçi karşılığı aşağıdaki geliştirme ortamı bölümündedir ve bugün duraklatılmıştır.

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

Yukarıdaki yerel komutlar değişmedi ve varsayılan proje hâlâ `demo-karine-test`. PDD-CLOUD-001 ve PDD-CLOUD-002 A aşaması yalnız kodu hazırladı: `karine-dev` projesine dağıtım, veri yükleme ve bağlantı ayrı açık onay ister. O onaydan önce bu bölümdeki uygulama komutu çalıştırılmaz.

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

Uygulama şöyle açılır:

```sh
flutter run -d DEVICE_ID --dart-define-from-file=config/karine-dev.local.json
```

iOS, Flutter'ın debug derlemesini ana ekrandaki simgeden açtırmaz. Bilgisayara bağlı olmadan denemek için aynı komuta `--profile` eklenir; bu derleme de yalnız `karine-dev` ile çalışır, App Check'te debug sağlayıcı kullanır ve dağıtılmaz. iOS simülatörü profile derlemesini desteklemez.

Sunucunun üç ayarı, yine yok sayılan `functions/.env.karine-dev` dosyasındadır: `KARINE_ENV=dev`, `KARINE_FUNCTIONS_REGION=europe-west3` ve `KARINE_MOBILE_APP_CHECK=false`. Üçüncüsü eksik veya yanlış yazılmışsa bütün çağrılar kapanır. `check_toolchain.dart` repoda hiçbir `.env` dosyasına izin vermediği için bu dosya dururken `check_flutter.sh` başarısız olur; dosya yalnız dağıtım sırasında oluşturulur.

- Her dağıtım komutu `--project karine-dev` içerir. Yalın `firebase deploy`, `firebase use` ile varsayılanı değiştirme, production hedefi ve CI'dan dağıtım yasaktır.
- Yukarıdaki örnek veri, çalışan ve yönetici komutları yalnız emülatörlerde çalışır; `karine-dev` için reddedilir. Geliştirme ortamının kendi iki komutu aşağıdadır.
- Uygulama App Check'i yalnız bu ortamda ve debug sağlayıcıyla açar. Cihazın ürettiği debug token gizlidir: yalnız Firebase Console'a girilir; günlük, ekran görüntüsü veya derleme paylaşılmaz.
- Lig süreleri, hatırlatmalar, eşleşme kuyruğu, askı temizliği ve duyuru dağıtımı bulutta yalnız iki zamanlanmış işlev açıkken çalışır: `runLeagueMaintenance` ve `runAdminMaintenance`. İkisi de bugün duraklatılmıştır, bu yüzden bu işler bulutta kendiliğinden yapılmaz.

### Dağıtım adımları (B aşaması, ayrı onay ister)

1–4. adımlar ve 7. adımdaki duraklatma 1–2 Ocak 2027'de `dddd971`, 5. adım (yönetici hesabı) 2 Ocak'ta `10eea82` kodundan uygulandı. 6. adımdaki App Check uygulanmadı, denemeleri kısmen yapıldı. Her yeni dağıtım proje sahibinin açık onayıyla, onun oturumuyla ve her adımda durarak yapılır. Yanlış proje, yarım kalan işlem, beklenmeyen yetki veya maliyet görülürse durulur; otomatik tekrar yapılmaz.

#### 1. Ön kontrol

- A aşamasının PR'ı merge edilmiş ve o SHA'da `pdd-gate` geçmiş olmalıdır.
- Firebase Console'da proje kimliği `karine-dev`, Android ve iOS kayıtları `tr.com.karineapp.mobile` olmalıdır.
- Firestore konumu `europe-west3` değilse durulur:

```sh
gcloud firestore databases describe --database='(default)' --project karine-dev --format='value(locationId)'
```

- Blaze planı, yalnız `karine-dev` için 25 TRY bütçe uyarısı, güncel harcama ve kotalar proje sahibiyle birlikte görülür. Uyarı harcamayı durdurmaz. Durum bilinmiyorsa durulur.
- İki zamanlayıcı dakikada bir çalışır: 30 günde yaklaşık 86.400 tetikleme. Cloud Scheduler, Functions, Firestore, Cloud Build, Artifact Registry ve günlükler ayrı kalemlerdir; fiyatlar o gün resmî sayfalardan kontrol edilir.
- Dağıtım gereken API'leri etkinleştirir ve yetki ekler: Cloud Functions, Cloud Run, Cloud Build, Artifact Registry, Eventarc, Pub/Sub, Cloud Scheduler. Bunun listesi ve yetkiler önce proje sahibine gösterilir. Sahip (Owner) yetkisi veya servis hesabı anahtarı verilmez. Çalışma kimliğinin Firestore veya Auth okuma izni eksikse yalnız `roles/datastore.user` ve `roles/firebaseauth.viewer` ayrı onayla değerlendirilir.
- Google, API'ler açılınca varsayılan Compute ve App Engine servis hesaplarına kendiliğinden Editor verebilir. `karine-dev` projesinde böyle oldu; proje sahibinin onayıyla Editor ikisinden de kaldırıldı ve Compute hesabına yalnız `roles/datastore.user`, `roles/firebaseauth.viewer` ve `roles/cloudbuild.builds.builder` verildi. Yetkiler her dağıtımdan sonra yeniden görülür.
- 47 callable, Firebase protokolü gereği HTTP düzeyinde herkese açık (`allUsers`) dağıtılır; Firebase CLI bunu kendisi yapar. Kullanıcı, rol ve ortam denetimi kodun içindedir. Zamanlanmış iki işlev herkese açılmaz.

#### 2. Temiz çalışma ağacı

```sh
git worktree add --detach ../karine-dev-deploy MERGE_SHA
cd ../karine-dev-deploy
npm --prefix functions ci
npm --prefix functions run build
```

`config/karine-dev.local.json` ve `functions/.env.karine-dev` yalnız bu klasörde oluşturulur. Android ve iOS yapılandırma dosyaları kopyalanmaz. Tam kalite kontrolleri `.env` dosyası oluşmadan önce biter.

#### 3. Kurallar, indeksler ve başlangıç verisi

```sh
./functions/node_modules/.bin/firebase deploy --only firestore:rules,firestore:indexes --project karine-dev --non-interactive
gcloud firestore indexes composite list --project karine-dev --format='value(state)'
```

Bütün indeksler `READY` olmadan devam edilmez. Sonra proje sahibi kendi hesabıyla giriş yapar; servis hesabı anahtarı kullanılmaz. Firebase Authentication, gcloud'un kendi OAuth istemcisiyle alınan girişi kabul etmez; [Firebase belgelerindeki yol](https://firebase.google.com/docs/admin/setup) projenin kendi istemcisiyle giriş yapmaktır:

1. Google Cloud Console'da `karine-dev` seçiliyken Google Auth Platform açılır. Kurulu değilse kitle "External", yayın durumu "Testing" seçilir ve yalnız proje sahibinin hesabı test kullanıcısı olarak eklenir.
2. Clients bölümünde türü "Desktop app" olan bir istemci oluşturulur ve JSON dosyası repo dışında, yalnız sahibinin okuyabildiği bir klasöre indirilir. Bu dosya servis hesabı anahtarı değildir ve tek başına yetki vermez, yine de gizlidir; paylaşılmaz ve commit edilmez.
3. Giriş bu dosyayla yapılır. `GOOGLE_APPLICATION_CREDENTIALS` tanımlanmaz.

```sh
chmod 600 ISTEMCI_DOSYASI
gcloud auth application-default login --client-id-file=ISTEMCI_DOSYASI
```

Aynı giriş hem başlangıç verisi hem yönetici komutu içindir. Yalnız başlangıç verisi yazılacaksa istemci dosyası gerekmez; `gcloud auth application-default login` yeterlidir, çünkü o komut Firebase Authentication'a bağlanmaz. Kota, istemcinin ait olduğu `karine-dev` projesine yazılır; `set-quota-project` gerekmez. Proje kimliğini komutlar kendileri verir.

```sh
KARINE_ENV=dev npm --prefix functions run seed:dev -- --project karine-dev --plan
```

`--plan` hiçbir şey yazmaz, yalnız sayıları gösterir. Sayılar uygunsa aynı komut `--apply` ile çalışır: ayar belgesi, altı rozet ve iki yapay ders (20 ve 5 test sorusu). Var olan belge değişmez, ikinci çalıştırma 0 belge oluşturur. Var olan kayıtlar birbiriyle çelişiyorsa komut hiçbir şey yazmadan durur.

#### 4. İşlevler

Callable adları açık liste olarak üretilir ve 47 olduğu görülür:

```sh
CALLABLES=$(node -p "Object.keys(require('./functions/lib/index.js')).filter((name) => !name.endsWith('Maintenance')).map((name) => 'functions:' + name).join()")
echo "$CALLABLES" | tr ',' '\n' | wc -l
./functions/node_modules/.bin/firebase deploy --only "$CALLABLES" --project karine-dev --non-interactive
```

Uygulama açılıp temel akış çalışınca zamanlayıcılar ayrıca dağıtılır:

```sh
./functions/node_modules/.bin/firebase deploy --only functions:runLeagueMaintenance,functions:runAdminMaintenance --project karine-dev --non-interactive
./functions/node_modules/.bin/firebase functions:list --project karine-dev
gcloud scheduler jobs list --location europe-west3 --project karine-dev
```

Komut eski derleme görüntüleri için temizlik kuralı isterse `firebase functions:artifacts:setpolicy --location europe-west3 --days 1 --project karine-dev` ayrıca onaylanır. Kural yokken CLI, işlevler başarıyla dağıtılsa bile hata koduyla biter; sonuç `functions:list` ile doğrulanır. `karine-dev` için 1 günlük kural kuruludur. `--force`, `--debug`, yalın `firebase deploy` ve `firebase use` kullanılmaz.

#### 5. Yönetici hesabı

```sh
KARINE_ENV=dev npm --prefix functions run provision:dev:admin -- --project karine-dev \
  --username KULLANICI_ADI --first-name AD --last-name SOYAD
```

Komut e-postayı, `karine-dev` onayını ve gizli parolayı terminalde sorar. E-posta, proje sahibinin açabildiği gerçek bir gelen kutusu olmalıdır. Hiçbir şey yazmadan önce girişi Firebase Authentication'a salt okuma isteğiyle dener; kabul edilmezse 3. adımdaki giriş yenilenir. Var olan hesap yükseltilmez. Yarıda kalırsa hesap silinmez; Firebase Console'da elle incelenir.

Yeni hesabın e-postası doğrulanmamıştır ve mobil uygulama yönetici oturumuna izin vermez. Doğrulama e-postası bu yüzden [Firebase Auth REST API](https://firebase.google.com/docs/reference/rest/auth) ile, hesabın kendi girişiyle istenir: `accounts:signInWithPassword`, ardından `accounts:sendOobCode` (`VERIFY_EMAIL`). E-postayı Firebase gönderir. Aşağıdaki komut temiz çalışma ağacında, proje sahibinin terminalinde çalışır. Web API anahtarını (Firebase Console > Project settings; orada görünmüyorsa iOS yapılandırma dosyasındaki `API_KEY`), e-postayı ve parolayı ekranda göstermeden sorar; hiçbirini, token'ı veya yanıtı yazmaz:

```sh
node --input-type=module -e '
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
const silent = new Writable({ write: (chunk, encoding, done) => done() });
const terminal = createInterface({ input: process.stdin, output: silent, terminal: true });
const ask = (label) => (process.stderr.write(label + " (gizli): "), terminal.question(""));
const key = (await ask("Web API anahtari")).trim();
const email = (await ask("\nE-posta")).trim();
const password = await ask("\nParola");
terminal.close();
const call = async (method, body) => {
  const response = await fetch("https://identitytoolkit.googleapis.com/v1/accounts:" + method + "?key=" + encodeURIComponent(key), {
    method: "POST",
    headers: { "content-type": "application/json", "x-firebase-locale": "tr" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(method);
  return response.json();
};
try {
  const { idToken } = await call("signInWithPassword", { email, password, returnSecureToken: true });
  const { users } = await call("lookup", { idToken });
  if (users[0].emailVerified === true) {
    console.log("\nAdres dogrulanmis.");
  } else {
    await call("sendOobCode", { requestType: "VERIFY_EMAIL", idToken });
    console.log("\nDogrulama e-postasi istendi.");
  }
} catch (error) {
  console.log("\nDurdu: " + error.message);
  process.exitCode = 1;
}
'
```

1. Komut "Dogrulama e-postasi istendi." yazınca proje sahibi gelen kutusundaki bağlantıyı açar.
2. Aynı komut bir kez daha çalıştırılır ve "Adres dogrulanmis." yazması beklenir.
3. E-posta gelmezse veya komut durursa devam edilmez. Admin SDK ile doğrulama linki üretilmez, `emailVerified` elle değiştirilmez. Şifre sıfırlama doğrulama yerine sayılmaz; Firebase belgeleri böyle bir sonuç belirtmez.

Yönetici erişimi bundan sonra, yeni bir girişle ve yalnız `adminGetMobileConfig` gibi mevcut işlevlerle denenir.

#### 6. Deneme ve App Check

1. Zorunluluk kapalıyken iki platformda uygulama debug derlemesiyle açılır. Her cihazın debug tokenı Firebase Console > App Check > Apps > Manage debug tokens bölümüne girilir ve App Check ölçümlerinde geçerli istekler görülür.
2. İki yeni test hesabı gerçek e-posta doğrulaması ve şifre sıfırlamayla denenir. Ardından ana sayfa, 5 ve 10 soruluk çalışma, sonuç, rozet, arkadaş ve lig düellosu, hatırlatma, bildirim, duyuru ve askı denenir; iki platformun sonucu ayrı yazılır. Uygulama 20 soruluk çalışma sunmaz; 20 soruluk havuz yalnız veridir.
3. Ayrı bir onaydan sonra `KARINE_MOBILE_APP_CHECK=true` yazılır, 37 mobil işlev yeniden dağıtılır ve Firestore için zorunluluk Console'dan açılır. Geçerli token başarı, eksik veya geçersiz token ret, geçerli token ama yetkisiz kullanıcı yine ret vermelidir. Auth ve Storage zorunluluğu kapalı kalır.

```sh
MOBILE=$(echo "$CALLABLES" | tr ',' '\n' | grep -v '^functions:admin' | paste -sd, -)
```

Süreyi kısaltmak veya gerçek kayıtların saatini elle değiştirmek yasaktır. Haftanın kapanışı beklenmediyse NOT RUN yazılır.

#### 7. Durdurma, geri dönüş ve yeniden açma

Deneme bitince zamanlayıcılar duraklatılır ve durumları görülür:

```sh
for NAME in runLeagueMaintenance runAdminMaintenance; do
  gcloud scheduler jobs pause "firebase-schedule-$NAME-europe-west3" --location europe-west3 --project karine-dev
done
gcloud scheduler jobs list --location europe-west3 --project karine-dev
```

- Duraklatma bütün masrafı durdurmaz; harcama ve çalışan örnekler ayrıca kontrol edilir. İşlevleri yeniden dağıtmak zamanlayıcıyı yeniden açabilir, bu yüzden her dağıtımdan sonra durum yeniden bakılır.
- Debug tokenlar Console'dan silinir, `functions/.env.karine-dev` kaldırılır, `gcloud auth application-default revoke` çalıştırılır, indirilen OAuth istemci dosyası ve Console'daki istemci silinir.
- Geri dönüşte önce zamanlayıcılar duraklatılır. Sonra doğrulanmış son SHA'dan temiz bir çalışma ağacı hazırlanır ve aynı açık hedeflerle dağıtılır. Veri silinmez, App Check sessizce kapatılmaz.
- Yeniden açmak için aynı ön kontroller yapılır ve iki iş `gcloud scheduler jobs resume` ile başlatılır. Çalışan kaldığı yerden sürer.
- İşlev silmek, test verisini temizlemek veya faturalandırmayı kapatmak ayrı açık onay ister. Başka hiçbir projeye dokunulmaz.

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
