# 03 — Teknik Mimari

| Alan | Değer |
|---|---|
| Doküman kimliği | PDD-03 |
| Sürüm | 0.1 |
| Durum | DRAFT — mimari kararlar tartışılacak |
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

## 3. Flutter mimarisi — öneri, onay bekliyor

Önerilen yaklaşım Feature-first + Clean Architecture prensipleri: her iş özelliği kendi presentation, domain ve data katmanlarına sahip olur. Ortak altyapı core, yeniden kullanılabilir nötr UI bileşenleri shared altında tutulur.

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

Ajanların kendi başına mimari seçmesi engellenmelidir. Katmanların tam yolları, class/function imzaları, DI ve state yönetim politikası onay sonrasında ayrıntılandırılır.

## 4. Sıradaki teknik kararlar

- Feature-first katmanlama, feature sınırları ve bağımlılık kuralları.
- State management ve dependency injection.
- Router ve auth/verification/role route guard politikası.
- Firebase istemci SDK erişimi ve Cloud Functions sunucu tarafı dili/işlem sınırları.
- Veri modelleri, DTO dönüşümleri, zaman ve hata sözleşmesi.
- Offline cache, idempotency, güvenilir süre, kuyruk ve işlemlerin atomikliği.
- Ortamlar, Emulator Suite, test/CI, bağımlılık sürümlerinin sabitlenmesi, dağıtım.
