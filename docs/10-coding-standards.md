# 10 — Kodlama Standartları

| Alan | Değer |
|---|---|
| Doküman kimliği | PDD-10 |
| Sürüm | 1.1 |
| Durum | APPROVED — Bölüm 2–6, 27 Aralık 2026; v1.1 test paketi uyumu kaydı, 28 Aralık 2026 |
| Başlangıç commit'i | 47060ad (PR #9 sonrası main) |
| Referanslar | PDD-00 v0.4, PDD-03 v0.11, PDD-04 v0.22, PDD-05 v1.2, PDD-06 v0.12, PDD-07 v1.0, PDD-08 v1.0, PDD-09 v0.7, PDD-11 v0.15 |

## 1. Amaç ve kapsam

Karine Mobile için Flutter/Dart, güvenilir Firebase Functions/TypeScript, Firestore/Storage Rules, test kodu ve Git çalışma düzeninde ölçülebilir standartlar belirlemek. Aynı onaylı görevi alan iki geliştirme ajanı aynı mimari, isimlendirme ve sözleşmeleri uygular; sınıf imzaları ve veri formatları görev promptunda kesinleştirilir. Kaynak kodunun karakter karakter aynı olması değil, aynı sözleşme ve kabul testlerinin karşılanması zorunludur.

PDD-03 mimari, PDD-04 veri modeli, PDD-05 görsel sözleşme, PDD-06 güvenlik, PDD-07 kalite, PDD-08 test ve PDD-11 API kuralları kanoniktir. Bu belge mevcut kullanıcı, puan, soru seçimi veya güvenlik iş kurallarını değiştirmez; çelişki varsa ajan durur ve proje sahibi kararını ister. Sadece mobil uygulama ve mobilin güvenilir backend bileşenleri bu repodadır. Mevcut İçerik Stüdyosu ve ayrı Admin Web yeniden geliştirilmez. Hiçbir SDK/paket kurulumu, canlı Firebase yapılandırması, kod yazma ya da dağıtım bu doküman onayı ile otomatik başlamaz.

## 2. Ortak kodlama ve mimari standardı — ONAYLANDI

Proje sahibinin 27 Aralık 2026 tarihli onayıyla isimlendirme, `karine_app` dahili Dart paket adı ve katman bağımlılıkları kabul edildi.

### 2.1. İsimlendirme ve dosya kuralları

Kod, dosya, değişken ve tip isimleri İngilizce, açıklayıcı ve tutarlı; kullanıcıya gösterilen dil PDD-05'teki onaylı Türkçe metinlerdir. Mevcut PDD-04/11 wire contract alanları ve enum değerleri aynen kalır; programlama dili stilini uygulamak için veritabanı veya API isimleri değiştirilmez.

| Öğe | Kesin biçim | Örnek |
|---|---|---|
| Flutter pubspec paket adı | `karine_app` | `package:karine_app/...` (Android applicationId/iOS bundle ID değil; onlar sonraki kurulum kararı) |
| Dart klasör/dosya adı | `lowercase_with_underscores` | `start_practice_session.dart`, `practice_controller.dart` |
| Dart sınıf, enum, typedef, extension | `UpperCamelCase` | `PracticeSession`, `PracticeRepository`, `StartPracticeSession` |
| Dart metot, parametre, alan, provider, sabit | `lowerCamelCase` | `requestedCount`, `practiceControllerProvider`, `maxQuestionCount` |
| Dart private isim | `_lowerCamelCase`, tip için `_UpperCamelCase` | `_parseResponse`, `_PracticeState` |
| TypeScript klasör/dosya adı | `kebab-case` | `start-practice-session.ts`, `practice-service.ts` |
| TypeScript tip, interface, class, enum | `PascalCase` | `PracticeSessionDto`, `PracticeService`; gereksiz `I` ön eki yok |
| TypeScript fonksiyon, parametre, değişken | `lowerCamelCase` | `validatePracticeRequest`, `operationId` |
| TypeScript modül seviyesi gerçek sabit | `UPPER_SNAKE_CASE` | `MAX_PAGE_SIZE`; mutable yapı sabit olarak adlandırılmaz |
| Flutter test dosyası | `*_test.dart` | `practice_selection_test.dart` |
| TypeScript test dosyası | `*.test.ts` | `practice-selection.test.ts` |
| Callable export ve route | Onaylı PDD-11/PDD-05 ismi/path'i | `startPracticeSession`, `ui-practice-002`, `/practice/session/:id` |
| Firestore collection/doküman/alan ve enum | PDD-04 sözleşmesi; collection snake_case, alan lowerCamelCase, saklanan enum kodları aynen | `practice_sessions`, `requestedCount`, `ACTIVE` |

- Dosya adında büyük-küçük harf farkı ile iki ayrı dosya oluşturulmaz. Bir ana sorumluluk/tip veya birbiriyle sıkı bağlı küçük yardımcı tipler bir dosyada; `helpers.dart`, `utils.ts`, `common.dart` gibi belirsiz genel çöplük dosyaları yok. Yeni genel sınıf/dosya ancak görevde açıkça tanımlanmış gerçek ortak ihtiyaç varsa.
- Kısa değişkenler (`i`, `j`) sadece dar döngü/index bağlamında; `data`, `res`, `obj` gibi genel isimler birden çok anlamı saklayacak şekilde kullanılmaz. `is/has/can/should` ile boolean amacı açık edilir. Metot adı eylemi ve gerekirse hedefi açıklar; `doStuff`, `handleData` yok.
- Dart null safety zorunlu; TypeScript strict tip kontrolü açık olacak. `dynamic`, `any`, `as` cast, `!` gibi tip güvenliğini zayıflatan kullanım sadece dış sınır/veri parsing gerekliliğinde, gerçek doğrulamayla ve gerekçe ile; lint/derleyici seçenekleri Bölüm 5–6'da. Hata gizlemek için type/lint suppression kullanılamaz.
- Dart formatı `dart format` (formatter otoritesi; elle keyfî hizalama yok); TypeScript formatter ve lint komutları Bölüm 5–6'da tek standarda bağlanır. Dosyalarda UTF-8, LF satır sonu, dosya sonunda newline, trailing whitespace yok. Üretilmiş kod elle düzenlenmez; üretim aracı, komutu ve dosya politikası kurulum görevinde belirlenir.
- Import sırası Dart: `dart:` → 3. parti `package:` → uygulama içi `package:karine_app/` → `part` gerekiyorsa; gruplar boş satırla ayrılır, alfabetik. `lib/` içindeki çapraz dosya importları tek package URI standardında; test dosyalarında uygulama kaynakları aynı package URI, yalnız test fixture/helpers kendi test ağacında relative path olabilir. TypeScript: node built-in → 3. parti → iç relative imports; grup alfabetik, type-only import ayrımı derleyici/lint standardına göre. Yalnız görevde belirtilen public export; sınırsız barrel dosyaları ve döngüsel import yasak.
- Açıklama yorumları iş kuralının nedeni, önemli sınır koşulu veya güvenlik/mimari karar içindir; kod satırını tekrarlayan yorum yok. Kamuya açık domain/backend sözleşmelerinde gerekiyorsa kısa `///` veya JSDoc. TODO kabul kriteri yerine kullanılmaz; ertelenmiş işler ilgili PDD görev/issue ID ile açıkça raporlanır.

Dart isimlendirmesinin kaynağı: [Effective Dart — Style](https://dart.dev/effective-dart/style). TypeScript strict davranışı: [TypeScript TSConfig — strict](https://www.typescriptlang.org/tsconfig/strict). Bunlara ek olarak yukarıdaki dil bazlı dosya/import biçimleri Karine'ye özel onaylı standarttır.

### 2.2. Flutter katmanları ve bağımlılıkların yönü

PDD-03'teki feature-first Clean Architecture korunur. Her feature yalnız gerekli alt klasörleriyle açılır; bütün modüller için boş placeholder veya dummy implementasyon üretilmez. Örnek (isimler bu aşamada sadece kılavuz; kesin dosya/imzalar uygulama promptunda):

```text
lib/
├── main.dart
├── app/
│   ├── app.dart
│   ├── di/
│   │   └── practice_providers.dart
│   └── routing/
├── core/
│   ├── config/
│   ├── errors/
│   ├── firebase/
│   └── utilities/
├── shared/
│   ├── theme/
│   └── widgets/
└── features/practice/
    ├── presentation/
    │   ├── pages/practice_page.dart
    │   ├── widgets/
    │   ├── controllers/practice_controller.dart
    │   └── controllers/practice_state.dart
    ├── domain/
    │   ├── entities/practice_session.dart
    │   ├── repositories/practice_repository.dart
    │   └── usecases/start_practice_session.dart
    └── data/
        ├── models/practice_session_dto.dart
        ├── repositories/practice_repository_impl.dart
        └── datasources/practice_remote_data_source.dart
```

| Kaynak katman | İzin verilen Karine bağımlılıkları | Yasak |
|---|---|---|
| `features/<feature>/presentation` | Kendi presentation/domain, shared, saf core; yalnız use case sağlayıcılarını almak için `app/di/<feature>_providers.dart` | Kendi veya başka feature `data`, doğrudan Firebase/Drift/HTTP, başka feature controller |
| `features/<feature>/domain` | Kendi domain ve açık saf Dart core sözleşmeleri | Flutter, Riverpod, Firebase, Drift, data, presentation, app, diğer feature |
| `features/<feature>/data` | Kendi data/domain, core teknik altyapı/sözleşmeleri, izinli SDK | Presentation, app, shared, başka feature'ın implementation'ı |
| `app/di` | Core, ilgili feature domain/data, Riverpod DI | Page, widget, UI controller importu; iş kuralı hesaplama |
| `app/routing`, `app/app.dart` | Composition/DI, feature presentation ve gereken saf sözleşme; merkezi guard | İş verisi doğrudan yazma, iş kuralı veya rol yetkisi uydurma |
| `core` | Kendi alt yapısı ve göreve izinli teknik SDK; saf core sözleşmeleri Flutter/Firebase tipinden arındırılmış | Feature, app, shared |
| `shared` | Kendi UI bileşenleri, nötr tema/utility | Feature, backend, Firestore/Drift, uygulamaya özel iş kuralı |

- Kullanıcı işlemi Page/Widget → Riverpod Controller → UseCase → domain Repository interface → data RepositoryImpl → DataSource/Mapper. Sonuç domain Result/State üzerinden döner. Controller data repository implementasyonunu kendisi instantiate etmez; `app/di/` bunu sağlayıcılarla bağlar. Controller provider kendi presentation katmanındadır; `app/di` temel usecase/repository sağlayıcılarını sunar ve geri yönde presentation import etmez. Bu tek istisna DI bağımlılığı olup data import yasağını kaldırmaz. Kesin provider tipi, lifecycle ve async state yaklaşımı sonraki karar setidir.
- Feature'lar birbirinin iç katmanını doğrudan kullanmaz. Örneğin Home ekranı Practice controller'a gidip oturum seçim algoritması çalıştırmaz; Home kendi domain sözleşmesiyle izinli API özetini kullanır, ekran geçişi merkezi GoRouter ile yapılır. Gerçek ortak sözleşme gerekirse core'a yalnız saf ve onaylı ortak tip/port taşınır; başka feature'ı global singleton veya service locator üzerinden çağırarak bu kısıt atlanmaz.
- `shared/widgets` yalnız görünüm ve kullanıcı etkileşimi; ör. buton `onPressed` callback alır, kendi içinde iş verisi çağırmaz. Feature'a özgü soru kartı önce kendi `presentation/widgets` altında kalır. Firebase init/ortam ayarı app/core; güvenilir business logic Functions'tadır, Flutter domain istemci UI davranışı ve yerel kuralları uygulasa da skor, lig/LP, rol, kota, doğru cevap ve yetki otoritesi olamaz.
- Mapper/DataSource dış veri biçimini doğrular; Firestore `DocumentSnapshot`/`Timestamp`, FirebaseCallableResult, Drift row ve ham JSON domain/UI state'e taşınmaz. İş veri yazımı her zaman PDD-06/11 güvenilir callable sınırında; izinli katalog okuması ve avatar staging istisnaları mevcut sözleşmeyle sınırlı. Domain usecase ve repository tiplerini imza olarak görevde sabitlenmedikçe değiştirme.
- UI'da ortak tema ve tasarım tokenları PDD-05'e göre `shared/theme` katmanından alınır; yeni renk/font/tipografi/spacing kararı sayfada sabitlenmez. İş kurallarındaki 5/10 soru sayısı, 30 sn düello süresi gibi değerler rastgele magic number olarak çoğaltılmaz; kanonik owner katmanında tanımlı sözleşme ve exact isim sonraki ilgili promptta.

### 2.3. Standartlara uyum ve kapsam yönetimi

Her uygulama PR'ında izinli dosya değişikliği, bağımlılık yönü, tip sözleşmesi ve isimlendirme incelenir. PDD-08 kapsamındaki formatter/analyzer/lint ve test kapılarına ek olarak mimari import kısıtları statik kontrol veya açık PR inceleme listesiyle doğrulanır; kesin kontrol scripti ve testi kurulum promptunda tanımlanır. Kontrolün uygulanamaz oluşu gerekçeli raporlanır; standartlara uyduğunu iddia etmek gerçek kontrol yerine geçmez. Yeni bağımlılık, framework, klasör yapısı veya veri alanı için ayrı onay gerekir.

## 3. Ortak modeller, hata, state ve navigasyon — ONAYLANDI

Proje sahibinin 27 Aralık 2026 tarihli devam onayıyla ortak Flutter tipleri, modele/hata/state/navigasyona ilişkin standartlar kabul edildi.

Bu bölüm Flutter tarafında aynı iş kuralını farklı sınıf/hata/UI state tasarımlarıyla tekrar üretmeyi önlemek için ortak sözleşmeler getirir. Kod blokları gelecekteki temel Flutter kurulum görevinde oluşturulacak tip imzalarını gösterir; şu an `lib/`, paket veya uygulama kodu oluşturulmamıştır.

### 3.1. Entity, DTO, mapper, repository ve use case

| Öğe | Standart ve dosya/sorumluluk |
|---|---|
| Domain entity / value object | `final class`, public alanlar `final`, named required constructor parametreleri; nullable yalnız onaylı sözleşmede. Saf Dart, SDK tipi ve JSON codec yok. |
| Entity eşitliği | Değer eşitliği: aynı tip ve tüm sözleşme alanlarının değerleri eşit; collection içerikleri ile sıraları sözleşmeye göre karşılaştırılır. `hashCode` tutarlı. ID eşitliği gerekiyorsa açık `id` karşılaştırması, genel equality ID-only değil. |
| DTO | `final class <Name>Dto`, `data/models/<name>_dto.dart`; yalnız izinli wire alanları ve veri biçimi. `fromJson(Map<String, Object?> json)` / `toJson()` yalnız gerektiği yön. Parse olmayan domain entity ile birleştirilmez. |
| Mapper | `data/models/<name>_mapper.dart`, saf stateless dönüşüm, `toDomain(<Name>Dto dto)`; ters dönüşüm yalnız gerekli ve onaylı yazma DTO'su için. Veri erişimi ve side effect yok. |
| Repository interface | `abstract interface class <Feature>Repository` (domain/repositories); kesin async metotlar `Future<Result<T>>`, gerektiğinde açık stream sözleşmesi. Parametre named required, domain tipleri veya onaylı saf değerler. |
| Repository implementasyonu | `final class <Feature>RepositoryImpl implements <Feature>Repository` (data/repositories); constructor injection ile gerekli data source, mapper ve ortak error mapper. Data source çağırır, DTO'yu dönüştürür ve Result döner. |
| Data source | `<Feature>RemoteDataSource` / gerekli ise `<Feature>LocalDataSource`; kendi SDK/Drift çağrıları, ham cevap parse; güvenilir backend iş kararını tekrar hesaplamaz. |
| Use case | `final class <Verb><Subject>`; usecases altı, constructor ile repository interface; tek `call(...)` metodu. Tek kullanıcı niyeti; framework yok. İş kuralı burada uygunsa doğrulanır; güvenilir server kontrolünü ikame etmez. |

- Aynı model için `Entity`, `Model`, `DTO` olarak birden çok gereksiz eş anlamlı sınıf üretilmez. Domain class örn. `PracticeSession`, ayrı wire class `PracticeSessionDto`. Elle yazılmış immutable model varsayılandır; Freezed/Equatable/json_serializable ve benzeri paket/code generation ekleme ayrı onay olmadan yok. Drift gibi açık teknik codegen gerektiren katman modelinden ayrı. Constructor `const` mümkünse; mutable list/map/set girdilerini kopyalayarak `List.unmodifiable` / `Map.unmodifiable` / `Set.unmodifiable` ile dondur; içteki model de immutable. `copyWith` yalnız değişebilen state/value nesnesinde, nullable alanı bilinçli null yapma ile parametre vermemeyi birbirinden ayıran açık sözleşme. Her durum değişimi yeni nesne, controller içindeki koleksiyonun yerinde değişimi yok.
- DTO parse `Object?` değerini beklenen tipe doğrular; `as` ile kör dönüşüm, tüm alanları string'e çevirme, `0`/`false`/boş liste ile eksik gerekli alanı doldurma, enum fallback ile izin verme yok. Bilinmeyen enum/bozuk güvenlik veya soru sürümü, eksik gerekli alan ve kötü tip fail closed; yalnız onaylı optional alan/varsayılanı uygula. Unrecognized ekstra server alanı sırf mevcut diye domain/UI'ya aktarılmaz veya persist edilmez; PDD-11 sözleşmesi strict giriş/çıkış zarfı ve alan allowlist'ini kontrol eder. `Map<String, dynamic>` SDK sınırında zorunluysa `Object?`/typed DTO'ya en erken güvenli parse noktasında dönüştür.
- Callable response DTO PDD-11 2.3 `contractVersion`, `operationId`, `serverTime`, `data`; istek zarfı 2.2'ye göre (SDK protokolünün yerine yeni HTTP envelope tasarlama yok). Başarıda geçerli sürüm, ilgili operationId eşitliği, zaman ve endpoint DTO şekli doğrulanır. Hatalı başarı zarfı UI için başarı değildir. Belirsiz mutasyon sonucu PDD-07/11 tekrar/reconcile kuralına döner; otomatik yeni UUID ile tekrar mutasyon başlatılmaz.
- Callable mutation operationId UUID v4, tek mantıksal işlem boyunca sabit; yeni kullanıcı niyeti yeni UUID. Salt okuma null. ID formatları PDD-04/11; keyfi local ID ile Firestore doc ID üretme, UID/role/LP/correctCount gibi server alanlarını payload'a ekleme yok.
- Dart zaman: wire format yalnız `YYYY-MM-DDTHH:mm:ss.SSSZ`, UTC milisaniye; mapper doğrulanmış UTC `DateTime` üretir. Strict parse biçim ve tarih geçerliliğini kontrol eder, normalize edilmiş geçersiz tarihi kabul etmez; serialization UTC ve milisaniye hassasiyeti (nanos/micros taşıma yok). Firestore Timestamp data katmanında kalır; güvenilir server zamanı ve deadline UI'da kullanıcı saati üzerinden güncellenmez. İstanbul gün/hafta sınırları PDD-04/07/11, client timezone ayarı otorite değildir; yerel gösterim dönüşümü ve timezone verisi ayrı doğrulanır. Süreler Dart `Duration`, server/wire alanlar PDD tip ve süre biriminde; saniye/milisaniye karışıklığı test edilir. Testte clock/RNG/UUID sağlayıcısı PDD-08'e göre injection, production kimlik ve süre hesabı deterministic test stub'a dönmez.

### 3.2. Tek ortak Result ve hata sözleşmesi

Ortak saf Dart tipleri `lib/core/errors/result.dart`, `lib/core/errors/app_failure.dart`, `lib/core/errors/app_error_code.dart`. Feature'a özel ikinci Result/Either veya genel `Exception` tabanlı paralel sonuç hiyerarşisi yasak. İmzalar (Result ve alt tipler aynı Dart library/dosya içinde):

```dart
sealed class Result<T> {
  const Result();
}

final class Success<T> extends Result<T> {
  const Success(this.value);
  final T value;
}

final class Failure<T> extends Result<T> {
  const Failure(this.error);
  final AppFailure error;
}

enum Unit { value }
```

- Domain repository ve use case `Future<Result<T>>`; veri döndürmeyen başarılı command `Future<Result<Unit>>` ve `Success(Unit.value)`. Başarı/hata tüketimi Dart exhaustive `switch` ile iki dalı da ele alır; `Result` içini cast ederek zorla success veya null sentinel olarak kullanma yok. Tamamlanma durumu ayrıca domain DTO'sunda; kabul edilmiş asenkron iş bitmiş sayılmaz. Normal input/bağlantı/yetki/business hata akışları throw yerine Failure; programlama hatasını saklamak için tüm exception'ı yutma yok. Data/feature sınırında beklenen typed exception maplenir; bilinmeyen hata güvenli genel failure ve güvenli teşhis, testlerde hatanın asıl nedeni kaybolmaz. UI stack trace görmez.
- Gerçek stream gereksinimi promptta tanımlanır: `Stream<Result<T>>`; her olay açık Result, lifecycle iptali/dispose belirli, SDK stream error terminal/yeniden abone davranışı promptta. Stream hatasını filtreleyip eski değerle READY veya başarı uydurma yok. Uygun olmayan sürekli dinleyici polling yerine eklenmez; PDD-07 izinli query/poll şartı korunur.

`AppFailure` ortak immutable class (ana alanlar):

| Alan / tip | Anlam |
|---|---|
| `AppErrorCode code` | Bilinen PDD-11 iş kodunun lowerCamelCase Dart enum eşleniği veya yalnız yerel hata türü |
| `String? operationId` | Geçerli ve beklenen işlem kimliği varsa; loga ham istek konmaz |
| `Map<String, String> fieldErrors` | Doğrulanmış, izinli alan → güvenli fieldError wire kodu; varsayılan boş ve immutable |
| `int? retryAfterSeconds` | PDD-11 güvenilir ve negatif olmayan süre ise; yoksa null |

AppErrorCode eşleme örnekleri (tam enum/mapper listesi ilk ortak hata görevi promptunda PDD-11'in bütün onaylı kodlarından türetilir; feature yeni backend kodu icat etmez):

| Wire / kaynak | Dart code | Beklenen davranış |
|---|---|---|
| `AUTH_REQUIRED` | `authRequired` | Güvenli giriş guard; otomatik login yok |
| `SESSION_INVALID` | `sessionInvalid` | PDD-06 oturum/UID temizleme ve güvenli giriş |
| `EMAIL_NOT_VERIFIED` | `emailNotVerified` | Doğrulama akışına guard üzerinden yönlendir |
| `INVALID_INPUT` | `invalidInput` | Alan hatası; aynı hatalı isteği blind retry etme |
| `RATE_LIMITED` | `rateLimited` | Uygun bekleme göster; kendi başına otomatik retry yok |
| `TEMPORARILY_UNAVAILABLE` | `temporarilyUnavailable` | PDD-07 timeout/retry/reconcile sınırlarını uygula |
| `ACCOUNT_SUSPENDED`, `ACCOUNT_DELETING` | `accountSuspended`, `accountDeleting` | Korumalı state kapanır, PDD-06 politika |
| `NO_ELIGIBLE_QUESTIONS` | `noEligibleQuestions` | PDD-05 boş soru durumu; yeni oturum yok |
| `ANSWER_ALREADY_LOCKED` | `answerAlreadyLocked` | Güvenilir kilit durumunu koru |
| `INTERNAL_ERROR` | `internalError` | Genel Türkçe hata; ham servis mesajı yok |
| Ağ/timeout, geçersiz cevap, bilinmeyen hata (yalnız istemci) | `networkUnavailable`, `timeout`, `invalidResponse`, `unexpected` | Backend'e yeni appCode olarak gönderilmez; güvenli genel davranış ve varsa PDD-07 reconcile |

- PDD-11 `HttpsError` transport code ile `details.appCode` ayrı. Bilinen appCode ancak geçerli shape/mapping ve endpoint sözleşmesi ile kullanılır; bilinmeyen veya eksik details güvenli transport mapping. `unauthenticated` güvenli oturum yeniden kontrolü, `permission-denied` güvenli erişim reddi (`accessDenied`), `unavailable` geçici hata, `deadline-exceeded` timeout; muğlak taşıma hatası otomatik hesap silme/logout sebebi değil. Yanlış biçimli/yetkisiz yanıt asla READY/success değil. Role/account restriction/reauth/invalid contract/update/maintenance ve diğer tüm modül kodları PDD-06/11'e göre tek merkezi tabloda; UI feature kendi string karşılaştırmalarıyla transport/permission kodunu yeniden tanımlamaz.
- Firebase Auth hataları ortak adapter ile PDD-05'teki güvenli mesaj, doğrulama/hesap enumeration ve provider davranışı çerçevesinde eşlenir; kayıtlı/kayıtsız e-posta hakkında fazladan bilgi verilmez. Failure içinde raw `message`, exception, stack, token, parola, payload veya özel profil yok. Türkçe kullanıcı metni yalnız presentation mesaj eşleme kaynağında; domain/hata sınıfı UI metni oluşturmaz. Bilinmeyen fieldErrors için güvenli genel mesaj; ham provider metnini UI'ya yansıtma yok.
- Retry ne `Result` ne de AppFailure'ın her çağrıda otomatik yaptığı işlemdir. Use case/işlem orkestrasyonu PDD-07 ve PDD-11 endpoint kabul/reconcile sözleşmesine göre karar verir: istek güvenilirce kabul edilmiş olabilir, aynı operationId korunur; tekrar kullanıcı niyeti veya otomatik retry eşiği önceden belirlenir. Auth/role/validation/quota/deletion gibi hatalar için blind retry yok.

### 3.3. Riverpod provider, controller ve UI state standardı

**Önerilen tek state/DI yaklaşımı:** Riverpod manuel provider tanımı, code generation yok (özellikle `riverpod_generator`, `build_runner` sırf state için eklenmez). Sürüm kararı sonraki paket bölümünde, kullanılacak kesin API o sürümle doğrulanacak. PDD-03 composition root ilkesi ve Bölüm 2'deki `app/di/<feature>_providers.dart` yalnız wiring; controller kendi `presentation/controllers` dizininde.

| Kullanım | Standart |
|---|---|
| Repository, data source, use case, clock | `Provider<T>` ile constructor injection; alanın tipi açık, override edilebilir |
| Ekran/feature controller | `Notifier<FeatureState>` + `NotifierProvider`, immutable state; async işlemler controller metotları (genelde `Future<void>`) |
| Girdi kimliğine bağlı controller | Gerekli ise `family` + otomatik dispose, UID/sessionId/route parametresi açık; tam aile anahtarı promptta |
| UI'da state tüketimi | `ConsumerWidget` (varsayılan), widget lifecycle gerçekten gerekiyorsa `ConsumerStatefulWidget`; render için `ref.watch`, event için `ref.read(provider.notifier)` |
| UI effect | `ref.listen` ile bir kez navigation/snackbar vb.; build içinde işlem/yan etki başlatma yok |
| State lifecycle | Ekrana ait controller otomatik dispose varsayılan; app access/session ve onaylı UID scoped sync gibi uzun ömürlü servisler ayrı gözden geçirilir, logout/UID değişiminde temizlenir |

- Controller initial `build()` deterministik immutable state üretir ve gereken bağımlılıkları alır; Firebase/HTTP çağrısı, form mutation ya da rastgele veri üretimi build içinde yapılmaz. İlk veri yükleme ekran için açık lifecycle tetikleyicisiyle bir defa `load()` (ör. ConsumerStatefulWidget ilk frame, `ref`/context hâlâ geçerliyken); yeniden yükleme/tekrar açık kullanıcı eylemi veya sözleşmeye uygun refresh. Controller `load` eşzamanlı tekrar güvenli, gereksiz rebuild çağrısıyla yeniden ağ isteği atmaz. Salt veri derivation için saf `Provider`/`select` kullanılabilir; ayrı global mutable state veya ikinci state management yok.
- Her controller state'i `final class <Feature>State` veya gereken birbirini dışlayan dallar için `sealed class <Feature>State` ailesi, açık typed alanlar ve immutable değer eşitliği. Tek biçim için standart read status enum (`initial`, `loading`, `success`, `empty`, `error`, `offline`); her feature yalnız uygulanabilir durumları kullanır, kısıtlı/guard state app access kaynaklı ayrıdır. Mutation durumu ayrı `idle / submitting / succeeded / failed` ve gerekirse güvenilir `pendingSync` (bireysel offline için) / backend kabul `pending` durumları; read başarılı diye mutation tamamlandı sayılmaz. Daha önce izinli veri yalnız sözleşme izin veriyorsa refresh/error sırasında korunur; yeni başarı durumu değil. Örn. `loading` sırasında sahte başarı sayısı veya demo soru yok. Tam state alan/tip/transition matrisi her ilgili promptta. İki ajan farklı boolean flag kombinasyonuyla çelişkili state hatası üretmesin: `isLoading/isSuccess/isError` bağımsız kaynak olarak tutulmaz, okuma durumundan türetilir.
- Controller aynı anda tek ilgili mutasyon ve aynı operationId/parametre ile tekrar. `submitting` sırasında çift tıklama yeni request yaratmaz; farklı işlemler için concurrency sözleşmesi promptta. Read yarışlarında request generation/ID ve geçerli UID/parametre kontrolü; geç gelen A ders yanıtı B ders state'ine yazılmaz. Logout/suspend/UID değişimi/route disposal sonrası önceki işlem UI effect veya state yazmaz. Uygulanmış mutasyonun geç dönmesi iptal edilmiş sayılamaz: yeni yetkili bağlamda gerekirse güvenilir sonuç reconcile; işlem silme/tekrarı keyfi değil.
- Controller `BuildContext` almaz, çağıran UI'ya navigation nesnesi/dependency taşımaz. State değişikliği ve tekil effect kimliği ile UI kararını görünür kılar; aynı state yeniden render olunca aynı snackbar/route push tekrarlanmaz. Effect yalnız izinli güncel oturum/route ile bir defa tüketilir. UI async gap sonrası `context.mounted` kontrolü; controller ref dispose kontrolü ve generation guard, `ref.onDispose` ile timer/listener/subscription iptali. Dispose sırasında güvenilir veri silme/yeni business mutation başlatılmaz; UID temizliği açık app orchestration usecase'inde.
- Form text controller/focus/loading lifecycle widget sahipliğinde, dispose edilir; password/OTP gibi gizli veri global provider state, log, cache ve analytics'e yazılmaz. Gerektiği süre için yalnız geçici memory ve Auth SDK çağrısı. Ekran local görsel state (focus/obscure toggle vb.) Flutter widget state olabilir; asıl iş ve async state controller'da. Testte `ProviderScope`/`ProviderContainer` override ile fake use case/clock, teardown, state sequence ve effect sayımı PDD-08'e göre.

### 3.4. GoRouter ve merkezi erişim guard'ı

- Tek GoRouter instance `lib/app/routing/app_router.dart`; route name/path sabitleri `app_routes.dart`, saf redirect kararı `app_redirect.dart`. `MaterialApp.router`; ayrı navigation paketi, widget içinde bağımsız auth redirect veya yeni rota adı eklenmez. Route adı PDD-05 UI kimliğinin lower-case tireli hali: `ui-auth-002` → `/login`, `ui-practice-002` → `/practice/session/:id`. Prototip `question`, `home` gibi template adları route name değildir. UI-AUTH-001 launch state ve sistem hata/bakım durumları PDD-05 sayım dışı; 26 ekranın sayısını artırmak için dummy route yok. Açılış/guard state gösterimi kurulum promptunda tam path/shell yapısıyla sabitlenir.
- Beş tab root: `/home`, `/practice`, `/duel`, `/league`, `/profile`; ortak `ShellRoute` ile yalnız PDD-05'in tab bar görünmesini istediği root ekranlarda. Tam ekran soru, sonuç/inceleme ve güvenli Auth/sistem durumları gerektiğinde root navigator; shell'in altından gizlenerek eski korumalı widget'ı tutma yok. Sekme değiştirme adlandırılmış `go` (root replace), detay adlandırılmış `push` (PDD-05 geri dönüş kuralı), olağan geri `pop` veya sözleşmede güvenli dönüş. Auth/logout/hesap kısıtı/launch yönü replace; eski protected stack'e geri dönme yok. Özel akış (düello aktif oyun, pratik kilidi, sonuç) business durumu PDD-05/11'e göre route geçişine izin verir; gesture/geri tuşu kuralı atlamaz.
- Merkezi redirect senkron saf karar: state snapshot (Auth yükleniyor/güncel access/config/UID ve izinli offline durumu) → mevcut hedef/redirect. Redirect içinde callable/Firestore/Auth refresh veya state mutation başlatılmaz. App access orchestration ayrı controller/DI ile güvenilir `getSessionState`, config kontrolü ve güncel Auth sonuçlarını üretir. `refreshListenable` köprüsü veya onaylanan sürümün eşdeğer bildirimi aynı router instance'ını erişim state'i değişince yeniler; router her state değişiminde baştan oluşturulmaz. Listener kapatılır; aynı route'a döngü yok. Her protected route/deep-link ayrıca kaynak erişiminin güvenilir backend sonucunu bekler.

| Öncelik (ilk eşleşen) | Erişim kararı |
|---|---|
| Auth çözülmedi | UI-AUTH-001 açılış, korumalı veri yok |
| Auth yok / kalıcı geçersiz | Güvenli `/login`, izinli public kayıt/reset akışı; eski özel state/stack temizlenir |
| Silme job, eksik profil, status, role, tutarlılık, e-posta ve auth_time kontrolleri | Aynen PDD-06 3.4 3–10 sırası; ACCOUNT_DELETING/SUSPENDED/ROLE_NOT_ALLOWED ve tutarsızlık güvenli durum, PROFILE_REQUIRED `/register` kurtarma, EMAIL_VERIFICATION_REQUIRED `/verify-email`, SESSION_INVALID `/login` |
| READY adayı ama sistem kontrolü eksik/geçici ağ | Güvenli loading/retry/offline; normal modül ilk kez açılmaz. PDD-06 8'deki aynı-process/UID/installation ve geçerli lease ile izinli mevcut bireysel oturum istisnası ayrı; alt koşullar atlanmaz |
| ContractVersion geçersiz | Güvenli sistem hata/yükseltme sonucu PDD-11 11.6; normal modül durur |
| UPDATE_REQUIRED ve/veya MAINTENANCE | PDD-11 11.6 önceliği: UPDATE_REQUIRED birinci, sonra MAINTENANCE; izinli dar istisna işlemleri aynen korunur |
| READY + gerekli sistem kontrolleri geçerli | `/home` veya güvenli, izinli mevcut hedef; hedefe özel backend sahiplik/guard gerekli |

- Route parametreleri PDD-05/11 kimlik/indeks biçiminde typed parse; eksik/geçersiz hedef güvenli hata/geri dönüş. Özel DTO/cevap, parola, auth token, ham bildirim verisi ve rol iddiası `extra`, path/query, route stack'te taşınmaz; yalnız gerekli kaynak referansı, izinli veri yeni bağlamda güvenilir kaynaktan alınır. `extra` cold start veya deep link için gerekli veri kaynağı olamaz. Bildirim targetType/targetId yalnız bilinen izinli hedef allowlist, Auth ve güncel UID kontrolü, source permission; uygulama keyfi URL açmaz. Yetkisiz hedef güvenli lobi/home veya PDD-05'in ilgili durumuna döner; farklı hesaba özel bildirim görünmez.
- Guard state ve route UI kararı istemci güvenlik katmanı değildir; PDD-06 ve PDD-11 backend kontrolü her istekte bağımsız. Firebase Auth geçici ağ hatası kalıcı SESSION_INVALID varsayılmaz. Force update/maintenance gösterimi UI durumlarıdır; mevcut aktif işlerin güvenilir server kararına PDD-11 11.6 istisnalarıyla uyulur. İzinli aynı-process offline devam dışında özel yeni veri başarılıymış gibi gösterilmez.

### 3.5. İlk kabul testleri (aday, mevcut PDD testlerine ek teknik kontrol)

Kesin test ID, dosya/imza, fixture ve komut ortak temel/feature setup promptunda yer alacak; aşağıdaki teknik kriterler test kanıtının yerine geçmez. PDD-08 test katmanı ve PDD-09 eşleştirmesi zorunludur.

| Davranış | Beklenen |
|---|---|
| Geçerli DTO, bozuk tarih/enum/eksik required alan | Geçerli DTO eşdeğer entity; bozuk veri Failure/invalidResponse, korumalı başarı yok |
| Result success, known business error, missing details/unknown code | İki dal işlendi; doğru güvenli hata, UI'ya raw log/mesaj taşınmadı |
| Immutable collection/deep equality/copyWith | Caller'ın mutable koleksiyonu değişince entity/state değişmez; eşit değer eşit hash; nullable field açık temizlenebilir |
| Start ve çift CTA / geç gelen yanıt | Tek mutasyon, sabit operationId; eski parametre ve UID sonucu state'e yazılmaz |
| Dispose veya logout esnasında async dönüş/timer | Yeni state ve effect yok; abonelikler kapanır, güvenilir mutation gerekirse reconcile edilir |
| Auth, e-posta, profile, suspended/deleting ve admin role sınırları | PDD-06 3.4 sırası; yetkisiz UI açılmaz; geçersiz oturum eski stack'ten geri gelmez |
| Düşük build + bakım, bilinmeyen route/deep link, offline/cold start | Update öncelikli; güvenli hedef/ret; izinli offline istisna dışında yeni protected işlem yok |

Resmî teknik referanslar:
- [Dart sealed class ve class modifiers](https://dart.dev/language/class-modifiers)
- [Riverpod (Async)NotifierProvider](https://docs-v2.riverpod.dev/docs/providers/notifier_provider)
- [Riverpod disposal](https://riverpod.dev/docs/concepts2/auto_dispose)
- [GoRouter redirection](https://pub.dev/documentation/go_router/latest/topics/Redirection-topic.html)
- [Flutter BuildContext.mounted](https://api.flutter.dev/flutter/widgets/BuildContext/mounted.html)

Bu bölüm önerdiğimiz tip ve uygulama kuralı tasarımıdır; seçilecek kesin paket sürümleri, kod ve gerçek testler henüz yoktur.

## 4. Firebase Functions / TypeScript backend standardı — ONAYLANDI

Proje sahibinin 27 Aralık 2026 tarihli devam onayıyla backend katmanları, doğrulama, transaction/idempotency, exact hash vektörleri ve güvenli log standardı kabul edildi.

Cloud Functions 2nd gen HTTPS callable, TypeScript ve Firebase Admin SDK ile mevcut PDD-03/04/06/11 sınırları korunur. Bu bölüm ayrı REST sunucusu, Docker/VPS, yeni koleksiyon, yeni auth sistemi, ek admin paneli veya gerçek servis/plan açmaz. İstemci ve backend tarafı aynı PDD API sözleşmesini uygular; backend otoritesini Flutter state'e devretmez.

### 4.1. Backend feature-first dosya yapısı ve katmanlar

Örnek dizin ağacı (yürütülebilir kod değil, ilgili görevde kesin dosya/imza listesi verilir):

```text
functions/
├── package.json
├── package-lock.json
├── tsconfig.json
├── src/
│   ├── index.ts
│   ├── core/
│   │   ├── config/
│   │   ├── firebase/
│   │   ├── auth/
│   │   ├── errors/
│   │   ├── validation/
│   │   ├── transport/
│   │   ├── idempotency/
│   │   └── utilities/
│   └── features/
│       ├── auth/
│       ├── home/
│       ├── practice/
│       │   ├── callables/start-practice-session.ts
│       │   ├── contracts/practice-contracts.ts
│       │   ├── services/practice-service.ts
│       │   ├── repositories/practice-repository.ts
│       │   └── domain/practice-selection.ts
│       ├── duel/
│       ├── league/
│       ├── profile/
│       ├── achievements/
│       ├── ai-explanation/
│       ├── notifications/
│       ├── system/
│       ├── admin/
│       └── content-studio/
└── test/
    ├── unit/
    ├── rules/
    ├── integration/
    ├── fixtures/
    └── helpers/
```

| Katman | Sorumluluk ve bağımlılık |
|---|---|
| `index.ts` | Açık, isimli Firebase function export listesi; SDK initialize/composition, iş kuralı yok. PDD-11'de olmayan callable export edilmez; wildcard export ve otomatik tüm dosyaları deploy etme yok. |
| `callables/` | PDD-11 isimli 2nd gen `onCall` handler; güvenilir ortak wrapper, typed sözleşme, guard ve service çağrısı. İş kuralı veya doğrudan Firestore belge güncellemesi burada değil. |
| `contracts/` | Endpoint request/payload/response DTO, parser/validator ve izinli alanlar; SDK DocumentSnapshot veya raw provider cevabı dış API tipi değil. |
| `services/` | Use case/iş akışı; yetki, kaynak sahipliği, current state, limit, domain hesap, transaction/idempotency, çıktı mapper ve gerekli dış servis/worker koordinasyonu. |
| `repositories/` | Firestore path/query/document mapper, typed read/write ve transaction portu; servis kararını atlayarak iş kuralı veya bağımsız mutasyon yapmaz. |
| `domain/` | Saf TypeScript iş kuralı, immutable giriş/çıkış tipleri (soru seçim, skor, puan, süre, kota hesapları); SDK, ağ, env veya logger import etmez. |
| `workers/` (gerektiğinde) | İç trusted trigger/scheduler/worker adapter, tekrar/lease/sahiplik sözleşmesi; yalnız izinli service'i çağırır. `resolveDuel`, kota telafisi gibi internal iş normal USER callable olarak publish edilmez. |
| `core/` | Ortak teknik adapter, Auth/validation/error/clock/key/idempotency/transport ve güvenli config. Feature, Admin web UI ve Flutter import etmez; domain'in kullandığı alt yordam SDK'dan ayrıdır. |

- Akış: `onCall` → ortak güvenlik/transport + typed payload parser → feature service → saf domain kuralı + repository (`Transaction` gerektiğinde aynı handle) → izinli DTO → güvenli success/error zarfı. Feature servis `onCall` ve `HttpsError` ile bağımlı olmaz; iç trigger aynı iş kuralını reuse eder. Feature A diğer feature'ın callable'ını ağdan tekrar çağırmaz, iç repository'sine keyfi erişmez. Birden fazla koleksiyona atomik yazım gerektiren işlerde ilgili task exact service/port, path/alanlar ve tek transaction sınırını belirler. Sadece onaylı ortak saf domain contract/port ortaklaştırılır; iki ayrı feature'ın skor/istatistik/AI kota/formül implementasyonu olmayacak.
- Firebase Admin SDK initialize tek app composition noktasında idempotent; SDK warm invocation reuse edilebilir ama request başına UID, tenant, role, operationId, transaction ve payload yerel immutable context'te; module scope içinde kullanıcının özel mutable state'i, response cache, admin yetki bayrağı veya transaction yok. SDK/repository, saat, UUID, RNG, provider ve FCM adapter inject edilebilir. Production güvenlik kontrolü fake sağlayıcıya veya test flage göre bypass edilmez. İlk görev yalnız gerekli klasörleri açar; mevcut İçerik Stüdyosu yeniden yazılmaz, service principal şeması ve bağlantı yöntemi PDD-11 12.7 açık kararıdır.
- TypeScript `strict` ve explicit input/output tipleri: `unknown` dış sınırda, runtime doğrulamasından sonra typed model. `readonly` alan, `ReadonlyArray<T>`, salt okunur map/record; immutable saf fonksiyon ve defensive copy, veri erişimi async/await. Geniş `any`, `as unknown as X`, non-null assertion, `@ts-ignore`, lint kapatma, gerçek hata saklamak için cast yasak. `as` yalnız guard/parse sonrası gerçekten gerekli kanıtlı SDK sınırında. `Promise` await veya explicit return; güvenilir tamamlanmadan response ve fire-and-forget mutation yok. Kesin tsconfig/module target, lint/format ve runtime sürümü sonraki paket kararında.

### 4.2. Ortak callable istek, yetki ve çıktı sözleşmesi

Ortak transport tipleri `core/transport/callable-contract.ts` (şekil, mevcut PDD-11 sözleşmesi):

```ts
interface CallableEnvelope<TPayload> {
  readonly contractVersion: 1;
  readonly operationId: string | null;
  readonly client: {
    readonly platform: 'ANDROID' | 'IOS' | 'WEB';
    readonly buildNumber: number | null;
  };
  readonly payload: TPayload;
}

interface CallableResponse<TData> {
  readonly contractVersion: 1;
  readonly operationId: string | null;
  readonly serverTime: string;
  readonly data: TData;
}
```

Bu type'lar deserialization doğrulaması değildir. `request.data` başlangıçta `unknown`, parser doğrulamadan sonra typed input. Erişim türü ve mutasyon/okuma sınıflandırması PDD-11'e göre her function'ın server-side tanımında açık; istemci platform/role parametresi ile endpoint policy seçemez. SDK'nın kendi protokolünde doğrulanan auth context ile ek güncel Auth/revocation kontrolü ayrı; bütün guard ve uygulama hata öncelikleri PDD-06 3.4, 6, 9–10 ve PDD-11 2.5/11.6.

| İşlem sırası | Kesin kural |
|---|---|
| 1. Transport ve app check | Callable SDK protokolü; PDD-06 onaylı dev/release attestation/enforcement aşaması. Eksik/invalid App Check enforcement açıkken ret; token kullanıcı kimliği değildir. SDK'nın protokol seviyesindeki ret kodlarının uygulama zarfından önce oluşabileceği kabul edilir. |
| 2. Auth + hesap guard | Backend doğrulanmış UID, token revocation/güncel Auth/e-posta, profile, deletion lock, role/status/auth_time eşiği. Normal ACTIVE USER, APP_ADMIN ve sınırlı auth erişimleri ayrı. Client UID, role ve build iddiası yetki kanıtı değil. |
| 3. Sözleşme ve sistem | Auth/hesap guard'ın izin verdiği çağrıda zarf ve contractVersion kontrolü, config/build/UPDATE_REQUIRED → MAINTENANCE önceliği, endpoint'in açık istisnası PDD-11 11.6. Uygulama içi önceliğin tersine hata sızdırma yok. |
| 4. Payload doğrulama | Alan whitelist, tip/biçim/sınır, enum/nullable, operationId (mutation canonical UUID v4, read null). Hata: ilgili sabit appCode ve izinli fieldErrors. Mutasyon/harici çağrı yok. |
| 5. Kaynak ve iş kuralı | Kaynak sahipliği/katılımcı/rol, aktif kayıt/version, lifetime, deadline, kota/rate limit, işlem tekrar kaydı; yarışa duyarlı koşullar aynı transaction içinde güncel veri ile. Replay de yeniden erişim kontrolüne tabi; eski başarı yetki vermez. |
| 6. Uygulama | Onaylı domain ve transaction/worker; güvenilir server zamanı/kimlik; yalnız izinli alanları yaz. |
| 7. Çıktı | Commit veya güvenilir PENDING kabul durumu sonrası PDD-11 typed DTO/zarf, hata halinde güvenli HttpsError. DTO allowlist / owner yeniden kontrolü gerekiyorsa sonuç oluştururken. |

- `createUserProfile`, `getSessionState` ve reauth sonrası `requestAccountDeletion` normal USER guard'ın dar istisnalarıdır; kendi PDD-06/11 önkoşulları korunur, doğrulanmamış veya profil eksik hesaba modül yetkisi verilmez. Ayrı Content Studio güvenilir service kimliği USER/APP_ADMIN guard'ı devralmaz. Admin paneli USER token ile admin callable çalıştıramaz; app role canonical users belgesinden, client-provided role/claims veya e-posta allowlist'inden değil. Auth token iptal/güncel kayıt doğrulaması secure adapter'da, ilgili güvenilir Authorization bağlamından; ham token loglanmaz.
- Parser: `typeof`/null/array ayrımı ile JSON plain object ve own key'leri doğrula (prototype/inherited property ile yetki veya input alma yok); zorunlu alanların hepsi mevcut, ekstra alan yok, yalnız tanımlı nested object/array, integer için `Number.isSafeInteger` ve range, number için finite, string için PDD regex/uzunluk/normalizasyon. Boş string/eksik/null birbirine dönüşmez; `parseInt`, `Boolean(input)` veya kör truthy coercion ile yanlış tip kabul etme yok. Endpoint'in type/interface'i runtime parser ile birebir, ortak helper'lar küçük saf işlev; ilk sürümde elle typed validator varsayımı, yeni Zod/Joi/schema paketi ayrı onay gerektirir. Endpoint'in açık normalize kuralı dışında trim, case fold, Unicode vb. uygulanmaz.
- Yanıt mapping izinli alanları açıkça tek tek seçer; `snapshot.data()` spread, ham auth record/Storage metadata/solution/AI provider cevabı veya tüm Firestore belge projection döndürülmez. Public ve private DTO ayrı, permission filtrelemesi UI'da bırakılamaz. `serverTime`: PDD-11 UTC ISO 8601 ms Z ve güvenilir clock; timestamp domain iş alanı ayrı; kalıcı Firestore alanı Timestamp. Web istemci aynı DTO kullanır.

### 4.3. Ortak backend AppError ve güvenli hata eşlemesi

`functions/src/core/errors/app-error.ts` → `AppError` (typed Error, internal taşıma değil); server code merkezi `AppCode` string literal union veya enum, **wire değerleri uppercase PDD-11**. Ortak `appCode → HttpsError code` tablosu PDD-11 2.4 ve modül özel kodlarından çıkarılır (type uygunluğu derleme kontrolü). Güvenli detay şekli PDD-11:

```ts
interface AppErrorDetails {
  readonly appCode: AppCode;
  readonly operationId: string | null;
  readonly fieldErrors: Readonly<Record<string, string>>;
  readonly retryAfterSeconds: number | null;
}
```

- `fieldErrors` yalnız ilgili endpoint izinli alan/adı ve sabit güvenli kod, alan hatası yoksa `{}`. operationId ancak doğrulanmış UUID/sözleşmedeki etkili işlem, aksi halde null. RetryAfter yalnız onaylı nonnegative saniye. `AppError` güvenli kod/metadata taşır; raw exception, private query parametre, token, user supplied text veya provider response body detaylara eklenmez. `HttpsError` yalnız ortak callable boundary'de oluşturulur; domain/repository kendi transport code veya HTTP response yazmaz. Özel callable hatası PDD-11'den alınır. `OPERATION_ID_REUSED` örn. `failed-precondition`, `INVALID_INPUT` → `invalid-argument`, `ROLE_NOT_ALLOWED` → `permission-denied`.
- Bilinmeyen beklenmeyen exception: güvenli `INTERNAL_ERROR` (internal), yan etkisi belirsizse retry otomatik değil, transaction/operation sonucu reconcile edilir. Geçici backend/network durumunu uygun code olarak ayrı eşle; kullanıcıya başarı, stack trace veya hata implementation detayı dönmez. Cloud görev/worker istisnaları kendine ait güvenilir retry/terminal/telafi akışına gider; başarı gibi swallow edilmez. VerifyIdToken/provider hatasında gerçekten kalıcı geçersiz kimlik ile geçici altyapı hatası ayrılır. Her izinli code için hazırlanan unit test mapping; yetki veya input hatası sonrası mutasyon/harici provider çağrısı olmadığını integration test doğrular.

### 4.4. Transaction, tekilleştirme ve kanonik hash

Firestore-only işlerde atomik read/modify/write, `api_operations`, kaynak durumu ve gerekli sayaç/yan etki kayıtları aynı transaction'a dahil edilir. Kullanılan SDK callback tekrar çalışabilir: bütün gerekli okumalar yazmalardan önce yapılır, her denemede race-sensitive durum/validasyon ve güvenilir clock tekrar okunur. Kaynak için UUID/RNG üretimi bir mantıksal istek için gereksiz tekrar etmemeli; seçilen sıra/version yalnız başarılı commit ile kesinleşir. Dış servis I/O (OpenAI, FCM, Storage, Auth mutation/e-posta) transaction callback'inde yok. Firestore ve dış servis arasında tek ACID transaction varsayılmaz. Read'in başarısı commit değildir. Repository transaction handle alır, nested/ayrı transaction içinde asıl işlemin bir parçasını commit etmez. Basit batch yalnız güncel document state üzerinde read-modify-write gerektirmeyen ve iş sözleşmesinin gerçekten izin verdiği atomik write setinde.

- Güvenilir işlem kaydı `key("api-operation", actorUserId, operationId)`; PDD-04 14.2 ve PDD-11 5 kanonik. Aynı actor/UUID aynı endpoint/contractVersion/normalized payload → var olan izinli sonuç/referans, tekrar business mutation veya yeni puan/AI kotası/bildirim yok. Farklı endpoint veya payload/contractVersion → `OPERATION_ID_REUSED`. Terminal veya PENDING tekrarları ilgili PDD-11 endpoint sözleşmesine göre, kaynak sahipliği yeniden doğrulanır; timeout gibi taşıma hatası otomatik terminal FAILED değildir. Başarılı işlem kaydını sonradan delete ederek tekrar işleme alma yasağı; retention/deletion PDD-06/11 dışına çıkmaz.
- Dış yan etkiler için onaylı mevcut state machine/lease: önce güvenilir rezervasyon/PENDING, dış I/O ayrı, güncel lease/UID/generation/expiry kontrolü ile final state/telafi ve idempotent worker. Örn. AI `ai_requests` rezervasyonu ikinci kotaya dönüşmez; FCM için belirli tekil domain notification event (cihaz teslimi exactly-once garantisi değildir); Storage avatar generation ve pointer çakışması PDD-06 7. Dış sağlayıcı ücretini geri alma veya her koşulda tek teslim garantisi yoktur. Yeni outbox koleksiyonu/harici queue/scheduler endpoint'i kendi başına icat edilmez; ilgili modül görevi tanımlı mevcut tasarımı kullanır veya açık karar ister.

#### 4.4.1. Ortak key helper

`functions/src/core/idempotency/key.ts` için önerilen kesin imza: `key(namespace: string, ...parts: readonly (string | number)[]): string`. Sayısal part yalnız safe integer, normal onluk ve baştaki sıfır yok; string değiştirilmez, sayı `-0` normal `0`. Bütün bileşenler Unicode scalar dizisi olarak geçerli string; geçersiz Unicode surrogate dizisini sessiz replacement ile farklı ID'ye dönüştürme. Her parçanın UTF-8 bayt uzunluğu `Buffer.byteLength(part, 'utf8')`, ASCII uzunluk + `:` + UTF-8 bayt dizisi; hiçbir separator veya newline yok. `node:crypto` SHA-256 ve lowercase hex 64 karakter; yeni hash paketi yok. PDD-04 örneği doğrulandı, yeni Türkçe Unicode vektörü eklenmiştir:

| Fixture girdi | Hash girdisi | SHA-256 hex |
|---|---|---|
| `key("practice-answer", "session-1", 0)` | `15:practice-answer9:session-11:0` | `052a2ddc9af7d8b5f5044cc2ab6ab125422312b5690cc000b3432f4728f9290c` |
| `key("example", "Türkçe", 0)` | `7:example8:Türkçe1:0` | `9434221d0294827436be9bd07b1cc1d68ce43f848f0480c4068a99a34d8490c7` |

İkinci vektör sadece Unicode UTF-8 test girdisi, production doc namespace eklemiyor. Dokümandaki byte/hash değerleri hesaplandı; gerçek TypeScript helper henüz yazılmadı/test edilmedi.

#### 4.4.2. Payload hash helper

`core/idempotency/payload-hash.ts`: `payloadHash(functionName: string, contractVersion: number, payload: JsonObject): string`. JsonObject = yalnız doğrulanmış JSON primitive/null, array ve plain object değerlerinden oluşan recursive readonly tip; undefined, function/symbol, bigint, Date, SDK Timestamp, non-finite veya unsafe integer kabul edilmez. Girdi endpoint whitelist ve type parser'ın **normalize edilmiş** payload'ı; yalnız endpointin onaylanmış normalizasyonu uygulanır. Meta `operationId`, `client`, auth/UID ve server clock hash içine girmez. Aynı actor kimliği zaten key ile kapsamlanır.

Kanonik serializasyon:

1. Kök nesne `{contractVersion, functionName, payload}` (tam alan adları); UTF-16 code-unit artan lexicographic sıralama (localeCompare değil) ile her object own key recursive sırala. Number görünümlü key'lerin JS object enumeration sırasına düşmemek için object JSON metni sıralı escaped `key:value` parçaları ile birleştirilir, sort sonrası sıradan `JSON.stringify(object)`'e güvenilmez. Array sırası aynen kalır.
2. JSON string/key escaping ve numeric gösterim ECMAScript `JSON.stringify` primitive çıktısı; `null`, `true`, `false` literal; `-0` → `0`. JSON whitespace, BOM veya final newline yok. İçerik UTF-8 ve SHA-256 → lowercase hex.
3. PDD-04/11 anlamlı wire payload alanları dahil; `null` ile absent birbirinden ayrıdır (absent ancak endpoint contract izin veriyorsa). Şema dışı alan veya non-JSON değer önce reject, hash için sessiz silme yok.

Sentetik normalleştirilmiş istek: `startPracticeSession`, contractVersion=1, payload={topicId:null, requestedCount:5, courseId:"course-test-a"}. Kanonik byte dizisi (tek satır, newline yok):

```json
{"contractVersion":1,"functionName":"startPracticeSession","payload":{"courseId":"course-test-a","requestedCount":5,"topicId":null}}
```

| Vektör | Beklenen SHA-256 |
|---|---|
| Yukarıdaki payload ve aynı payload'ın farklı object key sıralı hali | `052886a5a4fc48a7167cc5e09a9191c5e0ae20d3013c42692c378385f787ea2f` |
| Aynı içerik, requestedCount=10 | `88af51808488d6751a0101411dc72c0c6917c713e06559fb7ed6c5bcbdc81731` |

Bu iki byte vektörü bağımsız SHA-256 hesaplamasıyla elde edilmiştir; canlı API ve test sonucu değil. İç nesne sıralaması, array sırası/değer değişimi, Unicode, invalid field, farklı endpoint/version ve aynı UUID replay testleri fixture ile eklenir. Onaylı kök alan biçimi PDD-11 Bölüm 5 hash sözleşmesini somutlaştırır; PDD-04/11 referansları bu bölüme bağlanır.

### 4.5. Security Rules, secret ve log kodlama standardı

- `firestore.rules` ve `storage.rules` repo kökünde, PDD-06 kanonik allowlist varsayılan deny. Tüm 37 Firestore türü ve bilinmeyen path, yetkili catalog G/L ve sadece `app_config/mobile` anonim get istisnası; hiçbir istemci iş verisi yazımı açılmaz. Storage yalnız onaylı staging create ve şartlar; published read/list/write kapalı. Broad wildcard allow, admin client write kısayolu veya test-only Rules bypass yok. Admin SDK Rules'u atladığı için güvenilir server guard ve IAM ayrı doğrulanır; bütün güvenlik testi yalnız Rules testi değildir.
- Firebase ortam config ve Admin SDK'ya giriş tek `core/config` / `core/firebase` modülünden. `local`, `dev`, `prod` açık ortam/project ID eşleşmesi; local emulator host yokken cloud fallback yok; CI prod credentials ve gerçek OpenAI/FCM yok. Secret Manager'da yalnız gereken Function'a bind edilen anahtar (ör. AI provider); gerçek secret source/Flutter/web, Git, test fixture, config example veya logda olmaz. Geliştirme dummy değerleri ayrı local config; actual secret, project/bölge/plan/IAM ayarı ve deployment ayrı proje sahibi onayında. No yeni sunucu satın alma/ücretli servis etkinleştirme.
- Güvenli structured operasyon logu ortak `core/utilities/logger.ts` üzerinden: PDD-06 10.5 izinli sabit function adı, server timestamp, outcome, güvenli errorCode ve varsa doğrulanmış rastgele operation/correlation ID. Log severity sabit; `console.log(request)`/`JSON.stringify(raw error)` gibi dump yasak. UID/e-posta/parola/token/solution/avatar, AI içerikleri ve tam request/response loglanmaz. Teknik diagnostiğe gerekirse yalnız güvenli hata sınıfı/izleme kimliği; ham stack dışarı çıkmaz. Admin audit iş kayıtları PDD-04/06/11'in ayrı, erişim kontrollü sözleşmesidir; operasyonel log yerine kişisel audit alanı kullanma yok.
- İstemci güvenilir süre, skoru, rolü, planı, AI kotasını yazamaz. Soru seçimi, answer lock, LP, expiry, bildirim ve kota hesaplama saf domain/transaction testleri PDD-08. Worker ve admin endpoint yeni yetki veya koleksiyon yaratmaz; öğrencinin ödevi için sade admin kapsamı değişmez.

### 4.6. Backend kabul kriterleri (aday)

| Senaryo | Beklenen |
|---|---|
| Yanlış tip, extra property, yanlış UUID/contractVersion, eksik zorunlu alan | PDD-11 güvenli hata; hiçbir mutasyon/provider çağrısı yok |
| Geçerli Auth fakat kısıt/yanlış role, farklı actor'ın kaynağı | PDD-06 geçerli ret; ham kaynak/özel veri yok |
| Tek normal Firestore-only mutasyon, transaction conflict/retry | Güvenilir atomik değişim ve doğru `api_operations`; çift sayaç veya kaynak yok |
| Aynı actor/UUID/payload (object key sırası farklı dahil) | Aynı güvenilir referans, ikinci mutation yok |
| Aynı actor/UUID, farklı endpoint veya payload | `OPERATION_ID_REUSED`, kayıt değişmez |
| Unicode key/hash vektörleri, nested payload, array sırası | Kesin vektörler eşit, semantik fark hash değiştirir |
| Dış sağlayıcı başarısı/hata/retry/geç worker sonucu | PDD-11 lease/state/expiry ve tek güvenilir sonuç/telafi; duplicate business side effect yok |
| Unknown exception ve hassas input/log denemesi | Güvenli `INTERNAL_ERROR` veya izinli kod; secret/PII/stack/SQL-benzeri raw hata sızmaz |
| Rules ve callable role/owner negatifleri, test ortam guard | PDD-08 Rules/integration ayrı geçer; production I/O yok |

Kesin test dosyaları, TC eşlemesi ve çalıştırma komutları PDD-08/uygulama promptu ile. Bu aşamada sadece hash test vektörleri hesaplandı; TypeScript helper, Firebase Functions, Rules veya gerçek test çalıştırılmadı.

Resmî teknik referanslar:
- [Firebase callable Functions](https://firebase.google.com/docs/functions/callable)
- [Firestore transaction ve batch](https://firebase.google.com/docs/firestore/manage-data/transactions)
- [Firestore Security Rules](https://firebase.google.com/docs/firestore/security/get-started)
- [Cloud Functions environment/secret](https://firebase.google.com/docs/functions/config-env)

## 5. Toolchain, paketler ve tekrarlanabilir kurulum — ONAYLANDI

Proje sahibinin 27 Aralık 2026 tarihli devam onayıyla referans toolchain, exact paket adayları ve aşamalı kurulum protokolü kabul edildi; gerçek uyumluluk, lockfile ve kurulum kapısı hâlen açık.

### 5.1. Mevcut makine envanteri ve seçilen referans sürümler

27 Aralık 2026, repo HEAD 47060ad üzerinde yalnız yerel araç envanteri okundu. Kullanıcının diğer projeleri (özellikle Hatora) korunur; sistemdeki global Node, Java, Flutter veya Flutter SDK cache'i değiştirilmez. CLI denemesinde Flutter SDK Homebrew cache yazımı sandbox tarafından engellendi; sürümü SDK cache metadata ve Git revision üzerinden doğruladık, `flutter doctor`, `pub get`, build veya Firebase emulator çalıştırabildiğimizi iddia etmiyoruz. Aşağıdakiler önerilen exact başlangıç sürümleridir; çözümleme ve gerçek kurulum kanıtı sonraki setup promptuna aittir.

| Araç | Bu makinede gözlenen | Karine için önerilen referans |
|---|---|---|
| Flutter stable | 3.47.5, SDK metadata, revision `6a19cca56475dbfba1478ee68d7bd0c2ef891da1` | 3.47.5 aynı revizyon (Flutter SDK upgrade yok) |
| Dart | SDK'da 3.13.4 | 3.13.4 (Flutter ile birlikte; ayrı Dart upgrade yok) |
| Node.js | 26.9.0 | 22.24.0 LTS; yalnız Karine Functions/local/CI, Firebase runtime `nodejs22` |
| npm | 11.19.1 | 10.9.9 (Node 22.24.0 ile gelen npm) |
| Java | Temurin 17.0.20.1 arm64 | Emulator için Temurin 25.0.5+8; Android Gradle JDK gereksinimi ayrıca Flutter template ile doğrulanır |
| Firebase CLI | PATH'te bulunamadı | `firebase-tools` 15.40.0, functions devDependency; global CLI zorunlu değil |
| FlutterFire CLI | PATH'te bulunamadı | 1.5.0 (yalnız gerekli Firebase bağlantı görevi sırasında) |
| Xcode | 27.3 (27C47) | Mevcut sürüm ilk iOS doğrulama referansı; platform build kanıtı açık |
| Android SDK | platform android-35, 36, 37.0 mevcut | Flutter 3.47.5 template + SDK/plugin/mağaza uyumuna göre exact compile/target SDK, AGP, Gradle, Kotlin ve NDK değerleri kurulacak projede kayda alınır; adb/sdkmanager PATH doğrulanacak |

Firebase resmî Functions dokümantasyonu Node 22 ve 20'yi desteklenen seçenekler olarak listeler; mevcut Node 26 Karine'nin production runtime'ı olarak varsayılmaz. Node 22.24.0 arşivindeki paket npm 10.9.9'dur. Firebase Local Emulator Suite güncel kılavuzu Node >=22 ve Java JDK >=25 ister; mevcut Java 17 emülatör referansı olarak yeterli değil. Temurin 25.0.5+8 güncellenmiş LTS dağıtımına göre adaydır. Gerçek emulator dosyaları/download ve tam çalışma doğrulaması ayrı kurulum adımı.

- Root `.nvmrc` içine `22.24.0` yazılacak; Node 22 sürümü Karine shell'i/CI içinde sürüm yöneticisi veya resmi yan yana kurulmuş dağıtımla seçilir. Node 26 global kaldırılmaz/üzerine yazılmaz; diğer repo/process'lerin PATH'i değiştirilmez. `functions/package.json`: `engines.node="22"`, `packageManager="npm@10.9.9"`; firebase.json runtime `nodejs22` ile aynı. Exact local/CI `node --version` ve `npm --version` çıktı kontrolü ayrıca, cloud-managed Node patch otomatik uygulandığından production'ın aynı patch olduğu garanti edilmez. SDK sürüm değişimi ayrı PR.
- `JAVA_HOME` ve PATH emülatör komutu/CI job için seçilen JDK 25'i gösterir; sistem Java 17 ve Android Studio/Gradle ortamı korunur. Gradle ile Firebase emulator JDK tek olmak zorunda değil. Birini diğerinin version gereksinimine zorlamak yerine per-task doğrulanır. Flutter SDK'nın executable sürüm kontrolü yapılamazsa kurulum BLOCKED, metadata varsayımıyla build PASS yok.
- Android 10 (API 29) ve iOS 15.0 önceki PDD-07/08 önerilen taban. Firebase Android genel kurulum min API 24, Firebase Apple 13 min iOS 15.0; diğer plugin/template/Flutter mağaza koşulları gerçek kurulumda kontrol edilir. Uyum olmazsa destek sınırı kullanıcı onayı olmadan yükseltilmez. iOS native dependency tercih Swift Package Manager (Flutter 3.44+ varsayılan SPM; Firebase Apple 13 SPM/binary, ayrıca CocoaPods 12.x fallback hattı mevcut olabilir). SwiftPM ile Apple SDK 13.3.0 için uyumlu plugin build ve çözülmüş Package.resolved doğrulanır; otomatik CocoaPods fallback'ini gizleme, versiyon zorlaması yok. Android ve iOS ayrı profile/release build/cihaz testleri açık.

Referanslar: [Flutter SDK arşivi](https://docs.flutter.dev/install/archive); [Node 22.24.0 arşivi](https://nodejs.org/en/download/archive/v22.24.0); [Node destek durumu](https://nodejs.org/en/about/previous-releases); [Firebase Functions runtime](https://firebase.google.com/docs/functions/manage-functions); [Emulator gereksinimi](https://firebase.google.com/docs/emulator-suite/install_and_configure); [Temurin sürüm notu](https://adoptium.net/news/2026/10/eclipse-temurin-17021-21013-2505-2701-available); [Firebase CLI release](https://firebase.google.com/support/release-notes/cli); [Firebase Android](https://firebase.google.com/docs/android/setup); [Firebase Apple](https://firebase.google.com/support/release-notes/ios); [Flutter SPM yapılandırması](https://docs.flutter.dev/tools/pubspec).

### 5.2. Flutter paket aday listesi (exact version, aşamalı kurulum)

Firebase paketleri tek uyumlu resmî FlutterFire BoM sürüm grubundan seçildi: **5.3.0 (14 Aralık 2026)**, Dart ^3.12.0, Flutter >=3.44.0; native Android 35.3.0, Apple SPM 13.3.0 / CocoaPods 12.19.3. Yalnız gereken plugin'ler, BoM'daki tüm paketler değil. Paket tabloları yayıncı release/package sayfalarındaki sürümlerdir; `pub get` ve cihaz build uyumu henüz doğrulanmadı. Yükleme aşaması ilgili PDD görevinin scope'udur.

| Paket | Exact aday sürüm | İlk kullanım / gerekçe |
|---|---:|---|
| [flutter_riverpod](https://pub.dev/packages/flutter_riverpod/versions/3.5.0) | 3.5.0 | Temel app DI, controller/state; manuel tanım |
| [go_router](https://pub.dev/packages/go_router/versions/18.2.1) | 18.2.1 | Temel merkezi route/guard |
| [flutter_svg](https://pub.dev/packages/flutter_svg/versions/2.6.0) | 2.6.0 | PDD-05 orijinal logo SVG kaynakları |
| [firebase_core](https://pub.dev/packages/firebase_core/versions/5.3.0) | 5.3.0 | Firebase bağlantı temeli |
| [firebase_auth](https://pub.dev/packages/firebase_auth/versions/7.2.0) | 7.2.0 | E-posta/şifre Auth |
| [cloud_firestore](https://pub.dev/packages/cloud_firestore/versions/7.3.0) | 7.3.0 | İzinli katalog/config okumaları, offline persistence politikası |
| [cloud_functions](https://pub.dev/packages/cloud_functions/versions/7.2.0) | 7.2.0 | Karine güvenilir callable işlemleri |
| [firebase_app_check](https://pub.dev/packages/firebase_app_check/versions/0.5.3) | 0.5.3 | App Check dev/release doğrulama görevi |
| [firebase_messaging](https://pub.dev/packages/firebase_messaging/versions/17.2.0) | 17.2.0 | Bildirim modülü |
| [firebase_storage](https://pub.dev/packages/firebase_storage/versions/14.2.0) | 14.2.0 | İzinli avatar staging; published direct read yok |
| [drift](https://pub.dev/packages/drift/versions/2.36.0) | 2.36.0 | Bireysel offline ve şifreli yerel DB |
| [sqlite3](https://pub.dev/packages/sqlite3/versions/3.9.4) | 3.9.4 | Drift native executor; sqlite3mc hook |
| [flutter_secure_storage](https://pub.dev/packages/flutter_secure_storage/versions/11.2.0) | 11.2.0 | UID/installation'ı izole anahtar muhafazası, parola değil |
| [path_provider](https://pub.dev/packages/path_provider/versions/2.1.7) | 2.1.7 | İzinli private storage dizini |
| [path](https://pub.dev/packages/path/versions/1.9.1) | 1.9.1 | Private path oluşturma (doğrudan kullanım gerekiyorsa) |
| [uuid](https://pub.dev/packages/uuid/versions/4.7.0) | 4.7.0 | PDD-11 operationId UUID v4; testte injected generator |
| [timezone](https://pub.dev/packages/timezone/versions/0.11.2) | 0.11.2 | İzinli yerel tarih gösterimi gerekiyorsa, server hesap otoritesi ayrı |
| [image_picker](https://pub.dev/packages/image_picker/versions/1.2.4) | 1.2.4 | Profil fotoğrafı güvenli native picker |
| [flutter_lints](https://pub.dev/packages/flutter_lints/versions/6.0.0) | 6.0.0 | devDependency, analyzer temel kuralları |
| `flutter_test`, `integration_test` | sdk: flutter | PDD-08 test stratejisi, ayrı dış sürüm yok |
| [drift_dev](https://pub.dev/packages/drift_dev/versions/2.36.0) | 2.36.0 | Offline veri şeması codegen devDependency |
| [build_runner](https://pub.dev/packages/build_runner/versions/2.17.2) | 2.17.2 | Yalnız Drift ve onaylı DB codegen aşaması; Riverpod codegen için değil |

Kaynak: [Firebase Flutter release notes / BoM](https://firebase.google.com/support/release-notes/flutter). Google/Apple Sign-in, premium satın alma, ads, analytics, crash telemetry, ayrı REST client, Freezed/Equatable/riverpod_generator, Firebase AI Logic (OpenAI çağrısı backend-only) ve ayrı bildirim/permission paketi varsayılan eklenmez. Gerçek ihtiyaç ve lisans/gizlilik uyumu varsa ayrı PDD görevi. `flutterfire_cli` yalnız canlı dev bağlantısına izin verilince `dart pub global activate flutterfire_cli 1.5.0` veya aynı pinli izole araç; uygulama dependency değil. CLI auth ve `configure` çalıştırması proje sahibinin onayına bağlı; local-only fixture geliştirme canlı proje oluşturma anlamına gelmez.

**Şifreli Drift kararı:** `sqlite3mc` ayrı Pub paketi değildir. Drift'in güncel native encryption kılavuzundaki `sqlite3` build hook kullanımı (pubspec workspace root):

```yaml
hooks:
  user_defines:
    sqlite3:
      source: sqlite3mc
```

PDD-06 Bölüm 8: aynı UID/installation için kriptografik 256 bit random key, güvenli platform saklama, `NativeDatabase` açarken herhangi sorgu/DDL öncesi onaylı cipher/PRAGMA key; production dahil runtime `PRAGMA cipher` ve doğru anahtarla/yanlış anahtarla erişim smoke testi zorunlu. Yalnız debug `assert` yeterli değil. Düz metin fallback, eski `sqlcipher_flutter_libs`/şifresiz alternatif veya gizli migration yok. Exact cipher ve key encoding, platform key options, native binary hash ve backup/WAL/SHM politikası ilgili offline taskta test edilir. Kaynak: [Drift encryption](https://drift.simonbinder.eu/platforms/encryption/).

### 5.3. TypeScript paket ve derleyici adayları

Aşağıdaki sürümler yayımlanmış release/registry referanslarından seçildi; birlikte çözülmüş `package-lock.json`, peer deps veya build henüz yoktur. `@vitest/coverage-v8` eş sürümü ve Firebase JS SDK/Rules peer constraint'lerinin gerçek registry metadata'sı özellikle `npm view ... version engines peerDependencies` ile setup adımında doğrulanmalıdır. Geçersiz/uyumsuz exact adayda işlem durur, kullanıcıya alternatif sürüm/etki ile ayrı onay sorulur; `--force`, `--legacy-peer-deps` veya override ile sessiz geçiş yok.

| Paket | Exact aday | Tür / kapsam |
|---|---:|---|
| [firebase-functions](https://github.com/firebase/firebase-functions/releases/tag/v7.4.1) | 7.4.1 | Runtime, 2nd gen callable |
| [firebase-admin](https://firebase.google.com/support/release-notes/admin/node) | 14.7.0 | Runtime, server Auth/Firestore/Storage/FCM |
| [firebase-tools](https://firebase.google.com/support/release-notes/cli) | 15.40.0 | devDependency, pinli CLI/emulator |
| [typescript](https://github.com/microsoft/TypeScript/releases/tag/v6.0.3) | 6.0.3 | devDependency, yeni 7.x derleyiciye otomatik geçiş yok |
| [@types/node](https://www.npmjs.com/package/@types/node) | 22.20.8 | devDependency, Node 22 tipleri; registry/tsc uyumu kontrol edilir |
| [vitest](https://github.com/vitest-dev/vitest/releases/tag/v5.1.2) | 5.1.2 | devDependency, PDD-08 unit/integration/rules runner |
| `@vitest/coverage-v8` | 5.1.2 (eş sürüm adayı; registry doğrulaması açık) | devDependency, line coverage; ayrı sürüm seçilmez |
| [@firebase/rules-unit-testing](https://github.com/firebase/firebase-js-sdk/blob/main/packages/rules-unit-testing/CHANGELOG.md) | 5.0.1 | devDependency, gerçek Auth context ve Rules testleri |
| [firebase](https://firebase.google.com/support/release-notes/js) | 12.19.0 | devDependency, Rules/integration client SDK; runtime Admin yerine değil |
| [eslint](https://github.com/eslint/eslint/releases/tag/v10.17.0) | 10.17.0 | devDependency, typed lint |
| [typescript-eslint](https://github.com/typescript-eslint/typescript-eslint/releases/tag/v8.77.0) | 8.77.0 | devDependency, flat config; TypeScript 6.0.3 ve ESLint sürüm desteği test edilir |
| [prettier](https://github.com/prettier/prettier/releases/tag/3.10.3) | 3.10.3 | devDependency, tek backend formatter |
| [sharp](https://github.com/lovell/sharp/releases/tag/v0.35.6) | 0.35.6 | Avatar görevinde runtime; native binary/decoder limitleri ayrı doğrulama |
| [openai](https://github.com/openai/openai-node/releases) | 7.82.1 | AI görevinde runtime; gerçek anahtar/çağrı ayrı izin; model adı/ücret seçimi sonra |

**v1.1 (28 Aralık 2026):** [PDD-AUTH-001 v1.1](prompts/auth/01-firebase-email-auth.md) ve [PR #14](https://github.com/alibbalci/karineappmobil/pull/14) ile proje sahibinin onayladığı değişiklik: Node 22.24.0 ile uyumsuz olan önceki iki test paketi (6.0.0 ve 13.5.1), birlikte uyumlu 5.0.1 ve 12.19.0 pinlerine indirildi. Pinler mevcut functions/package.json ve package-lock.json ile eşleşir. Diğer standartlar, runtime pinleri, test koşulları ve önceki tarihsel v1.0 referansları değişmez.

Vitest kılavuzu Node >=22.12.0 ve Vite >=6.4.0 gerektirir; seçilen Node 22.24.0 ilk şartı karşılar. Vite transitive lock/peer dependency olarak çözülür; runner config ek doğrudan paket gerektirirse exact sürüm setup manifesti ve onayla eklenir. [Vitest guide](https://vitest.dev/guide/), [typescript-eslint dependency versions](https://typescript-eslint.io/users/dependency-versions/) referansları. Ek HTTP/JWT/Express/ORM/schema framework veya server host yok; `node:crypto` ile kanonik hash/UUID, TypeScript saf validator, UTC/Europe/Istanbul tarih işlemleri backendde explicit IANA timezone ve sınır testleri; yeni timezone paketi gerçekten gerekiyorsa onayla.

Derleyici sözleşmesi (öneri): `functions/package.json` `type: commonjs`, `main: lib/index.js`, Firebase 2nd gen; TypeScript ES2022 hedefi, `module: Node16`, `moduleResolution: Node16` (CommonJS emit Node package type ile), `lib: ["ES2022"]`; `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, `noImplicitReturns`, `noFallthroughCasesInSwitch`, `forceConsistentCasingInFileNames`, `esModuleInterop` true. Build `rootDir: src`, `outDir: lib`, `include: ["src/**/*.ts"]`, testleri ayrı tsconfig ile typecheck; `skipLibCheck` varsayılan false, yeni SDK tip sorunu varsa düzeltme/ayrı gerekçe. `noEmitOnError` true; typecheck script `tsc --noEmit` ve gerekli test tsconfig kontrolü, build `tsc -p tsconfig.json`. Source maps gerçek gereksinim/güvenlik politikası ile, build output gitignored; gerçek deploy yok. Script isimleri PDD-08 Bölüm 4 aynen. CJS/ESM karışımı build hatasından kaçınmak için package peer/exports ve runtime emulator import smoke test edilmeden onaylı çalışma sayılmaz.

### 5.4. Kaynak kontrolü ve bağımlılık sürümleme protokolü

- Proje setup görevinde tek `pubspec.yaml`, Flutter uygulaması için version control altında `pubspec.lock`, Flutter/Dart exact baseline dosyası (öneri `toolchain.json`), `.nvmrc`, `functions/package.json`, `functions/package-lock.json`, exact toolchain ve gerekli native lock/Wrapper dosyaları (Gradle wrapper/checksum, SwiftPM Package.resolved veya seçilen CocoaPods Podfile.lock) oluşturulur. Kullanıcı private config ve local SDK path'leri ignore; Flutter SDK/Node/npm cache, generated build çıktısı, Pods/Gradle cache, `node_modules`, `.dart_tool`, coverage, emulator data, private secrets Git'e girmez. Uygulama lock dosyasını ignore etme varsa yalnız ilgili setup taskta düzelt.
- Direct Dart/Pub ve npm bağımlılıklarında exact patch, `^`, `~`, git branch/latest veya prerelease varsayılan yok; transitive çözümü lockfile ile. SDK paketleri `sdk: flutter`, transitive native paket sürümleri ve Flutter SDK revision ayrıca kanıt. İlk çözümleme yalnız izinli yeni dependency PR'ında; sonraki PR/CI'da değişmeyen lock ile `flutter pub get` ve seçilen CLI destekliyorsa `flutter pub get --enforce-lockfile` (yoksa lock diff fail), `npm --prefix functions ci`, `git diff --exit-code -- pubspec.lock functions/package-lock.json` (ilgili mevcut lock yollarında). `npm install` ancak açık dependency değişikliği görevinde; `npm audit fix --force`, `flutter pub upgrade --major-versions`, `dependency_overrides`, peer bypass veya otomatik yükseltme yok. [dart pub get --enforce-lockfile](https://dart.dev/tools/pub/cmd/pub-get).
- Dart/Node/Flutter/JDK host sürümleri exact; her CI runner/OS, action sürümü/pin (mümkünse full commit SHA), native toolchain ve emülatör sürüm/host/actual ports, codegen komutu setup promptunda yazılır. macOS ve Linux arasında platform-native package lock çözüm farkı varsa kontrol edilir; drift/SQLite3MC native binaries yalnız doğru platformdaki doğrulama ile kullanılır. `firebase-tools` local .bin kullanımı PDD-08; Firebase Emulator test ID `demo-karine-test` sabit, gerçek Firebase prod/dev bağlantı yok. Android emülatör testinin host bağlantı adresi ve iOS simulator ayarı setup taskında kesin.
- Sürüm aday listesine uygunluk tek başına başarı değil; önce ortam/version guard, paket metadata/engines/peer, lock çözümü, Flutter analyze/temel widget, TS typecheck/lint/build, local emulator başlatma ve Rules/integration, Android/iOS build smoke fixture. FAIL/BLOCKED/NOT RUN PDD-08'e göre raporlanır. Yanlış sürüm, çözülemeyen dependency veya SDK gereksinimi varsa raw sorun ve en küçük uyumlu alternatif user onayı; testleri atlamayız, sahte log/lock uydurmayız. Kurulum sırasında listede olmayan doğrudan paket gerekiyorsa isim/sürüm/işlev/lisans/platform ve maliyeti ayrı karar. Her modül ilerlerken yalnız ihtiyacı olan paketler manifest ve lock PR ile eklenir; listeyi başlangıç skeleton'a toplu yükleme yok.
- Bu bölüm hiçbir kurulum yürütmedi. Doğrulananlar: yerel executable path / mevcut cache metadata, yukarıdaki kaynaklardaki yayın sürümleri ve runtime gereksinimi; adayların birlikte çözüldüğü, CI çalıştığı, app build olduğu veya Firebase projesi açıldığı iddia edilemez. Firebase dev/prod projesi, cloud bölgesi, bütçe/Blaze, proje ID/applicationId/bundle ID ve gerçek OpenAI modeli/secret ayrı setup kararlarıdır.

## 6. Kod kalitesi, Git ve Definition of Done — ONAYLANDI

Proje sahibinin 27 Aralık 2026 tarihli onayıyla kalite, format, Git ve Definition of Done kuralları kabul edildi. Bu bölüm PDD-08 v1.0 kalite kapısını ortak kodlama kurallarının somut kontrolüne dönüştürür. Aşağıdaki dosya/komutlar ilgili setup görevi için bağlayıcı hedef; dokümantasyon branch'inde çalıştırılabilir uygulama/config üretimi veya gerçek CI kurulumu değildir.

### 6.1. Dart format ve analyzer

Repo kökünde `analysis_options.yaml` tek Flutter analyzer kaynağı. Önerilen temel config (seçilen gerçek SDK'da lint isimleri ve birlikte çalışma doğrulanacak):

```yaml
include: package:flutter_lints/flutter.yaml
analyzer:
  language:
    strict-casts: true
    strict-inference: true
    strict-raw-types: true
linter:
  rules:
    always_use_package_imports: true
    avoid_relative_lib_imports: true
    prefer_relative_imports: false
    directives_ordering: false
    always_declare_return_types: true
    avoid_dynamic_calls: true
    avoid_print: true
    cancel_subscriptions: true
    close_sinks: true
    depend_on_referenced_packages: true
    discarded_futures: true
    unawaited_futures: true
    use_build_context_synchronously: true
    prefer_final_locals: true
```

- Lint tabanında `flutter_lints` onaylı pin ve Dart SDK strict type kontrolü. `prefer_relative_imports` açıkça kapalı çünkü uygulama içi package URI standardı var; `directives_ordering` kapalı çünkü Bölüm 2'nin third-party / kendi package ayrımı standart linter'ın tüm `package:` alfabetik sıralamasından farklıdır. Bu iki kontrollü Karine tercihi mimari/import sırası denetimi ile telafi edilir; başka lint'i kapatma, `// ignore:`, `// ignore_for_file:`, `analysis_options` severity downgrade veya geniş path exclude sessizce yapılamaz. Gerçek zorunlu istisna önce gerekçe, risk ve ayrı proje sahibi onayı; yalnız ilgili satır/dosya ve ID ile. Üretilmiş dosyalar gerekli olunca ayrı dar allowlist; yeni hand-written iş kodu exclude edilemez.
- Formatter `dart format`, varsayılan 80 karakter hedefi (biçimlendiricinin kararına uy; uzun immutable asset path/URL gibi veriyi değiştirme). Yerel geliştirici `dart format` uygular; CI sadece `dart format --output=none --set-exit-if-changed` ile görevdeki mevcut Dart source/test dizinlerini kontrol eder (varsayılan `lib test integration_test`, henüz ilgili dizin yoksa kapsam gerekçesi). Kod formatını değiştiren CI yok.
- `flutter analyze --fatal-infos --fatal-warnings`: sıfır error, warning veya info; SDK/araç sorununu `ignore` ile bastırma yok. `flutter test --coverage` PDD-08'e göre ilgili tüm unit/widget/golden testleri, kullanılabilir Flutter cihazındaki E2E ayrıca. Dir/SDK henüz yoksa gerçek komut geçmedi, ilgili setup kapsamını raporla.
- Flutter UI'da `const` uygun yerde, immutable model/state, küçük sorumluluklu widget'lar; `BuildContext` async gap kontrolü, controller dispose, timer/stream cleanup, form/route/UID afişe olmaması ve hata eşlemi test edilir. Performans/erişilebilirlik PDD-05/07; uzun dosyaları sırf satır sınırı için bölmek veya yeni bir UI tasarımı ile sadeleştirmek yasak.

### 6.2. TypeScript formatter / ESLint / derleme

- `functions/.prettierrc.json` (yalnız backend source/test ve config kapsamı; PDD Markdown toplu yeniden formatlanmaz):

```json
{
  "semi": true,
  "singleQuote": true,
  "trailingComma": "all",
  "tabWidth": 2,
  "useTabs": false,
  "printWidth": 100,
  "endOfLine": "lf",
  "bracketSpacing": true,
  "arrowParens": "always"
}
```

- Tek `functions/eslint.config.mjs` flat config (config ESM uzantısı, backend runtime CommonJS kararı değişmez); `typescript-eslint` pinli typed `recommendedTypeChecked` tabanı. Type-aware parser `tsconfig.json` (src) ile `tsconfig.test.json` (test + src imzaları/noEmit) dosyalarını görebilmeli; config/test path'leri kurulum görevinde tam olarak belirlenir. ESLint config kendi ayrı JS dosyası; doğrudan `@eslint/js` gerekli olursa exact bağımlılık onayı. Prettier biçimlendirme otoritesi; ESLint salt syntax/tip/güvenlik kuralı, çelişkili biçim kuralları eklenmez. Build çıktısı `functions/lib`, `node_modules`, coverage ve gerçek generator çıktısı dar ignore, `functions/src` veya test ağacını genel exclude yok. Aşağıdaki kurallar `error` düzeyinde; seçilen sürümle kural isimleri doğrulanacak.

| Kural | Beklenen |
|---|---|
| `@typescript-eslint/no-explicit-any` | Tip kontrolünü any ile bypass yok |
| `@typescript-eslint/no-unsafe-assignment`, `no-unsafe-argument`, `no-unsafe-call`, `no-unsafe-member-access`, `no-unsafe-return` (aynı plugin öneki) | Ham SDK input ve unsafe cast yalnız doğrulama sınırı sonrası typed olur |
| `@typescript-eslint/no-floating-promises`, `no-misused-promises`, `await-thenable` | Await/return/async handler hataları gizlenmez; `void` ile ignored Promise kabul edilmez (no-floating-promises `ignoreVoid: false`) |
| `@typescript-eslint/no-non-null-assertion` | Nullable değer güvenli guard olmadan kullanılamaz |
| `@typescript-eslint/consistent-type-imports` | Type-only import `import type` |
| `@typescript-eslint/no-unused-vars` | Kullanılmayan kod/param yok; yalnız protokol imzasının zorunlu tuttuğu ve `_` öneki verilen args özel config ile izinli |
| `no-debugger`, `no-console` | Debugger/ham console dump yok; PDD-06 ortak logger |

- TypeScript Bölüm 5 tsconfig strict işlevleri ve `noEmitOnError` korunur. `typecheck` script önerisi `tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.test.json`, build `tsc -p tsconfig.json`; test config root src ile test klasörünü kapsar, output yok. ESLint command `eslint src test --max-warnings 0`; Prettier `prettier --check src test` (config dosyaları exact liste ile gerekirse dahil); `lint` script ikisini sırayla birleştirir. Local format ayrı `prettier --write` yalnız seçili dosyalar, CI'da değişiklik yok. `format:check` ilave scripti gerekiyorsa aynı formatter komutu; PDD-08 zorunlu script adları değişmez.
- `test:unit`, `test:rules`, `test:integration` ayrı Vitest suite ve seçili scope; aynı framework/coverage provider, no tests found PASS yok. Unit komutu backend coverage üretir; Rules/integration only emulators, PDD-08. SDK/peer incompatibility, parser unsupported TS version, lint rule availability ve native module yükleme sonradan doğrulama kapısı; `--no-warn`/suppressions dosyası, `skipLibCheck`, zorunlu lint atlama veya package değişikliği ile sessiz uyum sağlanmaz.

Resmî referanslar: [Dart static analysis](https://dart.dev/tools/analysis), [Dart directives_ordering](https://dart.dev/tools/linter-rules/directives_ordering), [TypeScript ESLint typed linting](https://typescript-eslint.io/getting-started/typed-linting/), [ESLint config](https://eslint.org/docs/latest/use/configure/configuration-files), [Prettier options](https://prettier.io/docs/options).

### 6.3. Mimari, code generation, güvenlik ve test kabulü

- PDD-10 Bölüm 2–4 katman kısıtları ve import grafiği, yalnız lint'in yeşil olmasıyla kanıtlanmaz. Setup görevinde `scripts/check_architecture` için exact script dili/dosyası ve import test fixture'ları tanımlanacak; yalnız repo içi mevcut code scope üzerinde çalışır. Kural tablosu: Dart domain Flutter/Riverpod/Firebase/Drift ve data/presentation/app import yok; presentation data/SDK yok (`app/di` yalnız usecase provider istisnası); data app/presentation yok; core/shared feature import yok; TS saf domain SDK/transport/env/ağ yok; yalnız onaylı index export; feature'lar arası yasaklı iç erişim ve cycle yok; Flutter package URI ve dile özgü grup/sıra standardı. Dosya yolu çözümlemesi `import`, `export`, `part` ve relative/package/barrel ile kısıtı dolanmayı kapsama almalı. Statik araç yanlış pozitif/eksik analiz varsa gerçek kuralı kanıtlamayan kontrol PASS sayılamaz; ilk setup script testi ve PR code review birlikte, ayrı bağımlılık gerekirse onay.
- Kod üretimi yalnız onaylı kapsam: Drift şema/generator için exact `dart run build_runner build` (pinli devDependencies). Yalnız taskta adı verilen generated dosyalar ve migration/schema export fixture'ları; sürümlenecek Drift generated kaynaklar/şema snapshot'ları Git'te, cache/build artefaktı ignore. Codegen command ile temiz yeniden üretim sonucu aynı ve diff yok; `--delete-conflicting-outputs` kontrolsüz kullanım, generated dosyaya el düzenlemesi yok. Riverpod/DTO manuel kalır. Native generated config secret içermiyorsa ve setup promptunda onaylıysa sürümlenir; private gerçek credentials her durumda repo dışında.
- Default-deny Rules, server-side Auth/owner/role, data allowlist, immutable state, time/UUID/hash/transaction retry, error/permission negatifi ve PDD-08 ayrı domain/backend ≥%80 business-line coverage. Ölçüm pay/payda, kullanılan file scope ve gerekçeli exclusions raporlanır; gerçek tests yoksa coverage N/A (docs-only) veya BLOCKED/NOT RUN, code gate ihlali. Her uygulanabilir mevcut TC ve negatif/kritik boundary testleri mecburi; toplam coverage yalnız başına tamamlanma değildir.
- Kod review güvenlik listesi: client role/plan/LP/kota doğru cevap veya süre yazamıyor, SDK init environment guard var, test fake production bypass yok, raw provider/PII/log/secret yok, izinli data DTO ve Firestore field listesi PDD-04/06/11 ile tutarlı. Secret taraması yalnız repo içindeki değişen dosya/izinli güvenlik kontrolü; gizli değeri PR veya terminal output'a yazma. `.env`, credential/key/cert/cache/build emulator artefaktı ve `functions/lib/` ignore; `.env.example` yalnız placeholder/ad, `pubspec.lock`, `functions/package-lock.json` ve gerekli native lock/Wrapper version control altında. Eksik fiziksel ignore girdileri setup görevi.

### 6.4. PR / CI ortak tamamlanma kapısı

PDD-00 ve PDD-08 job adları değişmez: `docs-check`, `flutter-check`, `backend-check`, `firebase-emulator-check`, `android-e2e`, `pdd-gate`. Fonksiyonel bir genişleme ayrı branch/görev; bu belge otomatik deploy veya repo protection değişikliği değildir.

| Kontrol | Zorunlu kabul / ilgili PR |
|---|---|
| `docs-check` (her PR) | Başlangıç SHA/prompt/git scope, doc ID/ref, gereksinim-test matrisi, değişen local linkler, `git diff --check` (PR diff), güvenli secret kontrolü. Docs-only durumunda test altyapısı varsa bu kontroller; gerçek app testi değil. |
| `flutter-check` | Pin ve lock kontrolü, format check, analyzer 0 uyarı/info/error, mimari sınır kontrolü ve PDD-08 unit/widget/golden + coverage ilgili scope. |
| `backend-check` | Pin/lock, TypeScript src/test typecheck, ESLint 0 uyarı/error + Prettier check, mimari/export kontrolü, unit/coverage/build. |
| `firebase-emulator-check` | PDD-08 emulators:exec gerçek Auth/Firestore/Functions/Storage Rules+integration; güvenli demo project guard ve faydalı test sayısı; hiçbir cloud secret. |
| `android-e2e` | PDD-08 uygulanabilir E2E ve regresyon; gerekli iOS/gerçek cihaz/online ölçüm ayrı gate, platform uyumu raporlanır. |
| `pdd-gate` | Scope'a göre tüm beklenen sonuçlar PASS, yalnız kanıtlı N/A skips; FAIL/BLOCKED/NOT RUN gerekiyorsa merge yok. CI yoksa ilgili mandatory kurulumu önce tamamla; belge PR'da gerçek kod/CI PASS uydurma yok. |

- Her unapproved iş kuralı/rol/DTO/schema/asset/rota veya paket değişikliği iş kapsamı dışıdır. Task promptu onaylı başlangıç commit SHA'sı, exact dosya yolları ve izinler, state/contract/kural, fixture, test adı/komut ile başlar. Repo kökünde setup görevi için küçük bir ajan yönergesi (`AGENTS.md`) önerilir: ilgili PDD-00/03/06/08/10/11, prompt şablonu, izinli dosyalar ve stop-on-conflict kuralına referans; gereksinimlerin ikinci kopyasını oluşturma. Ajan görev başlamadan doğru branch ve çalışma ağacı kontrolü yapar; ilgisiz kullanıcı değişikliklerini silmez, checkout/reset/force push ile veri kaybı yok.
- Branch PDD-00 kısa ömürlü (`feature/<scope>`, `fix/<scope>`, `chore/<scope>`, `test/<scope>`, `docs/<scope>`); bir PR onaylı tek görev veya belgelenmiş ilişkili görev grubu. Conventional Commit ör. `feat(practice): implement session selection`, `test(auth): cover unverified user`, `docs: define coding standards`; anlamlı, küçük değişiklikler; `main` doğrudan push/force push yok. Ajan PR oluşturur ve test kanıtı ile incelemeye sunar; final merge proje sahibi, gerçek Firebase/store yayını ayrı onay. `main` güncellendiyse yeni base ile gerekli testler tekrar çalışır; sadece eski SHA'da yeşil kontrol yeterli olmaz. Proje sahibinin merge yetkisi ve açık engel raporu korunur. Doğrudan `main` kısıtı/required pdd-gate yapılandırması henüz kurulmuş değil.

### 6.5. Definition of Done (DoD)

Her uygulama promptu PDD-00/08/09/10 ile şu zorunlu kontrol listesini içerir; ilgili olmayan adımlar gerekçeli N/A, doküman-only PR'da gerçek kod testi ölçülmez. Bir görevin bitmesi bütün projenin veya platformların yayına hazır olması anlamına gelmez.

- [ ] Doğru başlangıç SHA, prompt/doküman sürümü ve branch; onaylı kapsam ve izinli dosyalar dışında değişiklik yok.
- [ ] Exact dosyalar, class/field/parametre imzaları, katman bağımlılığı ve public API/DB/UI sözleşmesi karşılandı; yeni varsayımsal iş kuralı, TODO sahte implementasyonu veya demo/placeholder üretim verisi yok.
- [ ] Toolchain, doğrudan dependency/lock ve ortam guard doğru, değişiklik onaylı; production secret veya canlı servis kullanımı yok.
- [ ] Dart format/analyze veya TypeScript formatter/lint/typecheck/build ve ilgili mimari/import kontrolleri gerçek çalıştırmada geçti.
- [ ] Her uygulanabilir FR/BR/NFR/UI/API/SEC/TC için exact test ve fixture var; başarılı, hata, sahiplik/yetki, yarış/sınır/retry ve yan etki negatifleri geçti; PDD-08 ayrı test/coverage kapısı uygulandı.
- [ ] Gerekli UI gerçek PDD-05 token, metin, logo, accessibility ve state davranışı ile uyumlu. UI değişikliği yoksa N/A; ekran görüntüsü veya cihaz kanıtı istenen görevde gerçek ilgili referans kaydedildi.
- [ ] Model/cipher/Rules/transaction/idempotency/hata/log/secret gibi güvenlik sözleşmeleri ilgili seviyelerde doğrulandı; tek widget/sahte fixture gerçek backend değil.
- [ ] PDD-09 gereksinim → TC → exact dosya/test adı → SHA/PR/komut kanıtı güncel, belge ve kod tutarlı; mevcut fixture/baseline onaysız gevşetilmedi.
- [ ] PDD-08 5.3 PR raporunda gerçek açıklayıcı komut/exit code, PASS/FAIL/SKIP, coverage, ortam ve engeller; zorunlu FAIL/NOT RUN/BLOCKED yok. Docs-only için DOCS ONLY, varsa engel NOT READY; READY FOR REVIEW merge edilmiş veya yayımlanmış demek değil.
- [ ] Git diff/secret kontrolü, ilgili check'ler, açık risk ve sonraki iş kaydı; PR hazır, proje sahibinin onayı olmadan `main`'e merge/deploy yapılmadı.

### 6.6. Dokümantasyon kabulü ve kurulum aşamasına geçiş

- [x] PDD-10 tüm bölüm kararları onaylı ve güncel sürüm/durum.
- [x] PDD-03/04/06/08/09/11 ile katman, veri, istek hash, güvenlik ve kalite sözleşmeleri çapraz kontrol edildi; hash vektörlerinin hesaplaması exact, gerçek uygulama testinden ayrı.
- [x] PDD-00, uygulama promptu/PR şablonu, PDD-09 ve ilgili referanslar yeni kodlama standardına bağlandı, onaysız iş kuralı değişmedi.
- [x] Belge linkleri, referans kimliği/sürümü, hash örneği, diff whitespace ve docs-only kapsam kontrolü kaydedildi.
- [x] `docs/coding-standards` PR incelemeye hazır; kullanıcı merge işlemini yapacak.

27 Aralık 2026 doküman doğrulama kaydı: 4/4 SHA-256 örneği bağımsız Python `hashlib` hesabıyla eşleşti; değişen belgelerde 39 göreli bağlantı, referans sürümleri, onay başlıkları ve docs-only kapsam kontrolü geçti. Bu doğrulama gerçek TypeScript helper, Flutter/Firebase veya uygulama kabul testi değildir.

PDD-10 v1.0 onayı, gerçek araç kurulumunun veya kod modüllerinin tamamlandığını göstermez. Sonraki iş, onaylı bir **PDD proje kurulum promptu** (exact başlangıç SHA, araç/ortam doğrulamaları, izinli dosyalar, sıralı setup adımları, kabul testleri) hazırlamak; proje sahibi onayı sonrası iskelet kurulumu. Canlı Firebase projesi ve plan/bütçe, uygulama kimlikleri ve gerçek secret, production deploy veya mağaza yayını ayrı onaylı işlerdir. Başarısız veya eksik araç kontrolünde önce blocker çözülür, onaysız alternatif işleme gidilmez.
