# 11 — API ve Veri İşlem Sözleşmeleri

| Alan | Değer |
|---|---|
| Doküman kimliği | PDD-11 |
| Sürüm | 0.16 |
| Durum | DRAFT — API grupları belgelendi, geri çekme/istatistik kararları onaylandı; PR incelemesine hazır, açık teknik kapılar mevcut |
| Referanslar | PDD-00, PDD-01, PDD-02, PDD-03, PDD-04 v0.22, PDD-06 v0.13, PDD-07 v1.0, MOD-AUTH, MOD-PROFILE, MOD-AI, MOD-NOTIFICATION, MOD-SYSTEM |
| Başlangıç commit'i | 907e295 |

## 1. Amaç ve kapsam

Flutter Mobile ve ayrı Karine Admin Web'in güvenilir Firebase backend ile gerçekleştireceği işlemlerin çağrı adı, istek ve yanıt modeli, erişim kuralı, hata kodu, veri sahipliği, transaction sınırı, tekilleştirme ve kabul testlerini tanımlamak.

Bu dosya Firebase Authentication SDK, Firestore izinli okuma ve Storage gibi yerleşik servis akışlarıyla uygulamaya özgü Cloud Functions işlemlerini birbirinden ayırır. PDD-04 Bölüm 13 kapsamında hiçbir Firestore iş verisi mobil veya web istemcisi tarafından doğrudan yazılmaz. Doğrudan izinli okumalar PDD-04 erişim matrisinin kapsamını aşmaz. PDD-03'te açık bırakılan basit istemci Firestore yazımı artık kabul edilen yöntem değildir.

Bu doküman fiziksel endpoint kurulumu, canlı API veya uygulama kodu değildir. Modüllerin tamamı tartışılmadan eksiksiz API sözleşmesi oluşmuş sayılmaz.

## 2. Ortak API yaklaşımı — ONAYLANDI (Firebase yönelimi)

### 2.1. Servis sınırları

| İletişim | Önerilen yöntem |
|---|---|
| Flutter → Firebase Auth | Firebase Authentication Flutter SDK, e-posta/şifre; kayıt, giriş, doğrulama, reauth, çıkış, şifre sıfırlama |
| Flutter → Firestore | Yalnız PDD-04 izinli okumalar, Firestore SDK + Rules |
| Flutter → Karine backend | Cloud Functions 2nd gen HTTPS callable, TypeScript; Flutter Firebase Functions SDK |
| Admin Web → Karine backend | Cloud Functions callable, Firebase Auth ve APP_ADMIN yetkisi |
| Karine backend → Firestore | Güvenilir Admin SDK, bağımsız doğrulama, atomik işlemler |
| İçerik Stüdyosu → Karine backend | Ayrı güvenli sistemler arası yayın sözleşmesi; kullanıcı callable yetkisini otomatik devralmaz |
| Karine backend → OpenAI/FCM | Sunucu tarafı entegrasyon; istemcide gizli anahtar yok |
| Flutter → Storage | PDD-04/PDD-06 izinli avatar akışı; ayrı sözleşme |

Firebase callable protokolü kullanılır; Flutter ve web uygulamaları aynı TypeScript iş kurallarına erişir. Ayrı bir REST sunucusu ya da paralel özel JWT sistemi kurulmaz. Firebase SDK'nın protokol katmanının üzerine ikinci bir HTTP protokol tasarımı eklenmez.

**Bölge (PDD-CLOUD-001):** yerel emülatörlerde `us-central1`, çevrimiçi geliştirme projesi `karine-dev` için `europe-west3`. İşlev adları, istek ve yanıt sözleşmesi ve hata kodları iki ortamda aynıdır. Zamanlanmış `runLeagueMaintenance` ve `runAdminMaintenance` yalnız `karine-dev` içindir, callable değildir ve istemci sözleşmesine eklenmez (PDD-CLOUD-002). App Check zorunluluğu açıldığında reddi SDK verir ve `details.appCode` taşımaz ([PDD-06 10.4](06-authentication-authorization.md)).

**Açık altyapı kararları:** production bölgesi, server runtime timeout ve dağıtım stratejisi ilgili görevlerde belirlenir. PDD-07 Bölüm 4 istemci bekleme sınırları, güvenli retry ve AI lease kuralları onaylıdır. App Check sağlayıcı/enforcement yaklaşımı PDD-06 10.1; kesin SDK uyumu ve gerçek dev/release doğrulaması kurulum kapısıdır. Functions altyapısının ücret ve plan koşulları bu API belgesinde onaylanmış sayılmaz.

### 2.2. Standart istek

Uygulamaya özgü callable işlevlerinin SDK'ya iletilen data alanı aşağıdaki sözleşmeyi kullanır:

```json
{
  "contractVersion": 1,
  "operationId": "7eca70ad-413e-4f0a-b0e1-63822a548ecf",
  "client": {
    "platform": "ANDROID",
    "buildNumber": 1
  },
  "payload": {}
}
```

| Alan | Tip | Kural |
|---|---|---|
| contractVersion | integer | İlk sürüm 1; desteklenmeyen değer reddedilir |
| operationId | string veya null | Yan etkili çağrıda UUID v4; aynı mantıksal işlem yeniden denenirse aynı değer. Salt okuma için null |
| client.platform | string enum | ANDROID, IOS, WEB |
| client.buildNumber | integer veya null | ANDROID/IOS pozitif integer; WEB için null |
| payload | object | Yalnız ilgili çağrının tanımladığı alanlar |

- Tüm üst düzey alanlar zorunlu; bilinmeyen alanlar ve yanlış tipler reddedilir. Payload anahtarları her fonksiyon için açık izin listesine tabidir.
- Kullanıcı UID, role, membershipPlan, correctCount, LP ve güvenilir zaman istemci payload'ından türetilmez.
- Client bilgisi sürüm deneyimi için değerlendirilir; güvenilir kimlik/rol kanıtı değildir. İstemci build beyanının taklit edilebileceği kabul edilir.
- API örnekleri SDK uygulama katmanına aittir; callable taşıma protokolünün kendi data/result/error zarflarıyla karıştırılmaz.
- JSON tarih alanları UTC ISO-8601, milisaniye hassasiyetli, Z son ekli string; örnek `2026-12-26T19:13:50.000Z`. Firestore kalıcı tipi Timestamp olarak kalır. Kullanıcı gün ve hafta sınırları Europe/Istanbul.

### 2.3. Standart başarılı yanıt

Cloud Functions işlevinin döndürdüğü uygulama verisi:

```json
{
  "contractVersion": 1,
  "operationId": "7eca70ad-413e-4f0a-b0e1-63822a548ecf",
  "serverTime": "2026-12-26T19:13:50.000Z",
  "data": {}
}
```

- operationId istek ile aynıdır; salt okuma durumunda null.
- data yalnız ilgili endpointin tanımladığı DTO alanlarını taşır. Firestore belgesinin ham içeriği veya sağlayıcının ham yanıtı doğrudan geçirilmez.
- Hata, başarı yanıtında keyfi success=false alanı olarak dönmez. Callable hata mekanizması kullanılır.
- Başarı, ilgili işleme ait kesinleştirilmiş veri durumunu ifade eder. Asenkron kabul (ör. hesap silme) tamamlandı anlamına gelmez; veri DTO'sundaki durum açıkça bunu ayırır.

### 2.4. Ortak hata sözleşmesi

Cloud Functions HttpsError taşıma kodu ile uygulama karar kodu ayrıdır. Güvenli details nesnesi:

```json
{
  "appCode": "INVALID_INPUT",
  "operationId": null,
  "fieldErrors": {
    "username": "INVALID_FORMAT"
  },
  "retryAfterSeconds": null
}
```

| HttpsError kodu | appCode | Uygulama davranışı |
|---|---|---|
| unauthenticated | AUTH_REQUIRED veya SESSION_INVALID | Güvenli oturum ekranı; gerekirse yeniden giriş |
| permission-denied | EMAIL_NOT_VERIFIED, ACCOUNT_SUSPENDED, ACCOUNT_DELETING, ROLE_NOT_ALLOWED, ACCESS_DENIED | İlgili güvenli durum; otomatik tekrar yok |
| invalid-argument | INVALID_INPUT, INVALID_CONTRACT_VERSION | Alan hata kodları, geçersiz girdiyi yeniden gönderme |
| already-exists | USERNAME_TAKEN, PROFILE_ALREADY_CREATED, DUPLICATE_REPORT | İş kuralı geri bildirimi |
| failed-precondition | PROFILE_REQUIRED, UPDATE_REQUIRED, MAINTENANCE, INVALID_STATE, REAUTH_REQUIRED | Uygun kullanıcı akışı |
| not-found | RESOURCE_NOT_FOUND | İzinli kaynak bulunamadı; başka kullanıcının özel kaydının varlığı ifşa edilmez |
| resource-exhausted | RATE_LIMITED, AI_QUOTA_EXHAUSTED | Uygunsa kalan süre/hak; otomatik tekrar yok |
| aborted | OPERATION_CONFLICT | Aynı operationId ile güvenli yeniden deneme veya güncel durum alımı |
| unavailable / deadline-exceeded | TEMPORARILY_UNAVAILABLE; taşıma kesilirse appCode olmayabilir | Sınırlı retry, önce işlem sonucunu kontrol et |
| internal | INTERNAL_ERROR | Genel güvenli hata; ayrıntı sunucu logunda |

Bu liste başlangıç ortak kod kümesidir. Modüller için özel iş kuralı kodları sonraki bölümlerde açıkça eklenir. details yoksa Flutter ve web güvenli genel hata eşlemesi kullanır. Sağlayıcı stack trace, parola, token, API anahtarı ve özel veri hata payload'ında bulunamaz. Kullanıcı mesajları Türkçe ve sabit appCode/fieldError eşlemesinden üretilecektir; sağlayıcı ham İngilizce mesajı UI'ya taşınmaz.

### 2.5. Erişim ve tekrar ilkeleri

- Normal mobil korumalı callable: iptali kontrol edilmiş Firebase ID token, güncel doğrulanmış e-posta, tutarlı ACTIVE USER, int auth_time >= minAuthTimeSec, silme işi yok ve kaynak yetkisi. App Check enforcement aşamasında mobil çağrı doğrulanır. Web yönetimi ayrı ACTIVE APP_ADMIN guard; PDD-06 Bölüm 2–6, 9–10 kanoniktir.
- Kayıt tamamlama ve oturum durumu fonksiyonları sınırlı giriş sonrası istisnadır; doğrulanmamış hesap bu fonksiyonlarla kendi kayıt durumunu tamamlayabilir; yakın reauth ile Bölüm 3.7 kendi hesabını silme dar istisnası da vardır. Korunmuş normal kullanıcı verisi dönmez.
- Tokenın doğrulanması tek başına Karine erişim kararı değildir. Sunucu ilgili kullanıcı belge durumunu, işlemin sahipliğini, rolleri, sabit referansları ve iş kurallarını doğrular. Backend SDK'nın Rules kısıtlamalarını devraldığı varsayılmaz.
- Doğrudan izinli Firestore okumaları PDD-06 kimlik, rol, ACTIVE durum, sahiplik ve query filtre şartlarına tabidir.
- Aynı mantıksal mutasyonun ağ kesintisi ve tekrarından çift kayıt/yan etki oluşmaz. PDD-04 deterministik kimlikleri, aktifleştirme işaretçileri ve işlem durumları öncelikle kullanılır. Rastgele ID üreten ve bu yöntemle tekilleştirilemeyen işlemler için kesin saklama anahtarı ayrıca ilgili modülde tanımlanır.
- Aynı operationId ile bir endpointin bir mutasyonu için farklı payload kabul edilmez; endpoint özel idempotency stratejisi bunu doğrular veya ilişkisiz ikinci mutasyonu reddeder.
- Bir fonksiyon erişim kontrolünden geçse bile başka kullanıcının kaynak kimliğini vererek kaynak sahibi olamaz.
- Üretim günlüklerinde raw payload, parola, ID token, FCM token, özel profil ve OpenAI anahtarı yoktur. Güvenli işlem/izleme kimliği ile hata sınıfı kullanılabilir.

## 3. Authentication API — TEMEL YAKLAŞIM ONAYLANDI

Referanslar: MOD-AUTH FR-AUTH-001–009; BR-AUTH-001–009; PDD-04 Bölüm 3, 13, 14, 17.

### 3.1. Fonksiyon envanteri

| İşlem | API / SDK | Yetki |
|---|---|---|
| Kayıt için e-posta/şifre hesabı oluştur | Firebase Auth createUserWithEmailAndPassword | Kayıt ekranı; parola yalnız Auth |
| Karine profilini tamamla | createUserProfile | Kimliği doğrulanmış oturum; doğrulanmamış e-posta istisnası |
| Oturum erişim durumunu belirle | getSessionState | Kimliği doğrulanmış oturum; sınırlı profil/e-posta durumu |
| E-posta doğrulama bağlantısı | Firebase Auth sendEmailVerification | Kendi doğrulanmamış Auth hesabı |
| Posta doğrulamasını yeniden kontrol et | Firebase Auth reload + ID token yenileme; getSessionState | Kendi mevcut oturumu |
| E-posta/şifre ile giriş | Firebase Auth signInWithEmailAndPassword | Giriş ekranı |
| Şifremi unuttum | Firebase Auth sendPasswordResetEmail | Giriş ekranı |
| Çıkış | Firebase Auth signOut + cihaz ve yerel kayıt temizliği | Kendi oturumu |
| Yeniden kimlik doğrula | Firebase Auth reauthenticateWithCredential + token yenileme | Kendi oturumu |
| Hesap silme isteğini başlat | requestAccountDeletion | Gerekli reauth, açık onay, yalnız kendi hesabı |

Karine backend'inde login(email,password), register(password) veya kendi JWT üretme endpointi açılmaz. Parola ve şifre tekrarı Firestore veya özel Cloud Functions payload'ına yazılmaz. Firebase.Auth parola politikası Require modunda; minimum 8 karakter, büyük harf, küçük harf ve rakam zorunlu, özel karakter zorunlu değil. Sağlayıcı ve yerel validasyon testleri PDD-06'da kesinleştirilir. Şifre tekrarı yalnız form validasyonudur.

### 3.2. Kayıt ve tamamlanmamış profil kurtarma akışı

1. Kullanıcı kayıt formunda ad, soyad, kullanıcı adı, e-posta, şifre ve şifre tekrarını doldurur. Form yerel validasyonu başarısızsa Auth isteği başlatılmaz.
2. Firebase Auth SDK e-posta/şifre hesabını oluşturur. Bu, henüz Karine profilinin oluştuğu veya korumalı erişimin açıldığı anlamına gelmez.
3. Auth UID'si ile `createUserProfile` callable çağrılır. Kullanıcı adı rezervasyonu, özel profil ve açık profil güvenilir backend transaction'ında birlikte oluşur. user_statistics/{uid} başlangıç belgesi aynı atomik kayıt transaction'ına dahil edilir (Bölüm 4.3 onayı).
4. Başka kullanıcı aynı kullanıcı adını almışsa USERNAME_TAKEN döner. Oluşmuş Auth hesabı ile kayıt tamamlama ekranında yeni kullanıcı adı seçilir; yeni Auth hesabı yaratılmaz. Auth parolası Cloud Functions'a tekrar iletilmez.
5. Profil başarıyla hazırlandıktan sonra e-posta doğrulama bağlantısı gönderme akışı açılır.
6. Kullanıcı e-postayı doğrular. Uygulama Auth kullanıcı kaydını yeniden yükler, ID token'ı yeniler, `getSessionState` çağırır.
7. Yalnız READY durumunda ve geçerli sistem kısıtları altında korumalı online işlemler açılır.

Auth hesabı oluşturulup profil transaction'ı tamamlanmadan ağ kesilebilir. Bu durumda yeniden giriş veya uygulama açılışında PROFILE_REQUIRED görülür; kullanıcı kayıt formunun profil tamamlama adımına geri yönlendirilir. Geçerli Auth hesabının e-postası ve şifresi yeniden kaydedilmez; ad, soyad ve kullanıcı adı tekrar girilebilir. Bu yöntem yetkisiz eksik profili otomatik USER olarak kabul etmek veya sessizce ikinci hesap açmak değildir.

PDD-06 3.2/5.1: tamamlanmamış hesap otomatik süreli silinmez; aynı UID ile kurtarma veya yakın reauth ile kendi hesabını silme sağlanır.

### 3.3. `createUserProfile`

**Tür:** mutation callable; operationId zorunlu.

**Yetki:** geçerli mevcut e-posta/şifre Auth hesabı; normal mobil kayıt. UID yalnız doğrulanmış token'dan. E-posta doğrulanmamış olabilir. Başka UID, role, plan veya durum payload'da kabul edilmez.

Payload:

```json
{
  "firstName": "Ali",
  "lastName": "Balcı",
  "username": "ali_07"
}
```

| Alan | Validasyon önerisi |
|---|---|
| firstName | string; baş/son Unicode boşluklarını kaldırdıktan sonra 2–50 Unicode code point; satır sonu ve kontrol karakteri yasak |
| lastName | firstName ile aynı |
| username | string, tam eşleşme ^[a-z0-9_]{3,20}$; trim/lowercase ile geçersiz giriş otomatik düzeltilmez |

Transaction:
- `users/{uid}`, `public_profiles/{uid}`, `usernames/{username}`, `user_statistics/{uid}` ve `account_deletions/{uid}` okunur; silme kilidi veya admin provisioning rezervasyonu varsa normal USER profil oluşturma reddedilir.
- Başka UID'ye ayrılan username reddedilir; doğrulanmamış oturuma rezervasyon sahibi UID döndürülmez.
- İlk profil: users ve public_profiles PDD-04 başlangıç alanlarıyla oluşturulur. role=USER, membershipPlan=FREE, status=ACTIVE, aktif oturum/hesap silme ve güvenlik alanları PDD-04 v0.21 başlangıç değerinde; public leagueTier=SULH, title=STAJYER, avatarPath=null. user_statistics PDD-04'teki practice/friendly/ranked map sayaçları ve distinctCorrectCount/currentStreak = 0, lastActivityDayKey=null, güvenilir updatedAt ile oluşturulur.
- users oluşturulmuşsa aynı kullanıcı adı ve ilişkileri tutarlı olan kayıt ikinci kez oluşturulmaz, mevcut profil üzerine alan yazılmaz. Aynı profil tamamlama isteği yeniden gelirse başarı idempotent olarak döner. Kullanıcı adı veya başka profil oluşturma girdileri değişmişse PROFILE_ALREADY_CREATED; profil alanı düzenlemesi ayrı yetkili endpointtir.
- Bir ilişkisi eksik/uyumsuz kayıt normal kayıt çağrısında üzerine yazılarak düzeltilmez; güvenli INTERNAL_ERROR ve inceleme.
- Yalnız bütün dört kayıt geçerli/atomik olarak tamamlandığında CREATED veya ALREADY_CREATED döner.

Başarılı data:

```json
{
  "profileStatus": "CREATED",
  "nextState": "EMAIL_VERIFICATION_REQUIRED"
}
```

profileStatus: CREATED | ALREADY_CREATED. nextState: EMAIL_VERIFICATION_REQUIRED | READY; READY için güncel Auth emailVerified bilgisi ile token koşulları geçerli olmalıdır. Sistem bakım/sürüm kontrolü normal korumalı akış açılmadan ayrıca uygulanır.

Özel hatalar: INVALID_INPUT, USERNAME_TAKEN, PROFILE_ALREADY_CREATED, AUTH_REQUIRED, SESSION_INVALID, ROLE_NOT_ALLOWED, ACCOUNT_SUSPENDED, ACCOUNT_DELETING, INTERNAL_ERROR.

### 3.4. `getSessionState`

**Tür:** salt okuma callable; operationId=null, payload boş nesne.

**Yetki:** geçerli Firebase Auth token; e-posta doğrulama ve Firestore profil koşulu henüz eksik olabilir. Kendi UID'si dışında istek yapılmaz. Bu endpoint korumalı modül verilerini vermez; silme lock/provisioning ve minAuthTimeSec denetimleri PDD-06 Bölüm 3–5 uyarınca uygulanır.

Başarılı data örneği:

```json
{
  "state": "EMAIL_VERIFICATION_REQUIRED",
  "profileComplete": true,
  "emailVerified": false
}
```

| Durum | Koşul | UI yönü |
|---|---|---|
| PROFILE_REQUIRED | Karine özel profil yok, geçerli mevcut Auth hesabı | Kayıt tamamlama |
| EMAIL_VERIFICATION_REQUIRED | Profil var, e-posta doğrulanmamış veya doğrulama token'ı güncel değil | E-posta doğrulama ve token yenileme |
| READY | Geçerli Auth, e-posta doğrulanmış, tutarlı ACTIVE USER profili | Sistem erişim kontrolünden sonra ana sayfa |
| ACCOUNT_SUSPENDED | Firestore profil SUSPENDED | Askıya alınmış hesap durumu |
| ACCOUNT_DELETING | Firestore profil DELETING | Silme sürecinde erişim kapalı |
| ROLE_NOT_ALLOWED | Mobil oturumda USER olmayan rol | Mobil erişim reddedilir |

Öncelik: geçersiz/iptal edilmiş Auth oturumunu önce reddet; silme job varsa ACCOUNT_DELETING; job yoksa ve admin provisioning istisnası yoksa eksik profil PROFILE_REQUIRED; DELETING/SUSPENDED ve rol kontrolü normal erişimden önce; e-posta doğrulaması eksikse EMAIL_VERIFICATION_REQUIRED; diğer koşullar uyumluysa READY. Firebase Auth hesabı devre dışı veya yoksa SESSION_INVALID. Profil bütünlüğü hatasında READY dönmez. ACTIVE hesap auth_time eşiğinin altında ise SESSION_INVALID ve yeniden şifreyle giriş gerekir.

emailVerified, erişim için güncel sunucu doğrulama durumu ve token e-posta claim koşulunun birlikte geçerli olduğunu belirtir. UI local emailVerified alanından tek başına korumalı erişim vermemelidir. Auth durumunun cihazda saklanması, çevrimiçi yetki kontrolünün yerine geçmez. Önceden izinli çevrimdışı pratiğin özel devam sözleşmesi ayrı tutulur; ağ yokken yeni oturum veya yeni korumalı online işlem başlatılmaz.

### 3.5. E-posta doğrulama gönderimi ve 60 saniye — ONAYLANDI

Onaylanan ilk sürüm: Firebase Auth SDK'nın yerleşik doğrulama e-postası gönderimi kullanılır; ayrıca SMTP, Resend veya benzer e-posta servisi kurulmaz. Başarılı gönderimin ardından uygulama aynı UID ve kurulum için 60 saniyelik beklemeyi cihazda saklayıp butonu devre dışı bırakır. Yeniden açılış aynı yerel beklemeyi korur; başarısız gönderim yeni başarılı gönderim zamanı olarak yazılmaz. Gönderim devam ederken ikinci tıklama engellenir. Firebase'in kendi servis kota/hata koşulları ayrıca geçerlidir.

Bu yaklaşımda 60 saniyelik kural normal uygulama istemcisi davranışıdır; başka cihaz, yeniden kurulum veya değiştirilen istemcide global ve güvenilir bir backend sınırı olarak garanti edilemez. Proje sahibi Firebase'in hazır sistemi ve bu kapsamı seçmiştir; MOD-AUTH BR-AUTH-007 aynı kurulumdaki normal istemci davranışını tanımlayacak şekilde güncellenir. Cihazlar arası zorunlu cooldown ilk sürüm kapsamı dışındadır.

### 3.6. Giriş, şifre sıfırlama ve çıkış

- Giriş: e-posta ve şifre Auth SDK'ya gönderilir. Geçersiz giriş genel bir güvenli mesaj alır; ayrı e-posta mevcut/yok bilgisi açıklanmaz.
- Başarılı giriş ve uygulama açılışında `getSessionState` ile Karine erişimi belirlenir; doğrulama ve profil eksikliği ilgili ekrana gider. Kullanıcının şifresi elle tekrar saklanmaz.
- Şifre sıfırlama: Auth SDK ile Türkçe şifre sıfırlama akışı. Hesabın var olup olmadığına dair ayrı kullanıcı mesajı gösterilmez; geçerli biçim için genel mesaj, ağ/rate-limit gibi güvenli hata ayrımı. Firebase email enumeration protection ve ortam yapılandırması PDD-06 ve entegrasyon testinde doğrulanacaktır.
- Çıkış: kullanıcının aktif cihaz bildirim kaydı kapatılır (token sözleşmesi daha sonra); özel cache, provider state ve hassas yerel kayıtlar güvenli temizleme ile ayrıştırılır; Firebase Auth signOut ve giriş ekranı. Ağ kesilmesi yerel çıkışı engellemez, FCM ilişki temizliğinde ayrıca güvenilir telafi mekanizması gerekir. Başka cihazdaki oturumlara toplu çıkış ilk sürüm kapsamı değildir.

### 3.7. `requestAccountDeletion` — genel API sınırı

**Tür:** mutation callable; operationId zorunlu.

**Yetki:** geçerli, iptali kontrol edilmiş kendi USER Auth hesabı (ACTIVE/SUSPENDED, doğrulanmamış dahil) veya güvenilir admin provisioning rezervasyonu bulunmayan eksik mobil profil; UI açık onaydan sonra Firebase Auth reauthentication yapar ve token yeniler. Sunucu son kimlik doğrulama zamanını güvenilir token auth_time alanından değerlendirir. Önerilen yakın doğrulama süresi 5 dakika (300 saniye dahil); istemciden "yeniden doğruladım" boolean kanıt kabul edilmez. Yan etkili işlemde güncel iptal durumu ve devre dışı hesap kontrolü yapılır.

Payload:

```json
{
  "confirmed": true
}
```

confirmed tam boolean true olmalıdır. Bu alan tek başına güvenlik kanıtı değildir ve başka UID gönderilemez.

İlk kabul PDD-06 Bölüm 5 uyarınca atomik account_deletions/{uid} lock ve varsa mevcut USER profilinde DELETING/deletionOperationId/deletionRequestedAt/minAuthTimeSec geçişi yapar; eksik profile sahte users belgesi açılmaz. Aynı UID için tek iş. Sonraki normal erişim, profil oluşturma ve admin restore engellenir. Ortak tarihçe, Auth/Storage/FCM temizliği ve silme iş fazları PDD-06 5.2–5.5; fiziksel yedek/restore ve worker ayrıntıları uygulama kapısıdır.

Önerilen başarılı data:

```json
{
  "status": "DELETING",
  "acceptedAt": "2026-12-26T19:13:50.000Z"
}
```

Bu yanıt "Silme talebin alındı" anlamına gelir, hesap tamamen silindi anlamına gelmez. Kullanıcı UI'da tamamlanmış gibi yanlış yönlendirilmez. Aynı operationId ile yeniden kabul çift silme işi üretmez. Reauth süresi geçmişse REAUTH_REQUIRED; onay yoksa INVALID_INPUT; başka işlem başlamışsa mevcut silme durumu güvenli biçimde bildirilir.

### 3.8. Authentication sözleşmesi kabul senaryoları

| Kimlik | Senaryo | Beklenen |
|---|---|---|
| API-AUTH-TC-001 | Auth hesabı ve geçerli ilk profil payload | Üç profil/rezervasyon ve sıfır istatistik kaydı atomik; USER/FREE başlangıç |
| API-AUTH-TC-002 | İki farklı UID aynı kullanıcı adıyla yarışır | Tek başarılı rezervasyon, diğerine USERNAME_TAKEN |
| API-AUTH-TC-003 | Profil başarı yanıtı kaybolur; aynı istek yeniden gelir | İkinci profil/rezervasyon yok; ALREADY_CREATED |
| API-AUTH-TC-004 | Auth oluşturuldu; profil oluşturulmadı; tekrar giriş | PROFILE_REQUIRED, güvenli profil tamamlama |
| API-AUTH-TC-005 | Doğrulanmamış kullanıcı startPracticeSession çağırır | EMAIL_NOT_VERIFIED; oturum kaydı yok |
| API-AUTH-TC-006 | createUserProfile payload role=APP_ADMIN veya farklı userId içerir | INVALID_INPUT; ayrıcalık ataması yok |
| API-AUTH-TC-007 | Doğrulama bitmiş, token eski | READY değil; token yenilemesiyle koşullar tekrar değerlendirilir |
| API-AUTH-TC-008 | Geçerli, doğrulanmış ACTIVE USER | getSessionState READY |
| API-AUTH-TC-009 | SUSPENDED/DELETING kullanıcı | Normal korumalı API çağrısı reddedilir |
| API-AUTH-TC-010 | Açık onay=false veya recent reauth yok | Silme başlatılmaz |
| API-AUTH-TC-011 | Uygun silme kabul isteği tekrar gönderilir | Tek güvenilir silme işi; gerçek tamamlanma ayrı |
| API-AUTH-TC-012 | Geçerli biçimli mevcut veya mevcut olmayan e-postayla sıfırlama | Aynı güvenli kullanıcıya dönük mesaj davranışı |
| API-AUTH-TC-013 | Uygun Auth şifre politikasına uymayan kayıt | Auth reddeder; profil oluşmaz |
| API-AUTH-TC-014 | Aynı kurulumda doğrulama e-postasının başarılı gönderiminden 59 sn sonra tekrar | Normal UI gönderimi engellenir |
| API-AUTH-TC-015 | 60 sn ve sonrası ilgili servis koşulları uygun | Normal UI yeniden gönderime izin verir |

API-AUTH-TC-014/015 aynı UID ve aynı uygulama kurulumundaki normal UI davranışını test eder; küresel 60 saniye iddiası yoktur. Bu testler çalıştırılmadı; taslak senaryolardır. MOD-AUTH testleriyle kesin eşleştirme PDD-08/09 aşamasında yapılır.

## 4. Ana sayfa ve profil API — ONAYLANDI

Referanslar: MOD-HOME, MOD-PROFILE, MOD-ACHIEVEMENTS, PDD-04 Bölüm 3, 8, 13 ve 15. Kişisel dashboard değerleri ayrı ayrı istemci hesabıyla veya demo fixture ile oluşturulmaz. Backend güvenilir veriden aynı uygulama DTO'larını üretir.

### 4.1. İşlem envanteri

| İşlem | API | Sınır |
|---|---|---|
| Ana sayfa özeti | getHomeOverview | Salt okuma callable, kendi kullanıcı özeti |
| Profil ve performans özeti | getMyProfileOverview | Salt okuma callable, kendi özel veri özeti |
| Görünen ad/soyad düzenleme | updateMyProfile | Mutation callable, yalnız ad ve soyad |
| Başka kullanıcının açık profili | findDuelOpponent / getLeagueOverview / yetkili düello DTO | Ham public_profiles okuma yok; bağlamla sınırlı |
| Avatar yükleme | beginMyAvatarUpload + Storage staging create + commitMyAvatar | PDD-06 7.2 süreli izin, kendi staging ve güvenilir validasyon |
| Avatar görüntüleme | getProfileAvatar | Salt read, PDD-06 7.4 yetkili bağlam ve DTO |
| Avatar kaldırma | removeMyAvatar | Mutation callable, varsayılana geçiş |

Çalışma ve düello geçmişi sayfalama/inceleme API'leri ilgili pratik ve düello bölümlerinde tanımlanır. Rozet ayrıntıları ve lig sıralama fonksiyonları kendi bölümünde tanımlanır. Yukarıdaki callable'ların tümünde normal ACTIVE, e-postası doğrulanmış USER erişimi gerekir. Salt okunabilir fonksiyonlarda operationId=null, ilgili fonksiyona özgü payload; mutation'larda UUID v4 işlem kimliği gerekir.

### 4.2. `getHomeOverview`

Başarılı data örneği (yalnız sözleşme fixture'ı, gerçek uygulama sabitleri değildir):

```json
{
  "firstName": "Ali",
  "unreadNotificationCount": 2,
  "activePractice": {
    "sessionId": "ee5c51ae-c243-48e5-b03a-b18601ea2be1",
    "courseId": "anayasa-hukuku",
    "topicId": null,
    "actualCount": 5,
    "excludedCount": 0,
    "evaluatedCount": 5,
    "answeredCount": 2,
    "currentIndex": 2
  },
  "courses": [
    {
      "courseId": "anayasa-hukuku",
      "name": "Anayasa Hukuku",
      "displayOrder": 1,
      "eligibleQuestionCount": 200,
      "distinctAnsweredCount": 50,
      "progressPercent": 25
    }
  ],
  "leagueCard": {
    "state": "READY",
    "leagueTier": "SULH",
    "seasonId": "2026-12-21",
    "lp": 7,
    "rank": 2,
    "groupSize": 8,
    "promotionZone": "IN_ZONE",
    "incomingInviteCount": 1
  }
}
```

| Alan | İş kuralı |
|---|---|
| firstName | Kendi users.firstName; başka kullanıcının adı alınmaz |
| unreadNotificationCount | Kendi süresi dolmamış, okunmamış bildirim sayısı; güvenilir sunucu zamanı |
| activePractice | Yoksa null; varsa aktif owner oturumu, currentIndex 0 tabanlı; answeredCount geçerli kayıtlı doğru+yanlış+boş; excludedCount/evaluatedCount geri çekme istisnasını gösterir |
| courses | Aktif dersler, displayOrder ASC sonra courseId ASC; çalışılmamış olanlar da listede |
| eligibleQuestionCount, distinctAnsweredCount, progressPercent | PDD-04 Bölüm 15; güncel uygun havuz, yalnız ayrı bireysel farklı boş olmayan cevap, aşağı yuvarlama; 0/0 için %0 |
| leagueCard | Geçerli haftalık üyelik ve grup sıralaması; LP/ sıra backend hesabı |
| incomingInviteCount | Kendisine gelen, bekleyen, son süresi dolmamış geçerli FRIENDLY davetler; gönderdikleri hariç |

- Aktif oturum işaretçisi ve oturum kaydı uyumsuzsa hatalı oturum DTO'su dönmez; inceleme ve güvenilir onarım gerekir.
- Ders ilerlemesi projeksiyonu ve geçerli soru kümesi uyuşmuyorsa stale değeri gösterme. Gerekirse güvenilir hesapla ya da TEMPORARILY_UNAVAILABLE ile tekrar deneme sun. Sayaç mutabakatının kesin algoritması ilgili çalışma/yayın sözleşmesinde tamamlanır.
- leagueCard.state READY veya PENDING_MEMBERSHIP. Üyelik henüz oluşturulmakta/hafta geçişinde ise READY uydurulmaz: lp, rank, groupSize, promotionZone null; mevcut leagueTier biliniyorsa değer, değilse null; seasonId ilgili dönem varsa değer, değilse null. Davet sayısı bağımsız hesaplanır.
- promotionZone önerisi: IN_ZONE (en az 6 grup üyesi, rank<=3, lp>0 ve GENEL_KURUL değil), OUT_OF_ZONE (terfi koşulları sağlanmıyor), NOT_APPLICABLE (grup 6'dan küçük veya en üst lig). Bu yalnız anlık konumu ifade eder; dönem sonu terfi garantisi değildir. Sabit 21 LP eşiği kullanılmaz.
- Backend sorgu hatası demoda 0, boş array veya rastgele LP olarak başarılı gösterilmez. İlk sürümde tüm gerekli overview verisi yüklenemiyorsa güvenli hata/tekrar deneme; kısmi veriyi yanlış güncel göstermeme.
- Flutter ana sayfa açılışında, kullanıcı manuel yenilemede ve durum değiştiren pratik/düello akışından geri dönüldüğünde yeniden çeker. Offline durumda yalnız son yetkili cache, kullanıcıya güncel olmadığını gösteren durum ve mevcut uygun test devamı; yeni başlatma yok. Kesin cache TTL ve güvenli erişim PDD-06/07'de.

### 4.3. `getMyProfileOverview`

Başarılı data örneği:

```json
{
  "profile": {
    "firstName": "Ali",
    "lastName": "Balcı",
    "username": "ali_07",
    "email": "ali@example.com",
    "avatarPath": null,
    "leagueTier": "SULH",
    "title": "STAJYER",
    "membershipPlan": "FREE"
  },
  "practice": {
    "correctCount": 6,
    "wrongCount": 3,
    "blankCount": 1,
    "totalCount": 10,
    "accuracyPercent": 60,
    "completedSessionCount": 2,
    "abandonedSessionCount": 0
  },
  "friendly": {
    "wins": 1,
    "draws": 0,
    "losses": 1,
    "forfeitWins": 0,
    "forfeitLosses": 0,
    "totalCount": 2,
    "winRatePercent": 50
  },
  "ranked": {
    "wins": 0,
    "draws": 0,
    "losses": 0,
    "forfeitWins": 0,
    "forfeitLosses": 0,
    "totalCount": 0,
    "winRatePercent": null
  },
  "streak": {
    "currentDays": 1,
    "lastActivityDayKey": "2026-12-26"
  },
  "titleProgress": {
    "distinctCorrectCount": 6,
    "currentTitle": "STAJYER",
    "nextTitle": "AVUKAT",
    "nextThreshold": 100,
    "remainingDistinctCorrect": 94
  },
  "coursePerformance": [
    {
      "courseId": "anayasa-hukuku",
      "name": "Anayasa Hukuku",
      "isActive": true,
      "correctCount": 6,
      "wrongCount": 3,
      "blankCount": 1,
      "totalCount": 10,
      "accuracyPercent": 60
    }
  ]
}
```

- E-posta yalnız sahip DTO'sunda Firebase Auth kaynağından alınır; Firestore'da çoğaltılmaz. Admin/başka mobil kullanıcı için bu kişisel DTO kullanılmaz.
- Bireysel totalCount doğru+yanlış+boş; accuracyPercent = floor(100 * correctCount / totalCount); totalCount=0 ise null (oran hesaplanamaz, UI boş durum). Yüzde UI için tam sayı aşağı yuvarlama önerisidir. Tekrar çözülen geçerli cevaplar bireysel istatistiğe eklenir; aynı cevabın yeniden gönderilmesi eklenmez.
- Her düello türünde totalCount=wins+draws+losses; winRatePercent aynı tam sayı kuralıyla wins üzerinden hesaplanır; sıfırda null. Hükmen sonuçlar wins/losses içine dahildir, ayrıca toplanmaz. İptal edilen düello hiçbirine dahil değildir.
- coursePerformance bireysel tarihsel sayaçları gösterir; kaldırılan/etkin olmayan dersin daha önceki çalışması korunur (isActive=false). Aktif dersler çalışılmamış olsa da 0 sayaçla dahil edilebilir; aktif olmayan ve geçmişi olmayan ders eklenmez. Sıralama aktif olan önce, displayOrder ASC, sonra courseId ASC. Ders adlarının geçmişte korunması yayın ve saklama sözleşmesiyle güvenceye alınır.
- Streak: son uygun aktivite bugün veya dün ise saklı güncel seri gösterilir; önceki günlerde kalmışsa 0. Tarih Europe/Istanbul. Bugünkü ilk uygun aktivite seri güncelleme sözleşmesine göre işlenir. Kaynak offline gün atfı ayrı karar gerektirir.
- titleProgress kalıcı farklı doğru sayacı ile 0/100/500/1000 eşikleri. En yüksek HAKIM kodunda nextTitle, nextThreshold, remainingDistinctCorrect null. Düellonun doğru cevap bilgisi sonuç öncesi bu DTO üzerinden sızamaz.
- İlk kayıt başlangıç sayaçlarının güvenilir sıfır olması gerekir. Proje sahibi onayladı: createUserProfile transaction'ında PDD-04 kapsamındaki mevcut user_statistics/{uid} belgesi başlangıç değerleriyle oluşturulur. Bu, mevcut 33 koleksiyon kapsamına yeni koleksiyon eklemez; üç profil/rezervasyon kaydına bir başlangıç projeksiyonu ekler. Bölüm 3.3 eşzamanlı güncellendi.
- Kullanıcının henüz geçmişi olmayan aktif dersinde eksik course_statistics başlangıç sıfırı olabilir; geçerli cevap geçmişi olan dersin eksik projeksiyonu yanlışlıkla sıfır gösterilmez.

### 4.4. `updateMyProfile`

Mutation; yalnız kendi kullanıcı profili. Payload:

```json
{
  "firstName": "Ali",
  "lastName": "Balcı"
}
```

Her iki alan zorunlu; validasyon createUserProfile ile aynıdır. İzin verilen iki alan ve güvenilir updatedAt dışında users belgesinin aktif oturum, rol, üyelik, statü, kimlik, silme ve istatistik alanları değişmez. Kullanıcı adı, e-posta, avatar, lig veya LP alanı gönderilirse INVALID_INPUT. public_profiles alanlarına yazılmaz (ad ve soyad özel). Başarılı data yalnız değişiklik sonucu:

```json
{
  "firstName": "Ali",
  "lastName": "Balcı",
  "updatedAt": "2026-12-26T19:13:50.000Z"
}
```

Aynı mantıksal işlem yeniden gönderildiğinde eski bir düzenleme yeni düzenlemeyi geriye almamalıdır. Ortak mutation idempotency saklama/yarış sözleşmesi (operationId, payload özeti, sonuç ve süre) practice/düello rastgele ID üreten işlemlerle birlikte kesinleştirilecek; yalnız güncel alanların eşleşmesini tam tekrar garantisi saymayacağız.

### 4.5. Avatar işlemleri

PDD-06 Bölüm 7.1–7.5 kanoniktir: JPEG/PNG 1 byte–5 MiB, yalnız izinli kendi staging create, sunucuda doğrulanmış JPEG dönüşümü en fazla 512×512 ve 256 KiB. Yayınlanmış nesne için doğrudan Storage read veya public URL yok, avatarPath yalnız nesne referansıdır.

- `beginMyAvatarUpload`: mutation payload={uploadOperationId}; üst operationId bu begin işlemine ait farklı UUID v4. data={uploadOperationId,stagingPath,expiresAt}; 15 dakika rezervasyon, 5 yeni başarılı rezervasyon/saat; mevcut tek rezervasyon önceki yükleme iznini geçersiz kılar. Storage yolu users/{uid}/avatar_staging/{uploadOperationId}.
- `commitMyAvatar`: mutation payload={}, üst operationId=uploadOperationId; geçerli rezervasyon, generation, gerçek decode ve metadata temizliği; published yolu users/{uid}/avatars/{uploadOperationId}.jpg. data={avatarPath,updatedAt}. Eski worker yeni pointer'ı değiştiremez.
- `removeMyAvatar`: mutation payload={}; güncel pointer null ve mevcut rezervasyonu geçersizleştir, güvenli cleanup; data={avatarPath:null,updatedAt}.
- `getProfileAvatar`: salt read, payload={targetUserId,contextType,contextId,expectedAvatarPath}; contextType SELF/DUEL/LEAGUE/USERNAME_SEARCH, contextId sırasıyla null/duelId/groupId/tam username. PDD-06 7.4 aktör ve hedef koşulları, pointer/generation eşleşmesi; AVAILABLE data={status:"AVAILABLE",avatarPath,contentType:"image/jpeg",bytesBase64}; UNAVAILABLE/STALE data={status,avatarPath:null,contentType:null,bytesBase64:null}. En fazla 30 geçerli biçimli yetkili istek/dk (PDD-06 10.2); client 3 eşzamanlı fetch, en fazla 5 dakika bellek cache. Diğer kişisel veya eski nesne erişimi yok.
- ACCOUNT_SUSPENDED, ACCESS_DENIED, INVALID_INPUT, RESOURCE_NOT_FOUND, OPERATION_CONFLICT, INTERNAL_ERROR, INVALID_AVATAR (invalid-argument), RATE_LIMITED (resource-exhausted). Gerçek decode/Storage entegrasyon testleri ve sürüm paketleri uygulama kapısıdır.

### 4.6. Kabul senaryoları (taslak)

| Kimlik | Senaryo | Beklenen |
|---|---|---|
| API-HOME-TC-001 | 200 uygun soru, 50 farklı bireysel cevap | Ders ilerlemesi %25 |
| API-HOME-TC-002 | Aktif ders, hiç geçerli cevaplanmış soru yok | Ders listede, ilerleme %0 |
| API-HOME-TC-003 | Aktif bireysel test yok | activePractice=null, devam aksiyonu yok |
| API-HOME-TC-004 | Aktif testte iki kabul edilmiş cevap | answeredCount=2, sonraki soru durumu veriden |
| API-HOME-TC-005 | Gelen iki geçerli davet, bir süresi dolmuş, biri gönderilmiş | incomingInviteCount=2 |
| API-HOME-TC-006 | Haftalık üyelik hazırlanıyor | PENDING_MEMBERSHIP, uydurma LP/sıra yok |
| API-PROFILE-TC-001 | 6 doğru, 3 yanlış, 1 boş | totalCount=10, accuracyPercent=60 |
| API-PROFILE-TC-002 | Sıfır düello ve sıfır bireysel cevap | Oranlar null, validasyon hatası yok |
| API-PROFILE-TC-003 | 4 galibiyetin biri hükmen; 1 beraberlik, 5 mağlubiyet | totalCount=10, winRatePercent=40 |
| API-PROFILE-TC-004 | updateMyProfile payload username/role/lp içerir | INVALID_INPUT, hiçbir yetkisiz değişiklik yok |
| API-PROFILE-TC-005 | Başka kullanıcının açık profiline bakılır | Ad/soyad/e-posta/özel performans dönmez |
| API-PROFILE-TC-006 | Yanlış tip veya 5 MiB'ı aşan avatar | INVALID_AVATAR veya izinli upload ret; mevcut avatar korunur |
| API-PROFILE-TC-007 | Avatar kaldırılır | avatarPath=null, varsayılan fotoğraf |
| API-PROFILE-TC-008 | İstatistik projeksiyonu/aktif üyelik sorgusu hata verir | Sahte fixture/0 ile başarı dönülmez |

Bu bölümün yeni kararları (tek overview DTO, yüzde gösterimi, başlangıç istatistik kaydı ve avatar sınırları) proje sahibi tarafından onaylanmıştır. Testler çalıştırılmadı.

## 5. Ortak mutation tekilleştirme — ONAYLANDI

PDD-04 sabit doküman kimlikleri örneğin aynı practice_answers kaydının tekrar oluşturulmasını engeller, fakat rastgele kimlikli oturum oluşturma, avatar değiştirme ve gecikmiş profil güncelleme tekrarlarını tek başına çözmez. Bir oturum tamamlandıktan sonra kaybolan eski startPracticeSession yanıtı yeniden istenirse aktif oturum işaretçisi boş olabilir; eski isteğin yeni oturum yaratmasını önlemek gerekir.

Bu sebeple proje sahibi yeni ve işlevsel backend-only api_operations koleksiyonunu onaylamıştır:

### 5.1. `api_operations/{recordId}`

Doküman kimliği PDD-04 key algoritmasıyla key("api-operation", actorUserId, operationId); aynı kullanıcıda operationId başka endpoint veya payload için yeniden kullanılamaz.

| Alan | Firestore tipi | Kural |
|---|---|---|
| actorUserId | string | Güvenilir Auth UID |
| operationId | string | İstek UUID v4 |
| functionName | string | İzinli callable adı |
| contractVersion | integer | İsteğin sözleşme sürümü |
| payloadHash | string | 64 küçük harf hex SHA-256, kanonik anlamlı payload özeti |
| status | string enum | PENDING, SUCCEEDED, FAILED |
| resourceType | string veya null | PRACTICE_SESSION, DUEL, PROFILE, AVATAR vb. izinli sabit kod |
| resourceId | string veya null | İlgili kaynak kimliği |
| resultMeta | map | Endpointin izinli sınırlı sonuç özeti; parola, token, cevap anahtarı, raw kişisel veri saklanmaz |
| errorCode | string veya null | Terminal güvenli appCode; retry edilebilir taşıma hatası terminal başarısızlık sayılmaz |
| createdAt | timestamp | İlk kabul |
| updatedAt | timestamp | Son işlem |
| completedAt | timestamp veya null | Terminal işlem zamanı |

PayloadHash girdisi endpoint, contractVersion ve alan adlarına göre artan sırada sıralanmış normalize edilmiş payload'ın kanonik UTF-8 JSON gösteriminden üretilir; iç nesne anahtarları da sıralanır, array sırası korunur. İzin listesi ve tip doğrulaması hash hesaplamadan önce tamamlanır. operationId ve client sürüm meta bilgisi iş payload'ı değildir. Kanonik kök nesne, recursive UTF-16 anahtar sıralaması, JSON primitive gösterimi ve SHA-256 test vektörleri [PDD-10 v1.0](10-coding-standards.md) Bölüm 4.4.2'de kesinleştirilmiştir. Gerçek yardımcı implementasyonu ve testleri ilgili uygulama görevinde yazılır.

### 5.2. İşlem kuralları

- Firestore-only mutation'da güvenilir işlem kaydı ve asıl mutasyon aynı transaction'a girer. Yeni işlem için kaynak oluşturulur/update edilir ve SUCCEEDED yazılır; tekrar çağrıda gerçekleşen işlem ikinci kez yapılmaz.
- Aynı operationId ve aynı endpoint/payload hash: önceki güvenilir sonuç/referans döner. İlgili kaynağın güncel durumunu almak gerekiyorsa yeniden owner kontrolü ile güvenli DTO okunur. Eski işlem yeniden uygulanmaz; güncel kaynak ile geçmiş işlem sonucunun farkı açıktır.
- Farklı endpoint veya payload hash: OPERATION_ID_REUSED (failed-precondition), mutasyon yapılmaz.
- İşlem sonucu kaybolduğunda aynı operationId korunarak çağrı tekrarlanır; yeni UUID üretmek yeni mantıksal istek demektir.
- Storage, Auth ve diğer dış yan etkiler için PENDING kaydı ve güvenilir devam/lease/telafi sözleşmesi ayrı ilgili fonksiyonlarda belirlenir; Firestore ile dış servis arasında ortak transaction varsayılmaz. AI modülünün mevcut ai_requests özel rezervasyon kaydı gereksiz yere ikinci kez çoğaltılmaz; api_operations yalnız genel UUID/payload bağını ve ilgili isteğin referansını tutar (Bölüm 10.4).
- İlk sürümde terminal işlem kayıtlarının kullanıcı hesabı silinene kadar tutulması önerilir; eski işlem ID'si için kayıt temizlenip sessizce tekrar işleme alınmaz. Üretim hacmi için saklama maliyeti ve güvenli tekilleştirme süresi ayrıca değerlendirilir. Hesap silme politikası actorUserId ile kişisel işlem kayıtlarını temizler.
- Mobil/web istemci api_operations koleksiyonuna doğrudan okuyamaz/yazamaz. Admin uygulamasının keyfi işlem kaydı düzenleme yetkisi yoktur.

Bu karar PDD-04 v0.13 envanterine işlendi: 34 mantıksal tür (29 kök + 5 alt koleksiyon türü). Fiziksel Firebase kaynağı oluşturulmadı.

## 6. Bireysel soru çözümü API — TEMEL KARARLAR ONAYLANDI

Referanslar: MOD-PRACTICE, MOD-HOME, MOD-PROFILE, MOD-AI, PDD-04 Bölüm 4, 5, 15. Tüm online işlemler ACTIVE, e-posta doğrulanmış USER yetkisi ister, kaynak UID token'dan belirlenir ve oturum sahipliği doğrulanır. Hiçbir Practice API LP üretemez veya ranked skor değiştiremez.

### 6.1. Fonksiyon envanteri

| Fonksiyon | Tür | Payload |
|---|---|---|
| getPracticeCatalog | read | { courseId: string/null } |
| startPracticeSession | mutation | { courseId, topicId: string/null, requestedCount: 5 veya 10 } |
| getPracticeSession | read | { sessionId } |
| submitPracticeAnswer | mutation | { sessionId, questionIndex, questionId, versionId, selectedOptionKey: A–E veya null } |
| advancePracticeQuestion | mutation | { sessionId, fromQuestionIndex } |
| abandonPracticeSession | mutation | { sessionId } |
| getPracticeHistory | read | { cursor: string/null } |
| getPracticeReview | read | { sessionId } |

Mutations operationId kullanır. getPracticeReview yalnız owner için tamamlanmış veya sonlandırılmış oturumun geçerli, kilitli cevaplarını açar. Cevap verilmemiş soruların çözüm anahtarı açılmaz.

### 6.2. `getPracticeCatalog`

Payload courseId=null ise displayOrder ve ID sırasıyla aktif derslerin DTO'su; courseId verildiğinde sadece o dersin aktif konuları ve tüm konular için güncel uygun soru sayısı dönülür. Her ders/konu için id, name, displayOrder ve eligibleQuestionCount (non-negative integer) bulunur. Alan DTO şekli:

```json
{
  "courseId": "anayasa-hukuku",
  "courses": [],
  "topics": [
    {
      "topicId": "t1",
      "name": "Temel Haklar",
      "displayOrder": 1,
      "eligibleQuestionCount": 7
    }
  ],
  "allTopicsEligibleQuestionCount": 25
}
```

courseId=null durumunda courses öğeleri {courseId,name,displayOrder,eligibleQuestionCount}, topics=[], allTopicsEligibleQuestionCount=null. Seçili aktif ders durumunda courses=[], topics ilgili liste (boş olabilir), allTopicsEligibleQuestionCount mevcut aktif havuz toplamı. Aktif olmayan/erişilemeyen ders RESOURCE_NOT_FOUND; sıfır konu uygun olmalı ve test başlatılmaz. Katalog yalnız sayıları ve izinli meta bilgilerini verir; question_versions veya answers yayınlamaz. Gösterilen sayı başlangıç anında değişebilir, son oturum sayısı startPracticeSession'da güvenilir şekilde yeniden hesaplanır.

### 6.3. `startPracticeSession`

Girdi örneği:

```json
{
  "courseId": "anayasa-hukuku",
  "topicId": "t1",
  "requestedCount": 10
}
```

- courseId geçerli aktif ders; topicId null = seçili dersin bütün aktif konuları, aksi halde bu derse ait aktif konu. 5 veya 10 dışında requestedCount INVALID_INPUT. İstemci questionId listesi göndermez.
- Bakım/zorunlu güncelleme koşulları ilgili sistem sözleşmesine göre kontrol edilir. Sunucunun kullanıcı activePracticeSessionId işaretçisi dolu ve oturum ACTIVE ise ACTIVE_PRACTICE_EXISTS (failed-precondition); güvenli detay mevcut sessionId. Yeni oturum yaratılmaz.
- Seçili kapsamda yalnız PUBLISHED ve güncel questionVersion ve question_solution bütünlüğü sağlanan soru seçilir. Tam 5 seçenek/tek doğru, ders/konu uyumu zorunlu. Eksik/hatalı aday seçilmez, veri bütünlüğü olayı raporlanır. N=0 ise NO_ELIGIBLE_QUESTIONS (failed-precondition); oturum oluşturulmaz.
- actualCount = min(requestedCount, N). N hedef sayının altında kalırsa başka konu veya dersle doldurulmaz.
- Aynı request idempotent olarak aynı sessionId'yi üretir; onaylanan api_operations ile kaynak ve işlem kaydı transaction'da mutasyona dahil edilir. Aynı kullanıcı için iki eşzamanlı başlangıç en fazla bir ACTIVE oturum yaratır.
- Soru seçimi başlangıçta yapılır; ordered questionRefs ve actualCount kaydedilir. Normal yayın güncellemesinde eski sürüm sabit kalır. Aktif oturuma devam ederken yeniden seçim yapılmaz. Onaylı geri çekme istisnasında yalnız etkilenen soru değerlendirme dışına alınır. Bölüm 12.7, bu normal-path DTO/sayaç kurallarının istisnası için teknik öneriyi tanımlar; sabit referanslar korunur.

**Onaylanan tekrar azaltma algoritması:**
1. Havuzu distinct questionId üzerinden kur; önce bireysel `practiceAnsweredCount=0` olanlar. Boş bırakılmış soru cevaplanmış sayılmaz; düelloda çözülmüş olması bireysel çalışma geçmişine katılmaz.
2. Her cevap geçmişi grubunda son bireysel oturum (aynı kullanıcıya ait createdAt DESC, ID DESC; COMPLETED/ABANDONED son oturum; tüm soruları geri çekilmiş CANCELLED oturum tekrar azaltma önceliği oluşturmaz) dışından olanlar önce gelir.
3. Bu dört grup sırasıyla: bireyselde cevaplanmamış ve son oturum dışında; bireyselde cevaplanmamış ve son oturum içinde; cevaplanmış ve son oturum dışında; cevaplanmış ve son oturum içinde. Böylece son testte boş bırakılan soru, önceden bireyselde cevaplanmış sorudan önce tercih edilebilir.
4. Tekrar grubunda lastPracticeAnsweredAt ASC (en eski önce), eşitlikte practiceAnsweredCount ASC, tam eşitlikte rastgele.
5. Öncelik sırasından actualCount soru seçilir; ardından final liste server random shuffle ile sıralanır, sürüm listesi/sırası sabit saklanır. Testler RNG fixture'ı veya sabitlenebilir rastgelelik sağlayıcısı kullanır.

Onaylanan bu karar BR-PRACTICE-005'teki hiç bireysel cevaplanmamış sorulara mutlak öncelik verir; MOD-PRACTICE 3.1 eşzamanlı güncellendi.

Başarı yanıtı Section 6.4 oturum DTO'su. Yeni oturum ilk soruda OPEN, currentIndex=0, answeredCount=0. activePracticeSessionId ve oturum aynı transaction'da tutarlı yazılır.

### 6.4. `getPracticeSession` ve güvenli oturum DTO

```json
{
  "sessionId": "ee5c51ae-c243-48e5-b03a-b18601ea2be1",
  "courseId": "anayasa-hukuku",
  "topicId": "t1",
  "requestedCount": 10,
  "actualCount": 7,
  "excludedQuestionIndexes": [],
  "excludedCount": 0,
  "evaluatedCount": 7,
  "cancellationReason": null,
  "status": "ACTIVE",
  "currentIndex": 0,
  "answeredCount": 0,
  "correctCount": 0,
  "wrongCount": 0,
  "blankCount": 0,
  "questionPhase": "OPEN",
  "currentQuestion": {
    "questionId": "q1",
    "versionId": "v1",
    "stem": "Örnek soru",
    "options": [
      { "key": "A", "text": "Seçenek A" },
      { "key": "B", "text": "Seçenek B" },
      { "key": "C", "text": "Seçenek C" },
      { "key": "D", "text": "Seçenek D" },
      { "key": "E", "text": "Seçenek E" }
    ]
  },
  "lockedAnswer": null
}
```

Örnek soru yalnız sözleşme fixture'ıdır. Status ACTIVE/COMPLETED/ABANDONED/CANCELLED. questionPhase ACTIVE iken OPEN veya LOCKED; terminal oturumda null, currentQuestion=null, lockedAnswer=null. currentIndex saklanan geçerli son/mecut pozisyondur; terminal durumda actualCount değerine ilerletilmez. answeredCount=correctCount+wrongCount+blankCount. OPEN iken doğru seçenek ve açıklama dönmez. LOCKED durumunda lockedAnswer DTO:

```json
{
  "selectedOptionKey": "B",
  "result": "WRONG",
  "correctOptionKey": "A",
  "explanation": "Onaylı soru açıklaması",
  "sources": [],
  "aiAvailable": true,
  "lockedAt": "2026-12-26T19:13:50.000Z"
}
```

Boş cevabın selectedOptionKey=null ve result=BLANK; doğru seçenek/açıklama yine verilir. aiAvailable yalnız erişim koşuludur; günlük kota ve cache uygunluğu AI fonksiyonunda belirlenir. sources onaylı kaynak DTO'sudur; içerik stüdyosu entegrasyonunda kesin kaynak alanları tanımlanır. LOCKED durumunda doğru cevabı değiştiren istemci alanı yoktur. Uygulama kapanıp açılırsa aynı kilitli soru ve açıklama getPracticeSession ile görünür; ilerleme istemci navigasyonundan tahmin edilmez.

### 6.5. `submitPracticeAnswer`

Payload:

```json
{
  "sessionId": "ee5c51ae-c243-48e5-b03a-b18601ea2be1",
  "questionIndex": 0,
  "questionId": "q1",
  "versionId": "v1",
  "selectedOptionKey": "B"
}
```

- selectedOptionKey zorunlu; A–E veya null (boş bırak), boş string geçersiz. UI'da seçenek tıklaması yerel taslak; ayrı server mutation değildir. Kilitleme butonunda veya boş bırakma onayında çağrı yapılır.
- Sunucu session owner, ACTIVE durum, index==currentIndex, sabit questionRefs[index] ve version çözümünü doğrular. İstemci result, correctOptionKey, lockedAt, LP veya sayaç gönderemez. Yanlış index/sürüm INVALID_STATE. Başka oturuma erişim ACCESS_DENIED veya güvenli RESOURCE_NOT_FOUND.
- practice_answers kimliği key("practice-answer",sessionId,questionIndex). Aynı pozisyonun ilk geçerli cevabı atomik kaydedilir. Seçim, correctOptionKey ile backend'de karşılaştırılır; CORRECT/WRONG/BLANK; güvenilir lockedAt.
- Aynı pozisyon ve aynı geçerli seçim tekrar gelirse önceki kayıt değişmez, yeni sayaç oluşmaz; başka seçim ANSWER_ALREADY_LOCKED (failed-precondition). Kilitli cevabın tekrarı ilerleyen/sonlandırılmış oturumda olsa da ikinci cevap üretmez. Önceki kilitli cevaba ait yanıt yalnız yetkili owner'a döner; istemci güncel session'ı refetch ederek eski ekranı yeni konuma taşımamalıdır.
- Yeni geçerli cevap, oturum sayaçları, kullanıcı bireysel istatistikleri, uygun course_statistics ve question_progress ile günlük aktivite/kazanım işleme sınırı güvenilir tek seferlik transaction/event içinde tutulur. Yanlış ve doğru ayrı istatistiğe, blank sadece boş sayacına; question_progress.practiceAnsweredCount ve günlük seri yalnız nonblank. Farklı doğru varsa ortak iki mod sayacı bir kez. PDD-04 ders ilerlemesi güncel kapsam kuralına tabidir. Ayrıntılı rozet ve mutabakat sözleşmesi ayrı bölümde.
- Cevap kilitleme currentIndex'i otomatik artırmaz: soru LOCKED fazına geçer. UI doğru cevap ve açıklamayı gösterir, kullanıcı "İleri"/"Sonuç" aksiyonuyla advancePracticeQuestion çağırır.

Yanıt: { "sessionId": "...", "questionIndex": 0, "lockedAnswer": { ...Bölüm 6.4 DTO... }, "answeredCount": 1, "correctCount": 0, "wrongCount": 1, "blankCount": 0 }. Yalnız sunucu kabulünden sonra online UI cevap kesinleşmiş olarak işaretlenir. Timeout sonrası aynı istek/operationId ile sorgula; yeni seçimle ilk isteği tekrarlama.

### 6.6. `advancePracticeQuestion` ve `abandonPracticeSession`

advancePracticeQuestion payload { sessionId, fromQuestionIndex }. Owner, ACTIVE ve fromQuestionIndex==currentIndex şartları. O pozisyonda kilitli cevap yoksa INVALID_STATE. Sıradaki değerlendirmeye dahil pozisyon varsa en küçük sonraki excluded olmayan index; OPEN, mevcut diğer soru. Son geçerli soruysa bütün evaluatedCount pozisyonun geçerli cevabı kontrol edilir, status COMPLETED, finishedAt güvenilir zaman, aktif kullanıcı işaretçisi atomik temizlenir, completedSessionCount bir kez artar. Yanıt Bölüm 6.4 güncel DTO'sudur. Tekrar operationId, işaretçiyi ikinci kez ilerletmez. Farklı operationId ile eski index çağrısı INVALID_STATE. Son sorunun kilitlenmesinden sonra kullanıcı dönse dahi sonuç aksiyonu ile tek sonuç oluşturulur.

abandonPracticeSession payload { sessionId }; kullanıcı onayından sonra yalnız kendi ACTIVE oturumunu sonlandırabilir. Geçerli kilitli cevaplar korunur; eksik sorular otomatik BLANK olarak kaydedilmez. Eğer bütün evaluatedCount cevap zaten güvenilir kilitli ise tamamlamaya yönlendir (INVALID_STATE, tümü cevaplanmış; sonuç aksiyonu); tamamlanmış çalışmayı ABANDONED'e çevirmeye çalışma. Aksi durumda ABANDONED, finishedAt, aktif işaretçi temizleme ve abandonedSessionCount bir kez. Benzer tekrar/terminal durumda yeni değişiklik yoktur. Geri navigasyon tek başına abandon değildir.

### 6.7. Geçmiş ve sonuç

getPracticeHistory payload { cursor: string/null }; sahip filtre, createdAt DESC, ID DESC, en fazla 20 kayıt. ACTIVE oturum geçmişte değil, tanımlı devam aksiyonunda görünür. COMPLETED, ABANDONED ve sistem CANCELLED kayıtlar döner. Öğe {sessionId,courseId,topicId,status,requestedCount,actualCount,excludedQuestionIndexes,excludedCount,evaluatedCount,cancellationReason,answeredCount,correctCount,wrongCount,blankCount,accuracyPercent,createdAt,finishedAt}. nextCursor string/null; cursor yalnız kendi filtre/sıra bağlamında kabul edilir.

getPracticeReview payload {sessionId}; sadece terminal owner oturumu. Sonuç özeti geçmiş öğesiyle aynı, ek answers array questionIndex ASC; her cevap {questionIndex,questionId,versionId,stem,options,lockedAnswer,contentStatus}. Geçerli içerik AVAILABLE; geri çekilmiş içerik CONTENT_WITHDRAWN, stem/options/lockedAnswer=null, eski hatalı içerik döndürülmez. Yanıtlanmayan pozisyonlar için correctOptionKey ve açıklama gösterilmez; özet actualCount ve answeredCount farkını belirtir. Tamamlanmış yüzde floor(100*correctCount/evaluatedCount), evaluatedCount>0; ABANDONED ve CANCELLED başarı yüzdesi null. İlk sürüm 0 soruyla yeni oturum başlatılmaz; tüm soruları sonradan geri çekilen mevcut oturum CANCELLED olur (Bölüm 12.7).

### 6.8. Çevrimdışı devam — CEVAP ANAHTARI POLİTİKASI ONAYLANDI

Mevcut onaylı davranış offline yeni oturum yok, önceden hazırlanmış bireysel oturumda devam mümkün. Güvenlik kararı gerektiren ayrıntı: çözüm anahtarlarının daha soru kilitlenmeden tüm telefona indirilmesi manipüle edilmiş istemcide erken cevabı ve aynı soru havuzundan aktif düelloda avantajı açığa çıkarabilir.

Onaylanan cevap anahtarı politikası ve önerilen senkronizasyon ayrıntıları:

- Online başlatmada yalnız izinli bireysel oturumun 1–10 soru metni, seçenekleri, questionId/versionId ve sabit sıra yerel Drift'e alınır. Bunun için `getPracticeOfflineBundle` salt read, payload={sessionId}; yalnız kendi ACTIVE oturumu; data={sessionId, actualCount, excludedQuestionIndexes, excludedCount, evaluatedCount, questions:[...Bölüm 6.4 currentQuestion DTO, questionIndex eklenmiş; yalnız geri çekilmemiş pozisyonlar...]}.
- Kilitlenmemiş soruların doğru cevapları, açıklamaları/AI içeriği veya ilerideki düello soru anahtarı önceden indirilmez. Online önceden kilitli soruların izinli açıklamaları yerel olarak korunabilir.
- Ağ kesilirse UI seçim kilidi/boş bırakma yerel bekleyen kayıt olarak saklanır; doğru/yanlış, kaynak açıklama ve AI gösterilmeksizin "Bağlantı geldiğinde açıklama ve sonuç güncellenecek" durumu. Kullanıcı kaydedilmiş sonraki sorulara devam edebilir. Offline cevap, henüz güvenilir server kabulü değildir.
- Her yerel submit/advance işlemine oluşturulduğu anda sabit operationId ata; UID ve session/order ile ayrıştır. Ağ geldiğinde normal API'leri baştan sırayla gönder; sunucu sabit soru sürümü, indeks, sahiplik ve durum kontrolü yapar. Oturumun kilitli soru/advance sırası korunur.
- Başka cihaz aynı oturumda farklı cevap veya ilerleme kaydetmişse ilk güvenilir backend kabulü otoritedir. İstemci eski cevabı değiştiremez; uyumsuz yerel sırayı zorla uygulama, güncel oturumu al ve kullanıcıya çakışmayı bildir. Kabul edilmeyen kayıt istatistiğe/seriye eklenmez. Offline last result kullanıcıya sunucu kabulü tamamlanmadan nihai başarı olarak gösterilmez.
- Onaylanan takvim günü: offline cevabın seri günü sunucunun güvenilir ilk kabul günüdür (Europe/Istanbul), cihazın beyan ettiği tarih değil. Gece yarısı sonrasında senkronize edilen çevrimdışı cevap yeni güne yazılır (Bölüm 9.6).
- Cache yalnız aynı UID'nin ve uygun oturumun verisi; yeni oturum, aktif düello ve AI offline başlatılmaz. Hesap askıya alındığında/silindiğinde bağlantı dönüşünde sunucu işlemleri reddeder. PDD-06 Bölüm 8: aynı UID/installation ve süreçte 24 saatten az offline lease; cold-start offline yeni kilit yok, pending korunur. Sync önce güncel Auth/session/config/oturum doğrulaması, sonra aynı operationId ile ordinal sıra. Şifreli Drift, disk persistence kapalı; logout ve güvenilir erişim kaybında belirlenen temizlik uygulanır.
- İzinli bireysel pratikte daha önce görülmüş soru/cevap bilgisi gelecekteki bir düelloda insan hafızasından tamamen silinemez. Bu tasarım erken backend ifşasını engellemeye yöneliktir, mutlak hile önleme garantisi değildir.

### 6.9. Aday kabul senaryoları

| Kimlik | Senaryo | Beklenen |
|---|---|---|
| API-PRACTICE-TC-001 | Hedef 10, konu havuzu 7 | actualCount=7, başka konu yok |
| API-PRACTICE-TC-002 | Sıfır uygun soru | NO_ELIGIBLE_QUESTIONS, oturum oluşturulmaz |
| API-PRACTICE-TC-003 | Yanlış derse ait konu | INVALID_INPUT |
| API-PRACTICE-TC-004 | Aktif oturum var, yeni başlatma | ACTIVE_PRACTICE_EXISTS |
| API-PRACTICE-TC-005 | Aynı başlatma isteği tekrar, eski oturum tamamlanmış | Aynı işlem sonucu; yeni session oluşmaz (api_operations) |
| API-PRACTICE-TC-006 | Bireyselde 3 cevaplanmamış soru, 10 hedef, yeterli tekrar | Önce 3 cevaplanmamış, seçili kapsamdan 7 tekrar |
| API-PRACTICE-TC-007 | Son testte boş bırakılmış aday ve önceden cevaplanmış son test dışı aday | Boş bırakılmış aday önce |
| API-PRACTICE-TC-008 | Aynı eski cevap tekrar senkronize | Tek cevap ve tek sayaç artırımı |
| API-PRACTICE-TC-009 | Kilitli cevaba farklı seçenek | ANSWER_ALREADY_LOCKED |
| API-PRACTICE-TC-010 | İndeks/soru/sürüm eşleşmez | INVALID_STATE |
| API-PRACTICE-TC-011 | Kilitlenmemiş sorunun DTO'su | Cevap anahtarı ve açıklama yok |
| API-PRACTICE-TC-012 | Boş bırakılır | BLANK, açıklama erişimi online açılır, streak artmaz |
| API-PRACTICE-TC-013 | Kilit sonrası uygulama kapanıp açılır | Aynı LOCKED soru ve açıklama |
| API-PRACTICE-TC-014 | Cevap kilitlenmeden advance | INVALID_STATE |
| API-PRACTICE-TC-015 | Son soru kilitli, advance iki kez | Tek COMPLETED ve tek completedSessionCount artışı |
| API-PRACTICE-TC-016 | Yarım test sonlandırılır | Kilitli cevaplar kalır; eksikler blank olmaz |
| API-PRACTICE-TC-017 | Yeni test offline başlatılır | Yok; yerel yeni session oluşturulmaz |
| API-PRACTICE-TC-018 | Offline uygun bundle var, cevap kilitlenir | Yerel bekleyen cevap; çözüm yok; bağlantı sonrası güvenilir sonuç |
| API-PRACTICE-TC-019 | İki cihaz farklı seçim, senkronizasyonda yarış | İlk server kabulü korunur |
| API-PRACTICE-TC-020 | Normal soru sürümü değişir, mevcut oturuma dönülür | Sabit eski sürüm/sıra |
| API-PRACTICE-TC-021 | 7 soruluk oturum tamamlandı; 7 doğru | %100, hedef 10 payda değil |
| API-PRACTICE-TC-022 | Başka kullanıcının session/review çağrısı | Erişim reddi; çözüm anahtarı sızmaz |

Proje sahibi operation kayıt koleksiyonu, bireysel cevaplanmamış önceliğinin son oturumdan kaçınmadan üstün olması ve offline doğru cevap/açıklamanın bağlantı gelene kadar gösterilmemesini onayladı. Offline aktivite günü, kesin conflict/cache, sonuç geçişleri ve kabul sınırlarının kalan ayrıntıları uygulama öncesi ayrı netleştirilecek. Bu senaryolar çalıştırılmadı.

## 7. Düello davetleri, lobi ve lig eşleştirme — DAVET KURALLARI ONAYLANDI

Referanslar: MOD-DUEL, MOD-LEAGUE, MOD-NOTIFICATION, PDD-04 Bölüm 6–7. Bu bölüm düellonun güvenilir biçimde oluşturulmasını tanımlar. Soru zamanlayıcısı, cevap kabulü ve nihai karar sonraki bölümde belirlenecektir.

Tüm callable işlevler ACTIVE, e-postası doğrulanmış USER ile erişilir; aktör UID token'dan türetilir. Yeni oturumlar bakım ve sürüm sınırına tabidir. Aktif bireysel test tek başına düello engeli değildir. Her mutation api_operations sözleşmesine tabidir; ham Firestore düello dokümanları istemciye verilmez.

### 7.1. API envanteri

| Fonksiyon | Tür | Payload |
|---|---|---|
| getDuelLobby | read | {incomingCursor:string/null} |
| findDuelOpponent | read | {username} |
| createDuelInvitation | mutation | {opponentUserId, opponentUsername, courseId} |
| respondToDuelInvitation | mutation | {duelId, decision: ACCEPT/REJECT} |
| cancelDuelInvitation | mutation | {duelId} |
| joinRankedQueue | mutation | {courseId} |
| getRankedQueueStatus | read | {} |
| cancelRankedQueue | mutation | {requestId} |

### 7.2. Rakip arama ve arkadaş düellosu kapasitesi

- findDuelOpponent tam username eşleşmesiyle usernames ve public_profiles referanslarını doğrular. Başarılı data: {userId,username,avatarPath,leagueTier,title}. Kendi hesabı, geçersiz/kullanılamayan hedef ve doğrulanmamış/etkin olmayan hesap OPPONENT_UNAVAILABLE (not-found); özel hesap durumu ifşa edilmez. E-posta/gerçek ad ile arama yok. PDD-06 10.2: geçerli biçimli arama 20/dk, bulunmayan hedef dahil; yeni başarılı createDuelInvitation 10/saat. Aynı operationId tekrar sayılmaz. RATE_LIMITED + retryAfterSeconds.
- PENDING_ACCEPTANCE: gönderen kabulden önce çözebildiği için gönderenin activeFriendlyDuelIds alanında bir slot kullanır; davet alan, kabul etmeden slot kullanmaz. Böylece istenmeyen davetler alıcının üç düello hakkını doldurmaz.
- ACCEPT ile davet alanın da slotu ayrılır. Her kullanıcının en fazla 3 pending giden/kabul edilmiş arkadaş düellosu olabilir. Kendi sorularını bitirip diğerini bekleyen taraf sonuç gelene kadar kapasiteyi kullanır.
- Davet alanın üç slotu doluysa FRIENDLY_LIMIT_REACHED (failed-precondition); geçerli bekleyen davet korunur. Kullanıcı reddedebilir veya süre dolmadan slot boşalırsa kabul edebilir.
- Aynı kullanıcı çifti arasında hangi yönde olursa olsun PENDING_ACCEPTANCE/ACTIVE arkadaş düellosu varsa DUPLICATE_DUEL (already-exists). Transaction iki kullanıcının aktif listelerini ve ilgili çift kaydını doğrular. Terminal/expired kayıtlar güvenilir biçimde sonuçlandırılır ve slotları tek seferde temizlenir.

### 7.3. `createDuelInvitation`

```json
{
  "opponentUserId": "example-opponent-uid",
  "opponentUsername": "mehmet_01",
  "courseId": "anayasa-hukuku"
}
```

- Gönderen token UID'si, opponentUserId ve username güncel rezervasyonla eşleşmeli; eski kullanıcı adı arama sonucu yeni hesaba davet oluşturamaz.
- Seçili aktif dersin active konularında tam 5 benzersiz kullanılabilir PUBLISHED soru gerekir; 5'ten azsa NO_DUEL_QUESTIONS (failed-precondition), diğer derslerden soru alınmaz.
- Atomik oluşturma: duels.type=FRIENDLY, status=PENDING_ACCEPTANCE, initiatorId=caller, participantIds tam iki UID, deletedParticipantCount=0, sabit questionRefs tam 5, createdAt=now, invitationExpiresAt=now+24 saat; acceptedAt/completionDeadlineAt/resolutionType/winnerId/cancellationReason/resolvedAt=null. İki duel_participants NOT_STARTED ve sıfır sayaçlarla hazırlanır. Gönderen slotu, idempotent işlem ve tekil DUEL_INVITE olayı birlikte oluşturulur.
- Gönderen kabulden önce çözebilir; davet alan kabul etmeden çözemez. Davet son sınırı invitationExpiresAt hariçtir; tam 24 saat sonra kabul edilemez. Scheduler gecikse de süre uzamaz.
- Başarılı data Bölüm 7.6 DuelLobbyItem'dır. Aynı operationId tekrarında yeni davet, yeni soru seti veya ikinci bildirim oluşturulmaz.

### 7.4. `respondToDuelInvitation`, `cancelDuelInvitation`

respondToDuelInvitation payload {duelId, decision:"ACCEPT"|"REJECT"}; yalnız davet edilen taraf, yalnız geçerli PENDING_ACCEPTANCE.

- ACCEPT: now < invitationExpiresAt; alıcı kapasitesi uygunsa transaction'da ACTIVE, acceptedAt=now, completionDeadlineAt=now+24 saat ve alıcı slotu yazılır. Gönderen önceki çözüm durumunu korur; önceden tamamladıysa tekrar çözmez. Gönderene DUEL_INVITE_ACCEPTED tekil bildirimi.
- REJECT: CANCELLED, cancellationReason=INVITE_REJECTED, resolvedAt=now; ilgili slot temizlenir; LP/galibiyet/mağlubiyet yok. DUEL_INVITE_REJECTED tekil bildirimi.
- Expiry: CANCELLED / INVITE_EXPIRED, ilgili slot temizliği; kabul isteğine INVITATION_EXPIRED (failed-precondition). Tamamlanmış gönderen çözümü bile kabul edilmemiş davete sonuç oluşturmaz.
- cancelDuelInvitation payload {duelId}: onaylanan kural yalnız gönderen ve PENDING_ACCEPTANCE iken iptal edebilir. CANCELLED / INVITE_WITHDRAWN, LP ve istatistik yok. Kabul edilmiş ACTIVE düello bu fonksiyonla iptal edilemez (INVALID_STATE); terk/ortak süre kuralı ayrı tanımlanır.
- Accept/reject/cancel/expiry yarışında yalnız geçerli ilk transaction kazanır. Aynı operationId tekrarında acceptedAt veya son tarih değişmez. Terminal davet tekrar açılmaz.
- Başarılı data güvenli DuelLobbyItem. Terminal CANCELLED durumda bütün action flag'leri false ve cancellationReason uygun kod.

### 7.5. Ortak soru seti ve ranked eşleştirme

**Soru seçimi:**
1. Seçili dersin aktif konularındaki geçerli PUBLISHED, tam A–E seçenekli, sabit version/solution bütünlüğü olan sorular.
2. Her kullanıcı için practiceAnsweredCount + duelAnsweredCount > 0 olan stabil questionId daha önce cevaplanmıştır; boş cevap ve iptal edilmiş düelloya ait uygun olmayan cevaplar sayılmaz.
3. Önce iki tarafın da cevaplamadığı; sonra yalnız bir tarafın cevapladığı; son olarak iki tarafın da cevapladığı sorular. Her grupta sunucu rastgele seçer, 5 benzersiz soru tamamlandıktan sonra sıralamayı bir kez karıştırır. RNG test fixture ile denetlenebilir.
4. Soru ve seçenek sırası iki taraf için aynı ve değişmez. Aktif düellonun tam soru listesi/çözüm bilgisi lobi/kuyruk DTO'sunda açılmaz; ortak havuzdan daha önce öğrenilen yanıtlar bütünüyle engellenemez.

**joinRankedQueue** payload {courseId}; kullanıcı rakibi/leagueTier'ı belirleyemez. Sunucu güncel haftalık üyelik, uygun ders ve en az 5 soru, geçerli kullanıcı ve boş activeRankedDuelId kontrol eder. Üyelik hazır değilse LEAGUE_MEMBERSHIP_PENDING; aktif lig düellosu varsa ACTIVE_RANKED_EXISTS (failed-precondition, izinli mevcut duelId).

- match_queue/{uid}: yeni WAITING kaydı requestId=operationId, courseId, güvenilir leagueTier, requestedAt=now, expiresAt=now+24h, matchedDuelId=null, updatedAt. Aynı derste geçerli bekleme varsa mevcut kayıt dönülür; farklı ders için önce iptal gerekir (QUEUE_ALREADY_WAITING). Retry yeni 24 saat oluşturmaz.
- Rakip adayları: farklı UID, aynı güncel lig kademesi ve ders, doğrulanmış/ACTIVE, geçerli WAITING ve boş ranked slotu. Aynı haftalık grup zorunlu değil. Alternatif bulunuyorsa son 24 saatte RANKED eşleşme kurulmuş rakipler hariç; sonra requestedAt ASC, UID ASC. Alternatif yoksa önceki rakip de seçilebilir. Bot yok.
- Her iki kullanıcı ve kuyruk kaydı transaction'da yeniden doğrulanır. Tek RANKED ACTIVE düello, iki participant ve aynı 5 soru oluşturulur; initiatorId=null, invitationExpiresAt=null, acceptedAt=now, completionDeadlineAt=now+24h. İki queue MATCHED ve aynı matchedDuelId; kullanıcı slotları atanır, bildirimi iki alıcıya tekilleştir. Başka işlem rakibi almışsa yeniden değerlendir.
- Haftası değişen bekleyen kullanıcının güncel üyeliği yoksa eşleşme durur; öneri hazır olunca leagueTier yenilenir ve ilk requestedAt/expiresAt korunur.
- expiresAt<=now ise EXPIRED; LP değişmez. Uygun rakip yoksa WAITING devam eder. Soru havuzu beşin altına düşerse yeni düello oluşmaz, güvenli terminal durum çözümü sonraki sözleşmede.
- getRankedQueueStatus payload={} kendi kaydı; cancelRankedQueue payload {requestId}: yalnız owner ve aynı geçerli WAITING kayıt CANCELLED yapılır. Eski istek yeni kuyruğu iptal edemez. MATCHED ise QUEUE_ALREADY_MATCHED, mevcut duelId; oluşmuş düello korunur.

Başarılı queue DTO örneği:

```json
{
  "status": "WAITING",
  "requestId": "7eca70ad-413e-4f0a-b0e1-63822a548ecf",
  "courseId": "anayasa-hukuku",
  "leagueTier": "SULH",
  "requestedAt": "2026-12-26T19:00:00.000Z",
  "expiresAt": "2026-12-27T19:00:00.000Z",
  "matchedDuelId": null
}
```

Status WAITING/MATCHED/CANCELLED/EXPIRED; kayıt yoksa NONE ve diğer alanlar null. matchedDuelId yalnız eşleşme ile dolu. Aday kullanıcıların queue bilgileri istemciye verilmez.

### 7.6. Lobi DTO

```json
{
  "duelId": "32579272-6b0c-4cd1-9a64-343111aa3a12",
  "type": "FRIENDLY",
  "courseId": "anayasa-hukuku",
  "status": "PENDING_ACCEPTANCE",
  "invitationDirection": "OUTGOING",
  "opponent": {
    "userId": "example-opponent-uid",
    "username": "mehmet_01",
    "avatarPath": null,
    "leagueTier": "SULH",
    "title": "STAJYER"
  },
  "ownProgress": "NOT_STARTED",
  "opponentCompleted": false,
  "invitationExpiresAt": "2026-12-27T19:00:00.000Z",
  "completionDeadlineAt": null,
  "cancellationReason": null,
  "canStartOrResume": true,
  "canAccept": false,
  "canReject": false,
  "canCancelInvitation": true
}
```

invitationDirection INCOMING/OUTGOING (RANKED null). ownProgress: NOT_STARTED, IN_PROGRESS, COMPLETED. Rakibin gerçek doğru/yanlış/boş sayısı, cevap anahtarı, currentIndex ve tam soru listesi dönmez. Action flag'leri güncel süre, durum, rol, kapasite ve sahipliğe göre oluşturulur; işleme geçerken tekrar doğrulanır.

getDuelLobby payload={incomingCursor:string/null}, ilk sayfa null. data={incomingInvites:[DuelLobbyItem],incomingNextCursor:string/null,outgoingInvites:[DuelLobbyItem],activeFriendly:[DuelLobbyItem],activeRanked:DuelLobbyItem|null,rankedQueue:RankedQueueDTO,friendlyUsedCount:integer,friendlyLimit:3}. Yalnız gelen davetler en fazla 20 öğe/sayfa, createdAt DESC, ID DESC. QRY-07 güvenilir aktör/participant, PENDING_ACCEPTANCE, initiatorId != aktör ve güncel expiry şartı; cursor aynı UID/sorgu/sıralama bağlamına bağlıdır. Geçersiz/yabancı cursor güvenli INVALID_INPUT. Backend sınırlı batch taramasıyla uygun öğeleri toplar; tarama sınırına uğrayan kısa sayfada devam cursor'ı son incelenen kayıtla bağlar, kalanlar sessizce kaybolmaz. Son gerçek sayfada incomingNextCursor=null. Diğer listeler mevcut aktif 3/1 kapasite sınırları içinde tam döner. Lobi açılışı/foreground/manuel yenileme ve davet mutation sonrası ilk sayfa güncellenir; daha fazla getirilen öğeler duelId ile tekilleştirilir. Bildirimden belirli duelId'ye erişim ilk sayfaya bağlı değildir: getDuelState Bölüm 8.3, aynı izinli DuelLobbyItem detay projeksiyonunu döndürür. PDD-07 Bölüm 3.2 ve PDD-06 abuse sınırları kanoniktir.

### 7.7. Aday kabul senaryoları

| Kimlik | Senaryo | Beklenen |
|---|---|---|
| API-DUEL-INV-TC-001 | Geçerli rakip username | Sadece açık profil |
| API-DUEL-INV-TC-002 | Kendi username'i veya uygun olmayan hesap | OPPONENT_UNAVAILABLE |
| API-DUEL-INV-TC-003 | Seçilen derste 4 uygun soru | NO_DUEL_QUESTIONS |
| API-DUEL-INV-TC-004 | Gönderen pending davette çözmek ister | Gönderen izinli; alıcı kabulden önce değil |
| API-DUEL-INV-TC-005 | Gönderenin 3 pending/aktif slotu dolu | FRIENDLY_LIMIT_REACHED |
| API-DUEL-INV-TC-006 | 3 gelen kabul edilmemiş davet | Alıcının slotları dolmaz |
| API-DUEL-INV-TC-007 | Alıcının 3 aktif slotu dolu; kabul ister | Ret, bekleyen davet korunur |
| API-DUEL-INV-TC-008 | Karşılıklı eşzamanlı davet | En fazla bir devam eden arkadaş düellosu |
| API-DUEL-INV-TC-009 | Kabul tam 24 saat sınırında | INVITATION_EXPIRED |
| API-DUEL-INV-TC-010 | Gönderen bitirdi, sonra kabul | Ortak 24h; gönderen tekrar çözmez |
| API-DUEL-INV-TC-011 | Gönderen PENDING daveti geri çeker | CANCELLED, LP yok |
| API-DUEL-INV-TC-012 | Gönderen ACTIVE daveti iptal eder | INVALID_STATE |
| API-DUEL-MATCH-TC-001 | Aynı lig ve ders, uygun aday | Tek RANKED düello, ortak 24h |
| API-DUEL-MATCH-TC-002 | Ders veya lig farklı | Eşleşme yok |
| API-DUEL-MATCH-TC-003 | Yeni rakip uygun, eski rakip de bekliyor | Yeni rakip tercih |
| API-DUEL-MATCH-TC-004 | Yalnız uygun eski rakip var | Eşleşebilir |
| API-DUEL-MATCH-TC-005 | Eşzamanlı iki eşleşme aynı UID | En fazla 1 aktif RANKED |
| API-DUEL-MATCH-TC-006 | Kuyruk 24h doldu/iptal edildi | Eşleşme/LP yok |
| API-DUEL-MATCH-TC-007 | Aynı istek yeniden gönderilir | Süre uzamaz, çift kayıt yok |
| API-DUEL-MATCH-TC-008 | MATCHED sonrası kuyruk iptal | QUEUE_ALREADY_MATCHED, düello korunur |
| API-DUEL-MATCH-TC-009 | 3 ortak yeni soru ve yeterli kalan havuz | 3 ortak yeni + 2 uygun aynı ders sorusu |

Proje sahibi bekleyen davetin gönderen slotunu kullanmasını, alıcının kabul sonrası slot kullanmasını ve göndericinin yalnız kabul edilmemiş daveti geri çekebilmesini onayladı. Ortak soru geçmişinde iki mod, lig adaylarının ayrıntılı sırası ve hafta geçişindeki bekleme önerileri uygulama öncesi ayrıca doğrulanacak. Aday testler henüz çalıştırılmadı.

## 8. Aktif düello, zamanlayıcı ve nihai karar API — TEMEL KARARLAR ONAYLANDI

Referanslar: MOD-DUEL, PDD-04 Bölüm 6–8, PDD-11 Bölüm 7. Sunucu güvenilir saat ve sabit soru sürümü otoritesidir. Hem FRIENDLY hem RANKED tam 5 soru, soru başına en fazla 30 saniye; tek seçimle kilitleme, aktif akışta doğru sonuç/açıklama/AI yok.

### 8.1. İşlem envanteri

| Fonksiyon | Tür | Payload |
|---|---|---|
| getDuelState | read | {duelId} |
| openDuelQuestion | mutation | {duelId, expectedQuestionIndex} |
| submitDuelAnswer | mutation | {duelId, questionIndex, questionId, versionId, selectedOptionKey} |
| syncDuelState | mutation | {duelId} |
| getDuelResult | read | {duelId} |
| getDuelHistory | read | {cursor:string/null} |
| getDuelReview | read | {duelId} |
| processExpiredDuelQuestions | internal worker | Güvenilir açık soru süre sınırı |
| resolveDuel | internal worker/işlem | Güvenilir duelId; istemciye açık puan endpointi değil |

Normal kullanıcı callable'ları yalnız doğrulanmış ACTIVE participant UID için çalışır. getDuelHistory kendi geçmişini döndürür. Worker işlemleri mobil/web istemciye doğrudan açık değildir; istemci result, winnerId, lp, doğru seçenek, süre veya sayaç atayamaz. Mutation kimlikleri PDD-11 Bölüm 5 ile tekilleştirilir.

### 8.2. Güvenilir zaman ve katılımcı durum makinesi

| Durum | Koşul / eylem |
|---|---|
| NOT_STARTED | Henüz ilk soru açılmadı; currentIndex=0 |
| IN_PROGRESS / BETWEEN_QUESTIONS | Önceki cevap kilitli; sıradaki index belli, yeni soru başlangıç ve deadline null |
| IN_PROGRESS / QUESTION_OPEN | Sadece açık sorunun başlama/deadline alanları dolu |
| IN_PROGRESS / QUESTION_EXPIRED | Soru zamanı doldu ama worker/uygun mutasyon henüz timeout'u kaydetmedi; yeni cevap kabul edilmez |
| COMPLETED | Tam 5 cevap/timeout kaydı var; completedAt güvenilir zaman; soru açılmaz |
| RESOLVED / CANCELLED | Ana düello terminal; katılımcının yeni cevap/değişiklik yetkisi yok |

PDD-04 participant status enum'u NOT_STARTED/IN_PROGRESS/COMPLETED olarak korunur. BETWEEN_QUESTIONS, QUESTION_OPEN, QUESTION_EXPIRED geçici DTO durumlarıdır, ayrı kalıcı enum veya koleksiyon değildir. Terminal ana düello durumu her zaman katılımcı aşamasının üstünde değerlendirilir.

- PENDING_ACCEPTANCE FRIENDLY düellosunda yalnız initiator çözebilir; geçerli davet sınırı invitationExpiresAt. ACCEPT sonrası iki taraf için ortak completionDeadlineAt geçerlidir; gönderenin hâlihazırda başlamış 30 saniyelik süresi kabul ile yeniden başlatılmaz.
- ACTIVE RANKED veya FRIENDLY ortak bitiş zamanına kadar çözülebilir. Yeni soru açılırken güvenilir başlangıç S, soru bitişi önerilen min(S+30s, o andaki davet/ortak düello deadline). Bu nedenle son toplam süre sınırında soru 30 saniyeden kısa olabilir; 24 saat genişletilmez. Davetin kabulü açık sorunun saklanmış süresini uzatmaz.
- Soru kabul aralığı [S,D); D anında veya sonra yeni seçenek kabul edilmez. İstemci sayacı bilgi gösterir; cihaz saati, client timestamp veya çevrimdışı kaydı güvenilir cevap zamanı değildir. ServerTime, questionStartedAt ve questionDeadlineAt UTC ISO timestamp DTO alanlarıyla verilir.
- Geçerli zamanı ve sahipliği backend transaction karar anında doğrular; transaction yeniden denenirse güvenilir now yeniden değerlendirilir. Ağ gecikmesi 30 saniyeye dahildir; server kabulüne ulaşmamış yerel tıklama başarı değildir.
- Onaylanan karar: önceki cevap kilitlendiğinde sıradaki sorunun 30 saniyesi, sunucudan o soru ilk kez açıldığında başlar. Online UI hemen açma isteği gönderir; ağ kesintisinde henüz gösterilmeyen soruların 30 saniyesi başlamaz. Daha önce başlamış sayaç hiç durmaz. Ortak 24 saat her durumda işlemeye devam eder, bu mekanizma toplam süreyi uzatmaz.

### 8.3. `openDuelQuestion`, `getDuelState`, `syncDuelState`

openDuelQuestion payload:

```json
{
  "duelId": "32579272-6b0c-4cd1-9a64-343111aa3a12",
  "expectedQuestionIndex": 0
}
```

- Terminal, geçersiz bekleyen/aktif, süresi biten veya COMPLETED katılımcı için yeni soru açılmaz. Gönderen bekleyen davette izinli; alıcı kabulden önce INVALID_STATE.
- expectedQuestionIndex, güvenilir currentIndex (0–4) ile eşleşmeli. Aynı açık soru yeniden istenirse aynı startedAt/deadline, aynı soru ve seçenek sırası; 30 saniye yeniden başlamaz.
- NOT_STARTED veya BETWEEN_QUESTIONS durumunda, güvenilir now ile soru açılır ve PDD-04 ilgili alanlar yazılır. NOT_STARTED → IN_PROGRESS ve startedAt=now; önceki kilitli cevap tekrar değiştirilemez.
- Aynı operationId ile tekrar önceki işlemi uygulatmaz. İstemci geçerli güncel durumu getDuelState ile senkronize eder; eski bir openDuelQuestion isteği ileri indeksi kendiliğinden açamaz.
- getDuelState salt read, yalnız güvenli DTO; süresi dolmuş açık soru QUESTION_EXPIRED ve currentQuestion=null; cevap kabul etmez. syncDuelState mutation veya güvenilir worker mevcut süre aşımı/terminal geçişini atomik işler. Yeni soru başlatmak ayrı openDuelQuestion işlemidir.
- Worker gecikmesi şu anki deadline kontrolünü kaldırmaz. Süresi dolmuş kaydın henüz fiziken işlenmemesi yeni cevabı veya zamanı meşru kılmaz.

Örnek aktif data:

```json
{
  "duelId": "32579272-6b0c-4cd1-9a64-343111aa3a12",
  "duelStatus": "ACTIVE",
  "ownStatus": "IN_PROGRESS",
  "questionPhase": "QUESTION_OPEN",
  "currentIndex": 0,
  "answeredCount": 0,
  "totalQuestions": 5,
  "opponentCompleted": false,
  "effectiveDuelDeadlineAt": "2026-12-27T19:00:00.000Z",
  "questionStartedAt": "2026-12-26T19:00:00.000Z",
  "questionDeadlineAt": "2026-12-26T19:00:30.000Z",
  "currentQuestion": {
    "questionId": "q1",
    "versionId": "v1",
    "stem": "Örnek soru",
    "options": [
      {"key":"A","text":"Seçenek A"},
      {"key":"B","text":"Seçenek B"},
      {"key":"C","text":"Seçenek C"},
      {"key":"D","text":"Seçenek D"},
      {"key":"E","text":"Seçenek E"}
    ]
  }
}
```

İzinli belirli duelId için getDuelState data ayrıca lobbyItem:DuelLobbyItem|null alanı taşır (PENDING_ACCEPTANCE/ACTIVE için Bölüm 7.6 kapsamındaki yalnız izinli güncel projeksiyon; terminal için null, getDuelResult kullanılır). Bu mevcut alan izinlerini genişletmez; ilk sayfada bulunmayan gelen davetin detail/deep-link erişimi için yeni endpoint gerekmez. Yalnız QUESTION_OPEN fazı currentQuestion içerir; diğerlerinde null. questionStartedAt/questionDeadlineAt açık/expired soruya ait güvenilir değer, diğer fazlarda null. ownStatus COMPLETED veya duelStatus terminal olduğunda questionPhase null. answeredCount sadece kendi kilitli cevap sayısı, doğruluk bilgisi değildir. Rakibin skoru, cevapları, süreleri, gelecek soru listesi, correctOptionKey, açıklama ve AI hiçbir aktif DTO'da dönmez.

### 8.4. `submitDuelAnswer`

```json
{
  "duelId": "32579272-6b0c-4cd1-9a64-343111aa3a12",
  "questionIndex": 0,
  "questionId": "q1",
  "versionId": "v1",
  "selectedOptionKey": "B"
}
```

- selectedOptionKey yalnız A–E (null/boş string reddedilir); düelloda seçenek tıklaması ikinci onay olmaksızın doğrudan kilitleme isteği gönderir. Boş sonuç yalnız güvenilir timeout ile oluşur.
- Geçerli katılımcı, aktif ana durum (gönderen için geçerli PENDING dahil), açık soru, eşleşen sabit index/questionId/versionId ve güvenilir now < deadline şartı. D veya sonrası QUESTION_TIME_EXPIRED (failed-precondition), timeout güvenilir biçimde işlenir; LP/cevap keyfi istemci girdisiyle değişmez.
- key("duel-answer",duelId,userId,questionIndex) tek cevap kaydı: ilk kabul edilen seçimin CORRECT/WRONG değerlendirmesi yalnız backend'de. questionStartedAt, questionDeadlineAt ve lockedAt güvenilir. Transaction cevap/sayaç/durum değişimini tek sefer uygular.
- Aynı cevap retry'sinde ikinci kayıt veya ikinci sayaç olmaz. Farklı seçim ANSWER_ALREADY_LOCKED. Timeout önce kesinleşmişse tıklama boş cevabı değiştirmez. Soru başka indeks veya sürümle açılamaz.
- Geçerli kilitlenmeden sonra sonraki index bir artırılır, başladığı ve bitiş alanları null; beşinci kayıtta COMPLETED ve completedAt; currentIndex=4 tutulur. Son soru haricinde UI otomatik openDuelQuestion(nextIndex) çağırabilir (yeni 30 saniye o istekle başlar).
- Yanıt: {duelId,questionIndex,locked:true,selectedOptionKey,answeredCount,ownStatus,nextQuestionIndex}. nextQuestionIndex bir sonraki 0–4 veya COMPLETED ise null. Doğru/yanlış, correctOptionKey, doğru sayısı, LP, AI ve açıklama yoktur.
- Sadece sunucu kabulü tıklamayı kesinleştirir. İnternet yoksa yeni seçim/cevap kaydı oluşturulmaz; önceki süre işleyecek. Bağlantı geri geldiğinde syncDuelState ve getDuelState ile doğrulanmış konum alınır.

### 8.5. Timeout, çıkış ve deadline sonuçlandırması

- processExpiredDuelQuestions açık IN_PROGRESS soruları trusted deadline ile tarar. Soru expire oldu ve henüz kayıt yoksa aynı deterministik answerId ile selectedOptionKey=null/result=BLANK kaydeder; lockedAt güvenilir saklanan deadline (worker'ın daha geç işlendiği an değil). Sayaç/indeks/COMPLETED geçişi normal cevapla aynı atomik kural.
- Aynı timeout işleminin tekrar çağrılması yeni BLANK kaydı veya sayaç üretmez. Beşinci soru timeout olduğunda toplam beş kayıt varsa COMPLETED; completedAt mantıksal soru deadline'ıdır. Açılmamış sonraki sorular kendiliğinden BLANK oluşturmaz.
- Kullanıcı geri çıkar veya uygulama kapanırsa açık sayaç durdurulmaz. Ayrı erken teslim/mağlubiyet API'si ilk sürümde yoktur (onaylanan çıkış davranışı). Kabul edilmiş düellodan çıkmak anlık mağlubiyet/LP işlemi değildir; ortak 24 saat boyunca geri dönülebilir.
- Ortak deadline geldiğinde önce fiilen açılmış ve effective deadline'ı dolmuş sorular güvenilir biçimde timeout olarak işlenir. Bu aşamada iki COMPLETED varsa NORMAL, tek COMPLETED varsa FORFEIT, ikisi de NOT_STARTED/IN_PROGRESS ise CANCELLED (BOTH_INCOMPLETE). Beşinci soru cutoff'ta timeout ile tamamlanmışsa beş cevap kaydı bulunduğundan COMPLETED sayılır. Açılmamış sorular geriye dönük BLANK yaratılmaz.
- Kabul edilmemiş FRIENDLY davet süresi geçtiğinde INVITE_EXPIRED, tamamlanmış gönderen olsa bile RESOLVED/LP yok. AcceptedAt öncesi iki tarafın olağan sonuçlandırması mümkün değildir.
- Deadline worker geç çalışırsa kullanıcıya yeni süre verilmez. Scheduler tipi, sıklığı ve güvenilir retry/deadline görevi altyapı promptunda sabitlenir. Uygulama üreticisi cihaz sayacıyla çözüm sonlandırmaz.

### 8.6. `resolveDuel` — güvenilir backend sonuç işlemi

| Koşul | Ana kayıt | Sonuç / RANKED LP |
|---|---|---|
| İki taraf COMPLETED, A'nın doğru sayısı yüksek | RESOLVED / NORMAL | A WIN +3, B LOSS +0 |
| İki taraf COMPLETED, eşit doğru | RESOLVED / NORMAL | DRAW, iki taraf +1 |
| Ortak deadline'da sadece A COMPLETED | RESOLVED / FORFEIT | A WIN +3, B LOSS +0 |
| Ortak deadline'da ikisi de tamamlamadı | CANCELLED / BOTH_INCOMPLETE | LP yok; kazanma/mağlubiyet yok |
| Sabit soru sürümü geri çekildi; düello henüz nihai değil | CANCELLED / CONTENT_WITHDRAWN | LP yok; kazanma/mağlubiyet yok; Bölüm 12.7 |
| Bekleyen davet reddi, geri çekme, expiry | CANCELLED | LP ve düello sonuç istatistiği yok |

FRIENDLY her sonuçta LP=0 ve league_point_events yok. NORMAL doğru cevap sayısı karşılaştırılır, süre tiebreak veya yanlış cezası yok. FORFEIT'te kazanan tamamlayan taraftır, kısmi doğru sayısı hükmen sonucu değiştirmez.

- Sonuç işlemi iki katılımcı durumu, deadline ve mevcut ana durumunun transaction kontrolünden geçer; tek nihai karar/resolvedAt oluşturulur. Kazanan winnerId veya berabere/null. CANCELLED için resolutionType/winnerId=null.
- RANKED RESOLVED için PDD-04 league_point_events deterministik duelId+userId kimliğiyle iki kayıt (mağlubiyet delta=0 dahil). Lig üyeliği, LP, ilgili sayaçlar ve bu olaylar atomik/idempotent güncellenir. Sonucun güvenilir backend kesinleşme anında geçerli hafta esas alınır; ertesi haftaya sarkan worker veya düello için dönem atfı MOD-LEAGUE ile birlikte kesinleştirilir.
- Her iki türde NORMAL/FORFEIT sonuçlar uygun kullanıcı istatistiğine bir kez işlenir. FORFEIT kazanma/mağlubiyet wins/losses toplamının alt kümesidir; ekstra düello sayılamaz.
- Öneri: RESOLVED düellodaki kabul edilmiş nonblank cevaplar question_progress.duelAnsweredCount ve uygun kazanımlara katılır; tamamlanmamış pozisyonlar sayılmaz. Günlük seri, onaylanan Bölüm 9.6 uyarınca geçerli nonblank kilidin sunucu kabul gününe işlenir ve sonradan CANCELLED olsa da korunur; sonuç ve doğruluk projeksiyonlarından ayrıdır. Doğruluk, LP ve unvan etkisi terminal karardan önce kullanıcıya yayınlanmaz.
- İlgili slotlar bir kez temizlenir; DUEL_RESULT bildirimi iki uygun alıcıya tekilleştirilir. Terminal karar sonrası aynı resolveDuel yeniden çağrılsa LP, rozet ve bildirim tekrar üretilmez. Hesap silme/askıya alma ve sezon kapanış yarışı açık teknik konudur.

### 8.7. Sonuç, geçmiş ve inceleme

getDuelResult payload {duelId}; yalnız mevcut gerçek izinli katılımcılar (normal iki; redakte terminal kayıtta kalan bir). RESOLVED data örneği:

```json
{
  "duelId": "32579272-6b0c-4cd1-9a64-343111aa3a12",
  "type": "RANKED",
  "status": "RESOLVED",
  "resolutionType": "NORMAL",
  "outcome": "WIN",
  "own": {"answeredCount":5,"correctCount":4,"wrongCount":1,"blankCount":0},
  "opponent": {"answeredCount":5,"correctCount":2,"wrongCount":2,"blankCount":1},
  "lpDelta": 3,
  "seasonId": "2026-12-21",
  "resolvedAt": "2026-12-26T19:05:00.000Z",
  "canReview": true
}
```

outcome WIN/DRAW/LOSS; FRIENDLY lpDelta=0, seasonId=null. FORFEIT tamamlamayanın answeredCount <5 olabilir; açılmamışlar yanlış/boş sayılmaz. CANCELLED durumda resolutionType/outcome/own/opponent/seasonId=null, lpDelta=0, canReview=false ve cancellationReason ayrı güvenli kod. PENDING/ACTIVE için RESULT_NOT_READY (failed-precondition); doğru sayıları dönmez. PDD-06 5.4: silinmiş rakipli RESOLVED geçmişte yalnız kalan gerçek katılımcı yetkilidir; retainedResult outcome/resolutionType/lpDelta/seasonId otoritedir, kendi skor korunur, opponent=null, winnerId=null otomatik DRAW değildir; CANCELLED puansız ve incelemesiz kalır.

getDuelHistory payload {cursor:string/null}; kendi participant ilişkisi üzerinden RESOLVED/CANCELLED, createdAt DESC ve ID DESC, 20 kayıt; nextCursor. Öğeler duelId,type,courseId,status,opponent izinli kimlik projeksiyonu (silinmişse isDeleted=true,userId=null,username/avatarPath/title=null; görünen metin “Silinmiş kullanıcı”), createdAt,resolvedAt,outcome,resolutionType,lpDelta,canReview. Aktif düellolar lobi üzerinden.

getDuelReview payload {duelId}; yalnız RESOLVED owner participant, ayrıntı Bölüm 6.7'ye benzer izinli kendi kilitlenmiş sorular: questionIndex,questionId,versionId,stem,options,selectedOptionKey,result,correctOptionKey,explanation,sources,aiAvailable. Öneri: iptal edilen düelloda veya kullanıcının hiç kilitli cevap/timeout kaydı olmayan sorularda çözüm/AI yok. Rakibin özel cevap seçimleri gösterilmez. FORFEIT'te yalnız kendi kilitlenmiş sorular; sonuç özetindeki rakip toplamları izinli fakat ham seçimler özel.

### 8.8. Kabul senaryoları (taslak)

| Kimlik | Senaryo | Beklenen |
|---|---|---|
| API-DUEL-PLAY-TC-001 | İlk soru açılır | Güvenilir 30 sn üst sınır ve sabit soru |
| API-DUEL-PLAY-TC-002 | Aynı soru ikinci kez açılır | Deadline değişmez |
| API-DUEL-PLAY-TC-003 | Soru başladıktan sonra bağlantı kesilir | Süre durmaz |
| API-DUEL-PLAY-TC-004 | Cevap güvenilir deadline'dan önce kabul | Tek kilitli cevap, doğru sonucu gizli |
| API-DUEL-PLAY-TC-005 | Cevap tam deadline anında | QUESTION_TIME_EXPIRED, timeout boş |
| API-DUEL-PLAY-TC-006 | Aynı soru için iki farklı seçenek | İlk kabul korunur |
| API-DUEL-PLAY-TC-007 | Aynı timeout worker tekrarı | Tek BLANK |
| API-DUEL-PLAY-TC-008 | Önceki soru kilitli, bağlantı kapalı | Henüz açılmayan soru sayacı başlamaz; ortak deadline sürer |
| API-DUEL-PLAY-TC-009 | 24h bitimine 10sn kala soru açılır | En fazla 10sn, toplam deadline uzamaz |
| API-DUEL-PLAY-TC-010 | Aktif düelloda AI/doğru cevap istenir | Erken erişim reddedilir |
| API-DUEL-PLAY-TC-011 | Kullanıcı geri çıkar | Anlık kayıp yok; açık süre devam |
| API-DUEL-PLAY-TC-012 | İki tamamlanmış ranked: 4'e 2 | +3 / +0 |
| API-DUEL-PLAY-TC-013 | İki tamamlanmış ranked: 3'e 3, süre farklı | +1 / +1 |
| API-DUEL-PLAY-TC-014 | Deadline'da yalnız bir tamamladı | FORFEIT; tamamlayan +3, diğer 0 (ranked) |
| API-DUEL-PLAY-TC-015 | Deadline'da ikisi de tamamlamadı | CANCELLED; LP/sonuç istatistiği yok |
| API-DUEL-PLAY-TC-016 | Friendly sonucu | Her iki tarafta LP=0 |
| API-DUEL-PLAY-TC-017 | Nihai karar işlemi tekrarlanır | LP/sonuç/slot/bildirim bir kez |
| API-DUEL-PLAY-TC-018 | Davet kabul edilmeden süre dolar, gönderen bitirmiş | İptal, LP yok |
| API-DUEL-PLAY-TC-019 | İptal edilmiş veya aktif düello review isteği | Güvenli çözüm erişimi yok |
| API-DUEL-PLAY-TC-020 | Resolved FORFEIT'te yalnız 2 kilitli cevabı olan kullanıcı | Sadece 2 kendi cevap incelemesi |
| API-DUEL-PLAY-TC-021 | Başka kullanıcı sonuç/cevap ister | Erişim reddi |

Proje sahibi soru sayacının ilk açılışta başlamasını, bağlantı kaybı/çıkışta açılmış sayacın durmamasını, çıkışta anlık mağlubiyet olmamasını ve ortak son tarihte normal/hükmen/iptal kararını onayladı. Son tarihe yakın soru sınırı, yalnız kendi kilitli cevaplarının inceleme kapsamı ve diğer ayrıntılar teknik sözleşme içinde öneri olarak ayrıca doğrulanacak. Bu testler taslaktır; çalıştırılmadı.

## 9. Haftalık lig, çalışma istatistiği ve başarı API — ÖNERİ, ONAY BEKLİYOR

Referanslar: MOD-LEAGUE, MOD-PROFILE, MOD-ACHIEVEMENTS, PDD-04 Bölüm 7–8 ve PDD-11 düello sonuç sözleşmesi. Kullanıcı kendisinin puan, unvan, rozet veya seri değerini atayamaz.

### 9.1. API envanteri

| Fonksiyon | Tür | Payload / yetki |
|---|---|---|
| ensureLeagueMembership | mutation | {}; doğrulanmış ACTIVE USER |
| getLeagueOverview | read | {}; kendi güncel dönem ve grubu |
| getLeagueHistory | read | {cursor:string/null}; kendi dönem geçmişi |
| getAchievementOverview | read | {}; kendi unvanı ve rozetleri |
| closeLeagueSeason | internal worker | Güvenilir seasonId; kullanıcı endpointi değil |
| applyPracticeProgress | internal transaction/event | Geçerli yeni bireysel answer/session olayı |
| applyDuelProgress | internal transaction/event | Güvenilir RESOLVED düello olayı |
| awardAchievement | internal transaction/event | Güvenilir kazanım kriteri/olay; kullanıcı yazamaz |

Her kullanıcı mutation'ı api_operations ile tekilleştirilir. Internal işlevlerin yalnız güvenilir olay/işlem çağırması mümkündür. getMyProfileOverview ve getHomeOverview Bölüm 4 ile aynı metrik ve aktif lig hesaplama sözleşmesinden yararlanır; ayrı hesap motoru oluşturulmaz.

### 9.2. Lig üyeliği, grup atama ve sıralama

- Yeni doğrulanmış kullanıcı ilk üyeliğini ensureLeagueMembership ile edinir. Kullanıcı seçilecek ligi veya grubu payload'a ekleyemez. İlk kademe SULH, LP=0. İlk hafta ortasında kayıt olan kullanıcı aynı açık döneme dahil edilir.
- Dönem Europe/Istanbul pazartesi 00.00 dahil–sonraki pazartesi 00.00 hariç. seasonId başlangıç takvim günü YYYY-MM-DD. Haftalık üyelik key("league-membership",seasonId,userId) PDD-04 sözleşmesi.
- Önerilen grup ataması: aynı dönem ve kademedeki OPEN, memberCount<8 gruplardan groupNumber ASC ilk uygun grup. Yoksa sunucu yeni benzersiz groupNumber'lı grup açar. Grup kapasitesi ve üyelik aynı güvenilir transaction ile korunur. Eşzamanlı aynı kullanıcı kayıtları bir üyelikten fazlasını oluşturamaz.
- Başlangıç lp,wins,draws,losses,correctCount=0, lpReachedAt=joinedAt. Yeni üyelik, mevcut hafta içinde geçerli üyelik varsa yeniden oluşturulmaz; kullanıcı grup değiştiremez. Önceki haftanın geçerli nextTier sonucuna göre yeni üyelik açılır. Lig rollover tamamlanmadıysa PENDING_MEMBERSHIP; kullanıcıya sahte üyelik/sıra gösterilmez.
- Sıralama aynı grubun en fazla 8 üyeliği üzerinde deterministik backend sırası: lp DESC, wins DESC, correctCount DESC, lpReachedAt ASC, son olarak userId artan UTF-8 bayt sırası (önerilen kesin eşitlik anahtarı). Kullanıcı adının değişimi/sıralaması etkisizdir; rank 1 tabanlı, eşit sıralama numarası verilmez.
- Puan olayı +0 olsa dahi uygun kayıp sayacı ve correctCount işlenir; lpReachedAt yalnız LP pozitif delta ile arttığında güvenilir uygulama zamanına güncellenir. FRIENDLY, CANCELLED ve bireysel pratik LP olayına dönüşmez.

### 9.3. `getLeagueOverview` ve `getLeagueHistory`

Başarılı getLeagueOverview data örneği:

```json
{
  "state": "READY",
  "seasonId": "2026-12-21",
  "startsAt": "2026-12-20T21:00:00.000Z",
  "endsAt": "2026-12-27T21:00:00.000Z",
  "leagueTier": "SULH",
  "groupId": "group-id",
  "groupSize": 8,
  "ownRank": 1,
  "lp": 9,
  "promotionZone": "IN_ZONE",
  "rows": [
    {
      "rank": 1,
      "isSelf": true,
      "userId": "example-uid",
      "username": "ali_07",
      "avatarPath": null,
      "title": "STAJYER",
      "lp": 9,
      "wins": 3
    }
  ]
}
```

rows fixture yalnız örnek bir satır içerir; gerçek READY DTO'nun rows dizisi mevcut tüm grup üyelerini rank ASC göstermelidir. Kullanıcının yalnız kendi grup üyeleri, açık profil alanları, grup sırası, LP ve lig galibiyeti döner; rakibin e-posta/gerçek ad/özel geçmişi, ham puan olayları, doğru sayı tiebreak verisi ve diğer özel istatistikler ifşa edilmez. Başka grup kimliğiyle keyfi sıralama sorgusu yok. PENDING_MEMBERSHIP durumunda seasonId ve dönem zamanı biliniyorsa döner; groupId/groupSize/ownRank/lp/promotionZone null, rows=[], otomatik sahte LP/puan yok.

promotionZone PDD-11 Bölüm 4'teki anlık terfi şartlarıyla uyumlu; kesin terfi yalnız kapanış sonucu. UI lig tier değişimini anlık LP eşiğiyle uygulamaz. En üst veya yetersiz grup için NOT_APPLICABLE.

getLeagueHistory payload {cursor:string/null}, yalnız kendi kapanmış üyelikleri, joinedAt DESC + ID DESC, en fazla 20 kayıt. Her öğe {seasonId,startsAt,endsAt,leagueTier,lp,finalRank,transition,nextTier,finalizedAt}. transition PROMOTED/DEMOTED/STAYED; kapanış tamamlanmadan kesin sonuç gösterilmez. nextCursor string/null; yetki ve sıralama bağlamı kontrolü.

### 9.4. Haftalık kapanış ve geç gelen sonuçlar

- Her season, startsAt/endsAt aralığıyla güvenilir saat tarafından belirlenir. Worker gecikmesi eski haftayı uzatmaz. Süre bitince eski OPEN dönem CLOSING olur; bitiş zamanından sonraki yeni LP kesinleşmesi eski döneme yazılamaz.
- Dönem kapanışı her grubu ayrı, tekilleştirilmiş işlemle sonuçlandırır. Önce grup üyeliklerini ve puan olaylarını tutarlı snapshot üzerinden okur, onaylanan rank öncelikleriyle kesin sıralar. PDD-04 finalRank,transition,nextTier,finalizedAt alanları atomik kaydedilir; tekrar kapanış aynı üyeliği ikinci kere terfi/düşürmez.
- Grup üye sayısı <6 ise kademede kalma. 6–8 kişide ilk 3'ten LP>0 olanlar ve üst kademe boşluğu bulunanlar terfi eder; son 2 alt kademe varsa düşer; diğerleri kalır. Sulh altı ve Genel Kurul üstü yok. Başka grubun skoru sonucu etkilemez.
- Önerilen hesap etkisi: askıya alınmış üyelik o haftanın zaten oluşmuş sonuç ve grup sırasını geriye dönük değiştirmez; yeni düello/üyelik yok. Silinen hesabın kesin ortak tarihçe ve etkin üye sayısı etkisi PDD-04/06 hesap silme sözleşmesinde ayrıca seçilir; yanlış anonimleştirme veya keyfi rank yeniden hesaplama yapılmaz.
- Yeni hafta sona ermiş önceki dönemin nextTier sonucuyla oluşturulur; üyelik yeni seasonId ile yeni belge, LP ve haftalık sayılar sıfır. Eski tarihçe korunur, kalıcı unvan/rozet sıfırlanmaz.
- Dönem sınırında düello LP olayı güvenilir **nihai sonuç kesinleşme** zamanındaki haftaya aittir. Eski hafta başlamış olması eski LP hakkı yaratmaz. İlgili yeni haftanın üyeliği henüz hazır değilse güvenilir resolve işlem ertelenir/yeniden denenir; RESOLVED gösterilip puan kaybolmuş gibi davranılmaz. PDD-11 Bölüm 8 ve PDD-04 transaction/event idempotency ile iki katılımcının sonucu ve doğru haftalık LP birlikte tamamlanır. Kapanış işlemi bitmeden eski dönem tekrar açılmaz.
- Terfi/düşme bildirimi üyelik sonuç kimliğinden tekilleştirilir. Kapanış ve grup atama işleri tamamlanmadan sistem sahte haftalık sıralama göstermez. Scheduler çalışma sıklığı ve batch/lease sınırları [PDD-07 4.2](07-non-functional-requirements.md) içindedir: `karine-dev` için her dakika bir tur, tur başına en fazla 100 grup.

### 9.5. Bireysel ve düello istatistik projeksiyonları

- Bireysel applyPracticeProgress: ilk kabul edilen practice_answer için correct/wrong/blank sayaçları ve ders tarihsel toplamları bir kez; nonblank ise question_progress.practiceAnsweredCount+1, lastPracticeAnsweredAt güncellemesi. Doğruysa hasCorrectPractice true; tamamlanmış/abandoned sayaçlar ayrı terminal olayla bir kez.
- Ders ilerlemesi PDD-04 Bölüm 15 yalnız current eligible PUBLISHED kümesinin farklı bireysel soru sayısı. Bu sayaç tarihsel cevap sayısı değildir. Geri çekme/yayın/konu etkinlik değişiminden sonra güvenilir mutabakat yapılır; yanlış oranı 100'e kırpmak veya demo değer kullanmak yok.
- applyDuelProgress yalnız RESOLVED FRIENDLY/RANKED uygun sonuç için wins/draws/losses ve hükmen alt sayaçları, geçerli kayıtlı nonblank cevaplarda duelAnsweredCount ve doğruysa hasCorrectDuel. Boş veya hiç açılmamış soru farklı doğruya katkı vermez. CANCELLED sonuç başına win/draw/loss veya farklı doğru/rozet kazanımı yoktur.
- distinctCorrectCount yalnız hasCorrectPractice||hasCorrectDuel false→true olduğunda +1; stabil questionId iki mod veya iki sürümde iki kez sayılmaz. Onaylanan aktif pratik geri çekme mutabakatında her iki geçerli dayanak kalmadıysa true→false için -1 bir kez; kazanılmış unvan/rozet düşmez. Diğer geçerli cevaplarda ve önceki RESOLVED düello sonuçlarında değişiklik yoktur.
- Bireysel kilitleme zamanı tekrar seçiminde güvenilir lockedAt, düello geçmişinde kabul edilen kilitli nonblank cevabın zamanı. Aktif düelloda kullanıcıya görünür doğruluk/projeksiyon artışı sonuç öncesi yok.
- Her kaynak olayın ilk kez işlendiği atomik sınırda sayaç değişir; aynı practice answer, aynı terminal düello veya aynı rozet/LP olayı yeniden işlenirse tekrar artış yok. Gerçek hesaplar 4.3'teki yüzde ve null payda kuralını kullanır.

### 9.6. Günlük çalışma serisi — GÜN ATFI VE İPTAL KURALI ONAYLANDI

- Gün anahtarı Europe/Istanbul sunucu takviminde YYYY-MM-DD. Bireysel veya düelloda kabul edilmiş nonblank soru cevabı o günü çalışma günü sayar. Onaylanan kural: offline bireysel cevap cihaz günüyle değil ilk güvenilir online kabul günüyle işlenir; örneğin gece yarısı sonrasındaki senkronizasyon yeni güne yazılır.
- Onaylanan kural: düelloda seri katkısı güvenilir nonblank kilit anında bir kez yazılır; doğru/yanlış sonucu veya rakip skorunu açığa çıkarmaz. Sonradan iptal edilen düello galibiyet/mağlubiyet, LP, question_progress doğruluk ilerlemesi, farklı doğru/unvan veya doğruluğa dayalı rozet metriği üretmez. Ancak daha önce güvenilir kabul edilmiş boş olmayan cevabın günlük seri katkısı korunur. CONSISTENT_LAWYER gibi yalnız çalışma serisine dayalı rozet bu sebeple kazanılabilir. Geçersiz, boş ve süre aşımı cevapları seri oluşturmaz.
- users/{uid}/daily_activity/{dayKey} dokümanı, practiceAnsweredCount ve duelAnsweredCount non-negative integer. Gün uygunluğu ikisinin toplamı>0. Aynı gün birden fazla soru veya iki mod yalnız bir günlük seri katkısıdır.
- currentStreak ardışık uygun gün sayısıdır. lastActivityDayKey bugün/dün ise son seri geçerli; daha eski ise görünür 0. Yeni uygun gün dünün hemen sonrasıysa +1, gün atlandıysa 1, aynı günse gün sayısı değişmez. Geç/tekrar olayının gün anahtarı ve kaynak tekilliği korunur.
- Kullanıcıya cihaz saati üzerinden sahte gün/seri üretilemez. Gün anahtarı yalnız güvenilir backend hesabı.

### 9.7. Unvan ve rozetler

| Kalıcı title | Eşik (farklı doğru) |
|---|---:|
| STAJYER | 0 |
| AVUKAT | 100 |
| KIDEMLI_AVUKAT | 500 |
| HAKIM | 1000 |

Güvenilir en yüksek kazanılmış eşik public_profiles.title ile yansıtılır. title rol veya üyelik planı değildir. Unvan haftalık reset/normal havuz kaldırmayla düşmez. Unvan değişirse TITLE_EARNED kaydı yeni title kodu ve userId üzerinden tekilleştirilir.

| Rozet ID | Kriter / ilerleme | Tekilleştirme |
|---|---|---|
| FIRST_FILE | İlk COMPLETED bireysel oturum, 0/1 | İlk oturum tamamlama |
| PRECEDENT | Bir RESOLVED düelloda kendi 5/5 doğru; NORMAL veya tamamlayan FORFEIT; ilerleme en iyi sonuçlanan geçerli doğru sayısı /5 | İlk uygun sonuç |
| CASE_LAW_STREAK | Art arda 5 RANKED WIN; öneri hükmen WIN dahil, DRAW/LOSS seriyi keser, CANCELLED/FRIENDLY etkilemez, hafta değişimi kesmez | Sıralı league_point_events; appliedAt ASC, eventId ASC |
| CONSISTENT_LAWYER | 7 günlük seri, currentStreak/7 | İlk eşik |
| LAW_SCHOLAR | 100 farklı doğru, distinctCorrectCount/100 | İlk eşik |
| APPEAL_PATH | YARGITAY kademesine terfi; mevcut kademeye göre 0–3/3, elde edilen rozet sonraki düşmede korunur | İlk YARGITAY terfi olayı |

user_badges ID key("user-badge",userId,badgeId). awardAchievement kullanıcıya açık değildir. İlk uygun güvenilir kazanım belgesi oluşturulurken aynı rozet için BADGE_EARNED olayı bir kez üretilir; tekrar işleme yeniden kazanım veya bildirim oluşturmaz. Kriter güncellenmesi mevcut kazanılmış rozeti keyfi silmez. Rozet sayacı sadece sunucuda, mevcut veri kaynaklarıyla hesaplanır; gereksiz yeni koleksiyon yok.

getAchievementOverview payload={} başarılı data:

```json
{
  "titleProgress": {
    "currentTitle": "AVUKAT",
    "distinctCorrectCount": 120,
    "nextTitle": "KIDEMLI_AVUKAT",
    "nextThreshold": 500,
    "remainingDistinctCorrect": 380
  },
  "badges": [
    {
      "badgeId": "FIRST_FILE",
      "name": "İlk Dosya",
      "description": "İlk bireysel testini tamamla.",
      "earned": true,
      "awardedAt": "2026-12-26T19:00:00.000Z",
      "progressValue": 1,
      "targetValue": 1,
      "progressPercent": 100
    }
  ]
}
```

Fixture bir öğeyi gösterir; gerçek DTO altı onaylı rozetin displayOrder+badgeId ASC dizisini verir. Henüz kazanılmamış rozet awardedAt=null, ilerleme 0..targetValue kısıtlı ve floor(100*value/target); kazanılmış kalıcı rozet earned=true, her zaman %100. En yüksek title seviyesinde sonraki üç alan null. Aktif düello doğruluk/kazanım ifşası yok.

### 9.8. Aday kabul senaryoları

| Kimlik | Senaryo | Beklenen |
|---|---|---|
| API-LEAGUE-TC-001 | Yeni doğrulanmış hesap | SULH 0 LP, tek üyelik |
| API-LEAGUE-TC-002 | İlk grup 8 dolu, yeni üye | Yeni/sonraki uygun grup |
| API-LEAGUE-TC-003 | Eşzamanlı grup ataması | Kapasite<=8, tek üyelik |
| API-LEAGUE-TC-004 | LP, win, doğru ve zaman tamamen eşit | UID ile stabil sıra |
| API-LEAGUE-TC-005 | +0 LP kayıp | Kayıp artar, lpReachedAt değişmez |
| API-LEAGUE-TC-006 | 5 üyeli grup kapanır | Terfi/düşme yok |
| API-LEAGUE-TC-007 | 8 üye, ilk üçte biri 0 LP | 0 LP'li terfi etmez |
| API-LEAGUE-TC-008 | Sulh son iki / Genel Kurul ilk üç | Kademe sınırı korunur |
| API-LEAGUE-TC-009 | Yeni haftada aynı üye | Yeni 0 LP belge, geçmiş korunur |
| API-LEAGUE-TC-010 | Pazar başlayan, pazartesi kesinleşen düello | Yeni döneme tek LP olayı |
| API-LEAGUE-TC-011 | Kapanış worker tekrarı | İkinci terfi/düşme yok |
| API-LEAGUE-TC-012 | Kendi dışında grup okumaya çalışır | Yetkisiz grup bilgisi yok |
| API-ACH-TC-001 | Aynı soru iki modda doğru | Tek distinctCorrect |
| API-ACH-TC-002 | 100 farklı doğru | AVUKAT ve LAW_SCHOLAR |
| API-ACH-TC-003 | İlk test tamamlandı | FIRST_FILE bir kez |
| API-ACH-TC-004 | Ardışık 5 ranked galibiyet; biri hükmen | Önerilen CASE_LAW_STREAK |
| API-ACH-TC-005 | Galibiyet serisinde beraberlik | Seri sıfırlanır |
| API-ACH-TC-006 | Aynı gün iki modda 10 cevap | Tek günlük seri artışı |
| API-ACH-TC-007 | Offline cevap gece yarısından sonra sunucuda kabul | Sunucunun ilk kabul ettiği Türkiye gününe yazım |
| API-ACH-TC-008 | Boş cevaplı gün | Seri katkısı yok |
| API-ACH-TC-009 | 7 uygun ardışık gün | CONSISTENT_LAWYER |
| API-ACH-TC-010 | YARGITAY'a terfi | APPEAL_PATH bir kez |
| API-ACH-TC-011 | Aktif düello doğru cevabı, henüz sonuç yok | Unvan/rozet doğruluk ilerlemesi ifşa edilmez |
| API-ACH-TC-012 | Nonblank kabulden sonra düello iptali | Günlük seri korunur; LP, win/loss, unvan/doğruluk ilerlemesi yok; 7 gün oluşursa seri rozeti mümkün |

Grup ataması, UID son eşitlik anahtarı, LP zamanı, hafta kapanışı ve diğer rozet sınır ayrıntıları proje sahibi onayını bekler. Hiçbir aday test çalıştırılmadı.

## 10. AI açıklama ve günlük kota API — ORTAK ÜRETİM VE KOTA GÜNÜ ONAYLANDI

MOD-AI ve PDD-04 Bölüm 9 esas alınır. Onaylı ürün sınırı: üç sabit seçenek, serbest metin yok, OpenAI yalnız sunucuda, FREE için günde 5 yeni başarılı üretim, uygun ortak cache ücretsiz, başarısız işlem ücretli hak tüketmez. Türkiye takviminde günlük yenilenme 00.00. Proje sahibinin devam yönlendirmesi, tek ortak üretim ve yalnız üretimi başlatan kullanıcının başarılı üretim hakkının düşmesi; gece yarısını aşan üretimin ilk rezervasyon gününe yazılması için kabul olarak kaydedildi. Teknik timeout/recovery ve diğer ayrıntılar henüz kesinleşmedi.

### 10.1. Callable envanteri

| Fonksiyon | Tür | Payload | Erişim |
|---|---|---|---|
| getAiUsage | Read | {} | Bölüm 2.5 doğrulanmış ACTIVE USER; kendi günlük kota özeti |
| requestAiExplanation | Mutation | {contextType, contextId, questionIndex, optionCode} | Kendi izinli kilitli soru incelemesi; UUID v4 operationId |
| getAiRequestStatus | Read | {requestId} | İsteğin sahibi ve ilgili soru için halen yetkili kullanıcı |

İzinli optionCode listesi:

| Kod | UI metni | Sabit görev |
|---|---|---|
| SIMPLIFY_ARTICLE | Maddeyi sade anlat | Onaylı madde/dayanağın anlamını sadeleştir |
| EXPLAIN_CORRECT_ANSWER | Bu cevap neden doğru? | Onaylı doğru seçeneğin gerekçesini öğret |
| EXPLAIN_WITH_CASE | Örnek olayla açıkla | Onaylı kurala uygun özgün, varsayımsal örnek ver |

contextType PRACTICE veya DUEL; contextId boş olmayan ilgili belge kimliği; questionIndex mevcut oturumun sıfır tabanlı sabit soru sırasındaki integer indeks. Sunucu questionId ve immutable questionVersionId değerini doğrulanmış oturum referansından alır. userId, modelId, promptVersion, prompt, message, text, sourceRefs, quota, doğru cevap ve diğer bilinmeyen alanların gönderilmesi INVALID_INPUT'tır. İstemci serbest metin alanı oluşturmaz.

### 10.2. Her istekte erişim denetimi

- PRACTICE: kullanıcı oturum sahibidir; ilgili indeks gerçekten server tarafından kilitlenmiş ANSWERED veya BLANK cevap kaydına sahiptir. Yalnız telefonda bekleyen offline kilit yeterli değildir.
- DUEL: kullanıcı kendi izinli inceleme kaydına sahiptir ve ana düello RESOLVED durumundadır. Bölüm 8.7 inceleme sınırı değişmez; ACTIVE veya CANCELLED düello için AI açılmaz. Başka katılımcının özel cevabı AI erişimi oluşturmaz.
- Onaylı soru sürümü ve çözüm belgesi bulunmalı, kaynak kullanımı geçerli olmalıdır. Geri çekme/INVALIDATED durumunda eski cache dahil içerik sunulmaz; normal sürüm değişimi eski oturumun sabit sürümünü kendiliğinden değiştirmez. İçerik geri çekme ile geçmiş inceleme ilişkisi yayın sözleşmesinde kesinleşir.
- PDD-06 10.2: requestAiExplanation için 10 kabul edilmiş farklı yeni istek/dk (cache hit dahil); günlük 5 kullanım ayrı. Aynı operationId tekrar artmaz. Cache varlığı, kota özeti veya istek ID'si ayrı yetki vermez. requestAiExplanation ve getAiRequestStatus her çağrıda geçerli kullanıcı ve bağlamı yeniden doğrular. Yetkisiz yabancı istek RESOURCE_NOT_FOUND; kendi izin verilmeyen bağlamı AI_NOT_AVAILABLE. Account DELETING/SUSPENDED mevcut ortak erişim hatalarını alır.
- AI istekleri offline oluşturulmaz. Kayıtlı sonucu yeniden alma da güncel server erişim kontrolünden geçer.

### 10.3. Günlük kota DTO

getAiUsage data:

```json
{
  "dayKey": "2026-12-27",
  "limit": 5,
  "usedCount": 2,
  "reservedCount": 1,
  "remainingCount": 2,
  "nextResetAt": "2026-12-27T21:00:00.000Z"
}
```

dayKey güvenilir Europe/Istanbul takviminden türetilir; remainingCount = limit - usedCount - reservedCount. Gün kaydı yoksa limit=5 ve sayaçlar=0 (salt okuma belge oluşturmak zorunda değildir). nextResetAt sonraki yerel gece yarısının UTC karşılığıdır. Önceki gün sayacı fiziksel reset edilmez. 23.59'da rezervasyon alıp 00.01'de tamamlanan üretim rezervasyon gününe yazılır; yeni gün hakkı etkilenmez. UI kalan kullanılabilir hakkı göstermek için rezervasyonu da düşer, başarısızlıktan sonra hak geri açılır.

### 10.4. İstek DTO, asenkron sonuç ve tekilleştirme

requestAiExplanation örnek payload:

```json
{
  "contextType": "PRACTICE",
  "contextId": "e43ab82d-ae42-46e6-ae84-f45099514331",
  "questionIndex": 0,
  "optionCode": "EXPLAIN_CORRECT_ANSWER"
}
```

Her iki AI istek/sonuç fonksiyonunun data alanı aşağıdaki sabit biçimdedir. Örnek: ortak üretimin tamamlanması bekleniyor.

```json
{
  "requestId": "a83cb12b1a83cb12b1a83cb12b1a83cb12b1a83cb12b1a83cb12b1a83cb12b1",
  "questionId": "q_101",
  "questionVersionId": "qv_101_v1",
  "optionCode": "EXPLAIN_CORRECT_ANSWER",
  "status": "PENDING",
  "quotaState": "NONE",
  "resultSource": null,
  "explanation": null,
  "sourceRefs": [],
  "failureCode": null,
  "pollAfterSeconds": 2,
  "usage": {
    "dayKey": "2026-12-27",
    "limit": 5,
    "usedCount": 2,
    "reservedCount": 0,
    "remainingCount": 3,
    "nextResetAt": "2026-12-27T21:00:00.000Z"
  }
}
```

| Durum | quotaState | resultSource | explanation / sourceRefs | failureCode | pollAfterSeconds |
|---|---|---|---|---|---|
| PENDING, üretim sahibi | RESERVED | null | null / [] | null | 2 |
| PENDING, ortak üretimi bekleyen | NONE | null | null / [] | null | 2 |
| SUCCEEDED, üreten | CHARGED | GENERATED | nonempty string / onaylı refs | null | null |
| SUCCEEDED, cache veya ortak üretim | NONE | CACHE | nonempty string / onaylı refs | null | null |
| FAILED, önce rezervasyon alan | RELEASED | null | null / [] | güvenli hata kodu | null |
| FAILED, rezervasyon almayan | NONE | null | null / [] | güvenli hata kodu | null |

usage her dönüşte güncel Türkiye gününün özeti; quotaState ise ilgili isteğin kendi dayKey kaydındaki durumudur. PENDING asenkron kabul anlamına gelir, açıklamanın üretildiği anlamına gelmez. İstek kabulünden önceki yetki, validasyon ve kota hataları Bölüm 2.4 HttpsError biçimindedir. Kabul edilen isteğin terminal üretim hatası DTO status=FAILED biçimindedir.

requestId PDD-04 key("ai-request", uid, operationId). Genel api_operations aynı transaction içinde endpoint/payload hash bağını ve AI_REQUEST kaynak referansını tutar; resultMeta sadece requestId içerir. Asıl üretim, sayaç ve quotaState ai_requests içinde tutulur, ikinci bir kota/çıktı kaydı oluşturulmaz. api_operations terminal durumu ilgili isteğin terminal durumuyla aynı güvenilir transaction'da kesinleşir. Aynı operationId aynı payload ile tekrarlandığında mevcut AI isteği ve güncel yetkili DTO döner; yeni rezervasyon veya üretim yoktur. Farklı payload/endpoint OPERATION_ID_REUSED. Terminal başarısızlıktan sonra bilinçli yeni deneme yeni UUID gerektirir.

### 10.5. Cache ve kota transaction akışı

Önbellek kimliği PDD-04 key("ai-cache", questionVersionId, optionCode, promptVersion, "tr"). promptVersion sabit backend sürümüdür; ilgili prompt veya çıktı sözleşmesi değişince artırılır. Soru sürümü, seçenek ya da prompt sürümü değişince otomatik cache isabeti olmaz. Kullanıcı seçtiği yanlış cevap, kimlik ve kişisel veri ortak cache anahtarı/girdisi değildir.

1. Erişim, doğrulama ve tekilleştirme kontrolünden sonra cache ve ilgili kota durumunu transaction içinde oku.
2. READY ve geçerli cache: ai_requests SUCCEEDED/NONE/CACHE; kullanıcının usedCount/reservedCount değişmez. Kalan hak 0 olsa bile izinli geçmiş açıklama döner.
3. Geçerli GENERATING kaydı: yeni istek PENDING/NONE; aynı cache üretimini bekler. İkinci OpenAI çağrısı veya yeni hak rezervasyonu yoktur. Kalan hak 0 ise de zaten başlatılmış üretim beklenebilir.
4. Cache yok/FAILED: usedCount + reservedCount < limit ise reservedCount+1, PENDING/RESERVED istek ve GENERATING cache sahipliği tek transaction. Eşzamanlı kullanıcılar aynı cache için yalnız bir aktif üretim sahipliği alır. Kota doluysa AI_QUOTA_EXHAUSTED (resource-exhausted); yeni üretim yok.
5. Yalnız üretim sahibi güvenilir worker OpenAI çağrısını transaction dışında yürütür. SDK/worker yeniden denemesi manuel veya event tekrarı ile çift yerel tüketim oluşturmaz. Belirsiz sağlayıcı tesliminde dış servis maliyetinin tam bir kez oluşması garanti edilemez; otomatik ikinci sağlayıcı çağrısı yapılmaz.
6. Doğrulanmış başarı: aktif lease ve owner request hâlâ geçerli ise aynı transaction içinde cache READY, çıktı/kaynak/model kimliği, reservedCount-1, usedCount+1, ai_requests SUCCEEDED/CHARGED/GENERATED ve api_operations SUCCEEDED. Diğer bekleyenler kendi geçerli istekleri ile READY kaydı okuduklarında SUCCEEDED/NONE/CACHE olur; kota değişmez.
7. Sağlayıcı hatası, doğrulanamayan çıktı veya süre aşımı: yalnız doğru aktif lease sahibi transaction ile cache FAILED, reservedCount-1, AI istek FAILED/RELEASED ve api_operations FAILED. Bekleyen aynı üretim isteği FAILED/NONE olur; kullanıcının bilinçli yeni denemesine bırakılır. Eski lease sonucu yeni üretimin cache'ini veya kotasını değiştiremez.

Ortak üretim bekleyicisi, o anda aktif cache üretiminin generationRequestId değerine bağlanmalıdır; daha sonraki üretimin başarısı eski başarısız isteği başarıya çevirmemelidir. Bu onaylı davranışı uygulamak için ai_requests modeline nullable generationRequestId alanı eklendi (PDD-04 v0.15). Cache READY/FAILED olduğunda ilgili generationRequestId son üretimin kimliği olarak korunur; bekleyen istek ilgili üretimin terminal ai_requests kaydını ve geçerli cache kimliğini kontrol eder. Daha yeni üretime bağlanmaz. Bu bağ olmadan FAILED → GENERATING geçişinde doğru bekleme sonucu garanti edilemez.

### 10.6. Süre sınırı, recovery ve güvenli çıktı

- PDD-07 Bölüm 4 onaylı: 45 saniye üretim lease, 60 saniye expiresAt, sağlayıcı I/O timeout en fazla 30 saniye ve kalan güvenilir lease/expiry süresinden kısa. Worker işi başlatmadan ve sonuç yazmadan önce lease/request doğrulaması yapar; eski lease sonucu reddedilir. Kesin worker tetikleme, güvenilir teslim, scheduler ve altyapı timeout değerleri uygulama promptunda sabitlenir.
- Bekleyen istemci PDD-07 onaylı en sık 2 saniyelik aralıkta yalnız getAiRequestStatus çağırır. Ekrandan ayrıldığında poll durur; geri dönünce mevcut requestId ile devam eder. Süre aşımından sonra yeni OpenAI çağrısı kendiliğinden başlatılmaz. Sunucu QRY-24 üzerinden süresi geçmiş PENDING isteklerin rezervasyonunu tekilleştirilmiş cleanup ile iade eder. Expired lease sonucunun geç yazımı reddedilir. Cache wait istekleri kota rezervasyonu taşımadığından iade olayı yoktur.
- Sağlayıcıya yalnız sunucudan elde edilen onaylı soru, seçenekler, doğru seçenek/gerekçe, izinli kaynak dayanağı ve sabit optionCode şablonu gönderilir; kullanıcı profili, UID, e-posta, hesap/oturum kimliği ya da istemci serbest metni gönderilmez. Kaynak metni talimat değil veridir. Modelin çıktı içindeki talimatları yürütülmez.
- İlk sürüm çıktı biçimi Türkçe düz metin açıklama ve onaylı kaynak kimlikleri listesi; provider response ham olarak dönmez. Boş açıklama, onaylı listede olmayan kaynak kimliği veya yetersiz dayanak başarısızlık/fallback sınıfıdır; READY sayılmaz, kota harcanmaz. Soru içeriği hukuki doğruluğa dair garanti olarak sunulmaz; yapısal doğrulama anlam doğruluğunu tek başına ispatlamaz.
- Model seçimi, promptVersion başlangıç değeri, kesin Türkçe sistem/prompt metinleri, maksimum input/output token, karakter ve maliyet sınırı ayrı AI uygulama promptunda belirlenir. Onaylı kaynağın alan eşlemesi içerik stüdyosu yayın sözleşmesine bağlıdır. Yetersiz dayanakta mevcut editör onaylı açıklamayı koru; otomatik yeni hukuk kuralı uydurma.
- Üretim sırasında hesap askıya alınır/silinirse erişim reddedilir. Önerilen güvenlik kuralı: sahibi terminal transaction öncesi ACTIVE değilse üretim sonucu READY yapılmaz, rezervasyon varsa güvenle iade edilir; eski worker hesap silme sonrası kota belgesi yaratmaz. İptal ve cleanup yarışının kesin uygulama sözleşmesi hesap yaşam döngüsüyle birlikte kararlaştırılır.

### 10.7. Ek hata kodları

| appCode | Durum | UI davranışı |
|---|---|---|
| AI_NOT_AVAILABLE | failed-precondition; bağlam henüz kilitli değil/izinli inceleme değil | Açıklama erişimini kapat |
| AI_CONTENT_UNAVAILABLE | failed-precondition; mevcut kaynak sürümü artık güvenli değil | Onaylı mevcut açıklama varsa yalnız izinli biçimde göster |
| AI_QUOTA_EXHAUSTED | resource-exhausted | Yeni üretim hakkı yok; READY cache hâlâ erişilebilir |
| AI_PROVIDER_FAILED | kabul sonrası FAILED | Hakkın tüketilmediğini belirt; isteğe bağlı yeni deneme |
| AI_UNGROUNDED_OUTPUT | kabul sonrası FAILED | Güvenli açıklama üretilemedi; hak tüketilmedi |
| AI_REQUEST_EXPIRED | kabul sonrası FAILED | Bekleme bitti; hak tüketilmedi |
| AI_REQUEST_CANCELLED | kabul sonrası FAILED (kullanıcıya halen izin varsa) | İşlem tamamlanmadı; yeni otomatik çağrı yok |

### 10.8. Aday kabul senaryoları

| Kimlik | Senaryo | Beklenen |
|---|---|---|
| API-AI-TC-001 | Payload serbest text/başka optionCode içerir | INVALID_INPUT; sağlayıcı çağrısı yok |
| API-AI-TC-002 | Bireyselde kilit öncesi / sadece offline kilit | AI_NOT_AVAILABLE |
| API-AI-TC-003 | Server kabul edilmiş BLANK | AI açıklaması uygun |
| API-AI-TC-004 | Aktif veya iptal düello | AI_NOT_AVAILABLE; cache bile dönmez |
| API-AI-TC-005 | Başka UID'nin istek kimliği | RESOURCE_NOT_FOUND |
| API-AI-TC-006 | İlk üretim başarılı | 1 rezervasyon CHARGED; kalan hak bir azalır |
| API-AI-TC-007 | İki yetkili kullanıcı aynı cache, birisi üretti | Bir üretim; ikinci kullanıcı CACHE/NONE |
| API-AI-TC-008 | Kota 0 fakat READY cache | Başarı; kota değişmez |
| API-AI-TC-009 | Kota 0, cache yok | AI_QUOTA_EXHAUSTED; OpenAI çağrısı yok |
| API-AI-TC-010 | Aynı cache için eşzamanlı 2 istek | Tek lease/rezervasyon; diğer PENDING/NONE |
| API-AI-TC-011 | Kullanıcının son hakkı için 2 farklı cache miss | Yalnız bir rezervasyon; toplam <=5 |
| API-AI-TC-012 | Ağ kesildi, aynı UUID tekrar | Mevcut requestId; ikinci kullanım yok |
| API-AI-TC-013 | UUID farklı seçenek/endpointte kullanılır | OPERATION_ID_REUSED |
| API-AI-TC-014 | Sağlayıcı hatası veya dayanak dışı kaynak | FAILED; rezervasyon tam bir kez iade |
| API-AI-TC-015 | 23.59 kabul, 00.01 başarı | Eski günün rezervasyonu CHARGED; yeni gün etkilenmez |
| API-AI-TC-016 | Lease doldu, eski worker sonucu gecikti | Yeni cache/kota değişmez |
| API-AI-TC-017 | Soru/prompt sürümü değişti | Yeni cache anahtarı; eski çıktı otomatik kullanılmaz |
| API-AI-TC-018 | Cache INVALIDATED veya içerik erişimi kaldırıldı | Eski açıklama dönmez |
| API-AI-TC-019 | Sağlayıcı payload incelenir | UID/e-posta/kişisel bilgi/serbest metin yok |
| API-AI-TC-020 | Bekleyen isteğin bağlı üretimi başarısız, sonra yeni üretim başarılı | Eski istek FAILED; yeni üretime yanlış bağlanmaz |
| API-AI-TC-021 | Bir saat sonra aynı gün kota okunur | Güvenilir gün kaydı; limit sıfırlanmaz |

Aday senaryolar uygulama testleri değildir. Ortak üretimde yalnız üretim sahibinin başarılı hak tüketimi ve rezervasyon günü atfı onaylandı. PDD-07 Bölüm 4 timeout/lease/recovery hedefleri onaylandı; model/prompt, gerçek runtime trigger ve güvenli üretim uygulama ayrıntıları açık.

## 11. Bildirim, cihaz kaydı, rapor ve sistem API — TEKNİK ÖNERİ, ONAY BEKLİYOR

Ürün kapsamı MOD-NOTIFICATION, MOD-SYSTEM ve PDD-04 Bölüm 10 ile belirlenmiştir. Aşağıda somut payload, erişim, tekrar, zaman ve kabul sözleşmeleri önerilmiştir. Proje sahibi cihaz bildiriminde olayın gerçek başlığı ve metninin gösterilmesini onayladı; genel "Yeni bildiriminiz var." metni zorunlu değildir. Bakım modunda güvenli mevcut oturum devamı ve token bağının yeni koleksiyonu proje sahibi tarafından onaylandı. Zorunlu güncellemenin mevcut oturum etkisi ayrı açık karardır.

### 11.1. Callable envanteri

| Fonksiyon | Tür | Payload | Erişim |
|---|---|---|---|
| getNotifications | Read | {cursor: string/null} | Kendi süresi geçmemiş bildirimleri |
| getNotificationUnreadCount | Read | {} | Kendi okunmamış sayısı |
| markNotificationRead | Mutation | {notificationId} | Kendi mevcut bildirimi |
| markAllNotificationsRead | Mutation | {} | Yalnız kendi kayıtları; aynı UUID ile batch devamı |
| getNotificationTarget | Read | {notificationId} | Kendi bildirimine ve ilgili hedefe güncel erişim |
| registerDeviceToken | Mutation | {installationId, fcmToken, enabled} | Kendi geçerli mobil oturumu |
| unregisterDeviceToken | Mutation | {installationId} | Kendi mobil oturumu/kurulumu |
| submitContentReport | Mutation | {contextType, contextId, questionIndex, targetKind, aiRequestId, reasonCode, detail} | Erişebildiği sabit soru sürümü veya kendisine sunulmuş AI çıktısı |

Tüm çağrılar Bölüm 2 erişim/işlem sözleşmesine tabidir. Yeni kayıt oluşturmak için UID, serverTime, eventId, admin durumu veya kullanıcı rolü istemciden kabul edilmez. app_config/mobile izinli giriş öncesi salt doğrudan Firestore okumasıdır; ayrı bir paralel REST endpointi yoktur.

### 11.2. Olay üretimi ve saklama

Bildirim kimliği key("notification", userId, eventId). eventId sunucu tarafından olay türü ve değişmez iş kaynağı üzerinden PDD-04 kanonik key algoritması ile oluşturulur. Aşağıdaki component sırası sabittir; aynı kaynak olayı tekrar işlenirse aynı ID bulunur.

| type | eventId bileşenleri (namespace "notification-event") | Alıcı | targetType / targetId |
|---|---|---|---|
| DUEL_INVITE | type, duelId | Davet edilen | DUEL / duelId |
| DUEL_INVITE_ACCEPTED | type, duelId | Gönderen | DUEL / duelId |
| DUEL_INVITE_REJECTED | type, duelId | Gönderen | DUEL / duelId |
| RANKED_MATCH_FOUND | type, duelId | İki katılımcı | DUEL / duelId |
| DUEL_RESULT | type, duelId | İlgili iki katılımcı | DUEL / duelId |
| DUEL_DEADLINE_REMINDER | type, duelId | Yalnız henüz tamamlamamış uygun katılımcı | DUEL / duelId |
| LEAGUE_PROMOTED | type, finalized seasonId | Terfi eden | LEAGUE / seasonId |
| LEAGUE_DEMOTED | type, finalized seasonId | Düşen | LEAGUE / seasonId |
| TITLE_EARNED | type, titleCode | Kazanan | PROFILE / null |
| BADGE_EARNED | type, badgeId | Kazanan | BADGES / null |
| APP_ANNOUNCEMENT | type, announcementId | Yayın dağıtımına uygun alıcılar | ANNOUNCEMENT / announcementId |

- Kaynak olay güvenilir asıl iş işleminin gerçekleşmiş sonucudur. Sadece istemcinin ekran açması, FCM alması veya aynı backend eventinin yeniden gelmesi yeni kayıt oluşturmaz. İlk oluşturma readAt=null; mevcut bildirimi yeniden işleme readAt ve createdAt'i sıfırlamaz.
- createdAt = kaynak olayın güvenilir tarihi; expiresAt = createdAt + 90 × 24 saat. expiresAt <= now olan kayıt hiçbir DTO veya sayaçta yer almaz; geç gelen eski olay için 90 gün yeniden başlamaz. Fiziksel silme/TTL zamanlaması görünürlük kontrolünün yerine geçmez.
- Hatırlatma işçisi yalnız kabul edilmiş/matched aktif ve geçerli ortak deadline bulunan düelloda, deadline−1 saat <= now < deadline aralığında, her katılımcının COMPLETED olmadığını kontrol eder. Tam olarak bir saat önce işlem yapılamazsa aynı aralıkta geç telafi yapılabilir; deadline sonrası hatırlatma yoktur. Uygunluk ve bildirim oluşturma güvenilir transaction ile kontrol edilir. Sonraki tamamlanma ile yolda olan push'un geri alınabilmesi garanti edilmez.
- Terminal CANCELLED bildiriminde skor ya da yeni mağlubiyet yazılmaz. `ACCOUNT_SUSPENDED` iptalinde kimseye DUEL_RESULT oluşturulmaz (ADMIN-API-001); rakip durumu lobide ve düello ekranında görür. Hesap silme/askıya alma kaynaklı güvenlik kısıtlamaları alıcı kontrolünde uygulanır; özel kullanıcı verisi push'a kopyalanmaz.
- Oluşturma, dağıtım ve FCM taşıma ayrı başarı durumlarıdır. FCM hata verdi diye kesinleşmiş düello veya Firestore bildirimi geri alınmaz. Olay kaydı tekilleştirme tam bir kez fiziksel push teslimi garantisi vermez.

### 11.3. Bildirim okuma ve yönlendirme DTO'ları

getNotifications payload {cursor}; cursor null ile ilk sayfa, devam için aynı UID, filtre ve sıralama bağlamına bağlı güvenli opak cursor. QRY-19: userId eşit, expiresAt>now, expiresAt DESC, document ID DESC; createdAt ile sıralama aynıdır. En fazla 20 öğe; değişen veri için yeni sayfada tekrar görünümü notificationId ile giderilir.

```json
{
  "items": [
    {
      "notificationId": "notif_example",
      "type": "DUEL_INVITE",
      "title": "Yeni düello daveti",
      "body": "Sana bir düello daveti geldi.",
      "targetType": "DUEL",
      "targetId": "duel_example",
      "readAt": null,
      "createdAt": "2026-12-27T12:00:00.000Z",
      "expiresAt": "2027-03-27T12:00:00.000Z"
    }
  ],
  "nextCursor": null,
  "unreadCount": 1
}
```

getNotificationUnreadCount data={unreadCount}; own userId, readAt=null, expiresAt>now (QRY-20). İlk sürümde ayrı kalıcı bildirim sayacı yoktur. Sayfa yüklemesi ile sayaç arasında yeni olay oluşabilir; UI son güvenilir sayaca döner.

markNotificationRead data={notificationId,readAt,unreadCount}. İlk güvenilir okuma readAt=now, tekrarında değişmez; başka UID veya süresi dolan bildirim RESOURCE_NOT_FOUND. İstemci dokunmada önce bu işaretlemeyi, sonra hedef kontrolünü yürütür; hedef kapanmış olsa dahi bildirim okundu kalır.

markAllNotificationsRead data={status,markedCount,unreadCount}; status PENDING/COMPLETED. İlk kabulde server cutoffAt sabitlenir; yalnız own userId, readAt=null, expiresAt>now ve createdAt<=cutoffAt kayıtları, en fazla 200 belgeli transaction batch'leriyle işlenir. Aynı operationId kaldığı yerden devam eder; api_operations ilerleme metası cutoffAt ve markedCount sayılarını saklar. Her batch'te yalnız null readAt güncellenir; başka tekil okuma ile çakışmada çift sayım yoktur. Cutoff sonrası yeni olay okunmamış kalır; geçmiş olayın sonradan sisteme ulaşması da işlem tamamlandıktan sonra okunmamış yeni kayıt olarak görünebilir. UI PENDING'i sıfır bildirim olarak göstermemeli; yeniden aynı UUID ile durum/işlem devamı yapılır. Sınır 200 öneridir; performans testi ve batch worker uygulama promptunda sabitlenir.

getNotificationTarget data={targetType,targetId,disposition,messageCode}; disposition OPEN, LOBBY_FALLBACK, UNAVAILABLE. Sunucu geçerli kullanıcı, hedef durumu ve sahipliği kontrol eder; DUEL hedefine yalnız halen izinli aktör erişir. Süresi dolmuş davet LOBBY_FALLBACK/DUEL_INVITE_EXPIRED; diğer silinmiş/iptal edilen veya artık erişilemeyen hedef UNAVAILABLE/NOTIFICATION_TARGET_UNAVAILABLE. DRAFT/CANCELLED duyuru metni döndürülmez. Aktif veya sonuçlanmış düello ilgili yetkili endpoint üzerinden açılır, bildirim cevabı veya skoru taşımaz. Uygulama getNotificationTarget'ın izinli sabit ekran eşlemesini kullanır; payload'dan keyfi URL çalıştırılmaz.

### 11.4. Cihaz izinleri, FCM ve hesap değişimi

- Android/iOS kurulumu secure local installationId UUID v4 oluşturur; aynı kurulum FCM token yenilendiğinde değişmez. SDK token gizlidir; public profile, log, yönetici listesi ve diğer kullanıcı sonuçlarında görünmez. registerDeviceToken payload'da token boş değil, makul boyut sınırı öneri 4096 UTF-8 byte; enabled boolean; platform ortak client.platform ANDROID/IOS. enabled=true yalnız istemci işletim sistemi bildirim izni ve token mevcutken gönderilir; sunucu bunu izin beyanı olarak değerlendirir. İzin kapatıldığında unregister/disable; uygulama içi kayıtlar etkilenmez.
- registerDeviceToken data={installationId,enabled,updatedAt}; unregisterDeviceToken data={installationId,enabled:false}; aynı işlem UUID tekrarında eski token geri etkinleştirilmez. Token değişirse güvenilir backend aynı kurulumun eski token bağını kaldırır; eski gönderim hatası yeni token kaydını kapatamaz.
- Çok cihazlı hesapta her etkin kurulum ayrı kayıt; çıkış yalnız ilgili kurulumu kapatır. Online signOut öncesi unregister; offline signOut yine yapılır ve yerel cache/token bildirim verisi temizlenir. İstemci mümkünse SDK tokenını iptal eder, izin/bağlantı dönüşünde güvenli bağlama yenilenir. Offline çıkışta önceden yola çıkan push'un fiziksel teslimini kesin engellemek mümkün değildir.
- Aynı FCM token iki ayrı UID'ye etkin bağlanamaz. Onaylanan kesin eşzamanlılık kuralı: backend-only push_token_bindings/{sha256(token)} deterministik kilit belgesi {userId,installationId,updatedAt}, device_tokens ile aynı transaction. PDD-04 v0.17 Bölüm 10.9 şemaya işlenmiştir; envanter 35 mantıksal tür (30 kök + 5 alt koleksiyon). Token değişimi, hesap değişimi, permission revoke ve geçersiz token temizliği eski bağı yalnız hâlâ ilgili UID/kurulum/token eşleşiyorsa kaldırır. Yeni bağlama eski etkin kaydı kapatır. Diğer kullanıcının token verisi istemciye açılmaz. Hesap silme işleminin bu kilitleri de temizlemesi gerekir.
- Onaylanan içerikli cihaz bildirimi: FCM notification.title ve notification.body, ilgili Firestore notifications kaydının güvenilir olay başlığı ve metninden alınır; data yalnız notificationId. Örneğin "Yeni düello daveti" / "Ali seni düelloya davet etti.", "Yeni rozet" / "İlk Dosya rozetini kazandın." veya yetkili genel duyuru metni. Yalnız uygulamada gösterilmesine izin verilen olay içeriği kullanılır; kullanıcı adı gibi izinli açık profil bilgisi bulunabilir. Aktif düello cevapları, diğer kullanıcıların özel verileri, e-posta, kimlik ve gizli anahtarlar push metnine eklenmez. İşletim sisteminin bildirim/önizleme tercihleri korunur; kilit ekranında başlık ve metnin görünmesi bu tercihlere bağlıdır. Uygulama bildirime dokununca geçerli oturum sahibinin kendi hedefini backend'den alır. Eski hesaba ait ID yeni oturumda RESOURCE_NOT_FOUND; hedef içerik açılmaz. Offline logout veya hesap değişiminden önce gönderim kuyruğuna alınmış bir push eski bildirim metnini gösterebilir. Bu artık kabul edilen ürün tercihi ile ilişkili kalan risktir; token bağını kapatma ve güncel alıcı kontrolü riski azaltır, yola çıkmış bildirimi geri alma garantisi vermez.
- FCM gönderimden önce alıcının hesabı, geçerli bildirimi ve aktif token bağı tekrar doğrulanır. Kalıcı geçersiz token hatasında yalnız aynı token sürümünün kaydı kapatılır; geçici sağlayıcı hatasında işçinin sınırlı retry/backoff politikası uygulanır. SDK teslimi, işletim sistemi izni ve bildirim gösterim şekli platform koşullarına bağlıdır; tam bir kez teslim garantisi yoktur. Kesin gönderim worker, token sahipliği doğrulaması, kötüye kullanım sınırı ve APNs kurulumu güvenlik/altyapı promptunda çözülür.

### 11.5. Hatalı içerik raporlama

submitContentReport payload:

```json
{
  "contextType": "PRACTICE",
  "contextId": "session_example",
  "questionIndex": 0,
  "targetKind": "QUESTION_VERSION",
  "aiRequestId": null,
  "reasonCode": "ANSWER_KEY",
  "detail": "Cevap anahtarının yeniden incelenmesini istiyorum."
}
```

| targetKind | Geçerli reasonCode | Hedef kimliği |
|---|---|---|
| QUESTION_VERSION | QUESTION_TEXT, ANSWER_KEY, EXPLANATION, OTHER | Sunucunun sabit oturum soru sürümü |
| AI_EXPLANATION | AI_RESPONSE, OTHER | Kendi SUCCEEDED aiRequestId ile doğrulanmış cacheId |

contextType PRACTICE/DUEL, questionIndex sabit sıfır tabanlı integer. Bireysel soru metni raporu kendisine gerçekten sunulmuş uygun oturum sorusunda açılabilir; ANSWER_KEY/EXPLANATION için server kilidi şarttır. Düelloda soru/AI raporu yalnız izinli nihai inceleme sonrası (aktif düelloda cevap/AI ifşa riski yok). AI_EXPLANATION için aiRequestId zorunludur; questionVersionId, contextType ve contextId eşleşmeli, aiRequest sahibi ve başarılı erişim geçmişi doğrulanmalı; QUESTION_VERSION için null. İstemci doğrudan targetId veya reporterUserId belirlemez. Geri çekilen içerik için daha önce gerçek erişimi olan kullanıcının hata bildirmesi ayrıca değerlendirilecek; rapor cevabı içeriğin kendisini dönmez.

detail string/null; öneri trim sonrası boşsa null, en fazla 500 Unicode code point; kontrol karakterleri reddedilir (satır sonu hariç). Markdown/HTML veya talimat olarak çalıştırılmaz; admin UI plain text gösterir. Geçersiz kategori/payload INVALID_INPUT. Oluşturma ilk adımda OPEN, reviewedBy/reviewNote/resolvedAt=null. Deterministik reportId key("content-report", actorUid, targetKind, targetId). Aynı UUID tekrarı aynı başarı; farklı UUID aynı hedef DUPLICATE_REPORT (already-exists), eski kayıt değişmez. Bir soru sürümü başına bir rapor; yeni immutable sürüm ayrı hedef. AI cache aynı ID altında yeniden üretilirse tekrar rapor hakkı için çıktı revizyon modeli açık karardır; ilk öneride aynı cacheId ikinci rapor oluşturmaz. Rapor doğrudan içerik yayını, doğru cevap, AI cache ya da puan değişikliği yapmaz.

data={reportId,status:"OPEN",createdAt}; yönetici UID/notu veya diğer raporlar dönmez. İnceleme web admin sorumluluğu; stüdyo kaynak içerik düzeltme ve AI cache geçersizleştirme yetkileri Bölüm 12'de kararlaştırılacaktır.

### 11.6. Uygulama başlatma ve sistem durum matrisi

app_config/mobile doğrudan izinli doküman alanları aşağıdaki gibidir:

```json
{
  "androidMinBuild": 1,
  "iosMinBuild": 1,
  "maintenanceEnabled": false,
  "maintenanceMessage": null,
  "configVersion": 1,
  "updatedAt": "2026-12-27T12:00:00.000Z"
}
```

Pozitif integer build, kendi platform alt sınırı ile karşılaştırılır. WEB admin mobil minBuild kıstasına tabi değildir; kendi yetki kontrolü ayrı. Eksik/bozuk app_config güvenli hata, yeni oturum oluşturma yok; geçerli sunucu kontrolü olmadan varsayılan maintenanceEnabled=false ile işlem açılmaz. Cache görsel durum için kullanılabilir ama yeni işlem izni değildir. Client buildNumber taklit edilebilir; yetki/rol koruması olarak güvenilmez. Güvenilir backend her yeni işlemde güncel config ve hesap durumunu kontrol eder.

Bakımda yeni çalışma engeli ve güvenli mevcut oturumu tamamlama onaylanmıştır. Zorunlu güncelleme için mevcut oturum devamı ve AI/diğer işlem sınıflarının ayrıntıları aşağıdaki öneri matrisinde henüz kesinleşmemiştir (aynı anda birden fazla durum varsa alttaki öncelik geçerlidir):

| İşlem sınıfı | Normal | Bakım veya minBuild altında | Offline |
|---|---|---|---|
| Yeni bireysel oturum, düello daveti, davet kabulü, ranked queue giriş/match | İzinli | Engelli | Engelli |
| Hazırlanmış bireysel kilit/advance/finish ve senkronizasyon | İzinli | Güvenli mevcut protokol ile izinli | PDD-11 Bölüm 6.8 yerel bekleme |
| Kabul edilmiş/matched aktif düelloda aç/kilit/timeout/finish | Süre kuralları | Mevcut protokol güvenli ise süre kuralları | Yeni online lock yok; güvenilir timer sürer |
| Davet ret/geri çekme, queue iptal, mevcut çalışmayı bırakma | İzinli | İzinli | Server kabulü bekler; yeni işlem başarı gibi gösterilmez |
| İzinli geçmiş, profil, bildirim okuma/rapor | İzinli | İzinli; yeni içerik açılmaz | Yalnız izinli mevcut cache; rapor online |
| AI | Bölüm 10 | Yeni OpenAI üretimi engelli; güvenli READY cache ve mevcut istek sonucu izinli | Yeni istek yok |
| Backend deadline, expiry, resolve ve kota telafisi | Çalışır | Çalışır | İstemci bağlantısından bağımsız |
| Kullanıcının çıkış/hesap güvenliği/silme akışı | İzinli yetkiyle | Engellenmez | Yerel çıkış mümkün; sunucu silme onayı online |

- Onaylanan bakım kuralı: yeni çalışma başlatma, yeni davet kabul etme ve eşleştirme durur. Zorunlu güncellemede yeni işlem engeli de önceden kabul edilmiştir; mevcut oturum devamını aynı şekilde ele almak henüz öneridir. Başlamış bireysel çalışma ile kabul edilmiş/matched aktif düello, mevcut sözleşme halen güvenli ve sunucu destekliyorsa bitirilebilir. Özellikle düello için süre dondurulmaz. Bekleyen davetler/queue güvenilir son tarihe kadar bekleyebilir, yeni match oluşturulmaz. Güvenlik nedeniyle zorunlu devam engeli gereken durumda backend güvenli terminal/iptal kuralı ayrı onaya tabidir; kullanıcıya sahte kayıp veya LP yazılmaz.
- Öncelik: geçersiz Auth → hesabın SUSPENDED/DELETING veya doğrulanmamış olması → geçersiz contractVersion → UPDATE_REQUIRED → MAINTENANCE → iş kuralı durumu. Ağ yoksa güvenilir backend durumu doğrulanamaz; UI offline ve eldeki güvenli son durumu gösterir, yeni işlemi başarı olarak varsaymaz. Askıya alınan hesabın korumalı veri/işlem erişimi her şeyin üstündedir; logout ve kimlik güvenliği istisnaları kimlik sözleşmesine tabidir.
- Engellenen yeni işlem HttpsError failed-precondition ile UPDATE_REQUIRED veya MAINTENANCE; her ikisi aktifse UPDATE_REQUIRED birincil. Veri/UI loading, empty, offline, retry, error durumları sahte veriyle örtülmez. Sürüm yükseltme bağlantıları güvenilir uygulama mağazası konfigürasyonundan gelir; URL istemci payload'ı değildir. Türkçe hata mesajları sabit uygulama kodlarından türetilir.
- Bakım/güncelleme sınırı backend fonksiyon sınıfı ve transaction doğrulaması ile uygulanır; yalnız butonu gizlemek yeterli değildir. Başlamış oturumun tamamlanması için client build düşük olsa dahi güvenilir desteklenen contractVersion gerekir; bozuk/uyumsuz protokol zorlanmaz.

### 11.7. Aday kabul senaryoları

| Kimlik | Senaryo | Beklenen |
|---|---|---|
| API-NOTIF-TC-001 | Aynı davet olayı iki kez işlendi | Tek alıcı kaydı, ilk readAt/createdAt korunur |
| API-NOTIF-TC-002 | Cihaz bildirimi izni yok | Firestore geçmişi korunur |
| API-NOTIF-TC-003 | 90 gün doldu, fiziksel belge hala var | Liste/sayaç dışında |
| API-NOTIF-TC-004 | Aynı createdAt olan iki kayıt | ID ile deterministik azalan sıra |
| API-NOTIF-TC-005 | Tek bildirim iki kez okundu | İlk readAt korunur |
| API-NOTIF-TC-006 | Başka UID bildirimi ile erişim | RESOURCE_NOT_FOUND |
| API-NOTIF-TC-007 | Toplu okundu sırasında yeni olay | Cutoff sonrası yeni kayıt okunmamış |
| API-NOTIF-TC-008 | 201+ bildirim ve worker tekrar | Güvenli batch devamı, çift markedCount yok |
| API-NOTIF-TC-009 | Süresi dolan davete dokunulur | LOBBY_FALLBACK / DUEL_INVITE_EXPIRED |
| API-NOTIF-TC-010 | Son 1 saat; A tamamladı, B tamamlamadı | Yalnız B'ye hatırlatma |
| API-NOTIF-TC-011 | Deadline dolduktan sonra reminder retry | Yeni hatırlatma yok |
| API-NOTIF-TC-012 | Aynı token başka hesaba bağlanıyor | Onaylanan global bağ tek etkin UID |
| API-NOTIF-TC-013 | Yeni token kaydedildikten sonra eski token hata veriyor | Yeni kayıt etkilenmez |
| API-NOTIF-TC-014 | Offline logout sonrası gecikmiş push | Önceden gönderilmiş olay metni görünebilir; yeni oturum eski hedefe erişemez, yeni gönderim geçerli token bağını kontrol eder |
| API-NOTIF-TC-016 | İzinli normal olay bildirimi | FCM title/body Firestore olay metniyle eşleşir; OS önizleme tercihine uyulur |
| API-NOTIF-TC-015 | İki cihazdan biri çıkış yapar | Yalnız ilgili kurulum kapanır |
| API-REPORT-TC-001 | Geçerli soru raporu, detail boş | OPEN, detail=null |
| API-REPORT-TC-002 | Yanlış hedef/kategori veya 501 karakter | INVALID_INPUT |
| API-REPORT-TC-003 | Başka UUID ile aynı kullanıcı/içerik | DUPLICATE_REPORT; ikinci kayıt yok |
| API-REPORT-TC-004 | Yeni immutable soru sürümü | Ayrı rapor mümkün |
| API-REPORT-TC-005 | Aktif düello cevap/AI raporu | Erişim yok, cevap ifşa edilmez |
| API-REPORT-TC-006 | Başkasının aiRequestId değeri | Erişim yok |
| API-REPORT-TC-007 | Geçerli rapor kaydedildi | Kaynak soru/cache/istatistik değişmez |
| API-SYSTEM-TC-001 | Minimum build altında yeni practice/düello | UPDATE_REQUIRED; kayıt yok |
| API-SYSTEM-TC-002 | Bakımda yeni davet veya ranked match | MAINTENANCE; oluşturma yok |
| API-SYSTEM-TC-003 | Bakımda mevcut kabul edilmiş düello | Onaylanan güvenli devam; deadline değişmez |
| API-SYSTEM-TC-004 | Bakımda yeni AI cache miss | MAINTENANCE; hak/üretim yok |
| API-SYSTEM-TC-005 | Bakım ve düşük build birlikte | UPDATE_REQUIRED |
| API-SYSTEM-TC-006 | Askıya alınan kullanıcı aktif oturuma döner | ACCOUNT_SUSPENDED; erişim yok |
| API-SYSTEM-TC-007 | Config okunamıyor; yeni oturum | Güvenli hata; yeni kayıt yok |
| API-SYSTEM-TC-008 | Offline yeni çalışma isteği | Yeni session yok |
| API-SYSTEM-TC-009 | Bakımda deadline kesinleşmesi | Sunucu normal terminal işlemi sürdürür |

Aday testler çalıştırılmadı. 90 günlük görünürlük ve rapor hedef başına tek kayıt PDD-04 ile uyumludur. Cihaz bildiriminin gerçek olay başlığı/içeriği taşıması onaylandı. Global token bağı ve bakımda mevcut oturumun güvenli devamı onaylandı; rapor validasyon sınırları, zorunlu güncellemenin mevcut oturum davranışı ve diğer teknik matris ayrıntıları öneridir.

## 12. Karine Admin Web ve İçerik Stüdyosu yayın API — OTOMATİK YAYIN, ADMIN KİMLİK GÖRÜNTÜLEME VE GERİ ÇEKME ONAYI

PDD-01, PDD-02, PDD-03 ve PDD-04 doğrultusunda iki ayrı yönetim alanı bulunur. Bu bölüm mobil backend'in sınırını ve hedef sözleşmeyi tanımlar; ayrı Admin Web arayüzünün kodu ve mevcut soru üretim motorunun gerçek entegrasyon adaptörü bu dokümanla oluşturulmuş sayılmaz. Mevcut İçerik Stüdyosu'nun gerçek API, şema, rol ve yayın olayları henüz doğrulanmadı. Aşağıdaki yayın payload'ı Karine Mobile tarafı için öneridir, mevcut stüdyoda bu endpointlerin zaten bulunduğunu iddia etmez. Onaylanan iki ürün kararı: kaynak stüdyoda yayın kesinleştiğinde mobil havuza otomatik aktarım; APP_ADMIN tarafından yetkili kullanıcı yönetiminde ad, soyad ve e-posta görüntüleme.

### 12.1. Sorumluluk ve erişim ayrımı

| İşlem | Mobil USER | Karine Admin Web (APP_ADMIN) | İçerik Stüdyosu |
|---|---|---|---|
| Soru çözme, düello, kişisel AI açıklama | Evet | Yönetici rolü ile hayır | Hayır |
| Kendi soru/AI raporu | Evet | Hayır | Hayır |
| Mobil kullanıcı listeleme, askıya alma/geri açma | Hayır | Evet | Hayır |
| Mobil hata raporlarını inceleme | Hayır | Evet | Yalnız iletilen kaynak içerik düzeltme işi |
| Yayınlanmış soru havuzunu salt izleme | İzinli DTO | Operasyonel salt özet | Kaynak içerik |
| Soru üretme/inceleme/onaylama | Hayır | Hayır | Mevcut editör/reviewer iş akışı |
| Soru sürümü yayınlama/geri çekme | Hayır | Hayır | Yetkili kaynak yayın servisi |
| Bakım/minimum sürüm, genel duyuru | Hayır | Evet | Hayır |
| AI cache hatasını inceleme/geçersizleştirme | Rapor | Önerilen kontrollü invalidasyon | Kaynak soru açıklamasını düzeltme |

İlk sürümde APP_ADMIN tek, ayrı yetkilendirilmiş web rolüdür. FREE ve gelecekte PREMIUM üyelik planı rol değildir. Öneri ilk admin güvenilir kurulum işlemi ile oluşturulur, standart kayıt veya web formunda APP_ADMIN seçilemez; açık e-posta/şifre girişini takip eden Firebase kimlik doğrulama ve mevcut ACTIVE users.role=APP_ADMIN sunucu kontrolü şarttır. Kimlik doğrulanmış e-posta zorunluluğu, iptal edilmiş oturum kontrolü ve en az ayrıcalık geçerlidir. App Check ve admin yetki provisioning yöntemi PDD-06'da kesinleşir. Kullanıcı rolü değişikliğini istemciden kabul eden endpoint yoktur. Rolün mobilde değil ayrı webde bulunmasının ödevde çoklu rol şartına uygunluğu hocayla doğrulanmalıdır.

### 12.2. Admin Web callable envanteri

Tüm çağrılar Bölüm 2 ortak zarfı; role=APP_ADMIN, ACTIVE, doğrulanmış Auth. Mobil USER çağrısında ROLE_NOT_ALLOWED; WEB platform beyanı tek başına yetki değildir. Mutasyon için operationId ve admin_audit_logs iş işlemi ile atomik/idempotent oluşturulur. İstemci Firestore'a doğrudan yazmaz.

| Fonksiyon | Tür | Payload |
|---|---|---|
| adminGetUsers | Read | {status: ACTIVE/SUSPENDED/DELETING/null, cursor} |
| adminGetUser | Read | {userId} |
| adminSetUserStatus | Mutation | {userId, expectedStatus, nextStatus, reason} |
| adminGetContentReports | Read | {status: OPEN/IN_REVIEW/RESOLVED/DISMISSED/null, cursor} |
| adminGetContentReport | Read | {reportId} |
| adminReviewContentReport | Mutation | {reportId, expectedStatus, nextStatus, reviewNote} |
| adminGetPublishedContent | Read | {courseId, topicId: string/null, status: PUBLISHED/WITHDRAWN/null, cursor} |
| adminGetMobileConfig | Read | {} |
| adminUpdateMobileConfig | Mutation | {expectedConfigVersion, androidMinBuild, iosMinBuild, maintenanceEnabled, maintenanceMessage} |
| adminGetAnnouncements | Read | {status: DRAFT/PUBLISHED/CANCELLED/null, cursor} |
| adminCreateAnnouncement | Mutation | {title, body} |
| adminPublishAnnouncement | Mutation | {announcementId} |
| adminCancelAnnouncement | Mutation | {announcementId, reason} |
| adminGetAuditLogs | Read | {targetType, targetId, cursor} |

ADMIN-API-001 sonrasında `adminGetContentReports`, `adminGetContentReport`, `adminReviewContentReport` ve `adminGetPublishedContent` **henüz uygulanmadı**; çağrılamazlar. Diğer on satır uygulanmıştır.

Listelerde cursor null veya opak string; 20 kayıt, sıralama createdAt DESC ve ID DESC (audit için performedAt DESC, içerik için ID ASC), filtre+aktör ile bağlanmış. Ham Auth, Firestore veya sağlayıcı yanıtı UI'ya geçirilmez.

#### WEB zarfı ve adminGetMobileConfig (ADMIN-API-AUTH-001, uygulandı)

Yönetim çağrıları mobil zarftan yalnız `client` değerinde ayrılır ve iki zarf birbirinin yerine kabul edilmez:

```json
{
  "contractVersion": 1,
  "operationId": null,
  "client": { "platform": "WEB", "buildNumber": null },
  "payload": {}
}
```

- Alan listesi kesindir; fazla, eksik veya farklı türde alan `INVALID_INPUT`, başka bir tam sayı sürüm `INVALID_CONTRACT_VERSION` döner. Okumada `operationId` null, mutasyonda UUID v4'tür.
- Bölge yerelde `us-central1`, `karine-dev` projesinde `europe-west3` (dağıtıldı; yönetici hesabı henüz açılmadı). Yerel adres: `http://127.0.0.1:5001/demo-karine-test/us-central1/adminGetMobileConfig`. Firebase callable protokolü kullanılır: `POST`, gövde `{"data": <zarf>}`, `Authorization: Bearer <ID token>`.
- Kontrol sırası: kimlik, yönetici kontrolü ([PDD-06 2.2](06-authentication-authorization.md)), sonra zarf ve payload. Yetkisiz çağıran isteğinin geçerli olup olmadığını öğrenmez.
- Başarıda `data`, 11.6'daki altı alanın tam kendisidir; belgede bulunan başka alan dönmez. `updatedAt` UTC ISO metnidir.
- Bakım ve minimum sürüm bu okumayı engellemez. Ayar belgesi eksik veya bozuksa `TEMPORARILY_UNAVAILABLE` döner, değer varsayılmaz.
- Admin Web, giriş sonrası yetkiyi bu çağrının başarısıyla anlar; sonraki her yönetim callable'ı aynı kontrolü yeniden yapar.

#### Ortak davranış (ADMIN-API-001, uygulandı)

| Fonksiyon | `data` |
|---|---|
| adminGetUsers | {items: UserDTO[], nextCursor} |
| adminGetUser | UserDTO |
| adminSetUserStatus | {userId, status, updatedAt, transitionStatus} |
| adminGetMobileConfig, adminUpdateMobileConfig | {androidMinBuild, iosMinBuild, maintenanceEnabled, maintenanceMessage, configVersion, updatedAt} |
| adminGetAnnouncements | {items: AnnouncementDTO[], nextCursor} |
| adminCreateAnnouncement | {announcementId, status, createdAt, publishedAt} |
| adminPublishAnnouncement | {announcementId, status, publishedAt, distributionStatus} |
| adminCancelAnnouncement | {announcementId, status, updatedAt} |
| adminGetAuditLogs | {items: AuditDTO[], nextCursor} |

- UserDTO: {userId, username, firstName, lastName, email, role, membershipPlan, status, createdAt, updatedAt, transitionStatus}. AnnouncementDTO: {announcementId, title, body, status, audience, createdAt, updatedAt, publishedAt, distributionStatus}. AuditDTO: {logId, actorUserId, actionCode, targetType, targetId, operationId, changes, performedAt}; `changes` [PDD-04 10.6](04-database-design.md) tablosudur. Bütün zamanlar UTC ISO metnidir.
- Hata önceliği: kimlik ve yönetici kontrolü, zarf, payload, tekrar, hedef, durum. Mutasyonda yönetici kontrolü aynı transaction'da okunur.
- `OPERATION_CONFLICT` (taşıma kodu `aborted`): kayıt, ekranın gösterdiğinden farklıdır; istemci yeniden okur. `INVALID_STATE`: geçiş bu durumda yoktur. `ACCESS_DENIED`: hedef bu işlemle değiştirilemez. `RESOURCE_NOT_FOUND`: hedef yoktur.
- Mutasyon, işlem kaydı ve tek audit kaydı aynı transaction'dadır. Aynı operationId ve aynı içerik hiçbir şey yazmadan ilk yanıtı verir; yalnız çalışanın ilerlettiği `transitionStatus` ve `distributionStatus` güncel değeri gösterir. Bir duyuru yayımlandıktan sonra iptal edilmişse yayın isteğinin tekrarı `distributionStatus: CANCELLED` dönebilir. Farklı içerik `OPERATION_ID_REUSED`.
- Metinler trim edilir ve Unicode code point ile sayılır. Kontrol karakteri reddedilir; yalnız duyuru başlığı ve metninde satır sonu geçerlidir ve CRLF, LF olarak saklanır. HTML yorumlanmaz, istemci kaçışlar.
- Cursor en fazla 2048 karakterlik base64url metindir; yöneticiye, listeye ve filtreye bağlıdır ve son kaydın tam zamanını taşır. İstemci onu çözmez. Son kayıt silinmiş, zamanı değişmiş veya filtreden çıkmışsa `INVALID_INPUT` döner ve liste baştan okunur. Tam dolu son sayfada `nextCursor` null'dur.

Örnek (yapay veri), `adminSetUserStatus`:

```json
{
  "contractVersion": 1,
  "operationId": "7d9f3a52-6c1e-4b57-9a40-2f1c8e5b7a10",
  "client": { "platform": "WEB", "buildNumber": null },
  "payload": {
    "userId": "uid-ornek",
    "expectedStatus": "ACTIVE",
    "nextStatus": "SUSPENDED",
    "reason": "Kural ihlali"
  }
}
```

```json
{
  "contractVersion": 1,
  "operationId": "7d9f3a52-6c1e-4b57-9a40-2f1c8e5b7a10",
  "serverTime": "2026-12-29T10:00:00.120Z",
  "data": {
    "userId": "uid-ornek",
    "status": "SUSPENDED",
    "updatedAt": "2026-12-29T10:00:00.100Z",
    "transitionStatus": "PENDING"
  }
}
```

#### Yönetim çalışanı (ADMIN-API-001, uygulandı)

Askı telafisini ve duyuru dağıtımını aynı iç çalışan yapar; hiçbir callable onu başlatamaz. Yerelde `worker:admin:local` 15 saniyede bir çalışır. `karine-dev` için `runAdminMaintenance` her dakika aynı işi yapar; dağıtıldı ama duraklatılmıştır, duyuru ve askı bulutta NOT RUN (PDD-CLOUD-002 B aşaması).

- Tur başına iş türü başına en fazla 25 kayıt, transaction başına en fazla 25 kaynak ve 100 yazım; tur 75 saniye sonra yeni adım başlatmaz ve 90 saniyeyi aşmaz. Kalan iş sonraki turdadır.
- Bir kaydın hatası diğerlerini durdurmaz ve kaydı PENDING bırakır. Çıktı yalnız sayılardır; kimlik, metin veya sağlayıcı hatası yazılmaz.
- Aynı anda çalışan iki çalışan aynı sonucu üretir. Askı adımları [PDD-06 4.4](06-authentication-authorization.md), dağıtım adımları 12.5'tedir.

### 12.3. Kullanıcı yönetimi

adminGetUsers data={items,nextCursor}; öğe {userId,username,firstName,lastName,email,role,membershipPlan,status,createdAt,updatedAt,transitionStatus}. transitionStatus null (hiç durum geçişi yok), PENDING veya SUCCEEDED. APP_ADMIN hesapları listede görünür, değiştirilemez. APP_ADMIN yetkili kullanıcı yönetimi ekranlarında ad, soyad ve e-posta görüntüleme onaylandı. firstName/lastName mevcut private users belgesinden, email Firebase Auth yetkili sunucu okumasından birleştirilir; e-posta Firestore'da tekrar saklanmaz. email string/null. PDD-06 5.3 DELETING hesapta yalnız gerekli UID, durum ve süreç özeti döner; firstName,lastName,email,username ve avatar dönmez (sabit nullable kimlik alanları için null); ham kişisel veri açılmaz. Geçici Auth servis hatasında yanlış/sahte e-posta üretilmez, güvenli TEMPORARILY_UNAVAILABLE dönüşü yapılır. Liste 20 kayıtla sınırlandırılır; isim/e-posta diğer mobil kullanıcılara, toplu export'a, audit changes alanına, bildirim push'ına veya stüdyo rapor aktarımına açılmaz. İlk sürüm kullanıcı adını/hesap alanlarını düzenleme, kullanıcı şifresini görme, rol/plan değiştirme, başkasını silme, otomatik premium veya toplu ban içermez. adminGetUser aynı yetkili DTO alanları ve gerekli durum bilgilerini döndürür; özel soru cevapları, kişisel AI talepleri, FCM tokenı ve Auth tokenı dönmez. Admin liste ve detay erişimi backend rol/hesap/oturum kontrolü ile korunur; personal DTO loglanmaz.

adminSetUserStatus yalnız USER hesabı üzerinde ACTIVE→SUSPENDED veya SUSPENDED→ACTIVE. expectedStatus ile optimistic kontrol; işlem çakışırsa OPERATION_CONFLICT. DELETING, kendi hesabı, başka APP_ADMIN, bilinmeyen kullanıcı veya istemcinin rol değiştirme isteği reddedilir. reason trim sonrası 1–500 Unicode code point, plain text. Başarı data={userId,status,updatedAt,transitionStatus}; askıda ilk yanıt PENDING, geri açmada SUCCEEDED. Yönetici, silinen veya silme işi bulunan hedef `ACCESS_DENIED`; aynı duruma geçiş ve bitmemiş ya da kaydı olmayan askıdan geri açma `INVALID_STATE`. audit actionCode SUSPEND_USER veya RESTORE_USER, targetType USER; changes içinde previousStatus,nextStatus,reason. API işlemi ve durum/audit tekilleşir.

PDD-06 Bölüm 4 onaylı davranış: durum/audit ve minAuthTimeSec + accountStatusOperationId atomik; geçerli iş guard'ları hem eski tokenı hem SUSPENDED hesabı reddeder. Önce tamamlanmamış bireysel test CANCELLED/ACCOUNT_SUSPENDED, düello/davet/queue iptal; güvenilir önceki kazanımlar korunur. Bekleyen askı telafisi bitmeden restore olmaz. Restore eski oturumu canlandırmaz; yeni şifreyle login ve yeni yetki eşiği gerekir. Sırf Karine askısı nedeniyle Auth disable/revoke işçisi yok. Gecikmiş işçi güncel accountStatusOperationId ile eşleşmeden yeni hesabı kapatamaz.

### 12.4. İçerik raporu incelemesi

adminGetContentReports data={items,nextCursor}; öğe {reportId,targetKind,targetId,questionId,questionVersionId,reasonCode,detail,status,createdAt,updatedAt}; adminGetContentReport ek olarak reporterUserId,reviewedBy,reviewNote,resolvedAt ve ilgili izinli içerik referansının inceleme DTO'su. Bir adminin inceleme yetkisi istemcide doğrudan soru koleksiyonunu değiştirme yetkisi değildir.

Önerilen durum geçişleri: OPEN→IN_REVIEW; IN_REVIEW→RESOLVED veya DISMISSED. Terminal durum normal kullanıcı/admin çağrısıyla yeniden açılamaz. expectedStatus zorunlu; eşzamanlı admin işlemi OPERATION_CONFLICT. reviewNote 1–1000 Unicode code point, plain text; terminal kararda zorunlu, IN_REVIEW için null olabilir. RESOLVED/DISMISSED ile resolvedAt ilk güvenilir terminal zamanı; reviewedBy doğrulanmış admin UID. Başarı data={reportId,status,updatedAt,resolvedAt}; actionCode REVIEW_REPORT, targetType CONTENT_REPORT. Report tek başına kaynak soruyu düzeltmez.

- QUESTION_VERSION: admin kaynak soru/sürüm referansı ve hata kategorisini İçerik Stüdyosu incelemesine aktarır; editör ve reviewer mevcut akışta düzeltme/onay yapar. Yeni içerik ancak yetkili yayın servisi ile gelir.
- AI_EXPLANATION: öneri admin rapor incelemesinde güvenilir backend invalidasyonunu isteyebilir; AI_EXPLANATION cache INVALIDATED olunca kullanıcıya eski çıktı verilmez. Bu eylem soru metni/doğru cevap veya yayın statüsünü değiştirmez. Ayrı audit actionCode INVALIDATE_AI_EXPLANATION ve cache hedefi gerekebilir; kullanıcı onayıyla şema/endpoint ayrıntısı eklenir.
- Stüdyoya rapor iletiminde güvenli minimum veri: reportId, kaynak soru/sürüm kimliği, reasonCode, gerekli hata açıklaması. Rapor gönderen UID/e-posta, kişisel profil ve diğer çözüm verisi aktarılmaz. Kullanıcı açıklamasında kişisel veri varsa iletim öncesi güvenli redaksiyon/operatör kontrolü gerekir. Gerçek stüdyo rapor API'si bilinmediğinden otomatik aktarım hazır sayılmaz.

### 12.5. Yapılandırma ve duyuru yönetimi

adminUpdateMobileConfig: expectedConfigVersion positive integer; mevcut değer eşleşirse configVersion+1 atomik yazılır. androidMinBuild ve iosMinBuild positive integer, maintenanceEnabled boolean; maintenanceMessage null veya trim edilmiş en fazla 500 Unicode code point. Geçmiş yapılandırmaya geri dönmek istenirse eski alanların değerleri yeni version olarak kayıt edilir; configVersion azaltılmaz. Başarı data, Bölüm 11.6 config DTO. audit UPDATE_APP_CONFIG, APP_CONFIG/mobile, izinli önceki/yeni alanlar. Kullanıcının yeni sürümü indirilebilir değilken minimum sürümü yükseltmesi güvenli işletim kontrolü gerektirir; yayın/rollback prosedürü PDD-07.

adminCreateAnnouncement: title 1–80, body 1–500 Unicode code point; trim, plain text, boş/uygunsuz kontrol karakteri reddedilir. İlk durum DRAFT ve audience=ALL_ACTIVE_USERS; createdBy oturum UID; publishedAt=null. data={announcementId,status,createdAt,publishedAt}. Audit actionCode CREATE_ANNOUNCEMENT. İlk sürüm taslak düzenleme endpointi yok; yanlış taslak iptal edilip yeni taslak hazırlanır. Mobil taslak okuyamaz.

adminPublishAnnouncement yalnız DRAFT→PUBLISHED; ilk güvenilir publishedAt korunur. Aynı UUID ve aynı yayın olayı bir kez; durum ile audit PUBLISH_ANNOUNCEMENT tekilleşir. Dağıtım: yayın anından önce/anda oluşturulan, batch işlenirken ACTIVE ve doğrulanmış kullanıcılar; daha sonra kaydolan kullanıcıya geçmiş duyuru otomatik gönderilmez. UID sıralı sınırlı batch, her notification deterministik eventId ile oluşturulur. Uzun dağıtım tek transaction'a sığmaz; ilerleme belgedeki distributionCursor ile tutulur. data={announcementId,status,publishedAt,distributionStatus}; distributionStatus PENDING veya COMPLETED; asla tüm FCM'ler fiziksel teslim edildi anlamında değildir.

Dağıtım adımı: çalışan UID sırasıyla en fazla 25 hesap okur; USER, ACTIVE, createdAt <= publishedAt ve silme işi olmayanları seçer, bunların Auth kaydını okur ve doğrulanmamış, kapalı veya bulunmayan hesapları atlar. Ardından tek transaction'da duyurunun hâlâ PUBLISHED/PENDING ve aynı konumda olduğunu, her alıcının uygunluğunu yeniden denetler, olmayan bildirimleri yazar ve konumu ilerletir. Mevcut bildirimin readAt ve tarihi değişmez. Kısa veya boş sayfa COMPLETED yapar. Auth geçici hata verirse konum ilerlemez ve kimse atlanmaz. Yayının üzerinden 90 gün geçmişse yeni bildirim üretilmeden COMPLETED olur. Auth ile Firestore ortak transaction'a sahip değildir: Auth okuması ile yazım arasındaki kısa sürede e-posta doğrulaması veya kapatma değişirse son başarılı okuma geçerlidir.

adminCancelAnnouncement yalnız DRAFT veya PUBLISHED→CANCELLED; reason 1–500 plain text, audit CANCEL_ANNOUNCEMENT. Yeni fanout durur, mobil hedef detayı artık açılmaz, gönderilmiş cihaz bildirimi geri alınamaz; geçmiş bildirim metninin saklama politikası Bölüm 11.2. İptal sonrası aynı duyuru tekrar yayınlanmaz; yeni duyuru yeni ID. Yayınlanmış duyuru metnini değiştirme yoktur. adminGetAnnouncements data={items,nextCursor}; öğeler {announcementId,title,body,status,audience,createdAt,updatedAt,publishedAt,distributionStatus}. Dağıtım sürerken iptal distributionStatus'ü CANCELLED yapar; bitmiş dağıtım COMPLETED, taslak null kalır.

### 12.6. İçerik Stüdyosu → mobil soru havuzu: servis sınırı

Onaylanan otomatik aktarım: İçerik Stüdyosu kendi onay ve yayın işlemini tamamlayıp içeriği gerçekten PUBLISHED durumuna getirdiğinde güvenilir server-to-server yayın işlemini otomatik tetikler. Ayrı bir App Admin onayı veya manuel mobil import zorunlu değildir. Sadece taslağın üretimi ya da reviewer onayı (henüz yayın değilse) mobil aktarım başlatmaz. Kaynak yayın ile Firebase atomik ortak transaction değildir; öneri stüdyonun kalıcı gönderim kuyruğu veya mevcut eşdeğer güvenilir yayın mekanizması ile aynı operationId/sourceVersionId korunarak sınırlı retry ve mutabakat yapılmasıdır. Hedef kabul edilmeden mobilde yayınlanmış sayılmaz; ağ kesintisi veya doğrulama hatası durumunda kaynak yayını ile mobil senkronizasyon durumu ayrı görünür. Düzeltme/yeniden deneme işlemleri mobil Admin Web'de ikinci yayın onayına dönüştürülmez. Gerçek stüdyo mekanizması doğrulanmadan outbox tablosu veya endpointi varmış gibi kabul edilmez. Mobil kullanıcı veya APP_ADMIN bu fonksiyonları çağırarak içerik üretemez/yayınlayamaz; mobil Firestore servis hesabı anahtarı paylaşılmaz. Ayrı en az ayrıcalıklı servis kimliğiyle doğrulanan HTTPS backend giriş noktası; kimlik sağlayıcısı, token audience/issuer, secrets ve yeniden oynatma koruması PDD-06'da kesinleşir. Mevcut stüdyonun çalışma ortamı doğrulanmadan IAM/credential yöntemi zorla seçilmez.

Önerilen iki iş işlemi:

| İşlem | İstek | Çıktı |
|---|---|---|
| publishQuestionVersion | Aşağıdaki yayın payload'ı | {questionId,versionId,versionNumber,status,publishedAt} |
| withdrawQuestion | {operationId,sourceQuestionId,expectedCurrentSourceVersionId,reason} | {questionId,status,updatedAt} |

Bu iki işlem kullanıcı callable zarfından ayrı servis sözleşmesidir; operationId UUID v4 ve contractVersion=1 zorunlu önerilir (withdraw payload da contractVersion taşır). Güvenilir yayın servisi, istemcinin sadece PUBLISHED demesini yeterli saymaz; kaynağın gerçekten yetkili yayın iş akışında olduğunun doğrulanması entegrasyon adaptörünün koşuludur. DRAFT, PENDING_VALIDATION, REVIEW ve REJECTED gibi yayın dışı kayıtların bu servise gönderilmemesi veya reddedilmesi gerekir; kaynak durum kodları burada örnek olup gerçek stüdyo enum'u değildir.

Önerilen tek immutable yayın payload'ı (synthetic fixture; hukuk sorusu veya mevcut stüdyodan alınmış veri değildir):

```json
{
  "contractVersion": 1,
  "operationId": "2c8292c3-cfe8-4a79-9baa-5a78e1a5db74",
  "sourceQuestionId": "studio-question-001",
  "sourceVersionId": "studio-version-001",
  "expectedPreviousSourceVersionId": null,
  "sourceVersionNumber": 1,
  "courseId": "course_example",
  "topicId": "topic_example",
  "sourceStatus": "PUBLISHED",
  "stem": "Sentetik test soru metni",
  "options": [
    {"key":"A","text":"Test A"},
    {"key":"B","text":"Test B"},
    {"key":"C","text":"Test C"},
    {"key":"D","text":"Test D"},
    {"key":"E","text":"Test E"}
  ],
  "correctOptionKey": "A",
  "explanation": "Sentetik onaylı açıklama",
  "sources": [
    {"sourceRef":"test-source-1","name":"Test dayanağı","version":"1","article":null,"excerpt":"Sentetik test kaynak metni"}
  ]
}
```

- courseId/topicId Karine Mobile katalog eşlemesinden çözümlenir; kaynak stüdyodaki gerçek ders/konu ID'leriyle aynı oldukları varsayılmaz. Topic ilgili derse ait ve her ikisi yayın için aktif olmalıdır. Ders/konu oluşturma ve eşleme politikası veri yükleme promptunda kesinleşir; yayın isteği keyfi yeni ders açamaz.
- sourceQuestionId stabil kaynak soru kimliği; sourceVersionId immutable kaynak yayın sürümü; sourceVersionNumber pozitif ve aynı soru içinde artan. Yeni soru için expectedPreviousSourceVersionId=null ve sıra=1. Sonraki yayın mevcut sürüm ve beklenen kaynak sürüm eşleşmesiyle artan sırada gelir; eski/geç gelen event yeni pointer'ı geriye çekmez. Aynı kaynak sürüme yeni operationId verilse bile içerik değişmez; aynı payload mevcut yayın referansını döndürür, pointer geri alınmaz. Aynı sürüm ID farklı içerik ise VERSION_CONTENT_CONFLICT.
- Önerilen map kaynak alanları sourceRef (aynı sürümde benzersiz), name, version, article (string/null), excerpt (onaylı dayanak, string/null). name/version/sourceRef zorunlu. Gerçek stüdyo alanları ve alıntı kullanma yetkisi doğrulanmadan kaynak uydurulmaz; AI Bölüm 10 yalnız uygun onaylı kaynaklara dayanabilir. Kesin metin uzunluğu ve kaynak zorunlulukları gerçek şema incelendikten sonra sabitlenir.
- options tam 5, A–E sıralı; benzersiz key ve boş olmayan metin; doğru key tam bir defa bulunur; stem/explanation boş olamaz. Aynı yayın içeriği immutable: questionId=key("question", sourceQuestionId), versionId=key("question-version",questionId,sourceVersionId); PDD-04 Bölüm 14.3. question_solutions/{versionId} aynı sürümdür. İlk yayın ve güncellemede question_versions, question_solutions ve questions/currentVersionId tek atomik işlem; incomplete pointer oluşmaz. Güvenilir publishAt sunucu zamanından gelir; istemci tarih beyanı otorite değildir.
- Tekilleştirme için öneri: api_operations içinde normal Firebase UID'den ayrılmış service principal ad alanı (ör. "service:content-studio") ve operationId/payloadHash; servis kimliğinin güvenilir doğrulamasından türetilir. Mevcut actorUserId şemasının yalnız Firebase UID olması nedeniyle bu genişleme şema/rol güvenlik incelemesi ve onay gerektirir; sessizce gerçek kullanıcı UID'si gibi kullanılmaz. İşlem kayıtları kaynak sürüm/pointer değişimiyle atomik tutulur, admin_audit_logs insan yöneticisinin audit alanı olarak kalır.
- Normal düzeltme/yeni sürüm: aynı questionId, yeni immutable versionId; mevcut çalışmanın sabit soru listesi değişmez, yeni oturum yalnız current PUBLISHED sürümü seçer. Farklı doğru/unvan soru kimliği bazında tekrarlanmaz. Kullanıcının ders ilerlemeleri PDD-04 Bölüm 15 uygun havuz ve mutabakat işçisi ile güncellenir.

### 12.7. Geri çekme ve geçmiş oturum politikası — ÜRÜN KURALLARI ONAYLANDI

WITHDRAWN soru yeni pratik veya düello seçimine girmez. Önerilen withdraw çağrısı expectedCurrentSourceVersionId kontrolüyle yalnız doğru mevcut yayına uygulanır; soru/sürüm/çözüm belgeleri fiziksel olarak silinmez. Aynı withdrawal tekrarında ikinci iş etkisi yok. Normal yeni sürüm yayınlama geri çekme değildir.

Onaylanan ürün davranışı:

| Durum | İş kuralı |
|---|---|
| Soru normal biçimde güncellenir | Yeni oturum yeni PUBLISHED sürümü seçer; mevcut oturum aynı immutable sürümle devam eder |
| Hatalı soru yayından kaldırılır | Yeni oturum seçimine girmez; hatalı içeriğin yeni cevap ve AI/çözüm erişimi kapatılır |
| Etkilenen ACTIVE bireysel oturum | Yalnız hatalı soru değerlendirme dışı; diğer sabit sorularla devam, başka konudan/yeni soru ekleme yok |
| Etkilenen sonuçlanmamış düello | CANCELLED; iki kullanıcı için LP, win/loss/draw, yeni doğruluk kazanımı yok |
| Geri çekilmeden önce nihai RESOLVED düello | Önceki sonuç, LP, rakip kazanımı değişmez |

Normal güncelleme ve hatalı içerik geri çekme farklı işlemlerdir. Kullanıcıya önceden verilmiş yanlış açıklama geri çağrılamaz; yeni online erişim engellenir. Etkilenen soru/sürüm yaşam döngüsünün uygulanması için aşağıdaki teknik çözüm önerilir.

#### A. Sürüm bazında kalıcı geri çekme işareti

- questions.status=WITHDRAWN mevcut yayının yeni seçimden çıkmasını sağlar, ancak tek başına sabit eski versionId'lerin tekrar erişimini veya yeniden yayın sonrası eski hatalı sürümü güvenle ayıramaz. Teknik tasarım tercihi: question_versions belgesinde içerik alanlarından ayrı nullable withdrawnAt (timestamp) ve withdrawalReasonCode (string) yaşam döngüsü metası. İlk yayında null; resmi geri çekmede bir kez dolar; sonradan aynı sürümün metni/çözümü üzerine yazılmaz ve işareti sıfırlanmaz. Bu ek alanlar mevcut 35 koleksiyon içinde PDD-04 v0.20 veri sözlüğüne işlenmiştir. Kesin kaynak reasonCode enum ve etkilenen eski sürüm kapsamı gerçek stüdyo sözleşmesine bağlıdır.
- withdrawQuestion beklenen mevcut sürümü doğrular. Hangi önceki sürümlerin de güvenli olmadığı kaynağın doğrulanmış geri çekme kararında açık olmalıdır; göz kararıyla tüm tarihçe hatalı ilan edilmez. Mevcut sürüm işareti ve questions.status aynı transaction içinde güncellenir. Yeni geçerli düzeltme ayrı versionId ile yayınlanır. Daha eski geçersiz sürüm yeni PUBLISHED pointer nedeniyle yeniden açılmaz. İlgili cache için erişim her çağrıda withdrawnAt kontrolünden geçer; geciken invalidation worker erişim açamaz.
- Yeni seçim, mevcut cevap kabulü ve aktif düello kesinleştirme güvenilir transaction'da ilgili sabit sürüm metadata kontrolünü yapar. Aynı anda geri çekme ile cevap/resolve yarışı varsa ilk güvenilir transaction sırası otoritedir. Sonuç geri çekmeden önce RESOLVED ise geriye dönük değişmez; geri çekme ilk ise etkilenen henüz sonuçlanmamış düello CANCELLED. Backend normal resolve ile iptal arasında tek terminal sonucu garanti etmelidir.
- Aktif oturumların bulunması ve cache invalidation için version referansına dayalı sayfalı güvenilir reconciliation planı gerekir. Teknik tasarım tercihi: practice_sessions ve duels aynı sıralı questionRefs listesinden güvenilir oluşturulan questionVersionIds array<string> taşır; bu alan seçimden sonra değişmez. QRY-40/41/42, etkilenen aktif oturumlar ve AI cache bulma sorgularıdır. Koleksiyon taramasına dayalı sınırsız tek çağrı yoktur; işlem sırasında erişim kontrolü proaktif worker bitişini beklemez.

#### B. Bireysel oturumda değerlendirme dışı soru — DTO önerisi

- questionRefs ve indeksler silinmez/değiştirilmez; actualCount başlangıçta sunulan sabit soru adedi olarak korunur. Teknik tasarım tercihi practice_sessions.excludedQuestionIndexes: benzersiz, artan 0 tabanlı indeks dizisi, ilk []; evaluatedCount = actualCount - excludedQuestionIndexes.length. Oturum/sonuç DTO'su ayrıca excludedQuestionIndexes, excludedCount ve evaluatedCount taşır; cancellationReason null veya CONTENT_WITHDRAWN. Geri çekilen soru yanlış, boş veya yeni bir doğru olarak sayılmaz. Sonuçta kullanıcı "1 soru değerlendirme dışı" gibi gerçek bilgi görür.
- Sunucu yeni geçerli soru açarken excluded indeksleri atlar; UI ilerleme göstergesini güvenilir DTO'dan günceller. Aktif currentIndex geri çekilmişse atomik olarak sıradaki geçerli indekse geçilir. Geri çekilmiş indekse yeni submit/advance gelirse CONTENT_WITHDRAWN (failed-precondition) ve güncel oturuma refetch; istemcinin eski seçimi ikinci cevap üretmez. Offline bekleyen seçimler de sunucu kabul anında aynı kurala tabidir. Yeni soru eklenmez, başka ders/konu kullanılmaz.
- Uygun pozisyonlar için sonuç: correct+wrong+blank=evaluatedCount tamamlanmış oturumda; accuracyPercent=floor(100*correctCount/evaluatedCount) yalnız evaluatedCount>0. Önceden kilitlenen geri çekilmiş cevabın ham güvenilir kaydı değiştirilmez, ancak değerlendirme dışı indeks olarak oturum skoruna dahil edilmez. Teknik tasarım tercihi practice_answers.excludedAt (timestamp/null) lifecycle işareti. İlk çıkarım transaction'ında excludedAt null→now, oturum excludedQuestionIndexes, ilgili skor/sayaçlar ve ilerleme mutabakatı bir kez uygulanır; aynı indeks tekrarında ikinci eksi sayaç yok. Kilitlenmemiş soruda sentetik BLANK/answer oluşturulmaz. Örnek ilk 5 sorudan 1'i geri çekilmiş, kalan 4'te 3 doğru 1 yanlış: sonuç yüzde 75, payda 4, boş sayılmaz.
- Onaylanan kural: tüm sorular geri çekilirse kalan soru yoktur, ayrı sistem kaynaklı terminal CANCELLED/CONTENT_WITHDRAWN durumu, finishedAt ve kullanıcı aktif işaretçisi temizlenir; completedSessionCount ve abandonedSessionCount artmaz, başarı yüzdesi null, tamamlanmış oturum rozeti yok. Bu status/ek alanlar PDD-04 v0.20 ve Bölüm 6 DTO'larına işlendi. Hiç geçerli soru olmayan çalışmayı başarılı tamamlanmış ya da kullanıcı terk etmiş gibi göstermek yoktur.
- Onaylanan kural: aktif oturumdaki önceden kabul edilmiş ve sonra değerlendirme dışı kalan cevabın bireysel genel/ders doğru, yanlış veya boş sayacına ve question_progress kaydına etkisi bir kez çıkarılır; geçerli diğer cevaplar korunur. Daha önce kazanılmış unvan, rozet ve günlük çalışma serisi geri alınmaz; distinctCorrectCount yalnız başka geçerli doğru dayanağı kalmadığında azalabilir, public_profiles.title kazanılmış en yüksek eşik olarak düşmez. Günlük seri bu işlem nedeniyle yeniden başlatılmaz. Mutabakat uygulaması: önce ilgili answer ve session durumunu transaction içinde oku; QRY-43 ile excludedAt=null diğer geçerli doğru dayanağını, QRY-44 ile diğer geçerli nonblank son kabul zamanını kontrol et (çıkarılan answer ID hariç), hasCorrectPractice ve lastPracticeAnsweredAt güvenilir yeniden hesaplanır. Nonblank için practiceAnsweredCount sadece bir kez azalır. İki moddaki doğru bayraklarından önce/sonra birlik değerini karşılaştır, distinctCorrectCount yalnız true→false halinde azalır. Sıfır altı sayaç veya yanlış kaynak eşleşmesinde sessiz düzeltme yerine güvenli mutabakat hatası/iş kuyruğu; geçerli sayım doğrulanmadan yanlış yüzde yayınlanmaz. Günlük aktivite sayacı önceki güvenilir çalışma eylemini temsil eder ve düşürülmez. Daha önce tamamlanmış düello ve sonuçlar korunur. Kapsam teknik yorumu: aktif pratik mutabakatı yeni/ongoing değerlendirme için yapılır; önceden COMPLETED/ABANDONED pratiklerin tarihsel sonucu geriye dönük sessizce yeniden yazılmaz. Hatalı sürümün açıklama erişimi yine kapatılır. Bu geçmiş pratik yorumu ayrıca incelemeye açıktır.
- İnceleme DTO'sunda geri çekilmiş sürüm için sadece soru indeksi/CONTENT_WITHDRAWN durumu gösterilir; hatalı stem/option/answer/explanation/AI metni yeniden sunulmaz. Eski tamamlanmış düello sonuç sayıları değişmez; geri çekilmiş soru detayına erişim artık yoktur. Kullanıcının önceki yerel cache verisinin tamamen geri alınması garanti edilemez; bağlantı dönüşünde geri çekme işareti güvenli cache invalidasyonu gerektirir.

#### C. Düello terminal kararı

- PENDING_ACCEPTANCE veya ACTIVE durumda etkilenen sabit versionId bulunuyorsa tek CANCELLED / CONTENT_WITHDRAWN kararı. winnerId/resolutionType null, lpDelta=0, aktif slotları bir kez boşalt; pending/match kaynaklı güvenilir temizlik ve ilgili terminal bildirimde "İçerik güncellendiği için düello iptal edildi." metni. Normal FORFEIT/NORMAL resolve artık çalışmaz. Bir oyuncu tamamlamış olsa bile düello henüz RESOLVED değilse bu kural geçerli.
- Onaylı Bölüm 9.6 uyarınca iptal öncesi güvenilir kabul edilmiş nonblank günlük çalışma katkısı korunur. CANCELLED sonucu yeni win/loss/draw, LP ve question_progress.duelAnsweredCount/doğruluk/unvan/başarı doğruluk kazanımı doğurmaz. RESOLVED geçmişin puanları korunur. Bu yeni cancellationReason uygulama durum makinesine eklenir; fiziksel Firebase değişikliği henüz yapılmadı.

Geri çekme ürün kararları onaylandı. Teknik veri alanları, temel DTO ve sorgu tasarımı PDD-04 v0.20 içinde belgelendi; gerçek kaynak sürüm kapsamı, ters sayaç transaction/query uygulaması, Firestore Rules ve test promptu kesinleştirilmelidir. Gerçek stüdyo yayın ve geri çekme alanları doğrulanmadan üretim entegrasyonuna geçilmez.

### 12.8. Hata kodları ve aday kabul senaryoları

Ek güvenli appCode önerileri: CONTENT_VERSION_CONFLICT (failed-precondition), VERSION_CONTENT_CONFLICT (failed-precondition), CONTENT_SOURCE_NOT_AUTHORIZED (permission-denied), CONTENT_NOT_PUBLISHED (failed-precondition), CONTENT_MAPPING_INVALID (invalid-argument), CONTENT_WITHDRAWN (failed-precondition; eski içerik erişimi/lock engeli). Yetkili kullanıcı ve ayrı servis çağrıları taşıma protokolüne uygun güvenli hata eşlemesi kullanır; source stack trace veya sır dönmez.

| Kimlik | Senaryo | Beklenen |
|---|---|---|
| API-ADMIN-TC-001 | USER adminGetUsers/Mutation çağırır | ROLE_NOT_ALLOWED; veri yok |
| API-ADMIN-TC-002 | Standart kayıt ile APP_ADMIN rolü istenir | Ayrıcalık atanmaz |
| API-ADMIN-TC-003 | Admin normal USER hesabını askıya alır | Tek status değişimi ve audit |
| API-ADMIN-TC-004 | Admin kendi hesabına/başka admin'e status işlemi yapar | ACCESS_DENIED |
| API-ADMIN-TC-005 | Eşzamanlı status işlemleri | expectedStatus ile çakışma reddi |
| API-ADMIN-TC-006 | Rapor OPEN→IN_REVIEW→RESOLVED | Durum/audit tekil; kaynak soru değişmez |
| API-ADMIN-TC-007 | Rapor terminal durumundan keyfi geçiş | INVALID_STATE |
| API-ADMIN-TC-008 | Eski configVersion ile güncelleme | OPERATION_CONFLICT; config değişmez |
| API-ADMIN-TC-009 | Config başarılı değişir | version+1; tek audit; yeni oturum kuralları uygulanır |
| API-ADMIN-TC-010 | DRAFT duyuru mobilde istenir | Görünmez |
| API-ADMIN-TC-011 | Yayın/dağıtım tekrarı | Aynı duyuru, alıcı başına tek bildirim |
| API-ADMIN-TC-012 | PUBLISHED duyuru iptal edilir | Yeni dağıtım yok; geçmiş hedef UNAVAILABLE |
| API-ADMIN-TC-013 | APP_ADMIN izinli kullanıcı listesi/detayı açar | users ad/soyadı, Auth e-postası güvenli DTO; Firestore'da e-posta tekrarı yok |
| API-ADMIN-TC-014 | USER başka kullanıcının e-posta/ad/soyadını ister | Yalnız public profile alanları; özel kimlik bilgisi yok |
| API-ADMIN-TC-015 | Auth servisi geçici hata verir | TEMPORARILY_UNAVAILABLE; yanlış e-posta üretilmez |
| API-STUDIO-TC-001 | Mobile USER/APP_ADMIN yayın işlemi dener | CONTENT_SOURCE_NOT_AUTHORIZED |
| API-STUDIO-TC-002 | Kaynak yayın dışı taslak/reddedilmiş | CONTENT_NOT_PUBLISHED; mobil kayıt yok |
| API-STUDIO-TC-003 | İlk doğrulanmış yayın | Soru, sürüm ve çözüm atomik; currentVersion doğru |
| API-STUDIO-TC-004 | Eksik çözüm veya 4/6 seçenek | INVALID_INPUT; pointer değişmez |
| API-STUDIO-TC-005 | Yanlış ders/konu eşlemesi | CONTENT_MAPPING_INVALID |
| API-STUDIO-TC-006 | Aynı kaynak sürüm ve payload tekrar | Aynı güvenilir yayın referansı; ikinci sürüm yok |
| API-STUDIO-TC-007 | Aynı sourceVersionId farklı stem | VERSION_CONTENT_CONFLICT |
| API-STUDIO-TC-008 | Yeni sürüm, eski aktif oturum | Aynı questionId; mevcut sabit sürüm sıradan güncellemede değişmez |
| API-STUDIO-TC-009 | Geciken eski yayın, daha yeni pointer mevcut | Pointer geri alınmaz |
| API-STUDIO-TC-010 | Geri çekilmiş soru | Yeni oturum havuzundan çıkar |
| API-STUDIO-TC-011 | Mobil rapor stüdyoya iletildi | Kullanıcı özel profili/UID/token aktarılmaz |
| API-STUDIO-TC-012 | Kaynakta yayın kesinleşti | Mobil otomatik yayın çağrısı tetiklenir; ikinci manuel admin onayı yok |
| API-STUDIO-TC-013 | Kaynak yayınlandı, hedef ağ/validasyon hatası | Mobil kabul edilene kadar mobil havuzda yok; aynı sürüm/UUID ile kontrollü telafi |
| API-STUDIO-TC-014 | 5 sorulu aktif pratikte bir sürüm geri çekildi | 4 geçerli soru; yeni soru yok, geri çekilen soru yanlış/boş değil |
| API-STUDIO-TC-015 | Geri çekilmeden önce bir düello tarafı tamamladı, sonuç yok | CANCELLED/CONTENT_WITHDRAWN; LP ve yeni sonuç kazanımı yok |
| API-STUDIO-TC-016 | RESOLVED düello sonrası geri çekme | Önceki sonuç ve LP aynı; hatalı içeriğin yeni incelemesi yok |
| API-STUDIO-TC-017 | Geri çekilen sürüme offline lock veya AI cache erişimi | Sunucu reddeder; cevap ve eski açıklama verilmez |
| API-STUDIO-TC-018 | Hatalı sürüm geri çekildikten sonra düzeltme yayınlandı | Yeni sürüm havuzda; eski hatalı sürüm yeniden açılmaz (önerilen metadata) |
| API-STUDIO-TC-019 | Aktif pratikte bütün sorular geri çekilir | Sistem iptali; yüzde null, kullanıcı terki değil |
| API-STUDIO-TC-020 | Geri çekilen önceki kilitli cevap ve tekrarlı mutabakat | Skor/istatistik etkisi bir kez çıkarılır; rozet/unvan/seri korunur |
| API-STUDIO-TC-021 | Çıkarılan soru için başka geçerli doğru bulunuyor | Farklı doğru sayacı düşmez |
| API-STUDIO-TC-022 | Çıkarılan cevap tek farklı doğru dayanağı | distinctCorrectCount düşer; kazanılmış unvan ve rozet geri alınmaz |

Otomatik yayın, yetkili yönetici kimlik alanı görüntüleme ve geri çekme ürün kuralları onaylandı; senaryolar çalıştırılmadı. Gerçek İçerik Stüdyosu kaynak API incelemesi, servis kimliği, geri çekme durumları, admin güvenlik yetkileri, audit ek enumları ve yeni sorgu/indeks ihtiyaçları kesinleşmeden entegrasyon geliştirilmez.


## 13. PR inceleme sınırı ve açık uygulama kararları

PDD-11 tüm API gruplarına ait tasarım tabanını kapsar. Bu PR yalnız dokümantasyon incelemesidir; PDD-00 gereği DRAFT, uygulama veya canlı Firebase dağıtım izni değildir. Ürün sahibi tarafından açıkça onaylanan davranışlar korunur; öneri olarak kalan teknik ayrıntılar ajan tarafından kendi başına uygulanmaz.

| Açık karar | İlgili bölüm | Çözüm/kapı |
|---|---|---|
| PDD-06 onaylı rol/profil telafisi, silme/ortak geçmiş, avatar ve App Check uygulama kapıları | 2–5, 12.1–3 | PDD-06, ilgili kurulum/uygulama promptu |
| PDD-10 4.4 onaylı key/payload hash vektörlerinin implementasyonu, UUID doğrulama testleri, cursor implementasyonu, runtime timeout (istemci sınırları PDD-07), fiziksel indeksler | 2, 5 | PDD-06, PDD-07, PDD-08, PDD-10 |
| Bireysel geri çekmede tamamlanmış pratik tarihçesinin korunması yorumu, sayaç mutabakatı ve offline cache temizliği | 6, 9, 12.7 | Kullanıcı/teknik inceleme, ilgili uygulama promptu |
| Ranked eşleştirme önceliği, timer/deadline yarışları, hafta kapanışı ve lig son eşitlik anahtarı | 7–9 | MOD-DUEL/MOD-LEAGUE, PDD-08 |
| Rozet koşullarındaki hükmen galibiyet ayrıntısı ve haftalık mutabakat | 9 | MOD-ACHIEVEMENTS, test tasarımı |
| AI model, prompt sürümü, gerçek kaynak eşlemesi, token/maliyet, runtime tetikleme ve invalidation (lease/istemci timeout PDD-07) | 10 | AI uygulama promptu, PDD-06/07 |
| FCM token doğrulaması, hatırlatma/fanout worker, push telafi, rapor format sınırları, zorunlu güncellemede mevcut oturum | 11 | PDD-06/07/08 |
| Admin audit enumları, suspend/restore yarışları, AI invalidasyon yetkisi, duyuru dağıtım checkpoint ve rapor aktarım sözleşmesi | 12 | Admin Web sözleşmesi ve güvenlik tasarımı |
| Stüdyonun gerçek kaynak API/şeması, servis kimliği ve idempotency principal alanı, geri çekme sürüm kapsamı | 12 | Mevcut stüdyo incelemesi; entegrasyon görevinden önce zorunlu |
| 15+ ekran, çoklu rolün ödev uygunluğu, gerçek online koleksiyon ve test kanıtları | PDD-01/02, PDD-05/06/08/09 | Öğretim elemanı doğrulaması ve uygulama teslim aşaması |

Belge kontrolleri: JSON örnekleri sözdizimi, API aday test kimliği benzersizliği, ana bölüm sırası, koleksiyon envanteri ve erişim matrisinin sayısal uyumu, modül kimlik aralıkları, Git whitespace. Bunlar işlevsel test değildir. Uygulama test sonuçları henüz yoktur.

## 14. Resmî teknik referanslar

Firebase özellikleri için 26 Aralık 2026 tarihinde erişilen resmî belgeler; paket/servis sürümleri ve yapılandırma kurulum aşamasında ayrıca sabitlenecektir.

- [Callable Cloud Functions](https://firebase.google.com/docs/functions/callable) ve [callable protokolü](https://firebase.google.com/docs/functions/callable-reference).
- [Flutter email/password authentication](https://firebase.google.com/docs/auth/flutter/password-auth), [Flutter kullanıcı yönetimi](https://firebase.google.com/docs/auth/flutter/manage-users), [Flutter Auth oturumları](https://firebase.google.com/docs/auth/flutter/start).
- [Firebase password policy](https://firebase.google.com/docs/auth/android/password-auth).
- [Firebase Admin email action links](https://firebase.google.com/docs/auth/admin/email-action-links), [Firebase Admin session management](https://firebase.google.com/docs/auth/admin/manage-sessions).

Bu doküman DRAFT'tır, mevcut veri modelini uygulamaya dönüştürme veya Firebase'e dağıtım izni vermez.

## 15. PDD-07 kalite ve recovery uyumu

Onaylı PDD-07 v1.0 Bölüm 3–4: normal callable bekleme 10 sn, düello cevap/sync 5 sn, avatar upload 60 sn/commit 30 sn, AI üretim 45 sn lease + 60 sn expiry + en fazla 30 sn provider I/O. İstemci bekleme sınırı server kabulünü kendiliğinden iptal etmez. İş belirsizse güncel yetkili kaynak durumuna uzlaş; aynı operationId/değişmez payload ile güvenli tekrar. Poll yalnız görünür ekran, bir in-flight (kuyruk/bekleme ≥15 sn, AI pending ≥2 sn aralık). Kullanıcı/fixture/ölçüm hedefleri, gerçek SDK/function runtime timeout ve worker tetikleme PDD-07/08/kurulum promptu. Koruma sınırları değişmez, henüz gerçek test yok.
