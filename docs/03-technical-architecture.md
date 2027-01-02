# 03 — Teknik Mimari

| Alan | Değer |
|---|---|
| Doküman kimliği | PDD-03 |
| Sürüm | 0.12 |
| Durum | DRAFT — temel mimari kararlar onaylandı; uygulama sözleşmeleri açık |
| Referanslar | PDD-00, PDD-01, PDD-02, PDD-06, PDD-07, PDD-11, modül gereksinimleri |

## 1. Amaç

Karine Mobile'ın onaylanan işlevlerini güvenilir ve test edilebilir bir Flutter/Firebase mimarisiyle gerçekleştirmek için bütün uygulama promptlarının bağlı olacağı teknik sözleşmeyi oluşturmak. Bu belge henüz kod geliştirmeye başlama izni değildir.

## 2. Önceden seçilmiş teknolojiler ve sistem sınırları

- Flutter ve Dart: mobil istemci.
- Firebase Authentication: e-posta/şifre kimlik doğrulaması, doğrulanmış e-posta şartı.
- Cloud Firestore: merkezi uygulama verileri.
- Cloud Functions: güvenilir sunucu işlemleri.
- Firebase Security Rules: doğrudan istemci erişimlerinin yetkilendirilmesi.
- Cloud Messaging: izinli cihaz bildirimleri.
- Cloud Storage: profil fotoğrafı ihtiyacı.
- OpenAI API: sunucu tarafında sabit seçenekli soru açıklaması.
- Karine İçerik Stüdyosu ve Karine Admin Web ayrı bileşenlerdir; entegrasyon için güvenilir veri/servis sözleşmeleri gerekir.

## 3. Flutter mimarisi — onaylanan yaklaşım

Onaylanan yaklaşım Feature-first + Clean Architecture prensipleri: her iş özelliği kendi presentation, domain ve data katmanlarına sahip olur. Ortak altyapı core, yeniden kullanılabilir nötr UI bileşenleri shared altında tutulur.

```text
lib/
├── main.dart
├── app/
│   ├── app.dart
│   └── routing/
├── core/
│   ├── config/
│   ├── errors/
│   ├── firebase/
│   └── utilities/
├── shared/
│   ├── theme/
│   └── widgets/
└── features/
    ├── auth/
    │   ├── presentation/
    │   ├── domain/
    │   └── data/
    ├── home/
    ├── practice/
    ├── duel/
    ├── league/
    ├── profile/
    ├── achievements/
    ├── ai_explanation/
    ├── notifications/
    └── system/
```

Örnek bağımlılık yönü:

- presentation, domain'deki use case ve sözleşmeleri kullanır; Firebase SDK ile doğrudan işlem yapmaz.
- domain, Firebase SDK veya Flutter widget bağımlılığı taşımaz; entity, repository abstraction ve iş kullanımı sözleşmesi burada yer alır.
- data, domain repository sözleşmelerini uygular; DTO/mapper ve Firebase erişim adaptörlerini yönetir.
- app composition root, somut bağımlılıkları uygulamaya bağlar.

### 3.1. Katman sözleşmeleri

| Katman | Sorumluluk | Bağımlılık kısıtı |
|---|---|---|
| presentation | Ekran, widget, kullanıcı etkileşimleri, controller ve UI state | Domain use case/sözleşmelerini kullanır; doğrudan Firebase SDK, HTTP veya veri yazma/okuma yapmaz. |
| domain | Entity, repository arayüzü, use case ve istemciye ait saf iş kuralları | Flutter widget, Firebase SDK, data implementasyonu veya presentation katmanına bağımlı değildir. |
| data | Veri kaynakları, DTO/model, mapper, repository implementasyonu ve veri hata dönüşümü | Domain sözleşmelerini uygular; presentation katmanını içe aktarmaz. |
| app | Composition root, yönlendirme ve uygulama başlangıcı | Gerekli somut bağımlılıkları bağlar; iş kurallarının asıl sahibi değildir. |
| core | Ortak teknik altyapı, yapılandırma, hata sözleşmesi ve Firebase adaptör temeli | Bir feature'ın presentation veya data implementasyonuna bağımlı olmaz. |
| shared | Nötr ve tekrar kullanılabilir UI bileşenleri, tema | Domain iş kurallarını veya Firebase erişimini içermez. |

### 3.2. Feature iç yapısı

```text
features/<feature>/
├── presentation/
│   ├── pages/
│   ├── widgets/
│   └── controllers/
├── domain/
│   ├── entities/
│   ├── repositories/
│   └── usecases/
└── data/
    ├── models/
    ├── repositories/
    └── datasources/
```

Ajan bu katmanları kendi takdirine göre birleştiremez veya farklı mimariye geçemez. Her feature'ın işlevine göre tam dosya yolları, adları, class/function imzaları ve DI bağlantıları uygulama promptunda belirlenir. Güvenlik açısından kritik iş kuralları istemci domain katmanında gösterilse bile otorite sunucu katmanındadır; istemci kontrolü güvenli backend kontrolünün yerine geçmez.

## 4. Durum ve bağımlılık yönetimi — onaylanan karar

- Karine Mobile'ın standart state management altyapısı Riverpod olacaktır.
- Riverpod aynı zamanda dependency injection için kullanılır; UI controller, use case ve repository implementasyonları tanımlanan composition üzerinden bağlanır.
- Presentation controller'ları kullanıcı olaylarını yönetir ve domain use case'lerini çağırır. Firebase SDK çağrısı presentation controller içine taşınmaz.
- Domain katmanı Riverpod, Flutter ve Firebase bağımlılığı taşımaz; sağlayıcılar composition/presentation katmanında tanımlanır.
- Feature UI state'leri test edilebilir olmalı, loading/success/error/empty/offline durumları gereken feature sözleşmesine göre ayrılmalıdır.
- Bir ajan Riverpod yerine BLoC, Provider veya kendi global singleton state yaklaşımını seçmemelidir.

### 4.1. Sağlayıcı türleri ve controller standardı

[PDD-10 v1.0](10-coding-standards.md) Bölüm 2.2 ve 3.3, manuel Riverpod provider/Notifier, composition, immutable state, yaşam döngüsü ve test override kurallarını tanımlar. Bölüm 5 paket sürüm adayını belirler; uyumluluk, lock ve gerçek dosya imzaları kurulum/uygulama görevlerinde doğrulanır.

## 5. Navigasyon — onaylanan karar

- Uygulamanın merkezi navigasyon altyapısı GoRouter olacaktır.
- Rota tanımları `lib/app/routing/` altında tutulur. Her ekran için kesin isim, path, parametre, rol ve yönlendirme davranışı PDD-05 ekran sözleşmesinde listelenecektir.
- Başlangıçta kullanıcı oturum durumu çözülmeden korumalı içerik açılmaz.
- Geçerli oturum yoksa giriş rotasına, e-posta doğrulanmamışsa doğrulama rotasına yönlendirilir.
- Korumalı route guard; kullanıcı kimliği, doğrulama, hesap durumu ve gerektiğinde rol kontrolü ile uyumlu çalışır. Route guard backend yetkilendirmesinin yerine geçmez.
- Kullanıcı bildirime dokunduğunda bildirim hedefi izinli ise ilgili merkezi rotaya yönlenir; oturum ve sahiplik kontrolleri atlanmaz.
- Prototipteki beş ana navigasyon alanı (Ana sayfa, Soru çöz, Düello, Lig, Profil) korunur.
- Ajanlar kendi başına yeni rota adı, navigasyon paketi veya paralel yönlendirme yöntemi oluşturmamalıdır.

## 6. Firebase istemci/sunucu sınırı — onaylanan karar

Firebase Cloud Functions backend kodu TypeScript ile geliştirilecektir. Flutter mobil istemci Dart kullanır. Sunucu tarafı işlemler ayrı veri kaynakları aracılığıyla domain repository arayüzleri üzerinden çağrılır.

| İşlem | Güvenilir uygulama noktası |
|---|---|
| E-posta ve şifre kimlik işlemleri | Firebase Authentication SDK |
| Yalnız izinli katalog/config okuma | Cloud Firestore SDK + Security Rules; PDD-06 Bölüm 6 |
| Kişisel/açık profil ve tüm diğer iş verisi okumaları | Yetkili Cloud Functions DTO |
| Güvenli ve sınırlı profil alanı güncellemesi | Cloud Functions |
| Benzersiz kullanıcı adı ve profil oluşturma | Cloud Functions |
| Bireysel test oluşturma, cevap kaydı ve sonuç | Cloud Functions |
| Düello daveti/eşleştirme, süre, cevap ve karar | Cloud Functions |
| Haftalık LP ve lig sıralaması/terfi | Cloud Functions |
| İstatistik, rozet ve unvan hesaplama | Cloud Functions |
| AI açıklaması ve kota yönetimi | Cloud Functions |
| Cihaz bildirimi | Güvenilir backend + Firebase Cloud Messaging |
| Profil fotoğrafı dosyası | Cloud Storage yalnız süreli kendi staging create; commit ve görüntü okuma yetkili Cloud Functions (PDD-06 Bölüm 7) |

- Mobil ve web istemcisi hiçbir Firestore iş verisini doğrudan yazmaz. Yalnız PDD-06 Bölüm 6'daki beş katalog/config türünün tanımlı get/list işlemleri doğrudan okunabilir; 32 tür backend-only.
- Soru cevap anahtarları, rol, LP, sonuç, istatistik, unvan, ödül, kota ve güvenilir zaman alanları sıradan istemci tarafından atanamaz veya değiştirilemez.
- Firestore Security Rules varsayılan olarak erişime izin vermez; izinli erişimler kaynak, sahiplik, rol ve işlem bazında açıkça tanımlanır.
- Cloud Functions her korumalı istekte ilgili kimlik, e-posta doğrulaması, hesap durumu ve yetkiyi bağımsız doğrular; istemci parametrelerine güvenmez.
- Atomik veri değişiklikleri, idempotency, süre ve kuyruk koşulları ilgili backend sözleşmelerinde tanımlanacaktır.
- Çevrimdışı bireysel cevaplar geçici olarak saklanabilir ancak güvenilir kayıt, sonuç ve istatistikler online backend doğrulamasına tabidir.

Firestore direct-write allowlist boştur. PDD-06 Bölüm 2–10 kimlik, rol, reauth, hesap yaşam döngüsü, App Check, Storage ve abuse sınırlarını; PDD-11 API sözleşmelerini belirler. Bölge ortama göre Bölüm 7.1'de sabittir; açık uygulama kapıları ilgili görevlerde kapanır.

## 7. Monorepo ve ortamlar

Proje sahibinin devam yönlendirmesi bu düzenin kabulü olarak yorumlanmıştır.

```text
karineappmobil/
├── lib/                    # Flutter / Dart
├── test/                   # Flutter testleri
├── integration_test/
├── functions/              # Cloud Functions / TypeScript
├── firestore.rules
├── firestore.indexes.json
├── storage.rules
├── firebase.json
├── docs/
└── .github/workflows/
```

Karine Mobile'a ait Flutter kodu, Firebase backend, rules, indeksler ve PDD dokümanları aynı repoda bulunur. Admin Web ve mevcut İçerik Stüdyosu ayrı repo/bileşenlerdir; ortak Firebase sözleşmelerinin sürümleri ayrıca yönetilecektir.

| Ortam | Amaç |
|---|---|
| Local | Firebase Emulator Suite tabanlı geliştirme, test ve kontrollü fixture veri |
| Development | Ayrı online Firebase geliştirme projesi; entegrasyon ve test cihazları |
| Production | Gerçek kullanıcıların ayrı Firebase üretim projesi |

- Gerçek üretim verisi geliştirme veya test verisi olarak kullanılmaz. PDD-06 Bölüm 10: açık ortam/project ID eşleşmesi, dev-only debug provider, release App Check enforcement öncesi gerçek cihaz doğrulaması, secret/IAM sınırları.
- Yerel/test ortamında AI sağlayıcı ve bildirim yan etkileri test doubles ile doğrulanabilir; CI'da gerçek API çağrısı varsayılmaz.
- Ortam seçimi açık olmalıdır; varsayılan geliştirme çalıştırması gizlice production ortamına bağlanmamalıdır.
- Service account anahtarları, OpenAI API anahtarı, imzalama anahtarları ve gerçek ortam sırları repo dışında tutulur.
- Yerel ve geliştirme ortamının seçimi, proje kimlikleri ve bölgeleri Bölüm 7.1'dedir. Production kimliği, build flavor ve production dağıtımı ayrı görevlerde kesinleşir.
- Production dağıtımı ayrı onaylı bir release işlemidir; normal test veya PR süreci üretime dağıtım yapmaz.

### 7.1. Yerel ve geliştirme ortamının seçimi (PDD-CLOUD-001, PDD-CLOUD-002)

| Özellik | Local | Development |
|---|---|---|
| `APP_ENV` / proje | `local` / `demo-karine-test` | `dev` / `karine-dev` |
| Functions bölgesi | `us-central1` | `europe-west3` |
| Sunucu kanıtı | proje ve iki emülatör adresinin birebir eşleşmesi | `KARINE_ENV=dev`, `FIREBASE_CONFIG` içindeki proje, `KARINE_FUNCTIONS_REGION` ve açıkça `true`/`false` olan `KARINE_MOBILE_APP_CHECK` |

- İstemcide ortam `lib/app/bootstrap/firebase_bootstrap.dart` içinde Firebase çağrısından önce denetlenir. Bölgenin tek kaynağı `lib/core/firebase/firebase_environment.dart`'tır; yedi uzak veri kaynağı bölgeyi bağlı uygulamanın proje kimliğinden alır, bilinmeyen kimlik hata verir.
- Sunucuda `functions/src/core/auth/runtime-environment.ts` her callable'da kimlik ve veri erişiminden önce çalışır. `assertLocalEnvironment` yerel komutlar için değişmeden kalır; bu komutlar buluta açılmaz.
- Bütün callable'lar `functions/src/core/contract/callable-options.ts` seçeneklerini kullanır: `minInstances=0`, her callable için `maxInstances=1`. App Check zorunluluğu 10 `admin*` işlevinde her zaman kapalıdır; diğer 37 mobil işlevde `KARINE_MOBILE_APP_CHECK` parametresidir (varsayılan `false`, emülatörde sabit `false`). Bölge dağıtımda `KARINE_FUNCTIONS_REGION` parametresidir. Emülatör sabit `us-central1` alır, çünkü pinli CLI varsayılanı olan parametreyi de her açılışta sorar ve cevabı `functions/.env.local` dosyasına yazar.
- Yalnız `karine-dev` için iki zamanlanmış işlev vardır: `runLeagueMaintenance` ve `runAdminMaintenance` (`onSchedule`, her dakika, UTC, `maxInstances=1`, `concurrency=1`, 90 saniye, tekrar deneme yok). Callable veya herkese açık uç değildir; emülatörde çalışmaz. Tur, kira ve konum kuralları [PDD-07 4.2](07-non-functional-requirements.md) ile PDD-04 10.11'dedir. Yerel 15 saniyelik çalışanlar değişmedi.
- App Check istemcide yalnız `karine-dev` başlangıcında (debug veya profile), Firebase açıldıktan hemen sonra ve Auth, Firestore, Functions kullanılmadan önce debug sağlayıcıyla etkinleşir. Yerel başlangıçta çağrılmaz.
- `seed:dev` ve `provision:dev:admin` komutlarının kendi denetimi vardır (`core/auth/dev-cli-environment.ts`); sunucu denetiminden ve yerel komutlardan ayrıdır.
- Production desteği yoktur; release derlemesi her ortamda, profile derlemesi `karine-dev` dışında reddedilir. Her gerçek dağıtım ayrı onaya tabidir. `karine-dev` ilk kez 1–2 Ocak 2027'de dağıtıldı: 47 callable açık, iki zamanlanmış işlev kurulu ve duraklatılmış, App Check zorunluluğu kapalıdır. Sonuçlar [PDD-09](09-requirements-traceability.md) içindedir.

## 8. Veri akışı, modeller ve hata sözleşmesi — onaylanan yaklaşım

Bir uygulama işlemi temel olarak şu akış üzerinden çalışır:

```text
Page / Widget
  -> Riverpod Controller
  -> UseCase
  -> Domain Repository Interface
  -> Data Repository Implementation
  -> Mapper / Firebase DataSource / Cloud Functions
  -> Result<T> / UI State
```

| Sözleşme | Onaylanan kural |
|---|---|
| Entity | Domain iş verisini ifade eden immutable model; Firebase tiplerini veya SDK davranışını içermez. |
| DTO / Data Model | Firestore, callable function veya yerel depolamanın veri biçimini temsil eder; domain entity'den ayrıdır. |
| Mapper | Data model ile domain model arasında açık tip dönüşümlerini yapar. |
| Result<T> | Asenkron domain repository/use case işlemlerinde başarı veya ortak hata sonucunu taşır. |
| Hata eşleme | Firebase/altyapı hataları ortak uygulama hata tipine dönüştürülür. |
| UI State | Immutable; controller UI durumunu ve kullanıcı etkileşimini yönetir, data repository işlemlerini doğrudan yapmaz. |
| Kullanıcı mesajı | Firebase hata ayrıntısı, stack trace veya gizli teknik veri doğrudan kullanıcıya gösterilmez. |

Ortak Result/Success/Failure/AppFailure tip sözleşmesi, hata, entity/mapper, state ve controller standardı PDD-10 v1.0 Bölüm 2–3'te tanımlıdır; feature'a özgü kesin imzalar uygulama promptunda yazılır. Her agent aynı tip ve hata sözleşmesini import etmeli; feature'a özel yeni Result veya genel hata sınıfı oluşturmamalıdır.

## 9. Çevrimdışı çalışma ve local persistence — onaylanan karar

Drift (SQLite tabanlı yerel veritabanı), bireysel testin çevrimdışı ilerlemesini ve bekleyen cevap senkronizasyonunu güvenilir şekilde saklamak için kullanılır. Firestore merkezi otoritedir; Drift ayrı bir merkezi veri kaynağı veya ikinci lig/puan otoritesi değildir.

| Veri / işlem | Sorumlu altyapı |
|---|---|
| Merkezi uygulama verileri | Firestore / güvenilir Functions |
| Önceden başlatılmış bireysel testin soru snapshot ve ilerlemesi | Firestore + hesap/oturuma özgü Drift kaydı |
| Sunucuya henüz gönderilememiş bireysel cevaplar | Drift bekleyen senkronizasyon kayıtları |
| Düello | Firebase/Cloud Functions, zorunlu online |
| Sır, sağlayıcı anahtarı, admin credential | Güvenilir backend; cihazda Drift içine yazılmaz |

- Kullanıcı offline iken yeni bireysel oturum veya düello oluşturamaz.
- Yalnız online yetkilendirilmiş mevcut ACTIVE bireysel oturuma, aynı UID/installation ve process içinde geçerli monotonic bundle lease ile 24 saatten az süreyle çevrimdışı devam edilebilir. Cold-start offline yeni cevap yok; şifreli pending korunur. PDD-06 Bölüm 8 kanoniktir.
- Ağ geri geldiğinde bekleyen cevaplar güvenilir backend'e gönderilir. Aynı cevap için ikinci kayıt veya ikinci istatistik artışı olmaması idempotency anahtarıyla garanti edilecek şekilde tasarlanır.
- Drift şifreli (UID/installation başına 256 bit anahtar), Firestore disk persistence kapalı; özel özetler yalnız bellekte en fazla 15 dakika, avatar 5 dakika. Başka hesaba veri aktarılmaz; yanlış anahtar veya cipher hatasında plaintext fallback yok.
- Oturum kapatma sırasında hesaba ait yerel veriler temizlenir. Bekleyen cevap varsa çıkış onayı ve mümkünse online sync seçeneği gösterilir; onaylı çıkışta yerel pending/anahtar temizlenir. Güvenilir yetki reddinde zorunlu temizleme, yalnız ağ hatasında pending koruma (PDD-06 8.4–8.5).
- Drift’e kilitlenmemiş bireysel soru çözümü/AI, aktif düello veya özel admin DTO aktarılmaz. Yalnız daha önce izinli olarak server tarafından LOCKED edilmiş kendi test cevabı ve açıklaması saklanabilir.

Yerel tablo taslağı, sync sırası, retry/backoff, cache TTL ve çakışma politikası PDD-06 Bölüm 8 ile tanımlıdır. Kesin Drift migration, sınıf/DB yolları ve gerçek platform şifreleme testi uygulama promptunda sabitlenir.

## 10. Test, CI ve hedef platformlar — onaylanan karar

- Hedef mobil platformlar Android ve iOS'tur. İlk geliştirme ve cihaz/emülatör testleri Android'de yürütülür; iOS desteği ayrıca platform doğrulaması gerektirir.
- Test katmanları: Flutter unit, widget, golden ve integration/E2E; TypeScript Cloud Functions testleri; Firebase Security Rules ve emülatör tabanlı entegrasyon testleri; ayrı Android/iOS platform doğrulaması (PDD-08 v1.0).
- GitHub Actions PR doğrulamasında Flutter statik analiz ve testleri, TypeScript analiz/testleri ve uygun Firebase emülatör testleri çalıştırılır.
- Kod PR'ları için başarısız zorunlu kontroller merge engeli olacak şekilde yapılandırılması hedeflenir. Branch protection ve CI henüz kurulmuş sayılmaz.
- Mevcut dokümanlardaki test senaryoları, gerçek test kodu ve doğrulama komutlarıyla izlenebilir hale getirilmelidir (PDD-09).
- CI varsayılan olarak production Firebase veya gerçek OpenAI API üzerinde yan etkili işlem yapmaz. Gerçek online smoke test ve release ayrı, açık yetkili aşamadır.

PDD-07 v1.0 36 NFR ve 40 aday test, performans/kapasite/erişilebilirlik/kalite hedeflerini tanımlar. Komut, job/check isimleri (`docs-check`, `flutter-check`, `backend-check`, `firebase-emulator-check`, `android-e2e`, `pdd-gate`) ve fixture sözleşmesi PDD-08 v1.0; paket sürüm adayları ve kalite standardı PDD-10 v1.0 Bölüm 5–6'da, gerçek lock/CI implementasyonu kurulum promptunda; önerilen Android 10 / iOS 15 tabanı uyumlulukla doğrulanır. Stateless UI ve platform davranışı güvenilir backend yerine geçmez.

## 11. Sıradaki teknik kararlar ve uygulama kapıları

- Feature arası bağımlılık sınırları ve kesin class/function dosya sözleşmeleri.
- PDD-10 Bölüm 3'teki Riverpod manuel provider, test/yaşam döngüsü kurallarının gerçek feature implementasyonu.
- PDD-10 Bölüm 3.4 merkezi guard ve PDD-05 adlandırılmış rota sözleşmesinin görev bazında gerçek implementasyonu.
- PDD-10 Bölüm 4–5 backend ve TypeScript çalışma zamanı adayının gerçek uyumluluk/derleme doğrulaması.
- PDD-10 Bölüm 3'teki ortak Result/model/hata sözleşmesinin gerçek tip ve zaman testleri.
- Drift yerel şeması, sync protokolü, idempotency, güvenilir süre, kuyruk ve işlemlerin atomikliği.
- Ortam yapılandırma detayları, emülatör portları, kesin test/CI komutları, bağımlılık sürümlerinin sabitlenmesi ve dağıtım.

## 12. PDD-07 teknik kalite uyumu

50 eşzamanlı test kullanıcısı, 5.000 sentetik PUBLISHED soru; p95 açılış/DTO ve düello cevap hedefleri PDD-07 Bölüm 2–3; tek in-flight görünür ekran poll, izinli veride 20/sayfa. Zaman aşımı ve tekrar PDD-07 Bölüm 4/PDD-06 8; güvenlik, bakım ve erişilebilirlik doğrulaması Bölüm 5–6. Her code PR'da Flutter analyze/TypeScript typecheck/lint/test kapıları; kritik saf domain/backend iş kuralı için ayrı ayrı ≥%80 satır coverage hedefi, senaryo testleri ayrıca zorunlu. Gerçek test ve altyapı yok.
