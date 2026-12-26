# 03 — Teknik Mimari

| Alan | Değer |
|---|---|
| Doküman kimliği | PDD-03 |
| Sürüm | 0.9 |
| Durum | DRAFT — temel mimari kararlar onaylandı; uygulama sözleşmeleri açık |
| Referanslar | PDD-00, PDD-01, PDD-02, modül gereksinimleri |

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

### 4.1. Sağlayıcı türleri ve controller standardı (detaylandırılacak)

Kesin Riverpod paket sürümü, provider tanım yöntemi (manuel veya code generation), async/sync controller sınıfları, state modelleri, disposal ve provider override/test sözleşmesi teknik/coding standards dokümanında kararlaştırılacaktır.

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
| İzinli ders, konu ve profil okuma | Cloud Firestore SDK + Security Rules |
| Güvenli ve sınırlı profil alanı güncellemesi | Security Rules veya kesin veri sözleşmesinde tanımlanmış backend işlemi |
| Benzersiz kullanıcı adı ve profil oluşturma | Cloud Functions |
| Bireysel test oluşturma, cevap kaydı ve sonuç | Cloud Functions |
| Düello daveti/eşleştirme, süre, cevap ve karar | Cloud Functions |
| Haftalık LP ve lig sıralaması/terfi | Cloud Functions |
| İstatistik, rozet ve unvan hesaplama | Cloud Functions |
| AI açıklaması ve kota yönetimi | Cloud Functions |
| Cihaz bildirimi | Güvenilir backend + Firebase Cloud Messaging |
| Profil fotoğrafı dosyası | Cloud Storage + erişim/validasyon kuralları |

- Mobil istemci, izinli okuma veya güvenli basit yazma dışında Firestore'a doğrudan iş verisi yazmaz.
- Soru cevap anahtarları, rol, LP, sonuç, istatistik, unvan, ödül, kota ve güvenilir zaman alanları sıradan istemci tarafından atanamaz veya değiştirilemez.
- Firestore Security Rules varsayılan olarak erişime izin vermez; izinli erişimler kaynak, sahiplik, rol ve işlem bazında açıkça tanımlanır.
- Cloud Functions her korumalı istekte ilgili kimlik, e-posta doğrulaması, hesap durumu ve yetkiyi bağımsız doğrular; istemci parametrelerine güvenmez.
- Atomik veri değişiklikleri, idempotency, süre ve kuyruk koşulları ilgili backend sözleşmelerinde tanımlanacaktır.
- Çevrimdışı bireysel cevaplar geçici olarak saklanabilir ancak güvenilir kayıt, sonuç ve istatistikler online backend doğrulamasına tabidir.

Kesin Firestore direct-write allowlist, Functions isimleri, istek/yanıt DTO'ları, hata kodları, bölge ve TypeScript sürüm politikası teknik tasarımda sabitlenecektir.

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

- Gerçek üretim verisi geliştirme veya test verisi olarak kullanılmaz.
- Yerel/test ortamında AI sağlayıcı ve bildirim yan etkileri test doubles ile doğrulanabilir; CI'da gerçek API çağrısı varsayılmaz.
- Ortam seçimi açık olmalıdır; varsayılan geliştirme çalıştırması gizlice production ortamına bağlanmamalıdır.
- Service account anahtarları, OpenAI API anahtarı, imzalama anahtarları ve gerçek ortam sırları repo dışında tutulur.
- Ortam seçimi, proje kimlikleri, build flavor, emülatör portları, deploy hedefleri ve CI gizli değerleri proje kurulum promptunda kesinleştirilecektir.
- Production dağıtımı ayrı onaylı bir release işlemidir; normal test veya PR süreci üretime dağıtım yapmaz.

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

Success/Failure tiplerinin kesin Dart imzası, hata kodları, stream sözleşmesi, entity equality, mapper ve controller isimlendirmesi kodlama standartlarında tanımlanmalıdır. Her agent aynı tip ve hata sözleşmesini import etmeli; feature'a özel yeni Result veya genel hata sınıfı oluşturmamalıdır.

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
- Yalnız daha önce oluşturulmuş ve gerekli verileri kaydedilmiş bireysel oturuma devam edilebilir.
- Ağ geri geldiğinde bekleyen cevaplar güvenilir backend'e gönderilir. Aynı cevap için ikinci kayıt veya ikinci istatistik artışı olmaması idempotency anahtarıyla garanti edilecek şekilde tasarlanır.
- Yerel kayıtlar hesap ve oturum bazında ayrılır; başka oturum sahibiyle paylaşılmaz.
- Oturum kapatma sırasında hesaba ait yerel veriler temizlenir. Bekleyen senkronizasyon verisi varken çıkışın kullanıcı onayı veya uzlaştırma politikasının kesin davranışı ayrıca belirtilir; verinin sessiz kaybı veya hesaplar arası sızıntı kabul edilebilir değildir.
- Offline bireysel çalışma için gereken açıklama/cevap içeriği ile aktif düello verisi ayrılacak; Drift'e aktif düellonun cevap anahtarı veya çevrimdışı düello oturumu aktarılmayacaktır.

Yerel tablo şeması ve migration planı, senkronizasyon sırası, retry/backoff, hesap değişimi, cache TTL, çoklu cihaz çakışması ve sunucu hatalarının yerel duruma eşlemesi PDD-04 ve uygulama promptlarında kesinleştirilmelidir.

## 10. Test, CI ve hedef platformlar — onaylanan karar

- Hedef mobil platformlar Android ve iOS'tur. İlk geliştirme ve cihaz/emülatör testleri Android'de yürütülür; iOS desteği ayrıca platform doğrulaması gerektirir.
- Test katmanları: Flutter unit, widget ve integration; TypeScript Cloud Functions testleri; Firebase Security Rules ve emülatör tabanlı entegrasyon testleri.
- GitHub Actions PR doğrulamasında Flutter statik analiz ve testleri, TypeScript analiz/testleri ve uygun Firebase emülatör testleri çalıştırılır.
- Kod PR'ları için başarısız zorunlu kontroller merge engeli olacak şekilde yapılandırılması hedeflenir. Branch protection ve CI henüz kurulmuş sayılmaz.
- Mevcut dokümanlardaki test senaryoları, gerçek test kodu ve doğrulama komutlarıyla izlenebilir hale getirilmelidir (PDD-09).
- CI varsayılan olarak production Firebase veya gerçek OpenAI API üzerinde yan etkili işlem yapmaz. Gerçek online smoke test ve release ayrı, açık yetkili aşamadır.

Kesin komutlar, job/check isimleri, fixture'lar, paket sürümleri ve kabul kapıları PDD-08 Testing Strategy, PDD-10 Coding Standards ve kurulum promptunda tanımlanacaktır.

## 11. Sıradaki teknik kararlar

- Feature arası bağımlılık sınırları ve kesin class/function dosya sözleşmeleri.
- Riverpod sağlayıcı tipleri, manuel/code generation politikası ve test/yaşam döngüsü standartları.
- Onaylanan GoRouter için adlandırılmış rotalar, parametreler, redirect öncelikleri ve navigation shell.
- İzinli doğrudan Firestore işlemlerinin kesin listesi, Functions API/data sözleşmeleri ve TypeScript çalışma zamanı.
- Onaylanan Result, immutable model, mapper ve hata yaklaşımının kesin tip imzaları ve zaman sözleşmesi.
- Drift yerel şeması, sync protokolü, idempotency, güvenilir süre, kuyruk ve işlemlerin atomikliği.
- Ortam yapılandırma detayları, emülatör portları, kesin test/CI komutları, bağımlılık sürümlerinin sabitlenmesi ve dağıtım.
