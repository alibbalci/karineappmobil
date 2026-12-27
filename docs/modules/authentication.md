# Authentication — Modül Gereksinimleri

| Alan | Değer |
|---|---|
| Doküman kimliği | MOD-AUTH |
| Sürüm | 0.8 |
| Durum | DRAFT — fonksiyonel kararlar onaylandı; teknik sözleşmeler ve hata mesajları açık |
| Referanslar | PDD-01, PDD-11, Karine.html, öğretim elemanı proje gereksinimleri |

## 1. Amaç

Karine Mobile kullanıcısının güvenli şekilde kimlik oluşturmasını ve kendi hesabına ait korumalı uygulama işlevlerine erişmesini sağlamak. Firebase Authentication kimlik sağlayıcısı olarak kullanılacaktır.

## 2. Kesinleşen kapsam

| Kimlik | Gereksinim |
|---|---|
| FR-AUTH-001 | İlk sürüm e-posta ve şifre ile kayıt/giriş yöntemini desteklemelidir. |
| FR-AUTH-002 | Kullanıcı başarılı giriş sonrasında kendi kimliğiyle korumalı uygulama işlevlerine erişebilmelidir. Kimliği doğrulanmayan istekler bu erişimi elde etmemelidir. |
| FR-AUTH-003 | Kullanıcı hesabından çıkış yapabilmelidir. |
| FR-AUTH-004 | Kullanıcı e-posta adresini doğrulamadan korumalı Karine Mobile işlevlerini kullanamamalıdır. |
| FR-AUTH-005 | Kullanıcı kayıt sırasında kendi benzersiz kullanıcı adını belirlemelidir. Sistem otomatik kullanıcı adı üretmemelidir. |
| FR-AUTH-006 | Kullanıcı şifresini unuttuğunda e-posta ile şifre sıfırlama işlemi başlatabilmelidir. |
| BR-AUTH-005 | Kayıt şifresi en az 8 karakter, 1 büyük harf, 1 küçük harf ve 1 rakam içermelidir. |
| BR-AUTH-006 | Kayıt sırasında şifre tekrarı alınmalı ve şifreyle eşleşmelidir. |
| FR-AUTH-007 | Uygulama kapatılıp yeniden açıldığında geçerli oturum korunmalıdır. |
| FR-AUTH-008 | Kullanıcı hesap silme işlemini açıkça onaylamalı ve işlem öncesinde yeniden kimliğini doğrulamalıdır. |
| FR-AUTH-009 | Kullanıcı doğrulama bağlantısını yeniden göndermeyi talep edebilmelidir. |
| BR-AUTH-007 | Firebase'in hazır e-posta gönderiminde normal mobil uygulama, aynı UID ve aynı kurulumda önceki başarılı gönderimden sonraki 60 saniye yeniden gönderimi engeller. |
| BR-AUTH-008 | İlk sürümde kayıt edilmiş kullanıcı adı değiştirilemez. |
| BR-AUTH-009 | Çıkış işlemi yerel oturum durumunu sonlandırmalı ve kullanıcıyı giriş ekranına yönlendirmelidir. |
| BR-AUTH-004 | Geçerli bir kimlik ile giriş yapmak tek başına yeterli değildir; doğrulanmış e-posta şartı sunucu tarafında da uygulanmalıdır. |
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

## 4. Kayıt formu — onaylanan alanlar ve validasyon

Kayıt ekranı aşağıdaki altı alanı bu sırayla içerir. Tüm alanlar zorunludur.

| Alan | Onaylanan kural |
|---|---|
| Ad | 2–50 karakter |
| Soyad | 2–50 karakter |
| Kullanıcı adı | 3–20 karakter, benzersiz; yalnız küçük ASCII Latin harfleri, ASCII rakamlar ve alt çizgi: `^[a-z0-9_]{3,20}$` |
| E-posta | Geçerli e-posta biçimi |
| Şifre | En az 8 karakter; en az bir büyük harf, bir küçük harf, bir rakam |
| Şifre tekrarı | Şifre ile birebir aynı olmalı |

- Alan koşullarından herhangi biri sağlanmazsa kayıt başarılı sayılmaz.
- Kullanıcı adı için regex girdinin tamamına uygulanır; boşluk, Türkçe karakter, büyük harf ve satır sonu izin verilen karakterler değildir.
- Şifre ve şifre tekrarı yalnız kimlik doğrulama işlemi için kullanılır; Firestore profil verisine veya uygulama günlüklerine yazılmaz.
- Ad/soyad karakter sayımı, e-posta doğrulayıcısı, karakter sınıfları, trim/normalizasyon ve kesin kullanıcı mesajları uygulama promptundan önce kesinleştirilir.

| Test kimliği | Girdi/senaryo | Beklenen sonuç |
|---|---|---|
| TC-AUTH-010 | Ad veya soyad 1 karakter | Kayıt geçersiz. |
| TC-AUTH-011 | Ad veya soyad 2–50 karakter; diğer tüm alanlar geçerli | Alanlar uzunluk bakımından kabul edilir. |
| TC-AUTH-012 | Ad veya soyad 51 karakter | Kayıt geçersiz. |
| TC-AUTH-013 | Kullanıcı adı `ali_07` | Biçim geçerli. Benzersizlik ayrıca kontrol edilir. |
| TC-AUTH-014 | Kullanıcı adı `ab`, `Ali`, `ali balci`, `aliç`, 21 karakterli değer | Biçim geçersiz. |
| TC-AUTH-015 | E-posta alanı boş ya da geçersiz | Kayıt geçersiz. |

## 5. E-posta doğrulama — kabul edilen davranış

- Kayıt sonrası kullanıcı e-posta adresini doğrulamaya yönlendirilir.
- Doğrulama tamamlanana kadar korumalı ana sayfa, soru çözümü, düello, lig ve kişisel uygulama verileri erişilemez.
- Doğrulama durumu yalnız Flutter ekran kontrolüne bırakılmaz; sunucu tarafı yetkilendirme politikası aynı koşulu uygular.
- Kullanıcı doğrulama işlemini tamamladığında güncel doğrulama durumu kontrol edilir. Firebase entegrasyonunun teknik detayları güvenlik ve mimari dokümanında tanımlanacaktır.
- Proje sahibi Firebase Auth'un hazır e-posta sistemini seçmiştir. Başarılı gönderimden sonra aynı kullanıcı ve kurulumda normal UI 60 saniye bekler; başarısız gönderim yeni başarılı gönderim zamanı olarak saklanmaz. Cihazlar arası kesin backend cooldown garantisi ilk sürüm kapsamında değildir; Firebase'in kendi servis kısıtları geçerlidir. Ayrı SMTP/e-posta sağlayıcısı kurulmaz. Bakınız [PDD-11 Bölüm 3.5](../11-api-contracts.md). Kullanıcı çıkış yapabilir.

| Test kimliği | Senaryo | Beklenen sonuç |
|---|---|---|
| TC-AUTH-001 | Doğrulanmamış hesabın korumalı mobil ekranı açma denemesi | Erişim engellenir; doğrulama akışı gösterilir. |
| TC-AUTH-002 | Doğrulanmamış hesabın korumalı backend verisine veya işlevine erişim denemesi | Sunucu tarafında reddedilir. |
| TC-AUTH-003 | Doğrulanmış, oturumu geçerli ve erişim hakkı bulunan standart kullanıcı | İzin verilen mobil işlevlere erişir. |

## 6. Kullanıcı adı — kabul edilen davranış

- Kullanıcı adı kayıt işleminin parçasıdır ve kullanıcı tarafından seçilir. İlk sürümde kayıt sonrasında değiştirilemez; istemcinin doğrudan güncelleme isteği bu kuralı aşmamalıdır.
- Daha önce kullanılmış olan kullanıcı adıyla kayıt tamamlanamaz. Uygulama tarafındaki kontrol tek başına yeterli değildir; benzersizlik sunucu/veri katmanında da güvenceye alınmalıdır.
- Onaylanan biçim kuralı: 3–20 karakter; küçük ASCII Latin harfleri, ASCII rakamlar ve alt çizgi. Ayrıntılı validasyon Bölüm 4’te tanımlanmıştır.

| Test kimliği | Senaryo | Beklenen sonuç |
|---|---|---|
| TC-AUTH-004 | Kullanıcı kayıt formunda geçerli ve kullanılmayan kullanıcı adı seçer | Kayıt diğer şartlar sağlanırsa devam eder. |
| TC-AUTH-005 | Aynı kullanıcı adı ile iki kayıt girişimi | En fazla bir hesap kullanıcı adını alır; diğerinin kayıt akışı bunu bildirir. |

## 7. Şifre politikası ve sıfırlama — kabul edilen davranış

- Şifre en az 8 karakter olmalıdır.
- En az bir büyük harf, bir küçük harf ve bir rakam içermelidir.
- Kullanıcı kayıt sırasında şifresini tekrar girmelidir; uyuşmazlıkta kayıt gönderimi engellenir.
- Özel karakter zorunluluğu kabul edilen minimum koşullar arasında değildir.
- Şifre veya şifre tekrarını Firestore kullanıcı profilinde ya da günlüklerde saklama.
- Kullanıcı giriş ekranından e-posta üzerinden şifre sıfırlama akışını başlatabilmelidir.
- Parola koşullarının sunucu tarafı uygulanması, kesin karakter sınıfları, mesajlar ve sıfırlama süreci güvenlik dokümanında tamamlanacaktır.

| Test kimliği | Senaryo | Beklenen sonuç |
|---|---|---|
| TC-AUTH-006 | Şifre 8 karakterden kısa veya zorunlu karakter sınıflarından biri eksik | Kayıt geçersizdir. |
| TC-AUTH-007 | Şifre geçerli, tekrar alanı farklı | Kayıt gönderilmez. |
| TC-AUTH-008 | Şifre geçerli, tekrar alanı eşleşiyor | Diğer şartlar sağlanıyorsa kayıt devam eder. |
| TC-AUTH-009 | Kullanıcı şifremi unuttum akışını seçer | E-posta üzerinden sıfırlama işlemi başlatılır; başarısızlıklar tanımlanan durumla gösterilir. |

## 8. Giriş, oturum ve hesap yönetimi — kabul edilen davranış

| Eylem/durum | Beklenen davranış |
|---|---|
| E-posta ve şifre ile geçerli giriş | Doğrulama durumu kontrol edilir; doğrulanmış ve yetkili kullanıcı korumalı ana sayfaya yönlendirilir. |
| Geçersiz kimlik bilgileri | Oturum açılmaz; kullanıcı güvenli bir hata geri bildirimi alır. |
| Uygulamanın yeniden açılması | Geçerli oturum korunur; erişim koşulları tekrar değerlendirilir. |
| Çıkış | Oturum sonlandırılır; giriş ekranı açılır. |
| Doğrulama e-postasını yeniden gönder | Normal UI aynı kurulumdaki önceki başarılı gönderimden 60 saniye sonra işleme izin verir; ayrıca sağlayıcı kısıtları geçerli. |
| Şifre sıfırlama | E-posta yoluyla sıfırlama bağlantısı akışı başlatılır. |
| Kullanıcı adı değiştirme | İlk sürümde reddedilir. |
| Hesap silme | Kullanıcı onayı ve başarılı yeniden kimlik doğrulama yoksa silme başlatılmaz. |

PDD-06 Bölüm 5 kanoniktir: kendi ACTIVE/SUSPENDED/doğrulanmamış veya eksik profil hesabı, açık onay ve 0–300 sn recent reauth ile silmeyi talep edebilir; kabul güvenilir account_deletions işini başlatır, tamamlanma anlamına gelmez. Yedek/restore ve worker uygulama kapısıdır.

| Test kimliği | Senaryo | Beklenen sonuç |
|---|---|---|
| TC-AUTH-016 | Geçerli doğrulanmış oturumla uygulama yeniden açılır | Kullanıcı tekrar giriş yapmadan izinli ana sayfaya ulaşır. |
| TC-AUTH-017 | Kullanıcı çıkış yapar, korumalı rotaya dönmeye çalışır | Giriş ekranı gösterilir, korumalı erişim reddedilir. |
| TC-AUTH-018 | Aynı UID ve kurulumda başarılı gönderimden 59 saniye sonra normal UI üzerinden tekrar istenir | İşlem kabul edilmez. |
| TC-AUTH-019 | Aynı UID ve kurulumda başarılı gönderimden tam 60 saniye veya daha sonra normal UI üzerinden tekrar istenir | Diğer kota ve güvenlik koşulları sağlanıyorsa işlem başlatılabilir. |
| TC-AUTH-020 | Kayıtlı kullanıcı kendi kullanıcı adını değiştirmeyi dener | İlk sürüm politikası gereği reddedilir. |
| TC-AUTH-021 | Kullanıcı hesap silme onayını iptal eder | Hesap silinmez. |
| TC-AUTH-022 | Kullanıcı silmeyi onaylar fakat yeniden kimlik doğrulama başarısızdır | Hesap silinmez. |
| TC-AUTH-023 | Kullanıcı silmeyi onaylar ve yeniden kimlik doğrulama başarılıdır | PDD-06 Bölüm 5 ve SEC-DELETE testleri uyarınca tek silme işi kabul edilir. |

## 9. İlk ekran envanteri (rota ve tasarım ayrıntıları UI/UX dokümanında kesinleşecek)

- UI-AUTH-001: Açılış ve oturum kontrolü.
- UI-AUTH-002: Giriş.
- UI-AUTH-003: Kayıt.
- UI-AUTH-004: E-posta doğrulama.
- UI-AUTH-005: Şifremi unuttum.
- Çıkış ve hesap silme: Profil/ayarlar üzerinde kullanıcı akışları; tek başına farklı ekran olarak sayılmaz.

## 10. Açık teknik kararlar

- Ad/soyad trim ve karakter sayımı, e-posta format doğrulayıcısı, parola karakter sınıfları, açıkça tanımlanmış validasyon mesajları.
- Kullanıcı adı rezervasyonu, profil oluşturma ve kısmi başarısızlıkların telafisi; eşzamanlı kayıt.
- Doğrulama durumunun istemci ve backend'de yeniden değerlendirilmesi; tekrar gönderim kotası ve ağ kesintileri.
- Şifre sıfırlamada hesap varlığı bilgisinin ifşasını önleyen geri bildirim ve güvenlik.
- Askıya alınmış hesap, geçersiz/sona ermiş oturum durumları, hata eşlemeleri ve yeniden deneme politikası.
- Hesap silme veri sözleşmesi, saklama politikası ve güvenilir backend uygulaması.
- Firebase Authentication ve Firestore erişim kuralları için somut entegrasyon testleri.

## 11. Kabul ve test hazırlığı

Uygulama promptu üretilmeden önce her gereksinim için doğrulanabilir iş kuralları, veri sözleşmesi, ekran envanteri, hata mesajları, Firebase erişim matrisi ve test fixture'ları tanımlanmalıdır. Özellikle kimliği doğrulanmamış erişim, standart kullanıcının rol yükseltme denemesi ve başka kullanıcıya ait veriye erişim negatif testler ile kapsanacaktır.

Bu doküman henüz uygulama başlatma izni vermez.

### PDD-06 güvenlik uyumu

Validasyon ve Auth sağlayıcı politikası Bölüm 3, askı/geri açma Bölüm 4, silme Bölüm 5, çıkış ve özel cache Bölüm 8 ile uygulanır. Rol USER/APP_ADMIN ve üyelik FREE ayrıdır. Aynı UID/installation 60 sn UI cooldown; normal login erişimi yalnız güncel READY şartıyla. Eksik profil ve doğrulanmamış kullanıcı kendi kaydını tamamlayabilir veya yakın reauth ile kendi hesabını silebilir; başka korumalı işlem yok.
