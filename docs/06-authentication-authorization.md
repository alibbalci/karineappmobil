# 06 — Kimlik Doğrulama, Yetkilendirme ve Güvenlik

| Alan | Değer |
|---|---|
| Doküman kimliği | PDD-06 |
| Sürüm | 0.13 |
| Durum | DRAFT — Bölüm 2–10 kararları onaylandı; doğrulama planı ve belge uyumu PR incelemesine hazır; açık uygulama kapıları mevcut |
| Başlangıç commit'i | 49f5da9 (PR #6 sonrası main) |
| Referanslar | PDD-03 v0.12, PDD-04 v0.22, PDD-05 v1.2, PDD-07 v1.0, PDD-11 v0.16, MOD-AUTH, MOD-PROFILE, MOD-SYSTEM |

## 1. Amaç ve kapsam

Mobil uygulama, ayrı Karine Admin Web, güvenilir Firebase backend ve mevcut İçerik Stüdyosu arasında güvenlik sınırlarını kesinleştirmek. Bu belge, daha sonra hazırlanacak uygulama promptları ve güvenlik testleri için referans olacaktır. Belgenin DRAFT olması canlı Firebase kurulumu veya kodlama izni değildir.

Onaylanmış üst kararlar: Firebase Authentication ile e-posta/şifre ve e-posta doğrulama; Google/Apple girişi ilk sürüm kapsamı dışında; Firestore üzerinde izinli doğrudan okumalar ve tüm uygulama verisi yazımlarının güvenilir backend üzerinden yapılması; ayrı web yönetim paneli; mevcut İçerik Stüdyosu ile işlevsel ve güvenlik ayrımı. PDD-04 Bölüm 13 ve PDD-11, önceki doğrudan istemci yazımı seçeneklerinin yerine geçer.

## 2. Rol modeli ve yönetici hesabı — ONAYLANDI

### 2.1. Kimlik ve roller

Firebase Auth UID hesap kimliğidir. `users/{uid}.role` güvenilir backend tarafından yönetilen kanonik Karine rol alanıdır. Bir hesap aynı anda bir Karine rolü taşır.

| Rol | İzin verilen işlevler | İzin verilmeyen işlevler |
|---|---|---|
| `USER` | Mobil soru çözme, düello, lig, profil, kişisel istatistik ve izinli AI açıklama/rapor işlemleri | Admin Web işlemleri, başka kullanıcının özel verisi, soru yayınlama, rol değiştirme |
| `APP_ADMIN` | PDD-11 Bölüm 12 kapsamındaki yetkili web yönetim fonksiyonları: kullanıcı yönetimi, raporlar, operasyonel soru havuzu özeti, duyuru/sistem ayarı, sözleşmede izin verilen bakım işlemleri | USER rolüne özgü mobil işlemleri yönetici hesabıyla yapma, kendine/başkasına rol atama, içerik üretme/onaylama/yayınlama veya sınırsız Firestore erişimi |
| İçerik Stüdyosu kaynak kimliği | Ayrı ve sınırlandırılmış yayın/geri çekme sözleşmesi; mevcut stüdyo rollerinin kendi iş akışları | Karine USER veya APP_ADMIN yetkisini kendiliğinden kazanma |

`membershipPlan` bağımsız alandır: ilk sürüm `FREE`; gelecekte `PREMIUM` eklenmesi admin yetkisi sağlamaz. `status` alanı `ACTIVE`, `SUSPENDED` veya `DELETING` olabilir; rolün doğru olması tek başına korumalı işlem izni sağlamaz. E-posta doğrulama kaynağı Firebase Auth'tur; istemcinin gönderdiği doğrulama bayrağı kabul edilmez.

### 2.2. İlk yönetici hesabının oluşturulması

Proje sahibinin onayladığı karar (27 Aralık 2026):

1. Proje sahibi başlangıçta normal kullanıcı hesabından ayrı, kendisine ait bir yönetici e-posta adresi belirler.
2. Yetkili proje operatörü güvenilir kurulum/provisioning işlemi ile Firebase Auth hesabını ve aynı UID'ye ait gerekli `users/{uid}` verisindeki `APP_ADMIN` rolünü oluşturur. İşlem yalnız kontrollü sunucu ortamında ve yetkilendirilmiş Admin SDK/IAM kimliğiyle yapılır. Uygulamaya gömülü yönetici bilgisi veya ortak varsayılan parola bulunmaz.
3. Yönetici e-postasını doğrular; korumalı web işlemleri için geçerli oturum, doğrulanmış e-posta ve mevcut `ACTIVE` durum gereklidir.
4. Admin Web giriş ekranı sağlar; herkese açık yönetici kayıt ekranı, rol seçici, şifreyi koda yazan giriş mekanizması veya istemciye açık admin oluşturma/yükseltme endpointi sağlamaz.
5. Normal mobil profil oluşturma işlemi rolü daima `USER`, üyelik planını `FREE` olarak sunucuda belirler. Kayıt veya profil güncellemede `role`, `membershipPlan` ve `status` keyfi istemci alanı değildir.
6. İlave yöneticiler de yalnız aynı yetkili provisioning süreciyle oluşturulabilir. Normal kullanıcıların yöneticiye yükseltilmesi için uygulama ekranı/API'si yoktur. Provisioning'in tam komut, kimlik, alan ve kayıt sırası ayrı uygulama promptunda tanımlanacaktır; burada gerçek hesap açılmaz.

#### Yerel provisioning (ADMIN-API-AUTH-001)

Yalnız `demo-karine-test` emülatörleri için uygulandı; gerçek yönetici hesabı ve canlı proje ayrı onay ister. Komut ve seçenekleri [README](../README.md) "Yerel yönetici hesabı" bölümündedir. Sıra:

1. Proje ve iki emülatör adresi doğrulanır, sonra seçenekler ve standart girdiden gelen şifre denetlenir. Biri uymazsa hiçbir servise bağlanılmaz.
2. Kullanıcı adı boşsa Auth hesabı kapalı (`disabled`) oluşturulur. Var olan e-posta reddedilir; hesap güncellenmez.
3. Tek transaction `users/{uid}` (rol `APP_ADMIN`, plan `FREE`, durum `ACTIVE`) ve `usernames/{username}` belgelerini birlikte yazar. İlgili belgelerden biri varsa hiçbirini yazmaz. `public_profiles` ve `user_statistics` oluşmaz.
4. Hesap ancak bundan sonra açılır. 3. veya 4. adım kesinleşmezse komut hata verir; hesabı silmez ve yeniden kullanmaz.

#### Yönetici erişim kontrolü (ADMIN-API-AUTH-001)

`requireReadyAdmin`, mobil hesap kontrolünden ayrıdır ve her yönetim callable'ında iş verisinden önce, aynı transaction içinde çalışır. Kimlik ve iptal kontrolü (`AUTH_REQUIRED`, `SESSION_INVALID`) geçtikten sonra ilk uyan satır döner:

| Sıra | Durum | Sonuç |
|---|---|---|
| 1 | Silme kaydı var veya `DELETING` | `ACCOUNT_DELETING` |
| 2 | `users/{uid}` yok | `PROFILE_REQUIRED` |
| 3 | `SUSPENDED` | `ACCOUNT_SUSPENDED` |
| 4 | Rol `USER` | `ROLE_NOT_ALLOWED` |
| 5 | Bilinmeyen rol veya durum, bozuk profil ya da kullanıcı adı kaydı | `INTERNAL_ERROR` |
| 6 | E-posta token'da veya Auth kaydında doğrulanmamış | `EMAIL_NOT_VERIFIED` |
| 7 | Oturum zamanı geçersiz veya `minAuthTimeSec` değerinden eski | `SESSION_INVALID` |

Rol custom claim'i ve `client.platform=WEB` hiçbir satırda dikkate alınmaz.

### 2.3. Yetki kaynağı ve istemci/sunucu sınırı

- Sunucu, yalnız doğrulanmış Firebase kimliğinden UID alır. `payload` alanından gelen `role`, `uid`, `status` veya `client.platform=WEB` bir yetki kanıtı değildir.
- Korunan her callable, gerekli rolü ve mevcut hesap durumunu kanonik `users/{uid}` belgesine göre kontrol eder; kaynak sahipliği ve işlem kapsamı ayrıca değerlendirilir. Kimlik, rol veya durum okunamazsa erişim verilmez. İşlem yetkisinin değişmesine duyarlı mutasyonlarda uygun transaction ve güncel kontrol sınırı ilgili sözleşmede belirlenir.
- İlk sürümde ikinci bir yetki otoritesi olarak rol custom claim'i kullanılmaz. E-posta doğrulaması Firebase Auth tarafından verilen doğrulanmış kimlikten kontrol edilir. Sonraki sürümde claims eklenirse kanonik rol ve durum kontrolü atlanamaz.
- Web panelinin rota koruması ve Flutter ekran yönlendirmesi kullanıcı deneyimi içindir; tek başına güvenlik kontrolü değildir. Web istemcisi Firebase Admin SDK veya servis hesabı anahtarı taşımaz.
- Mobil ve web istemcilerinin doğrudan Firestore iş verisi yazımı reddedilir. Sadece PDD-04 Bölüm 13 kapsamındaki açıkça izin verilen okumalar, uygun Rules denetiminden sonra mümkündür. Admin Web üzerinden diğer kullanıcıların özel bilgisi toplu/hazır Firestore erişimiyle değil ilgili yönetim callable'ının yetkili ve sınırlı DTO'suyla sunulur. E-posta gerektiğinde Firebase Auth'tan alınır; Firestore'da parola veya yinelenmiş e-posta saklanmaz.
- Cloud Functions içindeki güvenilir Admin SDK işlemleri Firestore Security Rules tarafından istemci işlemleri gibi sınırlandırılmaz. Bu nedenle backend erişim kontrolü ve en az ayrıcalıklı IAM zorunlu ayrı katmanlardır. Bir yetkisiz çağrı veri okumamalı veya mutasyon gerçekleştirmemelidir (yetki denetiminin kendisi için gerekli kayıtlar hariç).
- Kayıt/oturum kontrolü için PDD-11'de tanımlı `createUserProfile` ve `getSessionState`, sınırlı kimliği doğrulanmış oturum istisnalarıdır. Bu istisnalar normal korumalı verilere veya admin işlemlerine erişim vermez. `app_config/mobile` için mevcut anonim salt okuma istisnası saklıdır.
- Oturum iptali, doğrulama yenilemesi, admin girişinin ek güvenlik tedbirleri ve askıya alma sonrası istemci/önbellek davranışı sonraki bölümde kesinleştirilecektir. Yalnız istemci çıkışı tüm cihazların tokenlarını iptal etmiş sayılmaz.

### 2.4. Taslak kabul testleri

| Test kimliği | Senaryo | Beklenen sonuç |
|---|---|---|
| SEC-ROLE-TC-001 | Yeni standart kayıt | Backend `USER` ve `FREE` üretir; rol seçilemez |
| SEC-ROLE-TC-002 | USER, payload'da `APP_ADMIN` veya `client.platform=WEB` göndererek yönetim çağrısı yapar | Erişim reddedilir; yönetim verisi veya mutasyon oluşmaz |
| SEC-ROLE-TC-003 | Geçerli, doğrulanmış, ACTIVE APP_ADMIN izinli yönetim callable'ı çağırır | Yalnız sözleşme kapsamındaki sonuç döner |
| SEC-ROLE-TC-004 | APP_ADMIN, USER'a özgü soru çözme çağrısı yapar | Erişim reddedilir |
| SEC-ROLE-TC-005 | APP_ADMIN oturumu doğrulanmamış e-posta, SUSPENDED/DELETING veya eksik hesap profili ile korunan işlem çağırır | Erişim reddedilir |
| SEC-ROLE-TC-006 | USER ya da APP_ADMIN doğrudan Firestore iş verisi yazmaya çalışır | Security Rules isteği reddeder |
| SEC-ROLE-TC-007 | USER ya da APP_ADMIN stüdyo yayın/geri çekme işlemini çağırır | Ayrı kaynak servis yetkisi yoksa reddedilir |
| SEC-ROLE-TC-008 | Normal kayıt veya profil payload'ıyla rol yükseltme yapılmaya çalışılır | Rol değişmez; sözleşme dışı alan reddedilir |
| SEC-ROLE-TC-009 | Önceden oturumu açık yönetici rolünü/durumunu kaybeder ve korumalı çağrı yapar | Mevcut kanonik role/duruma göre erişim reddedilir |
| SEC-ROLE-TC-010 | USER farklı UID'ye ait özel kaynak kimliği gönderir | Kaynak sahipliği denetimi erişimi reddeder |

Testler henüz çalıştırılmadı; bunlar onaylanan kararın davranış test adaylarıdır. Mevcut API testleriyle eşleştirme belge tamamlanırken yapılır.

## 3. Kimlik doğrulama ve mobil oturum — ONAYLANDI

Kaynak: MOD-AUTH FR-AUTH-001–009 / BR-AUTH-001–009, PDD-11 Bölüm 2.5 ve 3, PDD-05 Bölüm 9. Daha önce onaylanan fonksiyonel davranışlar aynen korunur. Proje sahibi bu bölümün ilave validasyon ve güvenlik ayrıntılarını 27 Aralık 2026 tarihinde onayladı; sağlayıcı uyum testleri uygulama kapısı olarak açık kalır.

### 3.1. Kayıt ve parola doğrulaması

| Alan | Kesinleştirilmesi önerilen istemci ve sunucu sözleşmesi |
|---|---|
| Ad ve soyad | Baş/son Unicode White_Space karakterleri temizlendikten sonra her biri 2–50 Unicode code point. İç boşluk, Türkçe karakter, tire ve kesme işareti mümkündür. Unicode Cc kontrol karakterleri ve U+2028/U+2029 satır ayırıcıları ham girdide yasaktır; iç boşluklar değiştirilmez. |
| Kullanıcı adı | Tam eşleşme `^[a-z0-9_]{3,20}$`; hiçbir otomatik trim, lowercase veya normalizasyon yok; sondaki satır sonu dahi reddedilir. |
| E-posta | Baş/son Unicode White_Space temizlenir. Yerel ön kontrolde tam bir `@`, iki tarafın dolu olması, kalan girdide Unicode White_Space veya Cc kontrol karakteri olmaması ve domain tarafında boş olmayan nokta ayrımlı en az iki parça istenir. Büyük/küçük harf zorla değiştirilmez. Firebase Auth adres kabulü ve e-posta doğrulaması nihai otoritedir; yerel ön kontrol teslim edilebilirlik ispatı değildir. |
| Şifre | En az 8 Unicode code point, en az bir ASCII `[A-Z]`, `[a-z]`, `[0-9]`. Özel karakter zorunlu değil. Firebase Auth Password Policy Require modunda aynı minimum bileşim etkinleştirilir; sağlayıcı ile Unicode/uzunluk sınır uyumu gerçek entegrasyon testinde doğrulanır. Farklılık tespit edilirse uygulama promptu başlamadan bu tablo düzeltilir. |
| Şifre tekrarı | Ham şifrenin birebir aynı değeri; Unicode normalizasyonu, trim veya sessiz karakter kesme yok. Yalnız form belleği. |

- Tüm altı alan geçerli olana kadar kayıt SDK çağrısı yok. Kullanıcı adı rezervasyonu ve ad/soyad validasyonu backend transaction'ında yeniden uygulanır. E-posta ve şifre yalnız Firebase Auth SDK'ya iletilir; `createUserProfile` payload yalnız firstName, lastName, username alanlarıdır.
- Girişte e-posta biçimi ve boş olmayan şifre denetlenir; mevcut hesabın parola bileşim koşulları yerel giriş engeli yapılmaz. Şifre doğrulamasında Firebase Auth otoritedir.
- Firebase Auth'ta e-posta/şifre sağlayıcısı aktif; Google ve Apple sağlayıcıları açılmaz. Şifre politikasını yalnız Flutter validasyonuna bırakmak yasaktır. Firebase'in desteklediği maksimum parola uzunluğu ve Unicode davranışı kurulum doğrulamasına dahildir; UI uzun girdiyi sessizce kesmez.
- Gerçek parola, parola tekrarı, ID token, refresh token, Auth Action Code, özel profil form girdileri log/analytics/URL veya özel uygulama depolamasında tutulmaz. Firebase SDK'nın kendi oturum mekanizması haricinde ikinci token deposu ya da özel JWT akışı yok.

### 3.2. Kayıt adımları ve kısmi başarısızlık

1. Geçerli form → Auth hesabı oluşturulur. Auth UID alınmadan profil oluşturma yapılmaz.
2. Aynı UID için `createUserProfile` atomik olarak `users`, `public_profiles`, `usernames`, `user_statistics` başlangıç dokümanlarını oluşturur. Başlangıç USER/FREE/ACTIVE ve diğer değerler PDD-04/11'den alınır. ACTIVE tek başına e-posta doğrulamasını karşılamaz.
3. Kullanıcı adı başka UID'ye ayrılmışsa `USERNAME_TAKEN`; yeni Auth hesabı açılmaz. Aynı UID ile UI-AUTH-003 profil tamamlama modunda yalnız ad, soyad, kullanıcı adı yeniden girilir. Kullanıcı adı değişen yeni mantıksal isteğin yeni operationId'si olur; ağ hatasında aynen tekrar edilen isteğin operationId'si değişmez.
4. Ağ kesilmesi/yanıt kaybında `getSessionState` ile mevcut durum çözülür. Profil zaten oluşturulmuşsa üzerine yazılmaz. Auth hesabı var ama profil yoksa kayıt tamamlanana kadar PROFILE_REQUIRED. İlişkilerin eksikliği veya tutarsızlığı güvenli hata/inceleme sebebidir; otomatik yetki verilmez.
5. Profil kabul edilince e-posta doğrulama akışı açılır; eksik profile sahip, doğrulanmış olsa bile normal erişim yok. Başarısız e-posta gönderimi hesap/profil tekrar oluşturmaz.
6. Tamamlanmamış Auth hesabı için otomatik silme, süre aşımı veya kullanıcı adı serbest bırakma işlemi bu kararla eklenmez. Saklama ve temizleme ayrı yaşam döngüsü kararında ele alınır.

### 3.3. E-posta doğrulama ve şifre sıfırlama

- Firebase'in hazır doğrulama e-postası ve şifre sıfırlama akışları kullanılır. Ayrı e-posta sunucusu/SMTP servisinden gönderim yok. Auth dil kodu `tr`; uygulama Türkçe metinleri PDD-05 ile uyumludur.
- İlk başarılı doğrulama e-postası gönderiminden itibaren aynı UID ve aynı uygulama kurulumu için 60 saniye UI cooldown. Başarılı gönderim zamanı yerelde UID kapsamında tutulur, yeniden açılışta korunur. 59 saniyede reddet; 60 saniyede ve sonrasında diğer koşullar uygunsa yeniden gönder. Başarısız gönderimde yeni başarılı zaman kaydı yok; işlem beklerken çift çağrı yok. Global cihazlar arası 60 saniye garantisi verilmez; sağlayıcı servis kota ve rate-limit kuralları ayrıca uygulanır.
- `Doğruladım, kontrol et`: Firebase kullanıcı bilgisini `reload` et; güncel ID token'ı zorla yenile; `getSessionState` ile erişimi çöz. Yalnız eski yerel emailVerified değerine veya doğrulama bağlantısının açıldığına dayanarak READY verilmez.
- E-posta doğrulanmış bilgisi Firebase Auth güncel hesap durumuyla ve geçerli token `email_verified` bilgisiyle tutarlı olmalıdır. Korunan callable'da Auth kaydının doğrulanması (gerekirse revocation kontrolünün yaptığı sorguya ek sorgu) güvenilir backend'de yapılır. E-posta veya hesap durumu değişene kadar eski istemci varsayımı yetki kanıtı değildir.
- Şifre sıfırlama geçerli biçimli adres ile Firebase Auth `sendPasswordResetEmail`; kullanıcıya e-posta kayıtlı/kayıtsız ayrımı gösterilmez. PDD-05'teki güvenli mesaj kullanılır. Başarılı sağlayıcı yanıtı e-postanın teslim edildiğini kanıtlamaz; geçici bağlantı/rate-limit hata mesajları korunur.
- Email enumeration protection kurulumda açık olduğu doğrulanır. SDK/sağlayıcı davranışının kayıt, giriş ve reset uçlarında aynı olmadığı göz önünde tutulur: özellikle kayıt API'sinin mevcut adres hakkında sağlayıcı hatası üretmesi olasılığı nedeniyle tüm uçlarda tam anonimlik iddiası yoktur. Kayıt, giriş ve reset UI'sı PDD-05 genel hata metinlerini kullanır; ayrı hesap sorgulama endpoint'i eklenmez.

### 3.4. Oturum erişim kararı (mobil)

Uygulama açılışında ve girişten sonra Firebase Auth SDK durumu çözülür. Geçerli kimlik varsa PDD-11 `getSessionState` çağrılır. Aşağıdaki sıralama değerlendirme önceliğidir; ilk eşleşen sonuç uygulanır. `APP_ADMIN` profili mobilde READY değildir. `READY`, ayrıca güncel uygulama config/maintenance/version kontrolünü geçmeden modül erişimi açmaz.

| Öncelik | Durum / koşul | Sonuç / UI |
|---|---|---|
| 1 | Auth henüz yükleniyor | UI-AUTH-001 açılış; korumalı route/veri gösterilmez. |
| 2 | Auth yok veya kalıcı olarak geçersiz; iptal edilmiş/devre dışı/yok hesap | SESSION_INVALID veya kimlik yok; yerel oturum güvenli kapanır ve `/login`. |
| 3 | Geçerli Auth; account_deletions job varsa (profil mevcut olsun olmasın) | ACCOUNT_DELETING; korumalı modül/profil oluşturma yok. |
| 4 | Silme job yok, admin provisioning rezervasyonu yok, özel profil yok | PROFILE_REQUIRED → `/register` profil tamamlama modu. |
| 5 | `status=DELETING` | ACCOUNT_DELETING; korumalı modül yok, güvenli çıkış/durum. |
| 6 | `status=SUSPENDED` | ACCOUNT_SUSPENDED; korumalı modül yok, güvenli çıkış/durum. |
| 7 | Admin provisioning rezervasyonu var veya profil rolü USER değil | ROLE_NOT_ALLOWED; mobil modül yok, güvenli çıkış. |
| 8 | Profil/ilişkiler tutarsız veya bilinmeyen enum | Güvenli hata; READY yok, inceleme. |
| 9 | E-posta doğrulanmamış veya token doğrulama bilgisi güncel değil | EMAIL_VERIFICATION_REQUIRED → `/verify-email`. |
| 10 | ACTIVE hesap auth_time eski veya minAuthTimeSec geçersiz | SESSION_INVALID; güvenli giriş, READY yok. |
| 11 | Geçerli, doğrulanmış, tutarlı ACTIVE USER ve güncel auth_time eşiği | READY → sistem erişim denetimlerinden sonra `/home` veya güvenli izinli hedef. |

- Ağ kesilmesi, geçici Auth/provider hatası veya backend'e ulaşılamaması geçersiz kimlikle eş anlamlı değildir: hesap silinmez, READY uydurulmaz. PDD-05 güvenli hata/tekrar ekranı; PDD-11 kapsamındaki önceden izinli çevrimdışı bireysel oturum istisnası korunur, yeni oturum veya korumalı çevrimiçi işlem açılmaz. Offline cache ve askı sonrası erişim Bölüm 4 ve 8 kapsamındadır.
- Geçerli mobil oturum uygulama kapatılıp açıldığında Firebase SDK ile korunur. Kullanıcıdan her açılışta yeniden şifre istenmez. Ekrana dönüş ve bildirim/deep-link hedefi aynı erişim guard'ından geçer; geri tuşu veya doğrudan rota eski korumalı içeriği açamaz.
- Korumalı callable'ların ortak Auth guard'ı, callable protokolünün doğrulamasına ek olarak iptal kontrolüyle Firebase ID token'ı doğrular (Node Admin SDK `verifyIdToken(token, true)` veya aynı güvenlik garantisini kanıtlayan resmi yöntem); token, callable isteğinin Authorization bağlamından alınır, payload'dan değil. Auth UID, güncel hesap, doğrulama, rol/durum ve kaynak sahipliği işlemin yetki koşullarına göre kontrol edilir. Token yoksa AUTH_REQUIRED, geçersiz/iptal edilmiş/devre dışı/yok hesap SESSION_INVALID, geçici doğrulama altyapı hatası ise uygun güvenli geçici hata; hiçbirinde iş verisi erişimi yok.
- Firebase Auth token geçerliliği, Firestore Rules ile doğrudan okumalar ve Admin SDK callable için ayrı denetim katmanlarıdır. İptalin direkt Rules okumalarına yayılması, `auth_time` karşılaştırması/iptal metadata ve durum write sıralaması Bölüm 4+ içinde belirlenecektir. Şimdilik anlık tüm cihaz/cache iptali garanti edilmez.

### 3.5. Çıkış ve hassas işlemde yeniden doğrulama

- Kullanıcının normal çıkışı yalnız o cihazda Firebase Auth `signOut`, korumalı state/listener ve UID kapsamlı yerel özel verilerin temizlenmesi, rota stack'in `/login` ile değiştirilmesidir. FCM cihaz ilişkisi temizliği PDD-11 ilgili sözleşmesine tabidir; ağ yoksa yerel çıkış engellenmez. Diğer cihazların normal oturumları zorunlu olarak kapanmaz.
- Hesap silme öncesinde açık onay + Firebase Auth `reauthenticateWithCredential` ile mevcut e-posta/şifre hesabının yeniden doğrulanması ve token yenileme zorunludur. Önerilen recent-auth sınırı PDD-11 3.7 ile aynı: sunucu güvenilir zamanına göre doğrulanmış token `auth_time` yaşı 0–300 saniye dahil. Geçersiz, gelecekteki veya 300 saniyeyi geçen zaman ya da başarısız reauth ile mutasyon yok. Yeni ID token üretimi tek başına yakın zamanda kimlik doğrulandığı anlamına gelmez; istemci boolean onayı tek başına yeterli değildir.
- Hesap silmenin veri kapsamı, anonimleştirme, auth/FCM/Storage temizliği, tekrar ve tamamlanma işlemleri Bölüm 5 ile belirlenir; bu bölüm yalnız silme isteğinin kimlik güvenliği ön koşuludur.

### 3.6. Kabul testleri (taslak)

| Kimlik | Senaryo | Beklenen |
|---|---|---|
| SEC-AUTH-TC-001 | 7 karakter veya ASCII uppercase/lowercase/rakam sınıfı eksik şifre | Yerel kayıt engellenir; doğrudan zayıf Auth kaydının sağlayıcı politikası da reddetmesi doğrulanır. |
| SEC-AUTH-TC-002 | En az 8 karakter ve gerekli sınıflar içeren, özel karakter içermeyen parola, eşleşen tekrar | Biçim geçerli; kayıt diğer koşullara bağlı. |
| SEC-AUTH-TC-003 | `  Ali  `, `Balcı`; ad 1/51 code point; ad içinde satır sonu | İlk örnek trim sonrası geçerli; sınır dışı ve satır sonlu değerler geçersiz. |
| SEC-AUTH-TC-004 | `ali_07`, `Ali_07`, `ali_07 `, `ali_07\n` | Yalnız ilk kullanıcı adı biçimce geçerli; backend benzersizlik ayrıca test edilir. |
| SEC-AUTH-TC-005 | ` ali@example.com `, `ali@@example.com`, `ali@`, `a b@example.com` | İlki trim sonrası geçerli yerel biçim; diğerleri yerel reddedilir. |
| SEC-AUTH-TC-006 | Çakışan username veya profil oluşturulurken bağlantı kopar | Aynı UID ile kurtarma; kısmi görünür profil veya ikinci Auth hesabı yok. |
| SEC-AUTH-TC-007 | Profil yok fakat Auth e-posta doğrulanmış | PROFILE_REQUIRED; normal erişim yok. |
| SEC-AUTH-TC-008 | E-posta doğrulandığında eski token ile / sonra reload ve token yenileme | İlk durumda erişim yok; yeni doğrulanmış token ve diğer koşullar geçerliyse READY. |
| SEC-AUTH-TC-009 | 59 ve 60 saniye sınırı, başarılı gönderimden sonra uygulama yeniden açılır | 59 engel, 60 ve sonrası izinli (aynı UID/kurulum, diğer sağlayıcı koşulları uygun). |
| SEC-AUTH-TC-010 | Geçerli ve kayıt dışı adres için reset talebi; geçerli adres için ağ hatası | İlk iki durumda aynı genel kullanıcı mesajı; geçici ağ hatasında güvenli tekrar. |
| SEC-AUTH-TC-011 | Geçerli/iptal edilmiş/devre dışı Auth hesabı ile korumalı çağrı | İlkinde rol/durum denetimine geçilir; diğerlerinde SESSION_INVALID, iş verisi yok. |
| SEC-AUTH-TC-012 | Geçerli doğrulanmış ACTIVE USER uygulamayı yeniden açar; ardından çıkış yapar | READY ve sistem kontrolü sonrası erişim; çıkıştan sonra geri tuşu/deep-link ile korumalı ekran açılamaz. |
| SEC-AUTH-TC-013 | Reauth auth_time yaşı 299, 300, 301 saniye veya gelecek zaman | İlk ikisi yalnız diğer koşullar uygunsa izinli; diğerleri reddedilir. |
| SEC-AUTH-TC-014 | Auth/config isteği ağda başarısız | Yeni korumalı işleme erişim yok; kalıcı hesap yok sayılmaz; izinli offline pratik kapsamı korunur. |
| SEC-AUTH-TC-015 | Doğrulama e-postası başarısız; tekrar ve kayıt kurtarma | İlk gönderimin başarılı olduğu varsayılmaz; yeni başarılı cooldown kaydı veya yeni Auth hesabı oluşmaz. |

Bu testler uygulanmış değildir. Firebase Auth gerçek proje ayarları, emülatör desteği, parola politikası ve enumeration davranışı PDD-08 ve Firebase entegrasyon promptunda doğrulanmalıdır; emülatörün desteklemediği sağlayıcı kontrolleri için ayrılmış test ortamı gerekir.

## 4. Hesap askıya alma ve geri açma — ONAYLANDI

Kaynak: PDD-04 Bölüm 3, 10.6, 13, 17; PDD-11 Bölüm 12.2–12.3, 11.6, 6.8, 8–9; FR-SYSTEM-007 / BR-SYSTEM-002 ve BR-SYSTEM-008. Hesap askıya alınması bir silme veya rol değişikliği değildir. Bu bölüm proje sahibi tarafından 27 Aralık 2026 tarihinde onaylandı. Diğer dokümanlar ve şema envanteri, PDD-06 uyumlaştırma adımında güncellenecektir.

### 4.1. Admin kararı ve kapsam

- Yalnız doğrulanmış, geçerli, ACTIVE `APP_ADMIN`, `adminSetUserStatus` callable ile bir `USER` hesabını `ACTIVE → SUSPENDED` veya `SUSPENDED → ACTIVE` yapabilir. Kendi hesabını, başka admini veya DELETING hesabı bu işlemle değiştiremez. Normal kullanıcı, premium üyelik veya İçerik Stüdyosu kimliği bu yetkiye sahip değildir.
- Her iki geçişte zorunlu gerekçe (trim sonrası 1–500 Unicode code point, düz metin) ve açık yönetici onayı. Admin Web durumu ve gerekçeyi gösterir; gerekçeyi HTML veya yürütülebilir talimat olarak yorumlamaz. İlk sürüm süreli/otomatik açılma, toplu ban veya rol/plan değişikliği yoktur; yalnız yetkili yönetici geri açabilir. Gerekçe mobil kullanıcıya veya push'a otomatik ifşa edilmez; mobilde güvenli genel askıya alma durumu gösterilir.
- PDD-11 payload: `{userId, expectedStatus, nextStatus, reason}` ve standart operationId. Mevcut durum expectedStatus değilse OPERATION_CONFLICT. Aynı operationId/aynı payload güvenli tekrar; farklı payload aynı operationId ile reddedilir.
- Başarılı durum geçişi ve `admin_audit_logs` (SUSPEND_USER/RESTORE_USER; actorUserId, hedef UID, operationId, performedAt, previousStatus, nextStatus, reason) aynı transaction'da güvenilir kayıt altına alınır. Hatalı/yetkisiz istekte başarılı işlem logu üretilmez. Admin logları çevrimdışı istemci tarafından değiştirilemez.

### 4.2. Erişimi kapatma ve yeniden kimlik doğrulama

Önerilen yöntem: Firestore kanonik hesap durumu, iş erişiminin anında kesilmesi için birincil kontrol; Firebase Auth hesabını sırf Karine askıya alma işlemi için devre dışı bırakmayız veya silmeyiz. Böylece geçerli Auth kimliği yalnız sınırlı `getSessionState` üzerinden ACCOUNT_SUSPENDED durumunu görebilir, çıkabilir; normal giriş yetkili çalışma erişimi anlamına gelmez. Devre dışı bırakılmış/iptal edilmiş Firebase Auth hesabı için Bölüm 3.4'teki SESSION_INVALID kuralı değişmez.

- `users.status=SUSPENDED` transaction'ı commit edildikten sonra hiçbir yeni korumalı online okuma, mutation, mevcut practice/duel continuation, AI, rapor veya token bağlama yetkisi verilmez. Callable ve izinli Firestore/Storage Rules güncel rol/durumu denetler. İş verisi mutasyonunda ilgili kullanıcının güncel `status` (ve gerekirse katılımcıların durumu) asıl Firestore transaction'ında yeniden okunur; önceki guard sonucu yarış için yeterli değildir. Eşzamanlı sonuç için güvenilir commit sırası otoritedir. Önceden gönderilmiş cevap/push veya indirilmiş cache geri alınmış sayılmaz.
- Eski oturumlara geri açılma sonrası tekrar yetki vermemek için önerilen server-managed alan `users.minAuthTimeSec`: Firestore integer, başlangıç `0`, Firebase token `auth_time` için kapsayıcı alt sınır. Her askıya alma ve geri açmada güvenilir server zamanının Unix saniye cinsinden aşağı yuvarlanmış değeri + 1 ile mevcut değerin maksimumuna yükseltilir; geriye gitmez. Aktif korumalı callable, doğrudan Rules ve Storage yetkileri yalnız tam sayı `auth_time >= minAuthTimeSec` ise devam eder. Eksik/yanlış alan fail-closed. Tokenın yeni `iat` değeri tek başına yeterli değildir. Kesin eşik ve clock/granularity entegrasyon testinde doğrulanır; aynı saniyedeki giriş reddedilirse sonraki saniyede güvenli yeniden giriş istenir.
- SUSPENDED durumunda sınırlı `getSessionState` askıya alma durumunu bildirir; authenticated fakat eski auth_time taşıyan ACTIVE hesapta SESSION_INVALID (yeniden giriş gerekli). Geçersiz/iptal edilmiş sağlayıcı oturumunu kontrol etme önceliği korunur. Geri açmadan *önce* yapılmış tekrar giriş ve yalnız token yenileme, geri açmadan sonraki eşiği karşılamaz. Kullanıcı yeniden şifre ile giriş yapar; yeni token ve diğer koşullar uygun olduğunda erişim açılır.
- Bu, Karine'nin tüm korumalı erişimini kapatan sunucu politikasıdır; Firebase Auth'un refresh token'larını sırf askıya alma için eşzamansız iptal etme veya Auth hesabını disable/enable etme işçisi önerilmemektedir. Böylece gecikmiş eski askı işinin geri açılmış hesabı Auth tarafında tekrar kapatması önlenir. Olağan Firebase token iptalleri (ör. parola sıfırlama, güvenlik operatörü) callable doğrulamasında yine kontrol edilir; direkt Rules için eş zamanlı harici Auth iptal bilgisinin yayılması ayrıca açık teknik konudur.
- Askıya alınan hesabın mevcut token bağları güvenilir işçi tarafından eşleşme kontrolüyle kapatılır, yeni FCM gönderimi ACTIVE şartını geçemez. Geri açıldıktan sonra yeni oturum geçerli cihaz bağını yeniden kurar. Askı öncesi gönderilmiş OS bildirimleri geri çağrılamaz. Offline cihaz yeni sunucu durumunu öğrenene kadar önceden izinli cache'deki içeriği görebilir; bağlantı dönüşünde önce oturum/hesap kontrolü, reddetse cevap sync yok ve özel cache/oturum kapatılır. Kesin offline TTL sonraki bölümde belirlenir.

### 4.3. Çalışma, lig ve geçmiş davranışı

Önerilen ürün kararı:

| Kaynak | Askıya alma | Geri açma |
|---|---|---|
| Tamamlanmış bireysel test, kilitli doğru/yanlış/boş cevaplar, mevcut istatistik/rozet/seri | Kayıtlar silinmez; önceki güvenilir kazanım geçerli | Geçmiş aynen görülebilir; geçmişe dönük ek kazanım veya sıfırlama yok |
| Aktif bireysel test | Sistem CANCELLED, önerilen `cancellationReason=ACCOUNT_SUSPENDED`; mevcut kilitli güvenilir cevap ve sayaçlar korunur; eksikler BLANK, ABANDONED veya COMPLETED yapılmaz; yeni sayaç üretmez; aktif işaretçi temizlenir | İptal edilmiş eski testi devam ettirme yok; yeni uygun test açabilir |
| Bekleyen gelen/giden düello daveti, WAITING lig kuyruğu | Güvenilir iptal; rakip yeni eşleşme arayabilir; bekleme süresi uzatılmaz | Eski davet ve kuyruğu canlandırmaz |
| Sonuçlanmamış kabul edilmiş/ranked veya friendly düello | CANCELLED/ACCOUNT_SUSPENDED; iki taraf için yeni LP, win/loss/draw, istatistik, rozet veya seri olayı yok. Rakibe güvenli iptal durumu; yönetici gerekçesi paylaşılmaz | Eski düello yeniden açılmaz |
| Kesinleşmiş düello, lig puanı ve haftalık geçmiş | Gerçekleşmiş sonuçlar geri alınmaz. Askı olayı tek başına lig sırasını/puanı yeniden hesaplatmaz; yeni eşleştirme/oynama hakkı yok | Daha önceki kazanımlar korunur; geçerli güncel sezon/lig kuralları yeniden uygulanır |
| Devam eden AI üretimi | Yeni erişim/rezervasyon yok; in-flight sağlayıcı işi zorunlu olarak geri alınabilir varsayılmaz, mevcut kota/rezervasyon telafisi PDD-11 Bölüm 10'a göre sonuçlanır | Eski isteği ikinci kez üretmez; erişim sözleşmesi ve güncel bağlam kontrol edilir |

- Bu öneri PDD-04 `practice_sessions.cancellationReason` için `ACCOUNT_SUSPENDED` yeni enum değerini gerektirir; `duels.cancellationReason` ve UI DTO sabit mesaj eşlemesi de aynı ürün kararına göre güncellenir. Tamamlanmış oturuma sırf hesap askıya alındı diye CANCELLED yazılmaz. Önceki geçerli pratik cevaplarına ait istatistik artışları geri alınmaz, sistem iptali yeni tamamlanma/terk sayacı oluşturmaz.
- Bireysel cevap kabulü, queue/davet kabulü, düello resolve/timeout ve askıya alma yarışında ilgili UID durumları ve kaynak durumları transaction'da birlikte kontrol edilir. Askıya alma önce gerçekleşmişse o zamana kadar terminal olmayan düellodan yeni rekabet kazanımı çıkmaz. Önce kesinleşmiş güvenilir sonuçlar sonradan askıya alma nedeniyle değiştirilmez. Başlamış askı telafisi restore öncesi biter; eski worker yeni oturumu kapatamaz.

### 4.4. Dayanıklı durum geçişi ve telafi

Önerilen minimal ek alan `users.accountStatusOperationId`: null başlangıç, admin durum geçişi için `api_operations` deterministik belge anahtarı (raw UUID değil). Her yeni geçişte güvenilir değer atanır. `minAuthTimeSec` ve `accountStatusOperationId` eklenmesi onaylandığında PDD-04 ve PDD-11 profil başlangıç sözleşmesine yansıtılır; başka koleksiyon eklenmez.

- Askı kabul transaction'ı status, minAuthTimeSec, accountStatusOperationId, PENDING işlem kaydı ve audit ile atomiktir. PDD-11 `api_operations` dış/çok adımlı iş mantığı: status kapalı kalır; idempotent işçi hedefin hâlâ SUSPENDED olması ve aynı accountStatusOperationId'yi taşıması koşuluyla mevcut oturum, davet/kuyruk, token temizliğini yapar. Her adım güncel hedef kaynak kimliğiyle kontrol edilir; tekrar etmesi çift sayaç/iptal/denetim üretmez.
- İşlem tam temizlenene kadar restore reddedilir (önerilen INVALID_STATE; panel "Askıya alma işlemi tamamlanıyor"); worker hata alırsa askı etkisi geri alınmaz, kontrollü yeniden deneme/operatör incelemesiyle devam eder. Pending durum ve hata güvenli admin durum bilgisiyle gösterilir. Tamamlanınca işlem SUCCEEDED. Kabul edilen online erişim kapanışı ile temizliğin tamamlanması UI'da ayrılır; eski API başarı sözleşmesinin ek pending/terminal durum alanı onay sonrası uyumlaştırılır.
- Restore işlemi yalnız mevcut başarılı askı kapanışı, eşleşen beklenen durum ve ACTIVE yetkili admin ile; yeni minAuthTimeSec, ACTIVE durum, yeni operation ref/audit/işlem sonucu aynı transaction. Daha önce kabul edilmiş eski askı işi farklı accountStatusOperationId veya durum nedeniyle no-op olur. Kullanıcı geçmişi/aktif oturum işaretçileri keyfi canlandırılmaz. Güvenilir aktarım, retry, backoff ve gözlemleme ayrıntıları uygulama promptundan önce kesinleştirilir.

#### Uygulanan yaşam döngüsü (ADMIN-API-001)

1. `adminSetUserStatus` askıyı tek transaction'da kabul eder: `SUSPENDED`, yeni `minAuthTimeSec`, `accountStatusOperationId`, PENDING işlem ve audit. Erişim bu commit ile kapanır; çalışan beklenmez.
2. Yönetim çalışanı her adımda hesabın hâlâ `SUSPENDED` ve aynı işlem anahtarında olduğunu transaction içinde denetler. Açık bireysel testi, bekleyen ve aktif düelloları, bekleyen lig aramasını iptal eder; o kullanıcının cihaz bağlarını kapatır. Rakibin işaretçisi de aynı transaction'da temizlenir. Sayaç, LP, unvan, rozet ve kesinleşmiş sonuç değişmez; yeni kazanım veya sonuç bildirimi üretilmez, rakip iptali düello ekranında görür.
3. İşlem yalnız açık hiçbir kaynak kalmadığını gösteren son transaction'da SUCCEEDED olur. Hata PENDING bırakır ve sonraki tur devam eder. İşaretçi ile kaynak uyuşmuyorsa onarılmaz, PENDING kalır ve hata sayısında görünür.
4. Geri açma yalnız SUCCEEDED sonrasında olur; öncesinde `INVALID_STATE`. Geri açma eşiği yeniden yükseltir: yenilenmiş eski oturum `SESSION_INVALID` alır, yeni şifreli giriş açılır. İptal edilen hiçbir çalışma canlanmaz.

Yerelde çalışan `worker:admin:local` komutudur. `karine-dev` için zamanlanmış karşılığı `runAdminMaintenance` dağıtıldı ama duraklatılmıştır (PDD-CLOUD-002); duraklatıldığı sürece çevrimiçi askılar PENDING kalır ve geri açılamaz.

### 4.5. Taslak kabul testleri

| Kimlik | Senaryo | Beklenen |
|---|---|---|
| SEC-LIFE-TC-001 | USER, stüdyo kimliği veya APP_ADMIN başka APP_ADMIN'i askıya almayı dener | Reddedilir; durum veya audit başarı kaydı yok. |
| SEC-LIFE-TC-002 | ACTIVE admin, ACTIVE USER üzerinde geçerli gerekçe ile askı | SUSPENDED ve tek audit/işlem; yeni korumalı erişim hemen kapanır. |
| SEC-LIFE-TC-003 | Gerekçe boş veya 501 karakter; yanlış expectedStatus | Geçersiz/çakışma; durum değişmez. |
| SEC-LIFE-TC-004 | Askı öncesi alınan geçerli token ile canlı callable/Rules okuması veya cevap sync | Durum kontrolü reddeder; yeni iş verisi/puan yok. |
| SEC-LIFE-TC-005 | SUSPENDED hesabın geçerli Auth ile getSessionState çağrısı | ACCOUNT_SUSPENDED; özel modül/denetim gerekçesi/veri yok. |
| SEC-LIFE-TC-006 | Aktif bireysel test askıda | CANCELLED/ACCOUNT_SUSPENDED; önceki güvenilir cevaplar korunur, terk veya tamamlanma sayacı artmaz. |
| SEC-LIFE-TC-007 | Terminal olmayan düello ile askıya alma yarışı | Askı transaction'ı önce ise CANCELLED, yeni LP/istatistik yok; önceden RESOLVED ise sonuç korunur. |
| SEC-LIFE-TC-008 | Eski Auth token/refresh token ile restore sonrası erişim | auth_time eşiği geçilmediyse reddedilir; yeni şifreli giriş ve diğer koşullar ile erişim. |
| SEC-LIFE-TC-009 | Worker tamamlanmadan restore | Reddedilir; korumalı erişim kapalı. |
| SEC-LIFE-TC-010 | Önceki askı worker'ı restore ve yeni oturum sonrası yeniden çalışır | No-op; yeni kullanıcı durumu, çalışma, token etkilenmez. |
| SEC-LIFE-TC-011 | Askı sırasında cihaz offline, sonra bağlantı gelir | Yeni korumalı işlemler yok; oturum kontrolü reddedince sync yok ve özel cache güvenli kapanır. |
| SEC-LIFE-TC-012 | Aynı operationId ile askı tekrar edilir, daha önceki audit vardır | Tek audit ve mantıksal işlem, yeniden puan/iptal yok. |
| SEC-LIFE-TC-013 | Restore sonrası eski terminal düello/test davetini yeniden açma | Reddedilir; eski terminal durum değişmez. |
| SEC-LIFE-TC-014 | minAuthTimeSec eşiğinden 1 saniye önce/eşit/sonra auth_time; eksik alan | Önce/eksik ret; eşit/sonra diğer şartlarla izin. |

Yerel kanıtı bulunan testler [PDD-09](09-requirements-traceability.md)'da listelenir; TC-011 (çevrimdışı cihaz) çalıştırılmadı. Onay sonrası şema, API, ilgili modül/UI dokümanları ve traceability ile tutarlılık aynı branch içinde sağlanacaktır.

## 5. Hesap silme ve kişisel verilerin kaldırılması — ONAYLANDI

Kaynak: FR-AUTH-008, PDD-04 Bölüm 17.2, PDD-11 Bölüm 3.7, 8.7, 9.4, 10 ve 11, PDD-05 UI-PROFILE-005. Mevcut onaylı kararlar: kullanıcı onayı ve yakın zamanda yeniden doğrulama; kalıcı silme; DELETING ile erişim kapanışı; rakibin kesinleşmiş sonuçlarının korunması; kullanıcı adı ancak silme tamamlanınca tekrar kullanılabilir. Proje sahibi bu bölümün hesap silme politikasını ve ilave kararlarını 27 Aralık 2026 tarihinde onayladı. Teknik alan ve DTO uyumlaştırması bu branch tamamlanırken yapılır. Hukuki mevzuat uyumu ya da canlı servis ayarlarının yapıldığı iddia edilmez.

### 5.1. Silme isteği ve erişim kapsamı

- Hesap ayarlarında “Hesabımı sil” → açık kalıcı işlem onayı → mevcut şifreyle Firebase reauth → ID token yenileme → `requestAccountDeletion({confirmed:true})` ve UUID v4 operationId. Güvenilir auth_time 0–300 sn dahil (onaylı Bölüm 3.5). Başka UID/rol istemci payload'ına eklenemez; yalnız kendi hesabı. Ağ yoksa silme kabul edilemez. İptal veya yanlış şifre, mutasyon oluşturmaz. Admin Web başka kullanıcının hesabını silemez.
- **İlave kapsam önerisi:** askıya alınmış veya e-postası henüz doğrulanmamış USER da, kendi geçerli ve yakın zamanda tekrar doğrulanmış Auth kimliğiyle hesabını kalıcı silmeyi isteyebilsin. Bu bir modül erişim izni değil, yalnız silme yetkisidir. PDD-11 3.7'deki ACTIVE USER şartını bu dar istisna için değiştirir. Askıya alınmış/verify ekranından güvenli silme ve çıkış aksiyonuna izin verilir; genel profil/veriye izin yoktur. Açık askı telafisi varsa silmenin güvenli temizleme akışı onu devralır; admin restore DELETING durumda reddedilir.
- Tamamlanmamış kayıtta mevcut Auth hesabı ancak ilgili profil yoksa PROFILE_REQUIRED durumundadır. Öneri ilk sürümde bu hesap için otomatik süreli silme yapmamak, aynı UID ile kurtarmayı korumak; kullanıcının profil tamamlama ekranından “Kaydı iptal et ve hesabı sil” akışı da yakın reauth ile açıkça kendi Auth hesabını silebilsin. Normal profil bulunmayan admin provisioning hesabı yanlışlıkla kayıt tamamlamak/silinmek üzere ele alınmaz: yetkili admin provisioning, seçilen UID'ye ait rol rezervasyonu korumalı sunucu işleminde Auth hesabı kullanılabilir olmadan güvence altına alır ve silme kilidini kontrol eder. Tam teknik admin provisioning adımları ilgili promptta tanımlanır.
- **İlave teknik öneri:** eksik profil veya silinmekte olan profil için devamlı ve tekil iş kilidi `account_deletions/{uid}` (backend-only) oluşturulur. Bu gerçek işlev için gerekli yeni koleksiyon önerisidir; mevcut 35 mantıksal türü, onaylanırsa 36'ya (31 kök + 5 alt koleksiyon türü) çıkarır. Sahip kullanıcıya veya admin web'e ham iş belgesi açılmaz. Var olan `users.status=DELETING` ayrıca kullanılır; eksik profil için sahte users dokümanı yaratılmaz. Böylece Auth tek başına var olduğunda bile kayıt tamamlama ile silme yarışı önlenir. Başka yeni fiziksel koleksiyon önerilmez.

### 5.2. Güvenilir silme işinin durumu

Önerilen `account_deletions/{uid}` alanları (gizli server-only; UID belge kimliğidir):

| Alan | Tip | Semantik |
|---|---|---|
| operationId | string (UUID v4) | İlk güvenilir kabul işlemi; değişmez |
| phase | string enum | ACCEPTED, SHARED_CLEANUP, PRIVATE_CLEANUP, AUTH_CLEANUP, FINAL_CHECK |
| requestedAt / updatedAt | timestamp | Güvenilir kabul ve son ilerleme |
| leaseId | string veya null | Geçerli worker kimliği; yeni deterministik iş değil |
| leaseExpiresAt | timestamp veya null | Güvenilir lease sınırı; süresi dolan worker'ın sonucu kullanılmaz |
| attemptCount | integer | Non-negative; güvenli retry takibi |
| lastErrorCode | string veya null | Hassas veri içermeyen sabit hata kodu |

- İlk kabul transaction'ı Auth UID, güncel hesap ve reauth koşullarını doğrular, profil varsa yalnız USER rolünü kabul eder, job lock ile `users.status=DELETING`, deletionRequestedAt, deletionOperationId ve minAuthTimeSec değerini atomik set eder. ADMIN provisioning rezervasyonu, başka rol veya yanlış UID reddedilir. Profil eksikliği senaryosunda Auth e-posta/şifre kimliği ve güvenilir provisioning/silme kilidi kontrol edilir; profil oluşturma aynı lock belgesini transaction'da okumalı, job varsa yeni USER kaydı oluşturamaz. Korumalı tüm modül ve izinli doğrudan Rules için eksik/DELETING profil yetki vermez.
- `getSessionState` mevcut geçerli Auth için job varsa ACCOUNT_DELETING bildirir; PROFILE_REQUIRED ile silme yarışı oluşturmaz. Aynı UID'ye ait tekrar istek mevcut ilk deletionOperationId'yi esas alır (ikinci iş yok, diğer operationId ile yeniden silme yok); geçersiz veya iptal edilmiş Auth oturumu yine reddedilir. Önceki `api_operations` genel tekilleştirme sözleşmesi korunur, ancak hesabın silinmesi sonunda job'a ait geçici belge de kaldırılır.
- İlk başarılı callable yanıtı `{status:"DELETING", acceptedAt:...}`; yalnız talep alındı anlamındadır. Kullanıcı korumalı uygulamaya devam edemez; UI-PROFILE-005 uyarısı ve yerel temizleme/çıkış işlemi uygulanır. Auth hesabı silinmişse veya hata sonrasında geçerli oturum kanıtlanamıyorsa UI başarılı kapanış uydurmaz. İlk sürümde ek e-posta gönderme sistemi veya dışarıya açık silme sorgu endpoint'i yok. Silme isteğini geri alma/hesabı canlandırma yok.
- Yetkili arka plan işçisi, PDD-04 QRY-28 ve ek job izleme sorguları ile phase/lease kontrollü, küçük sayfalı batch'lerde ilerler. Dış Storage/Auth işlemleri Firestore transaction'ına dahil değildir. Her adım güncel job ve tek kaynak sahibi/lease kontrolüyle tekrar çalışabilir. Geçici hata halinde aynı job, phase ve güvenli hata koduyla yeniden denenir; erişim açılmaz. Job ve username rezervasyonu ayrıntılı final kontrol bitene kadar silinmez. PDD-07 4.2 onaylı worker fencing, 120 sn lease, 90 sn çalışma bütçesi, ≤100 yazım/silme batch ve 1/2/4/8/15/30 dk hata retry; kesin tetikleme/index testleri uygulama promptunda.

### 5.3. Silme sırası (önerilen)

1. **ACCEPTED:** güvenilir job kilidi ve DELETING; yeni işlem, push bağlama, normal okuma/yazma, profil tamamlama, düello/queue eşleşmesi ve admin restore engellenir. İn-flight mutasyonlar transaction'da status/job yeniden kontrolü yapar. UI talebi kabul edildiği anda korumalı durum kapanır. Başka kullanıcıya sunulan açık profil ve avatar da DELETING hedef için yeni erişime kapatılır; Rules ve backend DTO target durumunu kontrol eder. Önerilen admin DTO değişikliği: DELETING hesap admin listesinde yalnız gerekli UID/durum ve süreç özetiyle görünür; ad, soyad, e-posta, username ve avatar dönmez, admin ham saklanan verilere erişemez.
2. **SHARED_CLEANUP:** sonuçlanmamış karşılaşmalar/davet/queue iptal edilir (`ACCOUNT_DELETED`, yeni LP/sonuç/rozet yok); önceden kesinleşmiş diğer katılımcının sonucu ve kendi cevapları güvenli terminal özetine korunur. Lig üyeliği ve paylaşılan bildirim/denetim bağlantıları Bölüm 5.4/5.5 ile uyumlu temizlenir. Deleting hesapla ilişkili sonuç üretim işçisi yeni kişisel veri yaratamaz. Birden fazla katılımcının aynı anda silme işleminin ilk güvenilir transaction sırası otoritedir.
3. **PRIVATE_CLEANUP:** kişisel veriler, alt koleksiyonlar, avatarlar, cihaz bağları, kişisel işlem kayıtları ve AI kota/istekleri envanter uyarınca silinir. Mevcut users belgesi DELETING olarak yalnız tamamlamak için gerekli kimlik ve durum alanlarıyla geçici kalır; dışarıya veri okunmaz. Kullanıcı adı rezervasyonu ve job durur. AI/FCM/Storage önceki in-flight işlerinin silme sonrası belge oluşturamaması ve eşleşme koruması doğrulanır. Firestore üst dokümanı silme, alt koleksiyonların fiziksel temizliği yerine geçmez.
4. **AUTH_CLEANUP:** kişisel veri ve ortak bağlantıların temizliği doğrulandıktan sonra server Admin SDK ilgili Auth hesabını güvenle iptal/siler; silinmiş Auth hesabı nedeniyle yeniden denemede USER_NOT_FOUND, sahiplik ve iş kimliği kontrolleri doğruysa idempotent başarı olarak alınır. Harici silme hatasında job ve rezervasyon korunur, geri açma yok. Auth UID tekrar kullanılmaz. Yeni kayıt farklı UID alır; eski hesapla ilişkilendirilmez.
5. **FINAL_CHECK:** sorgu ve Storage prefix envanteriyle kişisel bağlantıların aktif kaynaklardan kaldırılması, Auth hesabının yokluğu, işin tüm terminal aşamaları ve username rezervasyon sahibinin eski UID olması kontrol edilir. Firestore final transaction'ında eski kullanıcı/rezervasyon/son kişisel geçici kayıtlar ve job kaldırılır. Bir hesap tamamlanmadan kullanıcı adı serbest bırakılmaz; işlem bitince yeniden rezervasyona izin verilir. Eksik kayıt varsa phase geri alınarak uygun temizliğe dönülür, yeni hesabın verisini silmek yasaktır. Sonucu doğrulayamadan silindi denmez.

### 5.4. Kişisel veri envanteri ve ortak geçmiş

| Veri | Silme politikası |
|---|---|
| users, public_profiles, usernames | Kişisel ve açık profil kaldırılır; username rezervasyonu yalnız final transaction'da güvenli bırakılır. |
| practice_sessions, practice_answers, user_statistics, user_badges | Sadece silinen UID'nin bütün kişisel geçmişi, kilitli cevapları ve kazanımları kaldırılır. |
| users/{uid} alt koleksiyonları (question_progress, course_statistics, daily_activity, ai_daily_usage, device_tokens) | Her alt koleksiyon ayrı sorgulanır ve fiziksel silinir; açık isim listesi final kontrolün parçası. |
| Storage | UID'ye ait staging/yayın avatar dosyaları ve eski sürümler kaldırılır; ilgisiz profil veya yeni token bağını silme yok. Gerçek prefix ve soft-delete/version retention yapılandırması PDD-06 Storage kararıyla sabitlenir. |
| ai_requests, api_operations, kendi notifications, content_reports | UID'ye ait özel istek/kota, kişisel işlem ve bildirim/rapor kayıtları silinir. Kullanıcı rapor detayında serbest metin olduğundan kişisel raporu bütünüyle kaldırmak varsayılan. Bağımsız ortak soru içeriği/AI cache, yalnız kişisel veri içermediği sözleşmeyle kanıtlanırsa korunur; cache'de eski üretici UID/kişisel lock kalmaz. |
| push_token_bindings | Yalnız hâlâ aynı UID/installation/token sahibi olan bağlar sökülür; başka hesaba geçerli atanmış bağ korunur. |
| admin_audit_logs | Silinen kişiyi hedefleyen kullanıcı statü kayıtları, UID/operationId/serbest gerekçenin kaldırılması için bütün kayıt olarak silinir (ilk sürüm önerisi). Kişisel içerik dışı genel operasyon denetimi saklanır; ileride özel saklama yükümlülüğü gerekiyorsa ayrı politika kararı. |
| Başkasının bildirim ve işlem kayıtları | Paylaşılan düello hedefleri üzerinden eski kullanıcı adı/avatar/UID gösteren alanlar kaldırılır ya da kayıt silinir. Korunan başkasına ait bildirim, genel “Silinmiş kullanıcı” içeriğine çevrilir; createdAt/readAt/expiresAt değişmez. Başkasına ait idempotency kaydı eski UID veya kişisel sonuç metadata içeriyorsa kişisel bağ temizlenir ve eski operationId yeniden mutasyon yapamaz; hash ve terminal redaksiyon şeması ilgili API promptunda netleştirilmeden gerçek silme açılmaz. Gönderilmiş OS push önizlemesini geri çağırma garantisi yok. |
| Ortak içerik katalogları, sezonları, diğer kişilerin özel cevap ve kazanımları | Silinen UID'ye bağlı kişisel alanlar haricinde değişmez; ortak soru/çözüm verisi silinmez. |

**Düello ortak tarihçesi önerisi:** Silinen kişinin ham `duel_answers`, `duel_participants` ve kişisel `league_point_events` dahil UID'den türetilen belge anahtarları kaldırılır. `duels` ancak başka gerçek katılımcı kalıyorsa korunur: `participantIds` yalnız kalan hesabın UID'sini içerir, eski `initiatorId` / `winnerId` silinen kişiye aitse null yapılır. Ek `deletedParticipantCount` integer başlangıç 0 (iki katılımcılı normal düelloda), silinen 1; yeni aktif düelloda yalnız 0 ve iki farklı UID kabul edilir. İki katılımcı da silinmişse ana düello ve bağları kaldırılır; kalıcı sahte kişi/tombstone veya eski UID hash'inden yeni kimlik oluşturulmaz.

- Kalan katılımcının `outcome` (WIN/DRAW/LOSS), `resolutionType`, kendi geçmiş skoru/cevap incelemesi, uygun `lpDelta`, `seasonId` ve `resolvedAt` değerleri silme öncesi mevcut güvenilir terminal kayıtlardan doğrulanır; kalan katılımcı kaydında izinli `retainedResult` map olarak saklanır. Önerilen map `{outcome, resolutionType, lpDelta, seasonId}`; yalnız RESOLVED duelde dolu (CANCELLED null), diğer ortak alanlar/durum ana kayıttan, kendi cevap/sayaçları kendi mevcut verisinden gelir. `winnerId=null` bu dönüşmüş sonuçta DRAW anlamına gelmez; retainedResult outcome otoritedir. Yeni hesap/UID hiçbir zaman eski katılımcı olarak gösterilmez. İki kişinin de silme işlemi eşzamanlı ise transaction, mevcut gerçek katılımcı listesi ve silme işi durumunu değerlendirir; son gerçek hesap kaldırıldığında ana düello da kaldırılır.
- Rakibin adı/avatarı/profil bağlantısı yerine “Silinmiş kullanıcı”, `isDeleted=true`, `userId=null`, username/avatar/title=null. **Öneri:** silinen rakibin kişisel skor alanları da döndürülmez (`getDuelResult.opponent=null`); kalan oyuncunun kendi skorunu ve kazanmış/kaybetmiş/berabere kalmış sonucunu göstermek yeterlidir. Eski karşılaştırma UI'ında diğer skor yerine kişi silindi durumu gösterilir. Bu PDD-11/PDD-05'e açık DTO/UI uyarlaması gerektirir. İptal edilen düello eski haliyle puansız, incelemesiz kalır. Rakibin gerçek adını veya skorunu önceden bilen kişinin hafızası ya da eski ekran görüntüleri silinmiş sayılmaz.
- `retainedResult`/deletedParticipantCount durumunda terminal kayıt yeniden resolve edilemez, yeni LP/rozet/bildirim üretilmez; izinli kalan katılımcının kendi incelemesi ve önceki AI erişimi normal kaynak/soru geri çekme kontrollerine tabidir. Soru kaynağı rakibin kişisel veri kaynağı değildir. Özel ve ortak tarihçe ayrımı için ID/alan taraması ve negatif testler şarttır; sadece eski UID'yi hashlemek anonimleştirme kabul edilmez.

### 5.5. Lig etkisi (önerilen)

- Silinen kullanıcının bütün kendi league_memberships ve league_point_events kayıtları kaldırılır. Diğer bireylerin LP'si ve kazanımları asla geriye dönük azaltılmaz veya yeniden hesaplanmaz.
- Açık haftada üyelik kaldırma ve ilgili OPEN grup memberCount değerini tam bir kez azaltma aynı transaction; güncel sıralama kalan gerçek üyeler üzerinden normal sıralama kuralıyla hesaplanır. Boşalan kapasiteye PDD-11 normal grup yerleştirme kuralı uygulanabilir; deleted placeholder sayılmaz. Sezon kapanışı ve silme yarışında grup sonucunun güvenilir ilk terminal commit sırası otoritedir. Silme önce ise çıkmış üye kapanış hesabına dahil edilmez; 6–8/6 altı eşik mevcut kalan üyeler için aynen uygulanır.
- Grup kesin kapanmışsa finalRank/transition/nextTier değerleri ve kapanış anındaki tarihî group.memberCount değişmez; bu alan kapalı grupta canlı belge sayısı değil kapanıştaki sayıdır. Sadece ilgili silinen kişinin özel üyelik kaydı kaldırılır. Başka kullanıcının geçmiş terfi/düşmesi silme nedeniyle yeniden çalıştırılmaz. Yeni üyelik, yeni UID'den normal yeni hesap olarak oluşturulabilir.

### 5.6. Saklama ve teslim öncesi sınırlar

- Öneri tamamlanmamış kayıtlar için otomatik süreli silme işi ilk sürümde yok; kullanıcı kayıt tamamlama ya da 5.1'deki kendi hesabını silme akışını seçebilir. Kullanıcı adı rezervasyonu oluşturulmamış Auth hesabı başkasının kullanıcı adını tutmaz.
- Aktif uygulama verilerinden silme, yedek/export, PITR, Storage soft-delete/sürümleme, sağlayıcı kayıtları ve cihaz ekran görüntüsünden aynı anda fiziksel silinme garantisi değildir. Çıkış/silme akışında mevcut cihaz özel durumu kapatılır; diğer cihazların önceden indirilmiş offline verileri ağ dönüşünde güvenli temizlenir.
- Üretime geçmeden önce gerçek Firebase proje planı, backup/PITR/Storage soft-delete ayarları, log saklama, dış AI sağlayıcısına kişisel veri göndermeme ve restore senaryoları doğrulanmalı; kesin saklama süreleri ve silme sonrası yeniden yüklenen eski backup'tan kişisel veri canlanmasını engelleyen süreç kayıt altına alınmalıdır. Bu aşamada yedeklerin varlığı, saklama süresi veya KVKK uygunluğu varsayılmaz. Erişim kapanışı ve uygulamanın aktif kaynaklarından doğrulanmış temizleme ile soğuk kopyaların fiziksel yokluğu kullanıcıya karıştırılarak anlatılmaz. Politika ve mağaza yayın gereksinimleri ayrıca teyit edilir. Canlı veri silme veya ayar değişikliği yapılmaz.

### 5.7. Taslak kabul testleri

| Kimlik | Senaryo | Beklenen |
|---|---|---|
| SEC-DELETE-TC-001 | Açık onay yok, yanlış şifre veya auth_time >300 sn | İş başlatılmaz; veri/durum değişmez. |
| SEC-DELETE-TC-002 | Geçerli yakın reauth ve açık onayla USER kendi silmesini ister | Tek DELETING iş kilidi; talep alındı, tamamen silindi mesajı yok. |
| SEC-DELETE-TC-003 | APP_ADMIN başka hesabı silmeyi / USER farklı UID'yi hedeflemeyi dener | Reddedilir. |
| SEC-DELETE-TC-004 | SUSPENDED veya doğrulanmamış USER, geçerli kimlikle kendi silmesini ister | Önerilen dar silme izni; başka modül erişimi yok. |
| SEC-DELETE-TC-005 | Auth var/profil yok; silme ile createUserProfile eşzamanlı | Job ve profil transaction'larının güvenilir sırası; silme kilidi varken profil açılamaz. |
| SEC-DELETE-TC-006 | Aynı silme isteği tekrar, worker hatası veya lease geçişi | Aynı job güvenle devam; çift silme/geri açma yok. |
| SEC-DELETE-TC-007 | DELETING hesabın devam eden düellosu bitirilmek istenir | İptal önce ise sonuç/puan yok; önceden kesinleşmiş rakip sonucu korunur. |
| SEC-DELETE-TC-008 | RESOLVED düelloda kazanan rakip hesabı silinir | Kalan kişinin LOSS ve kendi skoru korunur; winnerId null olsa da DRAW olmaz, kimlik/karşı skor gösterilmez. |
| SEC-DELETE-TC-009 | Her iki düello katılımcısı hesabı siler | Ana kayıt ve kişisel bağlar kaldırılır; hayalet UID kalmaz. |
| SEC-DELETE-TC-010 | Açık hafta üyeliği ve kapanış yarışı | Güvenilir commit sırasına uygun tek üye azaltma; kapanmış diğer sonuçlar değişmez. |
| SEC-DELETE-TC-011 | Çocuk Firestore koleksiyonları/Storage ve eski token bağlantısı | Envanter tüm kişisel alt kaynakları kaldırır; başka UID'ye aktarılmış token/dosya korunur. |
| SEC-DELETE-TC-012 | Auth silme/son kontrol başarısız | Job/username rezervasyonu korunur; eski profil erişimi açılmaz. |
| SEC-DELETE-TC-013 | Başarılı final kontrol; aynı username ile yeni kayıt | Kullanıcı adı yeniden alınabilir; yeni UID ve profil eski düello/puan ile bağlantısızdır. |
| SEC-DELETE-TC-014 | Rakip bildirimi/denetim kaydı eski kimliği içeriyor | Aktif kaynaklarda açık veya ham eski kimlik/kişisel gerekçe kalmaz; diğer kullanıcı kaydı yanlış yeniden işlenmez. |
| SEC-DELETE-TC-015 | Yedek restore ve gecikmiş AI/FCM/Storage işi | Silinmiş hesap tekrar kullanılır olmaz; eski worker yeni kişisel kaydı yaratmaz. Üretim backup senaryosu ayrı release gate. |

Testler çalıştırılmadı. Yeni job koleksiyonu, silme istisnaları, terminal özetleri, lig üye sayısı, DTO ve kaldırma envanteri proje sahibi tarafından onaylanmıştır; PDD-04/11 ve UI uyumlaştırması belge tamamlanırken yapılır.

## 6. Cloud Firestore erişim matrisi ve Security Rules — ONAYLANDI

Kaynak: PDD-04 Bölüm 13 ve 16, PDD-11 tüm callable grupları, bu belgenin 2–5. bölümleri. Önceki onaylı temel model tüm istemci yazımlarını kapatır ve varsayılan ret uygular. **Proje sahibinin 27 Aralık 2026 tarihinde onayladığı değişiklik:** önceki PDD-04'te bazı kişisel belgeler için verilmiş doğrudan owner okuma iznini daraltmak. Yalnız kişisel veri içermeyen kataloglar ve başlangıç yapılandırması doğrudan okunabilsin; kişisel/rekabet/özel operasyon verileri yalnız yetkili backend DTO'larından dönsün. Böylece geri çekilen soru geçmişinde korunmaması gereken eski alan, idempotency/oturum iç alanı, e-posta/UID, aktif düello verisi ve dışarıdan iptal edilmiş Auth oturumu için ikinci, eksik bir kişisel veri erişim yolu açılmaz. Mevcut API fonksiyonları büyük ölçüde bu ekran ihtiyaçlarını karşılar; ek sorgu maliyeti/latency PDD-07 testinde ölçülür. Eski doğrudan okuma matrisi belge tamamlanırken bu kararla uyumlaştırılacaktır. Bu belge henüz Rules kodu veya deploy değildir.

### 6.1. Ortak güvenlik koşulları

**`catalogReader` (Rules kapsamındaki kavramsal yardımcı):** aşağıdaki koşulların tamamı birlikte geçerli olmalıdır. Kimlik, istemcinin JSON beyanından değil `request.auth` bağlamından alınır.

1. Firebase'in doğruladığı geçerli Auth kimliği vardır ve `request.auth.uid` boş değildir.
2. Token `email_verified` alanı tam boolean true; `auth_time` integer Unix saniye ve eksik değildir.
3. `users/{request.auth.uid}` belge olarak mevcuttur. `role` tam USER, `status` tam ACTIVE, `minAuthTimeSec` geçerli negatif olmayan integer ve token `auth_time >= minAuthTimeSec`.
4. `account_deletions/{request.auth.uid}` mevcut değildir. Hesap silme kilidi/eksik profil/bilinmeyen enum/geçersiz veri ret sebebidir. Rules belge bağımlılığı hatasında kapalı kalır.

Kuralların kendi içindeki `get()`/`exists()` ile owner durumuna bakması, kullanıcının gerçek `users` veya `account_deletions` dokümanlarını istemci üzerinden okumasına yetki vermez. `APP_ADMIN` rolünün doğrudan katalog okuma hakkı da yoktur; anonim `app_config/mobile` istisnası kimlik/rol ayrımı yapmaz. Tüm root ve nested path'lerde `create`, `update`, `delete` kapalı. Bir istemcinin `platform=WEB` demesi veya değiştirilmiş mobil uygulama kullanması yetki vermediği gibi, geçerli USER token taşıyan tarayıcı da yalnız aynı katalog haklarına sahiptir. Fiziksel cihaz/platform iddiası Auth rolünün yerini tutmaz; App Check ayrı katman olarak sonradan kesinleşir.

**`protectedCallable`** (Cloud Functions, Rules dışındaki sunucu güvenlik sınırı): Bölüm 2–5 uyarınca Firebase ID token iptal kontrolü, güncel Auth hesabı/doğrulama, kanonik rol/durum, auth_time eşiği, silme kilidi, kaynak sahipliği ve endpoint bazlı iş kuralı. Normal USER ve APP_ADMIN çağrıları rolüne göre ayrı guard. `createUserProfile`, `getSessionState`, güvenli `requestAccountDeletion` dar istisnaları önceki bölümlerde açıkça tanımlıdır; bunlar katalog/kişisel modül erişimi vermez. Backend-only iç servis/worker ayrı doğrulanmış kimlik ve izinli işlem kapsamıyla çalışır; client payload'ı yetki sayılmaz.

Firebase Security Rules uygulama verisinin durumunu okuyabilir; Firebase Authentication'daki dışarıdan bağımsız parola sıfırlama, hesap devre dışı bırakma veya refresh-token revocation işlemini canlı Auth API sorgusuyla her Rules okumasında doğrulayamaz. Bu nedenle Karine'nin kendi suspend/restore/delete işlemlerindeki status/minAuthTimeSec/job koşulları doğrudan okumayı keser; bağımsız Auth iptallerinde önce verilmiş henüz geçerli tokenla en fazla bu hassas olmayan kataloglara erişim riski kalır, token süresi veya güvenilir durum eşiği ile kapanır. Firebase ID token'ın olağan ömrü en fazla yaklaşık 1 saattir; anlık tüm dış Auth iptali iddiası yok. Kişisel ve rekabet verileri bu artık riskten etkilenmemesi için her zaman revocation denetimli callable üzerinden döner. Harici toplu Auth iptali yapan yetkili bakım işlemi varsa minAuthTimeSec eşik güncellemesi güvenilir operasyon politikasına dahil edilir. Ayrı Firebase Storage erişimi Bölüm 7'de tartışılacaktır.

### 6.2. 37 mantıksal koleksiyon için erişim matrisi (önerilen)

`G`: tek belge `get` izinli, `L`: belirtilen kısıtla `list` izinli, `—`: doğrudan istemci erişimi yok. Tüm satırlarda **doğrudan create/update/delete = ret**. `catalogReader` yalnız açıkça istisna yazılan katalog satırları için gereklidir; `app_config/mobile` için anonim G istisnası ayrı.

| No | Tam koleksiyon/doküman yolu | Mobil USER G/L | APP_ADMIN G/L | İzinli veri sunumu veya iç işlem |
|---:|---|---|---|---|
| 1 | `users/{uid}` | — | — | getMyProfileOverview/getHomeOverview, sınırlı yetkili admin kullanıcı DTO, güvenilir profil/hesap iş akışı |
| 2 | `public_profiles/{uid}` | — | — | Kendi profil, findDuelOpponent, getLeagueOverview ve yetkili düello DTO'ları; silinen/uygunsuz hedef kuralları |
| 3 | `usernames/{username}` | — | — | Atomik rezervasyon ve tam kullanıcı adıyla yetkili rakip arama |
| 4 | `courses/{courseId}` | G/L aktif | — | Aktif ders kataloğu; soru sayısı/ilerleme için getPracticeCatalog/getHomeOverview |
| 5 | `topics/{topicId}` | G/L aktif konu + aktif üst ders | — | Aktif konu kataloğu; uygun soru sayısı için getPracticeCatalog |
| 6 | `questions/{questionId}` | — | — | Soru seçimi/yayın, yetkili admin operasyon özeti |
| 7 | `question_versions/{versionId}` | — | — | Yetkili oturum DTO'su ve güvenilir yayın işçisi |
| 8 | `question_solutions/{versionId}` | — | — | Yalnız izinli kilitli bireysel/nihai inceleme çözüm DTO'su |
| 9 | `practice_sessions/{sessionId}` | — | — | getPracticeSession, getPracticeHistory, getPracticeReview, getPracticeOfflineBundle ve ilgili mutations |
| 10 | `practice_answers/{answerId}` | — | — | Güvenilir cevap kilidi ve izinli review DTO; geri çekilmiş cevap içeriği açıklanmaz |
| 11 | `users/{uid}/question_progress/{questionId}` | — | — | Backend seçim ve güvenli ilerleme/istatistik projeksiyonu |
| 12 | `duels/{duelId}` | — | — | Yetkili katılımcı lobi, aktif soru ve terminal sonuç DTO'ları |
| 13 | `duel_participants/{participantId}` | — | — | Yetkili kendi konum ve güvenli rakip durum DTO'su |
| 14 | `duel_answers/{answerId}` | — | — | Sunucu kilidi/süre; izinli nihai kendi cevap incelemesi |
| 15 | `match_queue/{uid}` | — | — | Kendi queue durumu ve güvenilir eşleştirme |
| 16 | `league_seasons/{seasonId}` | G/L | — | Kişisel veri içermeyen dönem takvimi; gerçek lig/puan için getLeagueOverview/getLeagueHistory |
| 17 | `league_groups/{groupId}` | — | — | Yetkili kendi grup sıralaması DTO'su |
| 18 | `league_memberships/{membershipId}` | — | — | getLeagueOverview/getLeagueHistory, güvenilir üyelik ve kapanış |
| 19 | `league_point_events/{eventId}` | — | — | Güvenilir LP olayları; kişisel toplam/sonuç DTO'ları |
| 20 | `user_statistics/{uid}` | — | — | getMyProfileOverview, getHomeOverview ve ilgili özetler |
| 21 | `users/{uid}/course_statistics/{courseId}` | — | — | Ders performansı DTO'ları ve güvenilir projeksiyon |
| 22 | `users/{uid}/daily_activity/{dayKey}` | — | — | Kendi seri/aktivite özeti, güvenilir gün hesabı |
| 23 | `badge_definitions/{badgeId}` | G/L aktif | — | Aktif rozet kataloğu; kendi kazanımları için getAchievementOverview |
| 24 | `user_badges/{awardId}` | — | — | Kendi getAchievementOverview DTO'su; güvenilir ödül işçisi |
| 25 | `ai_explanations/{cacheId}` | — | — | Yetkili AI açıklama isteği ve güvenilir cache; izinli admin bakım özeti |
| 26 | `users/{uid}/ai_daily_usage/{dayKey}` | — | — | Kendi AI kota özeti; güvenilir rezervasyon/charge/refund |
| 27 | `ai_requests/{requestId}` | — | — | Yetkili kendi istek durumu/sonucu ve güvenilir üretim işçisi |
| 28 | `notifications/{notificationId}` | — | — | getNotifications ve kendi bildirim işlemleri; 90 günlük görünürlük |
| 29 | `users/{uid}/device_tokens/{tokenId}` | — | — | Yetkili cihaz token bağlama/kaldırma; raw token dönüşü yok |
| 30 | `content_reports/{reportId}` | — | — | Kendi rapor gönderimi; yetkili admin inceleme DTO'su |
| 31 | `app_config/mobile` | G (anonim de dahil), L ret | G (anonim izin), L ret | Yalnız mobil minimum build, bakım mesajı ve güvenli config metadata; admin değişikliği callable |
| 32 | `announcements/{announcementId}` | — | — | İzinli yayın/notification target DTO ve admin işlemleri |
| 33 | `admin_audit_logs/{logId}` | — | — | Yetkili admin denetim DTO'su; güvenilir mutasyon denetimi |
| 34 | `api_operations/{recordId}` | — | — | İç idempotency; endpoint kendi güvenli sonucunu döndürür |
| 35 | `push_token_bindings/{tokenHash}` | — | — | Backend-only atomik tek etkin token sahipliği |
| 36 | `account_deletions/{uid}` | — | — | Backend-only güvenilir silme iş kilidi; sınırlı durum DTO'su |
| 37 | `maintenance_workers/{worker}` | — | — | Yalnız zamanlanmış çalışan; hiçbir DTO'da yer almaz |

Bu matris 37 tür (5 doğrudan okunabilir katalog/yapılandırma türü, 32 backend-only); 5 alt koleksiyonun tamamı backend-only. Firestore'da varsayılan ret nedeniyle yeni koleksiyon/alt koleksiyon eklemek otomatik olarak okuma hakkı üretmez. `app_config/{anyOtherId}` ve app_config collection list dahi reddedilir.

`public_profiles` için mevcut doğrudan get yöntemi kaldırılırsa kullanıcı deneyimi önceki callable DTO'larla korunur: tam username rakip araması `findDuelOpponent`, lig satırları `getLeagueOverview`, yetkili lobi/arena/geçmiş DTO'ları. Herhangi bir ekran farklı bir doğrudan açık profil detayı gerektiriyorsa yetkili bağlam ve alan sınırı PDD-11'de ayrı kesinleştirilmeden yeni genel profil arama/liste endpoint'i oluşturulmaz. TC-PROFILE-010 artık DTO alan sınırını test eder, ham public_profiles belgesini değil. Önceki PDD-04 owner okumalarına ait QRY satırları backend sahip sorguları olur; doğrudan kullanım yetkisi kalkar.

### 6.3. Doğrudan sorgu sözleşmesi

| Yol | G şartı | L şartı ve kanonik Flutter sorgusu |
|---|---|---|
| courses | catalogReader + `isActive == true` | `where(isActive, ==, true)`, `orderBy(displayOrder ASC)`, ID ASC, sayfa limit 1–50 (varsayılan 50). |
| topics | catalogReader + `isActive == true` + ilgili course mevcut ve `isActive == true` | `where(courseId, ==, seçiliCourseId)` ve `where(isActive, ==, true)`, displayOrder ASC, ID ASC, limit 1–50. Üst ders kontrolü Rules'ta da zorunlu; ilgili tek aktif kurs query kanıtı test edilir. |
| league_seasons | catalogReader; dönem belgesinin tüm alanları kişisel veri içermemeli | `orderBy(startsAt DESC)`, ID DESC, limit 1–20. |
| badge_definitions | catalogReader + `isActive == true` | `where(isActive, ==, true)`, displayOrder ASC, ID ASC, limit 1–50. |
| app_config/mobile | Anonim dahil G | L hiçbir koşulda yok. |

- Liste sorgularında açık pozitif limit, belirtilen üst sınır ve offset kullanılmaması Rules ile korunur. Sayfalama sıralama alanları + son document snapshot/cursor ile ilerler. `request.query` desteklediği özellikleri doğrular; `where` parametresini ham sorgu stringi olarak okumaya yönelik olmayan, izin verilmeyen dokümanları potansiyel sonuç kümesinde engelleyen predicate kurulur. Kanonik istemci filtreleri ve sıralama repository sözleşmesinde sabittir. Rules, veri içeriğini filtreleyerek kalan güvenli belgeleri dönmez; sorgu tümüyle izinli veya ret. Kuralların ispat ettiği güvenli alternatif sorgu şekillerini de kabul edebilmesi, tek kanonik UI sorgusu dışında bir yetki sızıntısı olduğu anlamına gelmez. İzin verilmeyen satır döndürebilecek sorgu reddedilmelidir.
- topics için üst kurs `get/exists` koşulunun query'de gerçek Rules/Emulator tarafından nasıl ispatlandığı, document access limitleri ve gerekli composite index testleri yapılır. Başarısız bir yetkili sorguyu çalıştırmak için üst ders veya active kontrolleri gevşetilmez; mevcut `getPracticeCatalog` güvenilir DTO'su geçici güvenli fallback'tir. Gerekli kalıcı erişim değişikliği ayrı onayla matrise işlenir. İzinli katalog sorguları toplu içerik/cevap anahtarı veya soru sayısı vermez.
- Üst ve alt koleksiyon izinleri otomatik birbirine geçmez. Her izinli root yolu ayrı `match`; en genel recursive kural false; çakışan match'lerden birinin true olması başka false ile geri alınmış sayılmaz. G ve L ayrı yazılır; hiçbir `allow read, write: if request.auth != null` veya `allow write: if isAdmin()` yoktur. Collection-group query izinleri ayrıca tanımlanmamıştır ve reddedilmelidir.
- Firestore Rules belgeyi alan bazında redakte etmez. Doğrudan okunabilen beş türün bütün alanları PDD-04 izinli veri sözlüğüyle sınırlı tutulur; server/admin yazma işlemi allowlist doğrular. Bu belgelere secret, erişim tokenı, kişisel UID/statistik, admin notu, cevap, dahili üretim promptu veya gizli config eklenemez. Yeni alan eklenmesi güvenlik incelemesinden geçer; hassas alan güvenilir ayrı belge/DTO olmalıdır. G/L izinlerinden birinde veya alan değişikliklerinde koşulu gevşeten görünmez fallback yoktur.

### 6.4. Taslak kabul testleri

| Kimlik | Senaryo | Beklenen |
|---|---|---|
| SEC-RULES-TC-001 | Anonim G app_config/mobile | İzin; yalnız güvenli config alanları. |
| SEC-RULES-TC-002 | Anonim kullanıcı, USER, APP_ADMIN app_config list/başka belge/add/update | Her rol için ret. |
| SEC-RULES-TC-003 | Doğrulanmış ACTIVE USER geçerli auth_time ile aktif katalog G/L | İzin; yalnız izinli beş tür/koşul. |
| SEC-RULES-TC-004 | Anonim/doğrulanmamış/eksik profil/SUSPENDED/DELETING/APP_ADMIN/uygunsuz rol ve eski auth_time ile katalog (config hariç) | Her varyant ret. |
| SEC-RULES-TC-005 | ACTIVE USER ama account_deletions lock mevcut, eksik minAuthTimeSec veya geçersiz auth_time | Ret; fail-closed. |
| SEC-RULES-TC-006 | Aktif olmayan courses veya badge_definitions G/L; list filtresi yok | Ret. |
| SEC-RULES-TC-007 | Aktif topic'in üst course kaydı eksik/pasif; sorgu uygun değil | Ret; üst aktif ders ve doğru filtreyle izin veya güvenli callable fallback. |
| SEC-RULES-TC-008 | Limit yok, 0/üst sınır üstü veya offset'li list | Ret; uygun kanonik sayfa izinli. |
| SEC-RULES-TC-009 | Tüm 37 türde create/update/delete: AUTH yok, USER, APP_ADMIN | 37 × her desteklenen yazma işlemi × rol için ret. Bilinmeyen path'lerde de ret. |
| SEC-RULES-TC-010 | USER kendi users/public_profiles/practice_answers/istatistik/league_membership/device token vb. backend-only belgelerini G/L dener | Ret; yalnız ilgili yetkili DTO erişebilir. |
| SEC-RULES-TC-011 | USER başka hesap UID'si ve hash belge ID'sini biliyor; personal G/L dener | Ret; endpoint sahibini yeniden kontrol eder. |
| SEC-RULES-TC-012 | APP_ADMIN questions/question_solutions/admin_audit_logs/account_deletions vb. ham G/L dener | Ret; yalnız sözleşme kapsamındaki yetkili DTO. |
| SEC-RULES-TC-013 | Aktif düelloda ham çözüm, rakip cevapları, AI cache veya kendi ham cevap/katılımcı dokümanı | Ret; normal API de erken ifşa yapmaz. |
| SEC-RULES-TC-014 | Silinen/geri çekilen soru geçmişinde ham practice_answer okunmak istenir | Ret; yalnız PDD-11 review redaksiyonlu DTO ve geçmiş özeti. |
| SEC-RULES-TC-015 | Bilinmeyen root veya nested path, collection-group taraması; kural overlap | Ret. İzinli parent, alt koleksiyona okuma hakkı vermez. |
| SEC-RULES-TC-016 | Aktif USER Auth token haricen iptal edilir, eski oturum ile kişisel callable | Revocation kontrolü reddeder. Kişisel direkt G/L zaten kapalı. Doğrudan katalog kalan token ömrü sınırlaması ayrı doğrulanır. |
| SEC-RULES-TC-017 | Admin QA doğrudan okunabilen katalog yazımına yetkisiz alan eklemeyi API üzerinden dener | Backend allowlist reddeder; izinli okuma belgesinde hassas alan oluşmaz. |
| SEC-RULES-TC-018 | Son kullanıcı PDD-05 ekranlarını ve TC-PROFILE-010'u yetkili DTO'larla çalıştırır | Önceki işlevsel kapsam korunur; başka kullanıcı özel verisi veya genel kullanıcı dizini ortaya çıkmaz. |

Bu adaylar implementasyon veya başarılı test sonucu değildir. Firebase Emulator Rules testleri, Functions Auth/rol/sahiplik testleri ve staging gerçek Auth iptal/politika testleriyle doğrulanmadan deploy yapılmaz. Firestore Rules, Admin SDK/IAM izin sınırının yerine geçmez. Onaylanan önceki doğrudan okuma tablosu değişikliği PDD-04/11 ve diğer etkilenen referanslarda açıkça uyumlaştırılacaktır.

## 7. Firebase Cloud Storage ve profil fotoğrafı — ONAYLANDI

Kaynak: FR-PROFILE-010, BR-PROFILE-010, PDD-11 4.5, PDD-05 UI-PROFILE-006. İlk sürüm Storage'ın kullanım alanı yalnız profil fotoğrafıdır. Soru görselleri, belge/dosya yükleme, genel dosya paylaşımı veya İçerik Stüdyosu üretim kaynakları bu kapsamda değildir. Proje sahibi 27 Aralık 2026 tarihinde güvenli staging rezervasyonu, server-only görüntü erişimi ve görüntü işleme/temizleme sınırlarını onayladı. Firebase Storage bucket veya ücretli proje henüz kurulmaz.

### 7.1. Dosya yolu ve yükleme kuralları

| Kaynak | Sabit yol | Kimin erişimi var? |
|---|---|---|
| İşlenmemiş fotoğraf (staging) | `users/{uid}/avatar_staging/{uploadOperationId}` | Yalnız ACTIVE, doğrulanmış USER'ın kendi geçerli sunucu rezervasyonu için tek `create` (doğrudan SDK upload). İstemci okuma, list, overwrite, metadata update ve delete ret. Güvenilir backend doğrulama/temizleme yapabilir. |
| İşlenmiş fotoğraf | `users/{uid}/avatars/{uploadOperationId}.jpg` | İstemcinin get/list/create/update/delete işlemleri tamamen kapalı; yalnız güvenilir backend işlenmiş JPEG oluşturur, yetkili görüntü DTO'su döndürür ve siler. |
| Diğer tüm Storage yolları | — | Varsayılan ret. Admin Web ve İçerik Stüdyosu bu alanlara doğrudan erişim kazanmaz. |

- UID yalnız Firebase Auth bağlamından; uploadOperationId UUID v4, canonical küçük harf ve tireli biçimde. Staging dosya yolu sunucu DTO'sundan/deterministik yapıdan türetilebilir ancak istemcinin başkasına ait yol, URL, bucket veya key belirlemesi yasaktır. Dosya orijinal adı (kişisel bilgi içerebilir) nesne adı veya log olmaz.
- Fotoğraf sistem seçicisinden seçilir. JPEG veya PNG, 1–5 × 1024 × 1024 byte dahil; 5 MiB üstü ve boş dosya reddedilir. Storage `request.resource.contentType` yalnız `image/jpeg` veya `image/png`. Bu MIME beyanı güvenilir içerik validasyonu değildir; gerçek decode backend'de ayrıca zorunlu. Kullanıcı tarafından belirlenen custom metadata (özellikle `firebaseStorageDownloadTokens`), content disposition/encoding gibi ek yönlendirme veya indirme tokenı kabul edilmez; SDK'nın servis tarafından eklenen zorunlu metadata davranışı staging testinde doğrulanır.
- `storage.rules` staging create için Firebase token uid/verified/auth_time, ilgili `users/{uid}` belgesindeki rol/durum/minAuthTimeSec, `avatarUpload` rezervasyonu, `request.time < expiresAt` ve silme job'ı bulunmaması koşullarını birlikte değerlendirir. Storage Rules, default Firestore veritabanında en fazla iki doküman erişimi sınırında kalacak şekilde bir `firestore.get(users/{uid})` ve bir `firestore.exists(account_deletions/{uid})` mantığıyla tasarlanır. Eksik kullanıcı/job değerlendirme hatası fail-closed; izin verilen yol tam derinlikte `create`, diğerleri açıkça yetkisiz. Kural gerçek SDK upload + staging ortamında doğrulanmadan yayına açılmaz; device platform beyanı Auth değildir. Upload'ın başlaması ile tamamlanması arasında hesap durumu değişirse commit hiçbir durumda eski yetkiye dayanarak yayın yapmaz.

### 7.2. Süreli yükleme izni ve işlem kimlikleri (öneri)

`beginMyAvatarUpload` yeni mutation callable: `{uploadOperationId: UUIDv4}`; standart istek `operationId` bu begin fonksiyonuna ait **ayrı** UUID'dir. `uploadOperationId` ise staging dosyasının ve `commitMyAvatar` çağrısının ortak işlem kimliğidir (PDD-11 4.5 ile uyumlu). Aynı ortak operationId birden çok endpoint'e ait `api_operations` anahtarı olamaz; bu nedenle begin ile commit için iki ayrı kimlik zorunlu. Başka UID, content type, key/path veya boyutla yetki bypass edilemez. Başarılı data `{uploadOperationId, stagingPath, expiresAt}`. Başarılı begin fotoğraf yayınlanmış demek değildir.

- Mevcut `users/{uid}` dokümanına önerilen iki server-only alan: `avatarUpload` (map veya null, başlangıç null; `{operationId, expiresAt}`) ve `avatarUploadRate` (map veya null, başlangıç null; `{windowStartAt, count}`). Bu alanlar hiçbir kişisel/admin DTO'ya döndürülmez. Yeni koleksiyon eklenmez; PDD-04 şemasına onay sonrası işlenir.
- Yetkili begin işlem güvenilir UTC saatine göre 15 dakikalık bir staging rezervasyonu oluşturur; aynı karede yalnız bir güncel rezervasyon mümkündür. Yeni başarılı begin önceki rezervasyonu geçersiz kılar; eski object henüz fiziksel temizlenmemiş olsa bile publish edilmez. Kullanıcının fotoğraf değiştirmesine izin verilir, ancak eski işlemin geç gelen sonucu yeni fotoğrafı ezemez. `removeMyAvatar` ve silme işlemleri de bekleyen rezervasyonu geçersiz kılar. Askıda zaten rol/durum şartı ret; restore tamamlanırken eski rezervasyon temizlenir, yeni kimlikli upload gerekir.
- Önerilen ilk sürüm abuse sınırı: kullanıcı başına sabit UTC saat diliminde en fazla 5 başarılı yeni yükleme rezervasyonu; begin işlem kaydı, rate sayacı ve reservation aynı Firestore transaction'da. Aynı begin operationId ve aynı payload tekrar sayacı artırmaz; kota dolduğunda RATE_LIMITED ve saat sınırına kalan saniye, başarısız/pasif istemciye yeni rezervasyon yok. Saat değişimindeki kısa süreli burst, genel App Check/kötüye kullanım kararından ayrı değerlendirilir; kullanıcı başına 5/saat global ücret limiti değildir. Upload izni beklerken paralel çift tıklama engellenir.
- `putFile`/izinli Storage upload aynı `uploadOperationId` ile sadece yeni nesne oluşturabilir. Yanıt kaybolduysa mevcut stage üzerine yazmaya çalışmaz; aynı kimlikli commit çağrısıyla durum güvenli doğrulanır, stage hiç oluşmadıysa ve izin hâlâ güncelse aynı upload güvenli denenebilir. Geçersiz/sona ermiş izinle yeni UUID/izin gerekir. Önizleme ve sistem seçici iptali yayınlanmış fotoğrafı değiştirmez.

### 7.3. Güvenilir fotoğraf işleme ve atomik pointer güncellemesi

`commitMyAvatar` payload={} ve standart operationId=uploadOperationId. Callables normal revocation kontrollü ACTIVE USER guard, güncel rezervasyon ve güvenilir `api_operations` ile çalışır. Süre ve generation doğrulaması commit kabulünde yapılır; işlem kabul edildikten sonra yalnız halen aynı gönderinin rezervasyonuna ait güvenilir işlem kendi lease'i içinde devam eder. Nihai pointer transaction'ı güncel status, deletion job, reservation operationId, sürenin geçmemiş olması ve güvenilir işlem durumunu tekrar kontrol eder. Süre dolarsa eski fotoğraf korunur; istemci yeni izin alır. Aynı başarılı işlem UUID'si tekrarlanırsa eski terminal sonucu döner fakat pointer tekrar uygulanmaz; güncel profil yeniden sorgulanır.

- Server Admin SDK/GCS nesneyi doğrulanmış UID/prefix ve generation ile okur; yalnız gerçek JPEG veya PNG. MIME/uzantıya güvenmez, dosya signature + güvenli decoder sonucunu kontrol eder; boş, bozuk, çoklu frame/animasyonlu veya başka biçimli dosya ret. Önerilen decode sınırı: her kenar en fazla 8192, toplam en fazla 24.000.000 piksel. Bu sınır decompression bomb ve bellek tüketimi riskini azaltır; yüksek çözünürlüklü büyük görüntü için UI güvenli uyarı, insanın fotoğraf kaynağını değiştirerek yeniden denemesi mümkün. Güvenilir görüntü işleme paketi (öneri Node `sharp`, exact sürüm ve güvenlik/bellek özellikleri PDD-10/kurulumda pinlenir) yalnız sunucuda çalışır. Çalışma timeout/bellek ve concurrency PDD-07'de test edilip belirlenir.
- Çıktı: EXIF orientation uygulanır, GPS/EXIF/diğer gereksiz metadata kaldırılır, sRGB JPEG, en-boy korunur, büyütme yapılmaz, her kenar max 512 px. Transparan PNG düz beyaz (#FFFFFF) zeminde alpha flatten edilir. JPEG kalite adayları 82 → 72 → 62 → 52; ilk ≤256 KiB sonuç seçilir. Hiçbiri sınırı sağlayamazsa INVALID_AVATAR, mevcut fotoğraf değişmez. Bu boyut üst sınırı okunabilir backend DTO'larını ve bellek tüketimini sınırlar; metadata, sRGB ve decoder test vektörleri uygulama promptunda sabitlenir.
- Üretim nesnesi yalnız güvenilir GCS write ile, `users/{uid}/avatars/{uploadOperationId}.jpg`, contentType=image/jpeg ve `Cache-Control: private, no-store` politikası; raw staging custom metadata taşınmaz. Firebase getDownloadURL/Admin getDownloadURL, kalıcı download token, public bucket ACL veya signed URL üretimi kullanılmaz. GCS create precondition ile var olan yayın key üzerine körlemesine yazılmaz; aynı güvenilir işin doğru generation/doğrulanmış çıktı varlığı idempotent olarak değerlendirilir. Yeni nesne henüz Firestore pointer'a yazılmamışsa kullanıcı tarafından alınamaz.
- Başarılı pointer işleminde `public_profiles.avatarPath` güncel server-derived path'e atomik set, ilgili operation SUCCESS ve açık rezervasyon temizliği. Eski avatar, pointer değişmeden önce kaldırılmaz; pointer commit hatasında önceki fotoğraf geçerli kalır, yeni sahipsiz çıktı güvenilir temizlemeye alınır. `removeMyAvatar` atomik `avatarPath=null`, bekleyen upload geçersizleştirme ve işlem kaydı. Yeni gelen commit/remove yarışı transaction sırası ve güncel rezervasyonla belirlenir. Geç gelen old worker yeni pointer oluşturamaz. UI sadece onaylı server sonucu ve refetch sonrası değişikliği gösterir; fotoğraf ve ad/soyad edit bağımsızdır.

### 7.4. Avatar görüntüleme (önerilen backend DTO)

Önceki PDD-11 `avatarPath` açık veri alanı bir **Storage nesne referansıdır**, herkese açık URL değildir. Yeni salt okuma callable `getProfileAvatar` kullanarak mevcut Firestore kişisel veri politikasıyla uyumlu güncel yetki doğrulaması yapılır. Doğrudan Storage get veya download token kullanılmaz; güvenilir backend tarafından yalnız normal kullanıcının izinli avatarı için en fazla 256 KiB JPEG byte, Base64 JSON olarak döndürülür. Bu sunucudan byte taşıyan kontrollü işlevdir; yeni harici sunucu/CDN kurulması anlamına gelmez. Ek çağrı ve Base64 taşıma büyüklüğü PDD-07 performans/maliyet testinde değerlendirilir.

Payload `{targetUserId, contextType, contextId, expectedAvatarPath}`; operationId=null. `expectedAvatarPath` daha önce izinli DTO'dan alınmış yalnız güncellik kıstasıdır, okuma yolu/kimlik yetkisi değildir. Backend target UID'nin güncel `public_profiles.avatarPath` alanından nesneyi türetir; path UID/published şablonuna tam uyumlu olmalı ve beklenen path ile eşleşmelidir. Arbitrary path, URL indirme, başka bucket seçimi veya stage istenemez.

| contextType | contextId | Ek izin |
|---|---|---|
| SELF | null | targetUserId tam actor UID. |
| DUEL | geçerli duelId | Aktör izinli katılımcı, hedef halen ilişkili gerçek rakip; silinmiş profilde avatar yok. |
| LEAGUE | güncel groupId | Aktörün izinli güncel grup üyeliği ve hedefin aynı grup üyeliği. |
| USERNAME_SEARCH | tam normalize edilmiş username | PDD-11 findDuelOpponent koşulları; güncel username rezervasyonu hedef UID ile eşleşir. Kendini veya uygunsuz hedefi rakip olarak aratmaz. |

- Hem aktör hem hedef güncel aktif USER ve e-posta doğrulama şartına tabidir; aktör ayrıca revocation/minAuthTimeSec ve deletion guard geçer. Silinen, askıya alınmış, mevcut olmayan veya artık avatarı olmayan hedef için fotoğraf okunmaz. Başkasına ait geçmiş avatarı sadece path/UID bilerek alma yok. Yetki hataları güvenli ACCESS_DENIED/RESOURCE_NOT_FOUND, izinli fakat boş/eskimiş fotoğraf durumu için UNAVAILABLE/STALE (yeni yanıt kodu onay sonrası API'ye yansır) ve byte yok. Bağlam doğrulaması ve hedef güncel pointer erişimi, servis cevabı hazırlanmadan tekrar değerlendirilir; önceden teslim edilmiş byte'ı geri alma garantisi yok.
- Başarılı data `{status:"AVAILABLE", avatarPath, contentType:"image/jpeg", bytesBase64}`. İzinli hedef fakat avatar yok/eski ise `{status:"UNAVAILABLE" veya "STALE", avatarPath:null, contentType:null, bytesBase64:null}`; fotoğrafın yokluğunda fallback username baş harfi (silinmiş kullanıcıda nötr ikon). Sadece STALE durumunda ilgili izinli profil/lig/düello DTO bir kez güncellenebilir. Raw fotoğraf/Base64, path metadata, token veya kişisel içerik console/log/analytics'e yazılmaz. Backend içerik/uzunluk sınırını ve güncel generation doğrular; farklı MIME ya da bozuk JPEG güvenli fallback.
- Flutter çağrıları aynı aktör UID/hedef UID/izinli context/avatarPath için in-flight tekilleştirilir, en fazla 3 eşzamanlı avatar isteği; sonuçlar only memory cache, aynı UID+context+version kapsamında ve en fazla 5 dakika görsel yeniden kullanım (süresi dolunca yetkili reload). Foreground/oturum reddi/hesap değişimi/çıkış/silme/başarılı avatar değişikliği ve erişim bağlamının geçersizleşmesinde özel cache temizlenir; eski istek geç dönse yeni hesaba gösterilmez. Fotoğraf için disk cache veya offline yeni avatar fetch yok. Fiziksel olarak daha önce görüntülenmiş, ekran görüntüsü veya istemci dışı saklanmış fotoğraf geri alınamaz. Genel Drift/offline cache kararı ayrı bölümde netleşir.

### 7.5. Temizleme, yarış ve servis maliyeti

- Başarılı commit/remove sonrası eski object'ler yalnız güncel pointer artık o objeyi işaret etmiyorsa ve generation eşleşmesi varsa güvenilir işçi ile silinir. Eski stage geçersizleşince erişime açılmaz. Yarı kalmış, reddedilmiş veya iptal edilmiş staging için önerilen fiziksel cleanup üst hedef 24 saat: scheduler yaş, rezervasyon, generation ve işlem durumunu kontrol edip artık kullanılmayan nesneyi kaldırır. 15 dakika upload yetkisi kesin sınırdır; 24 saat temizlik operasyon hedefidir, kesin fiziksel silme garantisi veya herkese açık okuma süresi değildir. Platform lifecycle/deletion gecikmesi, bucket soft-delete/version retention ve yedek politika doğrulaması ayrı release gate. Published object prefix için yaş bazlı kör otomatik silme yok.
- Hesap silme job'ı tüm `users/{uid}/avatar_staging/` ve `/avatars/` prefix'lerini, tarihî güncel olmayan nesneleri ve bugün geçerli pointer'ı envantere dahil eder. İşlem öncesi DELETING erişim reddi; yeni upload/commit hiçbir şekilde kabul edilmez; eski worker generation, lease/iş ve kullanıcı durumunu kontrol eder. Son kontrol Storage'daki aktif nesneleri ve bekleyen üretim durumunu doğrular. Soft-deleted kopyaların kesin saklama süresi canlı proje planı/politikasında ayrıca belirlenir.
- Storage Rules istemci için, GCS IAM güvenilir backend için ayrı katmandır. Bucket private; herkese açık IAM/ACL, herkese açık link, admin servis key'i, geliştirici makinesinden sabit ortak credential repo'da yok. Storage Rules–default Firestore entegrasyonu, ilgili kısıtlı servis erişimi, izinli request.resource metadata ve gerçek upload/preview davranışı kurulum promptu/ayrılmış test ortamında kontrol edilir. Firebase plan/bölge/masraf henüz onaylanmış sayılmaz. Çağrı sayısı, görüntü boyutu, 5/saat limiti, quota ve izleme maliyet testiyle ölçülür.

### 7.6. Taslak kabul testleri

| Kimlik | Senaryo | Beklenen |
|---|---|---|
| SEC-STORAGE-TC-001 | Aktif doğrulanmış USER, geçerli rezervasyon, doğru UID/path, 1–5 MiB JPEG/PNG stage upload | Yalnız yeni staging nesnesi oluşturulur. |
| SEC-STORAGE-TC-002 | Auth yok; USER başka UID; APP_ADMIN, SUSPENDED, DELETING, doğrulanmamış veya eski auth_time | Stage create ret. |
| SEC-STORAGE-TC-003 | Rezervasyon eksik, sona ermiş, farklı uploadOperationId veya silme lock | Stage create ret. |
| SEC-STORAGE-TC-004 | Boş, 5 MiB üstü, yanlış MIME veya yasak istemci metadata | Ret. |
| SEC-STORAGE-TC-005 | İstemci stage get/list/overwrite/delete; published get/list/create/update/delete; bilinmeyen yol | Her rol için ret. |
| SEC-STORAGE-TC-006 | Beş başarılı begin, altıncı aynı UTC saatinde; aynı begin tekrarı | İlk 5 yeni rezervasyon kabul, altıncı RATE_LIMITED; tekrar ekstra sayım yapmaz. |
| SEC-STORAGE-TC-007 | MIME JPEG ama sahte/bozuk dosya; çok büyük decode veya çoklu frame | INVALID_AVATAR; mevcut pointer aynı. |
| SEC-STORAGE-TC-008 | Geçerli EXIF-GPS ve orientation içeren JPEG, transparan PNG | Doğru yön, beyaz flatten, sRGB JPEG, en-boy korunur, ≤512×512 ve ≤256 KiB; PII metadata yok. |
| SEC-STORAGE-TC-009 | Pointer update'de ağ/transaction/dış write hatası, aynı commit UUID tekrar | Eski pointer geçerli veya tek güvenilir yeni pointer; yinelenen yan etki yok. |
| SEC-STORAGE-TC-010 | Daha yeni begin/remove/hesap askısı sırasında eski commit geç döner | Eski fotoğraf pointer'a dönmez; yeni işlem veya kapalı durum korunur. |
| SEC-STORAGE-TC-011 | SELF/duel/league/tam exact username yetkili güncel avatar isteği | Sadece sınırlandırılmış JPEG Base64/metadata; public URL veya token yok. |
| SEC-STORAGE-TC-012 | Başka UID/path biliniyor ama aktör bağlamı yetkisiz; hedef silinmiş/askıda | Fotoğraf byte'ı yok, güvenli ret/fallback. |
| SEC-STORAGE-TC-013 | Beklenen path eski ya da current avatar null | STALE/UNAVAILABLE, byte yok; eski sürüm yayınlanmaz. |
| SEC-STORAGE-TC-014 | Hesap değişimi/çıkış ve geciken avatar yanıtı; 5 dakika cache sınırı | Başka hesaba/bağlama gösterilmez; disk cache yok; yeniden yetkili okuma. |
| SEC-STORAGE-TC-015 | Staging TTL ve generation kontrollü sahibi kalmayan eski nesne temizliği | Geçerli güncel pointer/rezervasyon korunur; sahipsiz dosya güvenli kaldırılır. |
| SEC-STORAGE-TC-016 | DELETING hesap için prefix envanteri, gecikmiş worker/restore yarışı | Yeni avatar veya private erişim yok; ilgili aktif nesneler kaldırılır. |
| SEC-STORAGE-TC-017 | Üretilmiş avatar bucket/metadata anonim erişim denemesi, public URL/token kontrolü | İzinli backend DTO dışında erişim yok; anon ve eski tokenlı link yayınlanmamış. |

Bunlar henüz çalıştırılmış testler değildir. Emülatör ve gerçek Firebase Storage test ortamı şartları, resim işleme/decode testleri ve IAM/plan/geri yükleme kontrolleri PDD-08 ve uygulama promptlarında tamamlanacaktır. Yeni `beginMyAvatarUpload`, `getProfileAvatar`, iki alan ve avatar read sözleşmesi proje sahibi tarafından onaylandı; PDD-04/11 belge tamamlanırken uyumlaştırılır.

## 8. Yerel önbellek, Drift ve çevrimdışı devam güvenliği — ONAYLANDI

Kaynak: PDD-03 Bölüm 9, PDD-11 Bölüm 6.8, 3.6, 11.6, PDD-05 Bölüm 9 ve UI-PROFILE-005; MOD-PRACTICE ve MOD-SYSTEM. Onaylı ürün kuralı korunur: yalnız online oluşturulmuş ve cihazda uygun soru paketi bulunan mevcut bireysel test çevrimdışı ilerleyebilir. Yeni test, düello ve AI işlemi offline oluşturulamaz; doğru cevap ve istatistik için Firestore/güvenilir backend otoritedir. Proje sahibi 27 Aralık 2026 tarihinde süreli offline yetki, veri sınıfları, şifreli yerel kalıcılık, kesin sync/yeniden deneme ve çıkış temizliği kararlarını onayladı.

### 8.1. Yerel veri sınıfları (önerilen)

| Veri | Depolama ve sınır | Çevrimdışı kullanım |
|---|---|---|
| İzinli aktif bireysel test soru paketi, questionId/versionId ve sırası (1–10), yerel bekleyen cevap/advance | UID'ye özel şifreli Drift; en fazla bir izinli aktif test paketi. | 8.2 süresi/koşulları geçerliyse mevcut teste devam; yeni oturum oluşturulamaz. |
| Önceden güvenilir sunucu tarafından LOCKED edilmiş kendi bireysel cevap ve açıklaması | Yalnız mevcut izinli test paketiyle ilişkili, şifreli Drift. | Yalnız daha önce online gerçekten izin verilen pozisyon; offline kilitlenmiş yeni cevabın doğru sonucu/AI yok. Geri çekilme durumunda temizlenir. |
| Kendi ana sayfa, profil, istatistik, rozet ve geçmiş özetleri | Aynı UID ve ekran bağlamına özel yalnız bellek; en fazla 15 dk son güvenilir okuma. E-posta, ham kişisel detay, özel cevap incelemesi, admin DTO, yabancı ham profile içermez. | Varsa son kabul edilen izinli özet, açık güncel değil uyarısıyla readonly; yoksa güvenli offline boş/hata durumu. Yeni güvenilir lig/istatistik/seri gösterilmez. |
| Katalog ve app_config | Hassas olmayan veriler yalnız bellek; en fazla 15 dk görsel referans, eski config yetki kararı değildir. | Katalog bilgi amaçlı görülebilir; yeni eylem/izinli olmayan işlem başlatmaz. |
| Avatar | Bölüm 7.4: aynı UID/bağlam/versiyonda yalnız bellek, en fazla 5 dk. | Yeni indirme yok; geçerli mevcut görsel veya varsayılan. |
| Düello aktif soru, rakip cevap, soru çözüm bankası, AI açıklama/istek sonucu, bildirim özel detay, admin panel verisi | Yalnız online izinli aktif ekran belleği. Kalıcı Drift/cache yok; UI kapanışında/erişim kaybında temizlenir. | Yeni aktif düello işlemi, offline kilitleme ve AI yok; süre sunucuda devam eder. |
| Firebase Auth/FCM | SDK oturum/token mekanizması; özel uygulama token/parola deposu oluşturulmaz. | Yerel Auth durumu tek başına yeni online işlem yetkisi vermez. |

Android/iOS Firestore SDK'nın varsayılan disk persistence özelliği ilk sorgu/listener kurulmadan önce kapatılır (izinli beş doğrudan katalog türü için dahi ayrı kalıcı ikinci veri deposu oluşturmayız). Online başlangıç yetki/config kontrolü cache hit ile başarılı varsayılmaz; gerekli server verisi ve kesin callable yanıtı kullanılır. Admin Web Firebase Auth state'i hariç kişisel veri/DTO için tarayıcıda persistent localStorage, IndexedDB, service worker veya disk cache oluşturmaz. Drift tek kontrollü uygulama yerel veri kaynağıdır. Bellekteki snapshot'lar erişim reddi, UID değişimi, ilgili TTL veya ekran bağlamı değiştiğinde geçersiz kılınır; eski `Future` callback'i yeni UID'ye yazamaz.

### 8.2. Çevrimdışı çalışma yetkisi ve süre

- İlk izin yalnız online `getSessionState=READY`, normal güncel sistem config/contract kontrolü ve kendi ACTIVE testine ait başarılı `getPracticeOfflineBundle` ile açılır. API başarılı üst zarfındaki güvenilir `serverTime` (UTC) izin çapasıdır; istenen oturum ID, UID, installationId, güncel auth_time, server snapshot, configVersion ve bundle versiyon bilgisi aynı yerel kayıtta bağlanır. Yeni bir backend oturum/puan kaynağı veya ayrı JWT üretilmez. Offline lease yalnız UI/cihaz kullanımı sınırıdır; backend sync sırasında bağımsız tüm kontroller uygulanır.
- **Öneri:** her geçerli online bundle yenilemeden sonra en fazla 24 saat yerel offline çalışma. Monotonic süre ölçümü platformda uyku süresini de kapsayacak şekilde sağlanır; çapa başarılı online isteğin monotonik başlangıç anıdır (gecikme süreyi uzatmaz). `<24 saat` izinli, 24 saat ve sonrasında yeni yerel cevap/advance kapalı; yeni geçerli online doğrulama ve bundle ile yenilenebilir. Cihazın duvar saati veya saat dilimi değiştirilmesi yetkiyi uzatamaz. Cihaz saatine göre seri, gün veya sonuç yazılmaz.
- **Önerilen ilk sürüm güvenlik sınırı:** cold-start/reboot veya güvenilir monotonic çapanın kaybolduğu süreç yeniden başlatmasında internet yoksa yeni yerel cevap girişi açılmaz. Aynı UID'nin şifreli bekleyen cevapları kaybolmaz; kullanıcı internetle oturumunu ve bundle'ı tekrar doğrulayana kadar “Devam etmek için internete bağlan.” durumu. Sadece background/foreground dönüşü ve aynı süreç içinde geçerli monotonic çapa/UID/installation mevcut olduğunda devam mümkündür. Böylece reboot/clock manipülasyonuyla her açılışta 24 saat uzatma yapılmaz. Bu sınırlama daha önceki online geçerli oturum koruma davranışını değiştirmez. İleride doğrulanabilir platform boot sürekliliğiyle cold-start offline desteği ayrı onayla eklenebilir; şartlar belirsizken ajan kendi varsayımıyla açamaz.
- Süre bittiğinde pending kayıtlar otomatik silinmez; aynı doğrulanmış UID yeniden online olunca kabul edilebilen cevaplar sunucuya eşitlenebilir. TTL yeni yerel işlemin izin sınırıdır, daha önce güvenli saklanmış cevapların kabulünü tek başına geçersiz kılmaz. Sunucu oturumun hâlâ ACTIVE olması, sürüm/indeks/sahiplik/hesap ve iş kurallarıyla ayrı karar verir. Bilinmeyen/kaybolan mevcut yerel kimlik, yetkisiz Auth oturumu veya değişen UID ile hiçbir özel cache açılmaz.
- Ağ yokken yönetici askısı veya kaynak soru geri çekmesi anında cihazda gözlemlenemez; yalnız önceden verilmiş paket temelinde sınırlı süre devam mümkün. Bağlantı döndüğünde önce güvenilir kimlik, hesap ve sonra içerik/oturum durumu doğrulanır. SUSPENDED/DELETING/SESSION_INVALID ise kuyruk gönderilmez, korumalı ekran ve özel yerel veriler kapatılır. Offline çalışma ile güvenlik kontrollerini atlatma, tam hile önleme, uzaktan anlık fiziksel cache silme veya root/jailbreak saldırganına karşı mutlak güvence iddiası yok.

### 8.3. Şifreli yerel veritabanı ve anahtar yaşam döngüsü

- Drift `NativeDatabase`/SQLite şifreli backend ile kullanılır; güncel resmi Drift belgelerindeki `sqlite3mc` (SQLite3MultipleCiphers) encrypted native executor önerisi esas alınır. PDD-10 v1.0 Bölüm 5 şifreli native backend için aday sürümleri belirler; kesin lock ve cipher konfigürasyonu Flutter kurulum promptunda doğrulanır; uyuşmayan sürümde şifresiz SQLite'a dönülmez. Uygulama release dahil runtime cipher desteğini doğrular, doğru anahtarla test ve yanlış anahtarla açılamama kontrolü yapar. `assert` tek başına güvenlik kapısı değildir. İlk sürüm şifreli veriyle başlar; şifresiz üretim veritabanı oluşturulmaz. WAL/SHM/journal/temp dosyaları da güvenli private dizin ve şifreli backend doğrulaması kapsamındadır.
- Her installation/UID için ayrı şifreli DB ve kriptografik güvenli rastgele 256 bit anahtar. Android Keystore ile korunan secure storage ve iOS Keychain `ThisDeviceOnly` / cihaz unlocked erişimi tercih edilir. Anahtar kaynak kodunda, SharedPreferences, env dosyası, düz SQLite, analytics, crash raporu veya log'da bulunmaz. Yerel DB dosya adı/anahtar referansı UID+installation ile güvenilir ayrıştırılır; başka hesap veya yedekten gelen dosya varsa doğru owner ve installation kaydı olmadan açılmaz. Başka UID verileri aynı UI'ya sorgulanmaz. Yeni kurulum eski anahtar/dosya artığını kimlik izni varsayarak kurtarmaz. Özel dosya ve anahtarlar Android cloud backup/device transfer ve iOS uygulama backup'ından hariç tutulur; platform davranışı gerçek cihazlarda doğrulanır.
- Anahtar yok, cipher kontrolü hatalı, şema bozuk veya migrate başarısız: özel veriyi düz formatta açma/dump yok; güvenli hata, yeni veri yaratıp bekleyen cevapları sessiz silme yok. Kullanıcıya yerel kayıt erişilemiyor ve online geri dönebileceği güvenilir kayıt bilgisi gösterilir; veri temizleme ayrı açık onay veya zorunlu güvenlik politikasıyla. Uygulama çalışması için internet dahil güvenli fallback mümkünse kullanılabilir, offline devam başarısı uydurulmaz. Şifreleme cihazın tam kontrolünü ele geçiren kişiye karşı mutlak güvence değildir.
- Taslak yerel tablo alanları (Firestore envanter sayısına dahil değildir):
  - `offline_sessions`: ownerUid + installationId + sessionId (tek güncel paket), course/topic ve server snapshot metadata, actualCount, excludedQuestionIndexes, lastConfirmedIndex/phase, lastLocalIndex/phase, bundle serverTime/configVersion, local lease anchor/process marker; explicit local/sunucu alan ayrımı.
  - `offline_questions`: sessionId + questionIndex, questionId/versionId, stem, A–E seçenekleri; yalnız güvenilir online LOCKED response'dan alınan izinli lockedAnswer alanları ayrı nullable map. Offline bekleyen seçimin result/correctOptionKey/lockedAt alanı doldurulmaz.
  - `pending_practice_operations`: unique operationId, ownerUid+installationId+sessionId, artan ordinal, kind SUBMIT/ADVANCE, PDD-11'in izinli ve değişmez canonical payload'ı, durum PENDING/IN_FLIGHT/ACKNOWLEDGED/REJECTED, güvenli hata kodu. Yerel zaman yalnız diagnostik/UI sıra için, güvenilir istatistik kaynağı değildir. Constraints, migration ve kesin Dart sınıf isimleri uygulama promptunda sabitlenir.

### 8.4. Ağ geri geldiğinde senkronizasyon sırası

1. Önce Firebase oturumunu güncelle, `getSessionState` ve sistem erişim kontrolünü çağır. UID/installation değişikliği, askıya alma, silme, role mismatch, iptal edilmiş Auth veya erişim reddinde sync yok; ilgili kişisel veri güvenli kapatılır. Geçici ağ hatası yetkili kimlik varsayımı üretmez ve bekleyen kayıtlar korunur. Zorunlu minimum build/bakım ve mevcut oturum devamı kararları PDD-11 11.6'ya göre güvenli şekilde uygulanır; onaysız protokol zorlanmaz.
2. `getPracticeSession` ile güncel owner status, excludedQuestionIndexes, currentIndex/questionPhase ve sunucu kilidini al. Sürümü geri çekilen veya artık izinli olmayan pozisyonun yerel soru/açıklama byte'ları temizlenir; kullanıcının haberi olmadan yeni soru eklenmez. Geri çekilen bekleyen cevap ve ona ait ilerleme server kazanımı oluşturmaz; uygun gerçek sonraki index ile uzlaşır. Bütün sorular geri çekildiyse server CANCELLED otoritedir. Terminal session COMPLETED/ABANDONED/CANCELLED iken yeni mutasyon/yeniden açma yok; yalnız daha önceki kesin kabulü aynı operationId ile doğrulama ve güvenli DTO alınabilir.
3. `pending_practice_operations` sırayı ordinal ASC ile tek işçi ve tek oturumda işler. Bir SUBMIT `submitPracticeAnswer` payload + operationId; uygun ADVANCE yalnız önceki pozisyonun gerçek backend kilidi onaylandıktan sonra `advancePracticeQuestion` aynı değişmez UUID ile. Offline ileri aksiyonunda SUBMIT ve ADVANCE kayıtları doğru sıra ile atomik oluşturulur/ilerletilir, son soruda sonuç aksiyonu da normal advance sözleşmesine bağlıdır. Cevabı değiştirme, yeniden sıralama veya bir eksik cevabı atlayıp farklı konudan doldurma yok.
4. Her kabul, normal server referans/owner/currentIndex/phase/version/işlem kontrollerine tabidir. Başarılı aynı operationId veya PDD-11'in aynı seçimli önceki kilitli cevap idempotent sonucu, güvenli ACKNOWLEDGED olur; yerel doğruluk/sayaç yalnız güncel güvenilir DTO ile yenilenir. Kaybolan yanıtta aynı kimlik ve payload tekrar; eski başarılı yanıt bugünkü server state üzerine yazılmaz. Bir başka cihaz önceden farklı seçim kaydettiğinde sunucu kabulü otorite (ANSWER_ALREADY_LOCKED). Aynı cevap daha önce başka cihazdan kabul edilmişse server ile eşleştikten sonra çoktan gerçekleşmiş advance tekrar uygulanmaz. Yabancı/eksik/geri çekilen oturum bilgisi güvenli ret; kesin durum için refetch yapılır.
5. INVALID_STATE/çakışma durumunda otomatik sonraki kayıtları zorla gönderme; güncel server state'i al. Uyumsuz suffix gönderimi durdurulur, kullanıcıya “Başka cihazda yapılan değişiklikler nedeniyle bazı yerel cevapların kaydedilemedi.” veya içerik geri çekme için uygun mesaj gösterilir. Hangi yerel kayıtların kabul edilmediği güvenli kendi oturum durumuyla açıklanır. Reddedilmiş kayıtları ve çakışmalı suffix'i gösterilen açıklama ile kullanıcının onaylı atma/online devam kararı sonrasında temizle; güvenlik nedeniyle kimliğe erişimi kapalı olan durumda açıklamaya kişisel veri eklemeden özel veriyi zorunlu temizle. Geçerli geri çekme pozisyonu için salt o pozisyon ve güvenli ilerleme kaydını atla, sonraki geçerli kayıt server index/phase ile eşleşiyorsa işlenebilir. Hiçbir kaydı BLANK/WRONG diye uydurma.
6. Geçici ağ/UNAVAILABLE için aynı operationId ve payload; önerilen foreground retry gecikmeleri 1, 2, 4, 8, 16, ardından üst sınır 30 saniye; bağlantı yokken işçi bekler, RATE_LIMITED güvenilir retryAfter sınırı varsa önce onu uygular. Auth/izin/iş kuralı retleri kör retry edilmez. Süre/timeout sonucu belirsizken ikinci mantıksal işlem oluşturulmaz. Kullanıcı güvenli manuel tekrar deneyebilir. Oturum kapanır/hesap değişirse eski işçi durur; geç yanıt, UI ve encrypted DB bağlamını yeniden doğrulamadan uygulanmaz.
7. Başarılı eşitlemede sunucu özetini tekrar al, sonuç/puan/seri yalnız bu özete göre göster. Onaylı gün kuralı: nonblank offline cevap ilk server kabulünün Europe/Istanbul gününü etkiler. Örnek dün offline seçilen cevap bugün kabul edilirse bugüne işlenir. Terminal/başarılı sync sonrası yerel test bundle ve pending kayıtlar artık gerekli değilse silinir; merkezi sonuç geçmişte kalır. Offline son sorular işaretlenmiş olsa bile “test tamamlandı” veya doğru/yanlış kesin sonucu backend kabul etmeden gösterilmez.

### 8.5. Çıkış, güvenlik sonucu kapatma ve cihaz bağları

- Normal online/offline çıkışta bekleyen, sunucuca henüz kabul edilmemiş cevap varsa sayısı ve PDD-05 uyarısı gösterilir: “Henüz eşitlenmemiş cevapların var. Çıkarsan bu kayıtlar kaybolabilir.” Kullanıcı vazgeçebilir; online ise önce sync deneyebilir (başarı varsayılmaz). Buna rağmen çıkışı onaylarsa yerel cevaplar gerçekten silinir; başka UID veya yeniden girişte geri getirme garantisi yok. Daha önce kabul edilmiş sunucu cevapları/geçmiş korunur. Çıkış offline iken bloklanmaz.
- Onay/kimlik zorunlu kapanışında önce yerel işlem/route erişimini kapat, sync işçilerini ve listener'ları iptal et, uid-context belleği/Flutter image cache'lerini temizle, özel Drift bağlantılarını kapat ve şifreleme anahtarını secure storage'dan kaldır, DB + yan dosyaları temizle; dosya kaldırma başarısızsa yeni hesabın açamayacağı duruma getir ve güvenli cleanup ile devam et. Firebase Auth signOut ve giriş routeta stack replace. Güvenli anahtar ve dosya temizliği, flash depolamada fiziksel geri dönüşsüz byte yokluğu iddiası değildir. Bir sonraki hesap için yeni anahtar ve ayrılmış UI state. İşlem çakışmalarında eski owner ve yeni owner anahtarını yanlış silme yok.
- Güvenilir ACCOUNT_SUSPENDED/ACCOUNT_DELETING/SESSION_INVALID veya UID değişimi tespitinde otomatik güvenli kapatma/temizlik; pending cevaplar sunucuya gönderilmez. Hesap geri açılınca eski iptal edilmiş çalışmayı restore etmek yok. Henüz aynı UID için yalnız 24h offline grant sona ermiş, process kapanmış veya geçici ağ hatası olmuşsa kimlik kalıcı iptal sayılmaz ve şifreli pending kayıtlar tutulur. Cihaz OS erteleme/force-close durumunda güvenli giriş guard, saklanmış eski işlem state'ini otomatik yetki olarak kullanmaz.
- Online logout'ta PDD-11 `unregisterDeviceToken` ile ilgili kurulum yalnız geçerli session'da kaldırılır; yalnız mevcut cihaz, diğer cihazların oturumu korunur. Offline logout'ta eski Auth parolası/tokenı sırf FCM temizliği için saklanmaz; lokal generic temizleme işaretiyle FCM auto-init kapatma ve SDK deleteToken güvenilir şekilde mümkün olan ilk bağlantıda denenir (platform davranışı test edilir); yeni kayıttan önce eski/yeniyi karıştırmayan global push_token_bindings kontrolü uygulanır. SDK/FCM veya sunucuda önceki gönderilmiş OS bildirimini geri çekme ya da offline logout anında sunucu bağını silme garantisi yok; tıklandığında yeni oturuma eski korumalı hedef açılamaz. Sunucu stale token telafisi/TTL ve push getirme-idempotency ayrıntısı operasyon sözleşmesinde netleştirilir.

### 8.6. Taslak kabul testleri

| Kimlik | Senaryo | Beklenen |
|---|---|---|
| SEC-OFFLINE-TC-001 | Yeni bireysel test/düello/AI offline, önceden bundle yok | Yeni işlem başlatılmaz. |
| SEC-OFFLINE-TC-002 | Geçerli same-process UID/installation bundle, ağ kesilir | Sadece mevcut test soruları ve geçerli sıraya göre seçim/boş/advance; yeni çözüm/AI yok. |
| SEC-OFFLINE-TC-003 | Grant yaşı 23:59:59 ve tam 24 saat; cihaz saati geri alınır | İlki diğer şartlarla izinli, 24 saat yeni yerel cevap kapalı; saat değişikliği süre uzatmaz. |
| SEC-OFFLINE-TC-004 | App cold-start/reboot offline ve şifreli pending var | Yeni cevap yok; aynı UID'nin pending kayıtları online doğrulamaya kadar korunur. |
| SEC-OFFLINE-TC-005 | Önceden hiç kilitlenmemiş soru; Drift dosyası/DTO incelenir | Doğru cevap, kaynak açıklama, AI veya rakip soru anahtarı yok. |
| SEC-OFFLINE-TC-006 | Release build'de cipher çalışmıyor, yanlış anahtar veya başka UID/installation | Özel cache açılmaz; plaintext fallback/başka hesaba sızıntı yok. |
| SEC-OFFLINE-TC-007 | Firestore disk persistence ve OS backup/disk DB, sürüm testi | İkinci persistent cache yok; özel dosyalar/anahtar backup dışı ve şifreli. |
| SEC-OFFLINE-TC-008 | Cevap kilidi ve ileri sırayla; ağ geri gelir, yanıt kaybolur | Önce guard; aynı UUID/payload ile sırayla sync, tek sunucu kabulü ve sayaç. |
| SEC-OFFLINE-TC-009 | İki cihaz aynı pozisyonda farklı cevaplar | İlk server kilidi geçerli; uyumsuz suffix otomatik yollanmaz, açık geri bildirim. |
| SEC-OFFLINE-TC-010 | Offline paket soru sürümü geri çekilir | Reddedilen pozisyon puan/istatistik üretmez; içerik temizlenir, eksik soru eklenmez. |
| SEC-OFFLINE-TC-011 | SUSPENDED/DELETING veya iptal Auth, ağ geri gelir ve bekleyen cevap var | Sync yok; zorunlu güvenli özel veri kapanışı. |
| SEC-OFFLINE-TC-012 | Offline son cevap seçilir | Server onayı gelene dek kesin doğru/yanlış, tamamlanma veya kazanım yok. |
| SEC-OFFLINE-TC-013 | Dün seçilen cevap bugün ilk kez kabul edilir | İlk kabulün Europe/Istanbul günü, cihaz tarihi veya önceki gün değil. |
| SEC-OFFLINE-TC-014 | Pending varken çıkış onayını iptal / sonra onayla | İptalde veriler kalır; onayda eski UID verisi anahtarıyla temizlenir, merkezi kabul edilmiş veri korunur. |
| SEC-OFFLINE-TC-015 | Offline logout, eski push sonra gelir; başka hesap giriş yapar | Eski kişisel route/veri açılmaz; önceki OS push teslimi geri alınamaz; token temizleme ve yeni bağ güvenli. |
| SEC-OFFLINE-TC-016 | UID değiştikten sonra eski Future/worker cevabı gelir | Yeni UI veya DB'ye yazılmaz. |
| SEC-OFFLINE-TC-017 | Bellek profil özeti 15 dk sınırı; avatar 5 dk sınırı | Süresi dolmuş cache güncel/erişilebilir gösterilmez; diske özel DTO yazılmaz. |
| SEC-OFFLINE-TC-018 | Ağ tekrar kesilir veya geçici provider hatası | Aynı operation ID, güvenli bekleme/tekrar; kalıcı oturum iptali uydurulmaz. |

Bunlar uygulanmış veya çalıştırılmış testler değildir. Gerçek Android/iOS release build, Drift cipher/migration, boot/monotonic/süre, UID değişimi, OS backup, Firebase Auth/cache ve FCM davranışı PDD-08/uygulama promptu release gate'idir. 24 saat, cold-start offline, 15 dakika bellek, encryption ve sync/çıkış kararları onaylandı; PDD-03/11 ve UI değişiklikleri belge tamamlanırken uyumlaştırılır.

## 9. Karine Admin Web — ilk sürüm temel güvenlik kapsamı

Proje sahibi 27 Aralık 2026 tarihinde Admin Web'in detaylı giriş/oturum mimarisinin bu aşamada gereksiz olduğunu belirtmiştir. Bölüm 2 ve PDD-11 Bölüm 12'de onaylanan ayrı yönetim paneli ve yetki sınırları korunur; önceki v0.8 önerisindeki zorunlu TOTP, özel süreli server session altyapısı, nonce ve ek admin oturum API'leri ilk sürümden çıkarılmıştır. Admin paneli prototip/MVP düzeyinde tutulur; ileride gerçek kişisel verilerle üretime geçmeden ek güvenlik önlemleri ayrı karar olarak değerlendirilir.

### 9.1. İlk sürüm

- Ayrı yönetici hesabı, yetkili Firebase Auth kurulum işlemiyle ve server-managed `users.role=APP_ADMIN` olarak oluşturulur. Bölüm 2 ve 5.1'deki güvenilir rol rezervasyonu/normal kayıttan ayrım korunur. Admin Web e-posta/şifre girişini ve doğrulanmış e-posta şartını kullanır; açık yönetici kaydı, istemciden rol atama veya normal USER hesabını admin yapma özelliği yoktur.
- Firebase SDK'nın standart e-posta/şifre oturum yönetimi kullanılır. Önerilen basit web yöntemi `browserSessionPersistence` (mevcut tarayıcı sekme/oturumu kapsamında; kalıcı “beni hatırla” yok). Firebase SDK oturum bilgisi dışında elle token deposu, nonce, özel admin session koleksiyonu/alanı veya session açma/yenileme API'si eklenmez. Çıkış Firebase signOut ve özel ekran state/cache temizliği ile yapılır; istemci kapanışının server tokenını anında her yerde iptal ettiği varsayılmaz.
- Her admin callable için doğrulanmış Firebase kimliği, güncel e-posta doğrulama, iptal kontrolü, mevcut ACTIVE APP_ADMIN rolü, minAuthTimeSec ve ilgili endpoint'in yetki kapsamı server'da doğrulanır. Web rota guard yalnız UI içindir. Admin Web Firebase Admin SDK/secret içermez ve doğrudan Firestore/Storage iş verisi okuma veya yazma yetkisi yoktur (Bölüm 6/7); yalnız PDD-11'deki yetkili ve sınırlı DTO'ları kullanır. Duyuru, rapor, kullanıcı durumu ve config mutasyonları mevcut admin_audit_logs sözleşmesine göre denetlenir.
- Giriş ve yetkisiz erişim hataları güvenli genel mesajla gösterilir. Parola, token, kişisel DTO veya sağlayıcı anahtarı log/URL/uygulamaya ait kalıcı tarayıcı cache'inde saklanmaz. Dinamik rapor, gerekçe ve duyuru metni plain text. Üretim yayınında HTTPS ve doğru Firebase authorized domains zorunlu; kesin hosting yapılandırması ayrı kurulum görevi.

### 9.2. Daha sonraki sürüm (ilk sürüm uygulama kapsamı dışında)

- TOTP/MFA ve Identity Platform yükseltmesi, özel idle/absolute session timeout, tek eşzamanlı admin oturumu ve hassas admin mutasyonları için step-up reauth.
- Gelişmiş admin hesap recovery, yönetici parola politikası ve ayrıntılı tarayıcı güvenlik sertleştirmesi. Proje sahibinin üretim öncesi güvenlik incelemesine sunulur; şimdilik yeni ücretli yükseltme veya servis ayarı yapılmaz. Kullanıcı hesabı silme için Bölüm 3.5'teki USER recent reauth şartı ise korunur, admin sadeleştirmesinden etkilenmez.

### 9.3. Asgari güvenlik kabul testleri (taslak)

| Kimlik | Senaryo | Beklenen |
|---|---|---|
| SEC-ADMIN-TC-001 | Normal USER web girişini/yetkili admin çağrısını dener | Yönetim yetkisi ve kişisel yönetim verisi yok. |
| SEC-ADMIN-TC-002 | E-postası doğrulanmamış, SUSPENDED, eksik profilli veya iptal edilmiş admin hesabı | Korunan API ve ekran erişimi reddedilir. |
| SEC-ADMIN-TC-003 | Geçerli doğrulanmış ACTIVE APP_ADMIN izinli admin API çağırır | Yalnız tanımlı yönetim DTO'su/işlem kapsamı. |
| SEC-ADMIN-TC-004 | APP_ADMIN doğrudan Firestore/Storage özel veri okuma ya da yazma dener | Ret. |
| SEC-ADMIN-TC-005 | Admin çıkış yapar, geri tuşu veya eski rota ile paneli açmaya çalışır | Yerel özel state yok; yeniden geçerli kimlik ve yetki şartı. |
| SEC-ADMIN-TC-006 | Geçerli yetkili yönetim mutation, tekrar işlem ve denetim kaydı | Tek mantıksal değişiklik ve tek audit kaydı; izinli olmayan işlemde başarı oluşmaz. |

Testler henüz çalıştırılmadı. v0.8'deki `adminSession` alanı, `adminOpenSession`, `adminGetSessionState`, `adminEndSession` ve ortak admin payload'a nonce ekleme önerileri ilk sürüm uygulama promptlarına aktarılmaz. Basit admin girişinin bu sürümde kullanılması güvenlik sertifikasyonu veya gerçek kişisel verilerle üretime hazır olma iddiası değildir.

## 10. Operasyonel güvenlik — ONAYLANDI

Proje sahibinin 27 Aralık 2026 tarihli devam yönlendirmesi Bölüm 10 kararlarına onay olarak kaydedildi. İlk sürüm için belirlenen sınırlar; yeni harici backend, yeni koleksiyon, gelişmiş admin oturum sistemi veya canlı servis kurulumu gerektiren bir karar değildir. Amaç istemci/hesap taklidini zorlaştırmak, ücretli AI çağrılarını ve kullanıcıya gönderilen davetleri korumak, test ile gerçek kullanıcı verisini birbirinden ayırmaktır.

### 10.1. Firebase App Check

- Firebase Auth kullanıcı kimliğini, kanonik rol/sahiplik kontrolleri iş verisine erişim yetkisini, App Check ise uygulama örneğinin doğruluğuna ilişkin ek sinyali sağlar. Bunlardan biri diğerinin yerine geçmez. Geçerli App Check tokenı kullanıcı, rol veya belirli cihazın fiziksel sahibi olduğunu kanıtlamaz.
- Flutter Android release için Play Integrity; iOS release için App Attest ve desteklenmeyen cihazlarda SDK'nın desteklediği DeviceCheck fallback önerilir. Entegrasyon promptunda seçilen FlutterFire sürümüne göre kesin provider ayarı doğrulanır. Android dağıtım kanalı ve iOS gerçek cihazı ile uyumluluk test edilir; yalnız debug başarısı release kabulü değildir.
- Local Emulator Suite/CI güvenlik testleri üretim attestation servisine bağımlı olmaz. Ayrı dev projesiyle yapılan gerçek Firebase entegrasyonunda gerektiğinde yalnız dev'e kayıtlı debug provider kullanılır. Debug token gizlidir, Git'e veya release build'e eklenmez; prod'da debug provider/fallback bulunmaz.
- Online geliştirme ortamında geçerli istemcilerin erişimi ve eksik/geçersiz token davranışı doğrulandıktan sonra, gerçek kullanıcı yayını öncesi Firestore ve Storage için ürün bazında, yalnız mobil kullanıma açık callable işlevler için fonksiyon bazında App Check enforcement açılır. Anonim mobil config okuması Auth açısından anonim kalabilir ancak enforcement açıkken geçerli App Check gerektirir. Web admin ve mobilin gerçekten ortak kullandığı bir callable varsa yalnız istemcinin platform beyanına göre bypass yapılmaz; gerçek rol ve sözleşme üzerinden mobile ait çağrıda geçerli App Check koşulu doğrulanır. Admin Web'in mevcut temel Auth/role guard'ı değişmez; ayrı web App Check kararı üretim hazırlığında değerlendirilir.
- App Check SDK kurulumu, ölçüm ve geçerli/geçersiz gerçek cihaz çağrıları doğrulanmadan enforcement açılmaz. Firebase Authentication servisindeki App Check ayrıca seçilip doğrulanmadıkça açık kabul edilmez. Eksik/geçersiz App Check olan korumalı kaynak isteği reddedilir; başarılı Auth, Firestore Rules veya istemci route guard bu reddi aşamaz. Bu ek katman tek başına otomasyon, sahte istemci veya maliyet saldırılarına tam önleme garantisi vermez.

### 10.2. Basit istek ve kota sınırları

PDD-11 uygulama kuralları (AI 5 kullanım/gün, avatar yükleme rezervasyonu 5/saat, 3 aktif arkadaş düellosu, 1 ranked eşleştirme) korunur. Aşağıdaki öneri bunlara ek olarak yalnız riskli çağrıları sınırlar. Sunucu sayaçları istemcinin bildirdiği zaman, IP, installationId veya UID ile değil doğrulanmış çağıran UID ve güvenilir UTC sunucu saatiyle kontrol edilir.

| İşlev | Çağıran USER başına sınır | Sayım |
|---|---|---|
| findDuelOpponent | 20 / dakika | Geçerli biçimli tam username araması; bulunmayan hedef dahil |
| createDuelInvitation | 10 / saat | Başarıyla oluşturulan farklı yeni davetler; aynı operationId ve yeniden dönen önceki başarı sayılmaz |
| requestAiExplanation | 10 / dakika | Kabul edilmiş farklı yeni mantıksal istekler; cache hit ve daha sonra başarısız olan kabul edilmiş istek dahil; aynı operationId tekrar sayılmaz |
| getProfileAvatar | 30 / dakika | İzinli kullanıcıdan geçerli biçimli istek; hedef bulunmasa veya erişilemiyor olsa da sayılır |

- Veritabanında yalnız mevcut users/{uid} belgesine server-managed `abuseWindows` map'i eklenir; ilk değer {}. Sabit anahtarlar `opponentLookup`, `duelInvite`, `aiRequest`, `avatarRead`; her dolu anahtar {windowStartSec: integer, count: integer} içerir. Serbest kullanıcı tanımlı anahtar, büyüyen geçmiş liste ya da yeni koleksiyon yok. Kullanıcı silme sırasında alan diğer özel kullanıcı belgesiyle birlikte silinir.
- Pencere başlangıcı floor(serverEpochSec / windowSeconds) * windowSeconds; tam yeni pencere sınırında sayaç sıfırlanır. Limit kontrolü ve geçerli çağrıların sayımı atomik transaction ile yapılır. Okumalar için sayaç, hedef lookup işleminden önce; davet/AI için yeni isteğin kabulüyle aynı transaction'da artar. İdempotent başarılı işlem tekrarında yeni iş üretilmez; yeni pencere bile aynı işlem UUID'sini yeni işlem yapmaz. Geçersiz giriş, rol veya payload doğrulaması iş verisine erişim vermez; bu liste bütün ağ trafiğini sınırladığını iddia etmez.
- Limit dolduğunda yeni ilgili işlem oluşturulmaz; PDD-11 `resource-exhausted / RATE_LIMITED` sözleşmesi ve `retryAfterSeconds` (pencere sonuna kadar kalan tam saniye, minimum 1) kullanılır. İstemci tekrar denemek için kullanıcının eylemini bekler; otomatik yoğun tekrar yoktur. AI günlük kullanım hakkı farklı kurala göre hesaplanır; istek sınırlama nedeniyle başarısız çağrı AI kotasından düşmez. AI durum sorgusu mevcut 2 saniyelik poll kuralına uyar; cevap kilidi, boş cevap ve süreye duyarlı düello cevapları bu ek kota listesine dahil değildir.
- E-posta doğrulama resend için mevcut 60 saniye UX guard ve Firebase Auth sağlayıcı sınırları devam eder; yerel bekleme server-side saldırı engeli olarak sunulmaz. Genel DDoS ve yoğun hatalı isteklerin sınırlanması ileride yayın/ölçek izleme konusu; burada harici rate limiter kurulmaz. Düello lobisi gelen davetler PDD-07 3.2/PDD-11 7.6 onaylı 20 öğe/sayfa ve güvenli cursor; belirli izinli davet detail ilk sayfaya bağlı değildir.

### 10.3. Bildirim gönderim sınırı

- FCM cihaz kaydı, PDD-11 cihaz sahipliği ve tekil global token bağını kullanır. Mobil register/unregister geçerli mobil kullanıcı oturumu ve enforcement aşamasında geçerli App Check gerektirir. SDK tokenı tek başına kimlik veya cihaz sahipliği kanıtı değildir.
- Gönderimden hemen önce hedef UID/kurulumun etkin cihaz kaydı ile güncel global token bağı sunucuda eşleştirilir. Rastgele hedef tokena mesaj gönderen genel istemci API'si yoktur. Geçersiz token hatasında yalnız gönderimin yapıldığı aynı token hâlâ bağlıysa kapatılır; yenilenen token veya başka hesabın kurulumu yanlış kapatılmaz. Offline logout ve önceden teslim edilmiş push sınırları Bölüm 8.5'e tabidir.
- Kullanıcının onayladığı bildirim başlığı ve asıl içerik işletim sistemi bildiriminde gösterilir; yeni bir gizli bildirim modu eklenmez. Push tıklaması korunan veri için yeniden güncel yetki gerektirir. Parola, kimlik tokenı, gerçek e-posta, cevap anahtarı veya özel backend hata ayrıntısı push payload'ına eklenmez.

### 10.4. Anahtarlar, güvenilir servis kimliği ve ortamlar

- Açık Firebase istemci proje yapılandırması (yalnız Firebase servisleriyle sınırlı client API key vb.) gizli backend credential ile karıştırılmaz; güvenlik Auth, Rules, IAM ve App Check ile sağlanır. OpenAI API key, servis hesabı private key, App Check debug tokenı ve diğer gerçek secret'lar Flutter, web, repository, test fixture, CI çıktısı veya log içine yazılmaz.
- OpenAI anahtarı yalnız ilgili backend çalışma kimliğine erişebilir Secret Manager secret parametresi olarak bağlanır (`defineSecret` ve ilgili function binding). İlgisiz işlevlere geniş secret erişimi verilmez. Local/CI testleri kontrollü AI fake kullanır; gerçek OpenAI çağrısı, secret veya ücretli işleme bağımlı olmaz. Yerel secret dosyaları ignore edilir; örnek dosyalar yalnız değişken adları veya sentetik placeholder içerir.
- Backend runtime ve deploy kimliğine yalnız gereken IAM yetkisi verilir. İstemci Firebase Admin SDK kullanmaz. İçerik Stüdyosu entegrasyon kimliği mobil USER/APP_ADMIN oturumlarından ayrıdır; yayın/geri çekme isteği güvenilir servis kimliğiyle doğrulanır. Mevcut motorun gerçek erişim sözleşmesi/hosting'i incelenmeden canlı endpoint veya hazır kimlik yöntemi varsayılmaz. Desteklenirse kısa ömürlü servis kimliği ve IAM tercih edilir; kullanıcı e-postası, ortak admin parolası veya istemci Firebase API key sunucudan sunucuya kimlik ispatı yerine geçmez.
- Local: sadece Emulator Suite/synthetic veriler. Dev: ayrı online Firebase projesi, test hesabı ve test verisi. Prod: ayrı proje, erişimi kontrollü gerçek veriler. Aktif project ID/ortam eşleşmiyorsa kurulum ve deploy script'i fail-closed davranır; açık hedef/alias seçilir. PR kontrolleri yerel emülatörde çalışır, otomatik prod deploy yapmaz. Bu aşamada proje, plan, bölge, IAM veya secret oluşturulmaz ve canlı Firebase erişimi yapılmaz; ücretli servis etkinleştirme ve yayın ayrı proje sahibi onayına tabidir.

#### Geliştirme ortamı denetimi (PDD-CLOUD-001, yalnız kod hazırlığı)

- Sunucu `karine-dev` projesini yalnız platformun verdiği süreç değişkenleriyle tanır: `KARINE_ENV=dev`, `FIREBASE_CONFIG` içindeki proje, `KARINE_FUNCTIONS_REGION=europe-west3` ve varsa aynı proje kimliğini taşıyan diğer değişkenler. Herhangi bir emülatör değişkeni doluysa veya değerler karışıksa çağrı, kimlik ve veri erişiminden önce `INTERNAL_ERROR` ile biter. İstek verisi, header ve platform beyanı ortamı değiştiremez.
- Functions emülatörü `karine-dev` ile başlatılırsa da reddedilir, çünkü emülatör token imzasını doğrulamaz.
- Admin SDK varsayılan uygulaması aynı projeye ait olmalıdır. Kimlik bilgisi çalışma ortamından gelir; servis hesabı anahtarı üretilmez ve kullanılmaz.
- Yerel örnek veri, çalışan ve yönetici oluşturma komutları yalnız emülatörde çalışmaya devam eder.
- App Check PDD-CLOUD-002 öncesinde her yerde kapalıydı; güncel kural aşağıdadır. Gerçek test kullanıcılarından önce App Check, kota ve harcama incelemesi gerekir (10.1). `maxInstances=1` her callable için ayrıdır; proje harcamasına üst sınır koymaz.

#### Zamanlanmış çalışan, App Check ve dev komutları (PDD-CLOUD-002, A aşaması)

- `KARINE_MOBILE_APP_CHECK` dev sunucusunda açıkça `true` veya `false` olmalıdır; eksik ya da yanlış yazılmış değer her çağrıyı kapatır. Yerel ortam değişkenin varlığını reddeder. 37 mobil callable bu tek ayara uyar, 10 `admin*` işlevi yalnız kendi Auth ve rol denetimine. Platform beyanına göre istisna yoktur.
- Zorunluluk açıkken eksik veya geçersiz App Check tokenını SDK, iş kodundan önce 401 ile reddeder; uygulama hata kodu taşımaz. Geçerli token Auth, rol veya sahiplik yerine geçmez.
- Uygulama debug tokenını okumaz, yazmaz ve saklamaz. Token cihaz günlüğünde görünebilir; kullanıcı onu yalnız Firebase Console'a girer, günlük veya derleme paylaşılmaz. Zorunluluk `karine-dev` üzerinde bugün kapalıdır ve hiçbir debug token kayıtlı değildir; proje sahibi bunu 2 Ocak 2027'de erteledi. Gerçek kullanıcılardan önce açılması ayrı onay ister.
- `runLeagueMaintenance` ve `runAdminMaintenance` iş verisine erişmeden önce yalnız `karine-dev` çalışma ortamını kabul eder. Çağırma izni Cloud Scheduler hedefinin kimliğine verilir, `allUsers` verilmez. Callable'lar ise protokol gereği HTTP düzeyinde herkese açıktır; onları kod içindeki denetimler korur.
- `karine-dev` çalışma kimliği varsayılan Compute servis hesabıdır ve yalnız `roles/datastore.user`, `roles/firebaseauth.viewer` ve `roles/cloudbuild.builds.builder` taşır. Google'ın kendiliğinden verdiği Editor, 1 Ocak 2027'de Compute ve App Engine hesaplarından kaldırıldı.
- `seed:dev` ve `provision:dev:admin` tam olarak bir `--project karine-dev` ve `KARINE_ENV=dev` ister; emülatör değişkeni, başka proje veya `GOOGLE_APPLICATION_CREDENTIALS` varsa hiçbir bağlantı açmadan durur. Kimlik, sahibinin kendi Google girişidir; Firebase Authentication gcloud'un varsayılan OAuth istemcisiyle alınan girişi kabul etmediği için giriş projenin kendi "Desktop app" istemcisiyle yapılır (README, dağıtım adımı 3). `provision:dev:admin` herhangi bir şey yazmadan önce bu girişi Firebase Authentication'a salt okuma isteğiyle dener.
- Dev yöneticisinin e-postası ve parolası yalnız etkileşimli terminalde sorulur; parola görünmez. Hesap doğrulanmamış e-postayla açılır, var olan hesap değiştirilmez, çıktı e-posta veya UID içermez. `--verified-fixture` dev'de yoktur. Adres yalnız Firebase Authentication'ın gönderdiği doğrulama e-postasındaki bağlantıyla doğrulanır; Admin SDK ile link üretilmez ve işaret elle değiştirilmez.
- Çalışan günlükleri yalnız çalışan adı, sonuç, sabit hata kodu ve toplam sayılardır.

### 10.5. Loglar ve hata davranışı

- Operasyonel log şeması güvenli function adı, server timestamp, başarı/başarısızlık, sabit hata kodu ve varsa doğrulanmış rastgele operation/correlation ID ile sınırlıdır. Kullanıcı kaynaklı metni veya header/payload'ı topluca loglama yoktur. Parola, e-posta/ad, ID/refresh token, FCM token, secret, avatar byte'ları, kişiye ait AI girdileri/çıktıları ve doğru cevap anahtarları loglara yazılmaz. PDD-04/PDD-11 kapsamındaki erişimi kısıtlı domain audit kayıtları ayrı sözleşmeye tabidir; kişisel veri içerebilen audit ile operasyonel log karıştırılmaz.
- İstemciye sabit hata kodu ve güvenli mesaj; stack trace, internal path, provider response body ya da ham exception döndürülmez. Beklenmedik hata iş verisini açmaz ve başarısız işleme başarı cevabı üretmez. Log/audit saklama süreleri ve IAM erişimi yayın/test planında belirlenir; gerçek kişisel verilerin üretim kullanımı için veri yaşam döngüsü incelemesi açık kalır.

### 10.6. Taslak kabul testleri

| Kimlik | Senaryo | Beklenen |
|---|---|---|
| SEC-OPS-TC-001 | Geçerli USER Auth ve eksik/geçersiz App Check, enforcement açık mobil callable/Firestore/Storage | Ret; hiçbir iş verisi yazılmaz/açılmaz. |
| SEC-OPS-TC-002 | Geçerli App Check, eksik Auth veya yanlış rol/sahiplik | App Check yetki vermez; sadece tanımlı anonim config istisnası geçerli. |
| SEC-OPS-TC-003 | Android ve iOS gerçek release istemcileri; dev debug derlemesi | Geçerli üretim provider testi başarılı; prod debug provider/token yok. |
| SEC-OPS-TC-004 | Username araması 20. ve 21. çağrı, bulunmayan hedef ve eşzamanlı istekler | En fazla 20 hesaplanmış çağrı; 21. RATE_LIMITED; hedefin özel durumu açılmaz. |
| SEC-OPS-TC-005 | Saat içinde 10. ve 11. yeni başarılı davet; aynı UUID tekrar | En fazla 10 yeni davet; aktif kapasite ayrıca uygulanır; tekrar ikinci bildirim/sayaç yok. |
| SEC-OPS-TC-006 | Dakikada 10 kabul edilmiş AI isteği, cache hit, yeni 11. istek ve aynı UUID tekrar | 11. istek ret; günlük 5 kullanım kotası ayrı; aynı iş ikinci kez ücretlendirilmez. |
| SEC-OPS-TC-007 | Avatar okumasında 30/31. geçerli biçimli çağrı ve tam UTC pencere sınırı | 31. RATE_LIMITED; yeni pencerede izinler yeniden denetlenir. |
| SEC-OPS-TC-008 | Rate limit için istemci tarihini/installationId değiştir; eşzamanlı farklı cihazlar | UID bazlı sunucu kotası aşılamaz; kalan süre server kaynaklı. |
| SEC-OPS-TC-009 | Bildirimden önce token bağı başka kurulum/UID'ye geçer; eski gönderim hatası gelir | Eski hedefe yeni gönderim yok; yeni token kaydı yanlış kapatılmaz. |
| SEC-OPS-TC-010 | Local/CI çalıştırma, gerçek API key olmadan kod ve paket taraması | Fake AI; gerçek anahtar yok; gerçek ücretli çağrı yok. |
| SEC-OPS-TC-011 | Dev script prod project ID ile çalıştırılır; PR pipeline çalışır | Yanlış ortamda işlem durur; PR'dan otomatik prod deploy olmaz. |
| SEC-OPS-TC-012 | Yetkisiz mobil/admin kimliğiyle stüdyo yayın isteği ve ham hata/log denemesi | Yayın reddedilir; secret, token, kişisel içerik veya stack trace ifşa edilmez. |

Bu bölümün App Check yaklaşımı, dört sınır ve tek yeni user map alanı onaylandı. Testler henüz uygulanmadı/çalıştırılmadı; PDD-03/04/11 ve ilgili uygulama promptları bu kararları referans alır.

## 11. Güvenlik doğrulama planı ve kabul kapıları

Bu bölüm güvenlik testleri için asgari çalışma sözleşmesidir. PDD-08 v1.0 Bölüm 2–5 güvenlik test katmanları, ortak fixture, komut, CI job adları ve kanıt kurallarını tanımlar; ayrıntılı paket sürümleri, fixture dosya yolları ve gerçek yapılandırma PDD-10/uygulama promptlarında belirlenir. 125 SEC aday senaryosu Bölüm 2–10'da tanımlıdır; bu sayı çalıştırılmış test, güvenlik sertifikasyonu veya canlı Firebase kanıtı değildir.

| Katman | Doğrulama | Ortam |
|---|---|---|
| Saf unit | Validasyon, guard önceliği, role/status, UTC rate window, reauth sınırı, DTO allowlist, idempotency ve state transition | Dart / TypeScript; sabit sahte saat ve test doubles |
| Firestore / Storage Rules | Bölüm 6–7'deki bütün izinli ve yasak G/L/create/update/delete işlemleri; tenant/UID, query, metadata, expiry ve alt koleksiyon sınırı | Local Emulator Suite; gerçek rules derlenerek |
| Callable ve worker entegrasyonu | Kimlik ve rol, sahiplik, operationId, hesap statüsü yarışları, kota ve silme idempotency, bildirim bağı; sağlayıcı hataları ve process restart | Local Auth/Firestore/Functions/Storage emülatörleri ve kontrol edilen AI/FCM doubles |
| Flutter akışları | Signup/retry, doğrulama, route guard, logout, pending sync, cache/hesap değişimi, izinli hata mesajları | Unit, widget, integration; Android ve iOS doğrulaması |
| Platform / online güvenlik | Gerçek Auth token/revocation/reauth, App Check ve gerçek release provider, Storage Rules–Firestore entegrasyonu, cipher ve keychain/keystore, OS backup, FCM, IAM | Ayrı online dev projesi ve gerçek Android/iOS cihazı; proje sahibinin kurulum onayı sonrası |

### 11.1. Tekrarlanabilir fixture ve bağımsız test ilkeleri

- Sentetik fixture: doğrulanmış ACTIVE USER A ve B, doğrulanmamış USER, SUSPENDED USER, DELETING USER, yalnız Auth'ı olan PROFILE_REQUIRED hesap, ACTIVE APP_ADMIN; eksik/yanlış rol ve eski auth_time bağlamı. Anonim ve geçersiz/iptal edilmiş kimlik durumları ayrıca doğrulanır. A ve B ayrı UID; ortak dokümanlar iki taraflı sahiplik durumlarını sınar. Hiçbir gerçek kişi/hesap veya gerçek FCM/OpenAI anahtarı fixture olmaz.
- İzinli ve reddedilecek kaynaklar ayrı sentetik belgelerle hazırlanır; her test bağımsızdır, önceki testte oluşturulmuş verilere veya sabit test sırasına dayanmaz. Admin SDK fixture yazımı Rules yetkisi kanıtı değildir; kuralları test eden istemci yalnız test kullanıcı Auth bağlamını kullanır. İzin/ret hem tek belge hem list sorgusu hem de yasak doğrudan yazma için tabloda belirtilen kapsamda test edilir.
- Kritik mutasyon için başarılı işlem, reddedilmiş kimlik/başka kaynak, hatalı payload, aynı operationId tekrar, aynı operationId farklı payload ve eşzamanlı yarış test edilir; ret durumunda yalnız hata kodu değil değişmemesi gereken belgeler, sayaçlar, rezervasyon ve yan etkiler de karşılaştırılır. Saat sınırı testleri gerçek bekleme ile değil kontrol edilen saatle deterministik olarak çalıştırılır.
- Emulator varsayılan olarak gerçek üretim App Check attestation, tüm Auth servis politikaları, gerçek push teslimi, IAM, yedek/restore veya platform şifrelemesinin eşdeğeri sayılmaz. Emülatörün test edemediği davranış fake başarıyla PASS gösterilmez; ilgili durum ayrı dev/platform doğrulamasına bırakılır.
- Test koşumu öncesi açık yerel proje ve emulator host kontrolü; beklenmeyen çevrimiçi hedefte test durur. Yerel CI gerçek üretim verisi, gerçek OpenAI çağrısı veya gerçek bildirim gönderimi yapmaz.

### 11.2. Kabul kapıları

| Kapı | Zorunlu kanıt | Durum |
|---|---|---|
| SEC-GATE-01 Tasarım | PDD-06 ile PDD-03/04/05/11, MOD-AUTH/PRACTICE/PROFILE ve ilgili modüller arasında güvenlik çakışması bulunmaması; PDD-09 güvenlik test indeksi | Belge incelemesi |
| SEC-GATE-02 Uygulama PR | İlgili SEC test ID'leri ile bağlı otomatik test komutu, fixture, beklenen sonuç, gerçek CI çıktısı; geçersiz kimlik ve veri sızıntısı testlerinin geçmesi | NOT RUN |
| SEC-GATE-03 Dev/cihaz | Gerçek platform ve online dev ortamı için emülatör dışında kalan zorunlu testlerin gözlemlenmiş sonucu; maliyet ve plan ayrı onay | NOT RUN |
| SEC-GATE-04 Yayın öncesi | Yetki/Rules, secret/IAM, App Check release, kişisel veri silme ve yedekten geri dönüş politikası, gerçek veri güvenliği incelemesi, ayrı proje sahibi yayın onayı | BLOCKED — canlı kurulum/yayın yok |

Uygulama promptunda ilgili PDD sürümü/commit'i, FR/BR, SEC/API/UI test ID'leri, izinli dosyalar, kesin test komutu, beklenen çıktı ve PR kanıtı yer alır. Başarı yalnız test gerçekten çalıştırılıp kaydı görüldüğünde PASS; başarısızlık FAIL, altyapı/izin eksikliği BLOCKED/NOT RUN olarak gösterilir. PDD-09 ayrıntılı izlenebilirliği uygulama sırasında doldurulur.

## 12. İnceleme durumları ve açık kapılar

Bölüm 2–10 onaylı güvenlik kararlarını içerir. Bölüm 11 doğrulama planı proje sahibinin devam yönlendirmesiyle PR incelemesine hazır kabul edilmiştir; gerçek testler henüz çalıştırılmamıştır; bu belge kodun veya canlı Firebase ortamının güvenli olduğuna ilişkin bir iddia değildir. Nihai doküman/PR onayı proje sahibine aittir.

- İçerik Stüdyosu'nun gerçek servis kimliği ve entegrasyon sözleşmesi, Firebase planı/bölgesi, kesin SDK/runtime sürümleri, emulator ve CI kurulumu.
- PDD-07 onaylı hesap silme worker fencing/batch/tekrar kurallarının gerçek uygulaması, diğer kullanıcıya ait redakte idempotency kayıtlarının kesin şeması, yedek/log saklama ve üretim restore politikası; tamamlanmadan gerçek hesap silme yayına açılmaz.
- Harici Firebase Auth iptalinin izinli doğrudan katalog/Storage Rules'a yayılma sınırı, OS offline logout token telafisi/TTL, PDD-07 onaylı gelen davet sayfalamasının uygulama testi, gerçek cihaz provider ve şifreleme testi.
- Web APP_ADMIN rolünün çoklu rol ödev şartını karşılaması öğretim elemanına doğrulatılmalıdır (PDD-11 Bölüm 12.1). Admin paneli ilk sürümde Bölüm 9'un sade kapsamını aşmaz.
- PDD-07, PDD-08 ve PDD-10 v1.0 onaylıdır; kurulum, uygulama promptları ve gerçek test altyapısı henüz tamamlanmamıştır; bu belgeden otomatik kodlama/dağıtım izni türetilmez.

## Resmî teknik kaynaklar

- [Cloud Firestore Security Rules başlangıç kılavuzu](https://firebase.google.com/docs/firestore/security/get-started)
- [Firebase Auth oturum yönetimi](https://firebase.google.com/docs/auth/admin/manage-sessions)
- [Firebase Admin Authentication](https://firebase.google.com/docs/auth/admin)
- [Flutter Firebase Auth kullanıcı yönetimi](https://firebase.google.com/docs/auth/flutter/manage-users)
- [Firebase Auth parola politikası](https://firebase.google.com/docs/auth/web/password-auth)
- [Identity Platform e-posta hesabı keşfi koruması](https://docs.cloud.google.com/identity-platform/docs/admin/email-enumeration-protection)
- [Firebase ID token doğrulama](https://firebase.google.com/docs/auth/admin/verify-id-tokens)
- [Firestore Rules şart ve doküman erişim kontrolü](https://firebase.google.com/docs/firestore/security/rules-conditions)
- [Firestore iç içe doküman/alt koleksiyon silme](https://firebase.google.com/docs/firestore/solutions/delete-collections)
- [Admin SDK kullanıcı yönetimi ve silme](https://firebase.google.com/docs/auth/admin/manage-users)
- [Firestore backup ve restore](https://firebase.google.com/docs/firestore/backups)
- [Cloud Storage soft delete](https://docs.cloud.google.com/storage/docs/soft-delete)
- [Firestore sorgu güvenliği](https://firebase.google.com/docs/firestore/security/rules-query)
- [Firestore Rules yapılandırma ve çakışma](https://firebase.google.com/docs/firestore/security/rules-structure)
- [Firestore belge/alan erişim sınırı](https://firebase.google.com/docs/firestore/security/rules-fields)
- [Firebase ID token claims ve auth_time](https://firebase.google.com/docs/reference/admin/node/firebase-admin.auth.decodedidtoken)
- [Storage Rules koşulları ve Firestore dokümanları](https://firebase.google.com/docs/storage/security/rules-conditions)
- [Storage Rules erişim çağrısı sınırları](https://firebase.google.com/docs/rules/rules-behavior)
- [Flutter Storage dosya yükleme](https://firebase.google.com/docs/storage/flutter/upload-files)
- [Firebase Admin Cloud Storage API](https://firebase.google.com/docs/storage/admin/start)
- [Firestore offline persistence](https://firebase.google.com/docs/firestore/manage-data/enable-offline)
- [Drift şifreli veritabanı](https://drift.simonbinder.eu/platforms/encryption/)
- [Android Keystore](https://developer.android.com/privacy-and-security/keystore)
- [Android Auto Backup](https://developer.android.com/identity/data/autobackup)
- [Android monotonic clock](https://developer.android.com/reference/android/os/SystemClock)
- [Apple Keychain erişilebilirlik sınırları](https://developer.apple.com/documentation/security/restricting-keychain-item-accessibility)
- [Firebase Web Auth state persistence](https://firebase.google.com/docs/auth/web/auth-state-persistence)
- [Flutter App Check sağlayıcıları](https://firebase.google.com/docs/app-check/flutter/default-providers)
- [Flutter App Check debug provider](https://firebase.google.com/docs/app-check/flutter/debug-provider)
- [App Check enforcement ve callable Cloud Functions](https://firebase.google.com/docs/app-check/cloud-functions)
- [App Check istek ölçümleri](https://firebase.google.com/docs/app-check/monitor-metrics)
- [Firebase Functions ortam değişkenleri ve Secret Manager](https://firebase.google.com/docs/functions/config-env)
- [Firebase istemci API key güvenliği](https://firebase.google.com/docs/projects/api-keys)
