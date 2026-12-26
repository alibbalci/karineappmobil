# Authentication — Modül Gereksinimleri

| Alan | Değer |
|---|---|
| Doküman kimliği | MOD-AUTH |
| Sürüm | 0.1 |
| Durum | DRAFT — detaylı iş kuralları belirlenecek |
| Referanslar | PDD-01, Karine.html, öğretim elemanı proje gereksinimleri |

## 1. Amaç

Karine Mobile kullanıcısının güvenli şekilde kimlik oluşturmasını ve kendi hesabına ait korumalı uygulama işlevlerine erişmesini sağlamak. Firebase Authentication kimlik sağlayıcısı olarak kullanılacaktır.

## 2. Kesinleşen kapsam

| Kimlik | Gereksinim |
|---|---|
| FR-AUTH-001 | İlk sürüm e-posta ve şifre ile kayıt/giriş yöntemini desteklemelidir. |
| FR-AUTH-002 | Kullanıcı başarılı giriş sonrasında kendi kimliğiyle korumalı uygulama işlevlerine erişebilmelidir. Kimliği doğrulanmayan istekler bu erişimi elde etmemelidir. |
| FR-AUTH-003 | Kullanıcı hesabından çıkış yapabilmelidir. |
| BR-AUTH-001 | İlk sürümde Google ve Apple ile sosyal giriş uygulanmaz. |
| BR-AUTH-002 | Normal mobil kayıt bir yönetici rolü veya ücretli üyelik hakkı oluşturmamalıdır. İlk sürümde standart ücretsiz kullanım hedeflenir. |
| BR-AUTH-003 | Kullanıcı yetkisi ile üyelik planı birbirinden bağımsız değerlendirilir. |

FR-AUTH-002 ve FR-AUTH-003, prototip ve öğretim elemanının zorunlu kimlik/oturum gereksinimlerinden türetilmiştir; detaylı durum geçişleri henüz onaylanmamıştır.

## 3. İlk sürüm kapsamı dışında

- Google ile giriş.
- Apple ile giriş.
- Premium abonelik veya ödeme.
- Mobil kullanıcı kayıt akışından yönetici rolü oluşturma.
- Mobil içinde kapsamlı uygulama yönetim paneli.

## 4. Tartışılacak kayıt alanları ve doğrulama kuralları

Aşağıdaki liste öneri niteliğindedir; ajanın bu değerleri kesin iş kuralı olarak uygulamasına izin vermez.

| Alan | Öneri / gerekçe | Açık karar |
|---|---|---|
| Ad soyad | Profil görünen adı | Tek alan mı, iki alan mı; uzunluk sınırı |
| Kullanıcı adı | Düello daveti için benzersiz tanımlayıcı | Zorunluluk, normalizasyon, regex, uzunluk, benzersizlik mekanizması |
| E-posta | Firebase Auth kimliği | Normalizasyon, doğrulama zorunluluğu, hata davranışı |
| Şifre | Firebase Auth üzerinden yönetilir | Minimum uzunluk ve parola politikası |
| Şifre tekrarı | Kayıtta yazım hatasını önleme | Dahil edilip edilmeyeceği |

Şifrelerin düz metin olarak Firestore veya uygulama günlüklerinde saklanması kapsam dışıdır; kimlik bilgisi yönetimi Firebase Authentication'a aittir.

## 5. Henüz onaylanmamış akışlar

- E-posta doğrulama: doğrulamadan önce hangi ekranlar ve işlemler erişilebilir?
- Şifremi unuttum: e-posta gönderimi, kullanıcıya gösterilecek sonuç ve hata mesajları.
- Oturum: uygulama açılışında oturum kontrolü, geçersiz/sona ermiş oturum ve çıkış.
- Kullanıcı adı benzersizliği ve eşzamanlı kayıt çakışması.
- Hesap oluşturma ile kullanıcı profilinin oluşturulması arasındaki kısmi hata ve tekrar deneme.
- Kısıtlanmış hesap, yanlış şifre, ağ kesintisi ve tekrar gönderim davranışları.
- Hesap silme ve kişisel veri yönetimi.

## 6. Kabul ve test hazırlığı

Uygulama promptu üretilmeden önce her gereksinim için doğrulanabilir iş kuralları, veri sözleşmesi, ekran envanteri, hata mesajları, Firebase erişim matrisi ve test fixture'ları tanımlanmalıdır. Özellikle kimliği doğrulanmamış erişim, standart kullanıcının rol yükseltme denemesi ve başka kullanıcıya ait veriye erişim negatif testler ile kapsanacaktır.

Bu doküman henüz uygulama başlatma izni vermez.
