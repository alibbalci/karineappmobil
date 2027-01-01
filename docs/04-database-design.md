# 04 — Cloud Firestore Veri Modeli

| Alan | Değer |
|---|---|
| Doküman kimliği | PDD-04 |
| Sürüm | 0.22 |
| Durum | DRAFT — proje sahibi mantıksal veri modelini ve politikaları onayladı; uygulama sözleşmeleri/testler bekleniyor |
| Referanslar | PDD-01, PDD-02, PDD-03, PDD-11, modül gereksinimleri |

## 1. Amaç

Karine Mobile için en az 15 işlevsel veri koleksiyonunu; alanları, veri tiplerini, doküman anahtarlarını, ilişkilerini, bütünlüğünü, erişim sınırlarını ve CRUD kullanımını tasarlamak. Fiziksel Firestore koleksiyonları SQL tabloları değildir; ilişkiler uygulama ve güvenilir backend işlemleri ile açıkça korunmalıdır.

## 2. Veri sözlüğü yöntemi

Her koleksiyon için şu bilgiler zorunlu olarak tanımlanır:

- Koleksiyon yolu ve doküman kimliği.
- İş gereksinimi ve kaynak modül.
- Alan adı, Firestore tipi, zorunluluk, varsayılan/boş değer ve validasyon.
- Referans verilen doküman kimlikleri ve ilişki kardinalitesi.
- Kaydın oluşturulması, okunması, güncellenmesi ve silinmesi (CRUD).
- İzinli istemci okuma/yazmaları, güvenilir sunucu işlemleri ve veri sahibi.
- İndeks/sorgu örnekleri, atomik işlemler, idempotency ve saklama/temizleme.
- Eklenen alanın gerekçesi; kullanılmayan koleksiyon veya alan yalnızca sayısal ödev kotasını doldurmak için eklenmez.

Onaylı genel standart: koleksiyon adlarında snake_case, alan adlarında lowerCamelCase, Firebase Auth UID ile hesap kimliği, zamanlarda Firestore Timestamp, enum alanlarında sabit string kodları. Kesin ortak kimlik ve alan kuralları Bölüm 14 içindedir.

Firebase Authentication kimlik doğrulama servisi ayrı bir bileşendir ve Firestore koleksiyon sayısına dahil edilmez. Drift yerel tabloları da ödevin en az 15 online Firestore koleksiyonu hedefini karşılamış sayılmaz.

## 3. Kullanıcı ve profil veri alanı — ONAYLANDI

Referanslar: MOD-AUTH, MOD-PROFILE, MOD-LEAGUE, MOD-ACHIEVEMENTS. Özel profil ve herkesçe erişilebilen alanlar ayrıdır. Firestore uygulama kullanıcı verisi, Auth şifrelerinin veya sağlayıcının kimlik bilgilerinin saklandığı yer değildir.

### 3.1. `users/{uid}` — özel hesap profili

Doküman kimliği, Firebase Authentication hesabından gelen UID'dir. Alanlar:

| Alan | Firestore tipi | Zorunlu | Önerilen kural |
|---|---|---|---|
| firstName | string | Evet | 2–50 karakter |
| lastName | string | Evet | 2–50 karakter |
| username | string | Evet | 3–20 karakter, onaylı regex, benzersiz; ilk sürümde değiştirilemez |
| role | string (enum) | Evet | Standart mobil kayıtta USER; yönetici değeri yalnız güvenilir işlemle atanır |
| membershipPlan | string (enum) | Evet | FREE; gelecekte PREMIUM farklı bir üyelik planıdır |
| status | string (enum) | Evet | ACTIVE, SUSPENDED, DELETING; doğrulama Firebase Auth üzerinden kontrol edilir |
| createdAt | timestamp | Evet | Güvenilir oluşturma zamanı |
| updatedAt | timestamp | Evet | Son güvenilir güncelleme zamanı |
| activePracticeSessionId | string veya null | Evet | Aktif bireysel oturum işaretçisi; başlangıç null, yalnız backend yazabilir |
| activeRankedDuelId | string veya null | Evet | Aktif lig düellosu işaretçisi; başlangıç null, yalnız backend |
| activeFriendlyDuelIds | array<string> | Evet | Başlangıç boş liste; en fazla 3 aktif arkadaş düellosu, yalnız backend |
| deletionRequestedAt | timestamp veya null | Evet | Normal hesapta null; silme başladığında güvenilir kabul zamanı |
| deletionOperationId | string veya null | Evet | Normal hesapta null; silme sürecinin ilk UUID v4 işlem kimliği |
| minAuthTimeSec | integer | Evet | Başlangıç 0; PDD-06 4.2 güvenilir auth_time alt sınırı |
| accountStatusOperationId | string veya null | Evet | Başlangıç null; admin durum geçişinin deterministik api_operations belge anahtarı |
| avatarUpload | map veya null | Evet | Başlangıç null; {operationId, expiresAt}, PDD-06 7.2 |
| avatarUploadRate | map veya null | Evet | Başlangıç null; {windowStartAt, count}, PDD-06 7.2 |
| abuseWindows | map | Evet | Başlangıç {}; yalnız opponentLookup, duelInvite, aiRequest, avatarRead anahtarları, her biri {windowStartSec, count}, PDD-06 10.2 |

Onaylanan karar: parola, şifre tekrarı, Auth token ve e-postayı burada tekrar depolamamak; e-posta ve doğrulama durumunun otoritesi Firebase Auth olsun. APP_ADMIN için yetkili yönetim listesi/detayında ad, soyad ve e-posta gösterimi onaylandı: private users ad/soyad ve Firebase Auth e-posta sunucu DTO'sunda birleştirilir; e-posta ayrıca Firestore'a yazılmaz, diğer USER erişimi ve public_profiles alan sınırı değişmez (PDD-11 Bölüm 12.3). Rol/status alanları istemci tarafından yazılamaz. Kanonik rol USER/APP_ADMIN, PDD-06 Bölüm 2; sunucu alanları ham DTO’ya açılmaz. DELETING yönetim DTO’sunda kişisel alanlar döndürülmez.

### 3.2. `public_profiles/{uid}` — diğer izinli kullanıcılara gösterilen profil

| Alan | Firestore tipi | Zorunlu | Önerilen kural |
|---|---|---|---|
| username | string | Evet | Özel hesap profilindeki benzersiz kullanıcı adı |
| avatarPath | string veya null | Evet | Storage nesne yolu; null ise varsayılan avatar |
| leagueTier | string (enum) | Evet | Başlangıç SULH |
| title | string (enum) | Evet | Başlangıç STAJYER |
| updatedAt | timestamp | Evet | Son projeksiyon güncellemesi |

Ad, soyad, e-posta ve kişisel istatistikler açık profil dokümanına yazılmaz. Herkese açık burada internete anonim açık anlamına gelmez; kimliği doğrulanmış, uygulama erişim hakkı bulunan diğer kullanıcılara yalnız yetkili callable DTO ile izinli veri sunumu anlamındadır. Güvenilir backend lig/unvan projeksiyonunu günceller.

### 3.3. `usernames/{username}` — benzersiz kullanıcı adı rezervasyonu

Doküman kimliği onaylı regex ile birebir eşleşen (otomatik normalizasyon yapılmayan) kullanıcı adıdır. Firestore anahtarını kullanarak iki kayıt işleminin aynı kullanıcı adı için çakışması önlenmek istenir.

| Alan | Firestore tipi | Zorunlu | Önerilen kural |
|---|---|---|---|
| uid | string | Evet | İlgili Firebase Auth UID |
| createdAt | timestamp | Evet | Rezervasyonun güvenilir oluşturma zamanı |

Rezervasyon güvenilir backend ve atomik işlemle oluşturulur. PDD-11 onayıyla profil oluşturma transaction'ı users, public_profiles, usernames ve sıfır başlangıç user_statistics kaydını birlikte oluşturur. Mobil istemci bu koleksiyona doğrudan yazamaz. Auth hesabı var fakat profil yoksa aynı UID ile tamamlama; transaction account_deletions kilidini de okur (PDD-06 3.2/5.1). Kullanıcı adı rezervasyonu, Bölüm 17.2 uyarınca hesap silme tamamlandıktan sonra yeniden kullanılabilir.

### 3.4. İlişkiler ve erişim özeti

```text
Firebase Auth hesabı (uid)
  ├── 1 : 1 -> users/{uid}
  ├── 1 : 1 -> public_profiles/{uid}
  └── 1 : 1 -> usernames/{username}
```

- Profil oluşturma ve kullanıcı adı rezervasyonu: güvenilir Cloud Function.
- Kullanıcının kendi özel profilini okuması: izinli Firestore erişimi.
- Diğer kullanıcının açık profilini okuma: yalnız yetkili uygulama kullanıcısı.
- Klasik profil güncellemeleri: veri sözleşmesinde izinli alanları içeren işlem; rol, lig, unvan veya üyelik planı doğrudan yazılamaz.
- Silme ve hesap askıya alma: güvenilir yönetim/hesap kaldırma iş akışı, tutarlılık ve saklama politikası ayrıca belirlenir.

Yukarıdaki üç koleksiyonun alanları ve ayrımı proje sahibi tarafından onaylanmıştır. Kesin enum, alan validasyonu ve hesap silme/rezervasyon telafi sözleşmeleri açık teknik kararlardır.

## 4. Ders ve soru havuzu — ONAYLANDI

Referanslar: MOD-HOME, MOD-PRACTICE, MOD-DUEL ve MOD-AI. Mevcut İçerik Stüdyosu'nun taslak, onay veya üretim verileri mobil soru havuzunun içinde değildir. Onaylanan otomatik aktarım: stüdyoda gerçek PUBLISHED işlemi tamamlandığında güvenilir yayın servisi mobil havuza otomatik aktarım yapar; ikinci App Admin onayı yoktur. Yalnız mobil hedefte atomik olarak kabul edilmiş yayınlar seçim havuzuna girer (PDD-11 Bölüm 12.6). Burada yalnız yayınlanmış içerik ve bunun güvenli sürüm referansları tasarlanır; mevcut üretim motorunun gerçek API alanlarının eşlemesi entegrasyon kararına bağlıdır.

### 4.1. `courses/{courseId}`

| Alan | Firestore tipi | Zorunlu | Önerilen kural |
|---|---|---|---|
| name | string | Evet | Kullanıcıya gösterilen ders adı |
| slug | string | Evet | Stabil, benzersiz teknik tanımlayıcı |
| displayOrder | integer | Evet | Ders sırası |
| isActive | boolean | Evet | Mobil seçim ekranında erişilebilirlik |
| createdAt | timestamp | Evet | Oluşturma zamanı |
| updatedAt | timestamp | Evet | Son güncelleme |

### 4.2. `topics/{topicId}`

| Alan | Firestore tipi | Zorunlu | Önerilen kural |
|---|---|---|---|
| courseId | string | Evet | `courses/{courseId}` referansı |
| name | string | Evet | Konu adı |
| slug | string | Evet | Ders kapsamındaki stabil konu kodu |
| displayOrder | integer | Evet | Ders içindeki konu sırası |
| isActive | boolean | Evet | Seçilebilir konu |
| createdAt | timestamp | Evet | Oluşturma zamanı |
| updatedAt | timestamp | Evet | Son güncelleme |

### 4.3. `questions/{questionId}` — mevcut yayın referansı

| Alan | Firestore tipi | Zorunlu | Önerilen kural |
|---|---|---|---|
| courseId | string | Evet | Güncel ders |
| topicId | string | Evet | Güncel konu; bu ders altında olmalı |
| currentVersionId | string | Evet | Mevcut yayınlanmış soru sürümü |
| sourceQuestionId | string | Evet | İçerik Stüdyosu içindeki stabil kaynak soru kimliği |
| status | string (enum) | Evet | PUBLISHED veya WITHDRAWN; taslak mobil havuza yazılmaz |
| createdAt | timestamp | Evet | İlk mobil yayın zamanı |
| updatedAt | timestamp | Evet | Son yayın değişikliği |

`questionId` farklı soru sayımının stabil kimliğidir. Normal metin düzeltmesinde yeni bir sürüm oluşturulur, soru kimliği değişmez. Yeni soru ile düzeltmenin ayrımı içerik yayın sözleşmesinde kesinleştirilir.

### 4.4. `question_versions/{versionId}` — değiştirilemez soru içeriği

| Alan | Firestore tipi | Zorunlu | Önerilen kural |
|---|---|---|---|
| questionId | string | Evet | `questions` referansı |
| courseId | string | Evet | Sürümde sabitlenen ders |
| topicId | string | Evet | Sürümde sabitlenen konu |
| versionNumber | integer | Evet | Sıra numarası, soru içinde benzersiz |
| stem | string | Evet | Soru kökü ve metni |
| options | array<map> | Evet | Tam 5 seçenek, A–E sırasıyla: key ve text |
| sourceVersionId | string | Evet | Mevcut İçerik Stüdyosu yayın sürümü |
| publishedAt | timestamp | Evet | Yayın zamanı |
| withdrawnAt | timestamp veya null | Evet | İlk yayın null; hatalı versiyonun güvenilir geri çekme zamanı, yeniden açılmaz |
| withdrawalReasonCode | string veya null | Evet | İlk yayın null; gerçek kaynak sözleşmesine göre güvenilir geri çekme kodu |

İçerik sürümü güncellenmez; yeni yayın yeni `versionId` oluşturur. Aktif oturum aynı snapshot referanslarını korur. Onaylanan geri çekme istisnası: hatalı yayın yeni seçimden çıkar; aktif pratikte ilgili soru değerlendirme dışı, sonuçlanmamış düelloda iptal/LP yok, daha önce RESOLVED düello sonucu değişmez. Kalıcı sürüm yaşam döngüsü metası (withdrawnAt/withdrawalReasonCode) ve değerlendirme dışı practice alanları teknik tasarım tercihi olarak PDD-11 Bölüm 12.7 ile birlikte işlendi. Sürümün içerik alanları immutable; metadata sadece güvenilir geri çekmeyle değişir.

### 4.5. `question_solutions/{versionId}` — cevap anahtarı ve onaylı açıklama

Aynı sürümün çözüm dokümanının ID'si `question_versions/{versionId}` ile aynıdır.

| Alan | Firestore tipi | Zorunlu | Önerilen kural |
|---|---|---|---|
| questionId | string | Evet | Stabil soru kimliği |
| correctOptionKey | string | Evet | A, B, C, D veya E; tek doğru |
| explanation | string | Evet | İçerik Stüdyosu'nun onaylı açıklaması |
| sources | array<map> | Evet | Onaylı dayanaklar; asgari kaynak adı ve sürüm bilgisi |
| publishedAt | timestamp | Evet | Çözüm sürümü yayın zamanı |

Aktif düello cevap anahtarı, açıklama veya AI kaynağı istemciye erken verilmez. Çözüm koleksiyonu güvenilir backend'e özeldir; izinli bireysel çalışma veya sonuç inceleme sözleşmesinde gerekli çözüm backend tarafından döndürülür. Çevrimdışı bireysel oturum için izinli çözüm verisinin cache edilmesi ayrı güvenlik sözleşmesidir ve düelloya genişletilemez.

### 4.6. İlişkiler ve yayın sınırı

```text
courses 1 ── N topics
topics  1 ── N questions
questions 1 ── N question_versions
question_versions 1 ── 1 question_solutions
questions.currentVersionId ──> question_versions
```

- Mobil, izinli ve aktif ders/konu verisini okuyabilir; yayın kaynakları mobil istemci tarafından değiştirilemez.
- Soru oluşturma/güncelleme/geri çekme içerik stüdyosu ve güvenilir yayın işlemi ile gerçekleştirilir. Kaynak motoru alanlarının eşleşmesi henüz doğrulanmadı.
- Bir yayın tamamlanmamış sürüm veya eksik çözüm referansı bırakmamalıdır. Normal güncellemelerde mevcut oturumsal sürümler sabit kalır.
- Soru seçim sorguları yalnız mevcut PUBLISHED, uygun ders/konu soruları kullanır. Geri çekme, yetersiz havuz ve geçmiş oturum istisnaları ayrıca tanımlanır.

Bu beş koleksiyonun alanları ve ayrımı proje sahibi tarafından onaylanmıştır. Yayın entegrasyonu, kaynak map alanları, geri çekme, indeksler ve kesin sürüm kimliği teknik karar olarak açıktır.

## 5. Bireysel soru çözme ve soru ilerlemesi — ONAYLANDI (devam yönlendirmesi)

Referanslar: MOD-HOME, MOD-PRACTICE, MOD-PROFILE, MOD-ACHIEVEMENTS ve MOD-DUEL. Bireysel oturumun seçili soru listesi ve sırası oturum başladığında sabitlenir. Firestore otoritedir; Drift offline kayıtlar senkronizasyon beklerken kullanılır.

### 5.1. `practice_sessions/{sessionId}`

Doküman ID'si backend tarafından üretilen stabil oturum kimliğidir.

| Alan | Firestore tipi | Zorunlu | Önerilen kural |
|---|---|---|---|
| userId | string | Evet | Hesap sahibi UID |
| courseId | string | Evet | Seçili ders |
| topicId | string veya null | Evet | null = seçili dersin tüm konuları |
| requestedCount | integer | Evet | 5 veya 10 |
| questionRefs | array<map> | Evet | Sıralı questionId/versionId çiftleri; benzersiz sorular, boyut 1–10 |
| questionVersionIds | array<string> | Evet | questionRefs sürüm kimlikleri aynı sırada; yalnız backend türetir |
| actualCount | integer | Evet | questionRefs.length; requestedCount'tan büyük olamaz |
| excludedQuestionIndexes | array<integer> | Evet | İlk []; artan, benzersiz, geri çekilen 0 tabanlı indeksler. evaluatedCount=actualCount-length |
| currentIndex | integer | Evet | 0 tabanlı mevcut soru konumu; 0 ile actualCount-1 arasında |
| status | string enum | Evet | ACTIVE, COMPLETED, ABANDONED, CANCELLED |
| cancellationReason | string enum veya null | Evet | CANCELLED için CONTENT_WITHDRAWN veya ACCOUNT_SUSPENDED; diğerlerinde null; silme davranışı PDD-06 5 |
| correctCount | integer | Evet | Güvenilir backend, başlangıç 0 |
| wrongCount | integer | Evet | Güvenilir backend, başlangıç 0 |
| blankCount | integer | Evet | Güvenilir backend, başlangıç 0 |
| createdAt | timestamp | Evet | Oturum oluşturma zamanı |
| updatedAt | timestamp | Evet | Son işlem |
| finishedAt | timestamp veya null | Evet | COMPLETED, ABANDONED veya CANCELLED sonlandırma zamanı |

Oturumun doğru/yanlış/boş sayaçları kayıtlı cevaplardan türetilir; tamamlanmış durumda üç sayının toplamı evaluatedCount=actualCount-excludedQuestionIndexes.length değerine eşittir; normal oturumda bu actualCount'tır. Onaylanan geri çekmede hatalı soru değerlendirme dışı kalır. Tüm sorular çıkarıldıysa CANCELLED/CONTENT_WITHDRAWN; kullanıcı terki veya tamamlanmış pratik sayacını artırmaz. Skor yüzdesi null.

**Onaylandığı varsayılan ek bütünlük alanı:** `users/{uid}.activePracticeSessionId` (string/null, zorunlu, başlangıç null, yalnız backend yazabilir). Bir kullanıcı için aktif oturum oluşturma, bu alan ve yeni oturum belgesinin atomik kontrolüyle yapılır. Oturum tamamlandığında/sonlandırıldığında ilgili işaretçi temizlenir. Bu alan Bölüm 3.1 kullanıcı profili tablosuna eklenmiştir.

### 5.2. `practice_answers/{answerId}`

Backend tarafından üretilen deterministik doküman kimliği, oturum kimliği ve soru indeksinin benzersiz bileşimidir. Aynı soru pozisyonunda ikinci geçerli cevap oluşturulamaz.

| Alan | Firestore tipi | Zorunlu | Önerilen kural |
|---|---|---|---|
| sessionId | string | Evet | İlgili practice_sessions kaydı |
| userId | string | Evet | Oturum sahibi; oturumla eşleşmeli |
| questionId | string | Evet | Oturumun belirtilen indeksindeki stabil soru |
| versionId | string | Evet | Oturumun belirtilen indeksindeki sürüm |
| questionIndex | integer | Evet | 0 tabanlı indeks |
| selectedOptionKey | string veya null | Evet | A–E veya boş cevap için null |
| result | string enum | Evet | CORRECT, WRONG, BLANK; sunucu hesaplar |
| lockedAt | timestamp | Evet | Geçerli kilitli cevabın güvenilir kayıt zamanı |
| excludedAt | timestamp veya null | Evet | İlk kilitte null; aktif oturumdaki geri çekme mutabakatında tek seferlik işaret. Ham cevap değişmez |

Doğru cevap ve sonuç istemci beyanı olarak kabul edilmez. Offline seçimin cihazda kayıt zamanı ile sunucu kabul zamanı/sync protokolü ayrı sözleşmede tanımlanacaktır.

### 5.3. `users/{uid}/question_progress/{questionId}`

Bir kullanıcı ve stabil soru başına tek kayıt; alt koleksiyon kullanılarak sahiplik ve benzersiz anahtar doğrudan sağlanır. Soru sürümü değişse de normal düzeltmede aynı soru kimliği izlenir.

| Alan | Firestore tipi | Zorunlu | Önerilen kural |
|---|---|---|---|
| practiceAnsweredCount | integer | Evet | Geçerli boş olmayan bireysel cevap sayısı |
| duelAnsweredCount | integer | Evet | Uygun sonuçlanmış düellolardaki boş olmayan cevap sayısı |
| lastPracticeAnsweredAt | timestamp veya null | Evet | Son geçerli bireysel cevap |
| lastDuelAnsweredAt | timestamp veya null | Evet | Son uygun düello cevabı zamanı |
| hasCorrectPractice | boolean | Evet | En az bir geçerli doğru bireysel cevap |
| hasCorrectDuel | boolean | Evet | Uygun sonuçlanmış düelloda en az bir doğru cevap |
| updatedAt | timestamp | Evet | Güvenilir güncelleme zamanı |

Bu model, unvan için `hasCorrectPractice || hasCorrectDuel` koşuluyla iki modda doğru cevaplanan aynı sorunun bir kez sayılmasına; tekrar soru seçiminde zaman ve cevap sayılarının ayrı değerlendirilebilmesine imkan verir.

Ders ilerlemesinin yalnız bireysel cevaplardan oluşan kapsamı, aktif soru paydası ve geri çekilmiş soruların etkisi Bölüm 15 ile kesinleşmiştir. Tekrar seçiminde iki modun geçmişinin kesin kullanımı ayrı açık iş kuralıdır. Aktif düello cevap sonucu bu koleksiyon üzerinden erken ifşa edilmez.

### 5.4. İlişkiler, sorgu ve CRUD

```text
users 1 ── N practice_sessions
practice_sessions 1 ── N practice_answers
practice_sessions.questionRefs ──> question_versions
practice_answers ──> question_versions
users / question_progress/{questionId} ──> questions
```

- Test oluşturma, cevap kilitleme, tamamlama ve sonlandırma: Cloud Functions.
- Oturum ve cevap geçmişi: yalnız ilgili kullanıcıya izinli okuma.
- Soru ilerleme sayaçları: yalnız güvenilir backend.
- Oturum ve cevaplar: sahiplik ve sabit soru/sürüm referansları doğrulanır, doğrudan istemci yazımı yoktur.
- Önerilen sorgular: userId/status ile aktif oturum; userId/createdAt ile geçmiş; sessionId/questionIndex ile sıralı cevap dökümü; kullanıcının soru ilerleme dokümanlarına kimlik bazında erişim.
- Bir cevabın ilk kaydı, ilgili sayaç ve soru ilerlemesinin güncellenmesi gerektiğinde atomik ve idempotent olmalıdır. Oturum oluşturma veya kapama ile aktif işaretçi tutarlı kalmalıdır.

Proje sahibinin devam yönlendirmesi bu üç koleksiyon/alt koleksiyonun ve kullanıcı aktif oturum işaretçisinin kabulü olarak yorumlanmıştır.

## 6. Hukuk düellosu ve eşleştirme — ONAYLANDI

Referanslar: MOD-DUEL, MOD-LEAGUE, MOD-HOME ve MOD-NOTIFICATION. Arkadaş daveti için ayrı bir koleksiyon oluşturmaya gerek olmayabilir; davet aynı düellonun yaşam döngüsünde temsil edilir.

### 6.1. `duels/{duelId}` — düello ana kaydı

| Alan | Firestore tipi | Zorunlu | Önerilen kural |
|---|---|---|---|
| type | string enum | Evet | FRIENDLY veya RANKED |
| courseId | string | Evet | Seçili ders |
| participantIds | array<string> | Evet | Normal iki farklı UID; silinmiş katılımcılı terminal geçmişte yalnız kalan gerçek UID |
| deletedParticipantCount | integer | Evet | Başlangıç 0; yalnız terminal geçmişte 1; iki hesap silindiyse ortak kayıt kaldırılır |
| initiatorId | string veya null | Evet | FRIENDLY gönderen; RANKED sistem eşleşmesinde veya gönderen silindiyse null |
| questionRefs | array<map> | Evet | Tam 5 sıralı questionId/versionId |
| questionVersionIds | array<string> | Evet | questionRefs sürüm kimlikleri aynı sırada; yalnız backend türetir |
| status | string enum | Evet | PENDING_ACCEPTANCE, ACTIVE, RESOLVED, CANCELLED |
| invitationExpiresAt | timestamp veya null | Evet | FRIENDLY kabul son tarihi; RANKED null |
| acceptedAt | timestamp veya null | Evet | Davet kabul zamanı veya RANKED eşleşme başlangıcı |
| completionDeadlineAt | timestamp veya null | Evet | Kabul/eşleşmeden sonra ortak 24 saatlik süre |
| resolutionType | string enum veya null | Evet | NORMAL, FORFEIT; tamamlanmadan null |
| winnerId | string veya null | Evet | Galibiyette kazanan; null beraberlik/sonuç yok veya silinmiş kazanan (retainedResult otorite) |
| cancellationReason | string enum veya null | Evet | İptal gerekçesi; PDD-11 enum + ACCOUNT_SUSPENDED/ACCOUNT_DELETED |
| createdAt | timestamp | Evet | Güvenilir oluşturma zamanı |
| updatedAt | timestamp | Evet | Son güncelleme |
| resolvedAt | timestamp veya null | Evet | Nihai sonucun veya iptalin zamanı |

Tam soru referans seti direkt istemci okunabilir bir alanda olmamalıdır. Bu ana kayıt backend kontrollüdür; lobi ve tarihçe listeleme ile aktif soru erişimi için yetkili Cloud Functions gerektiğinde güvenli projection/DTO döndürür.

### 6.2. `duel_participants/{participantId}` — katılımcı durumu

Deterministik kimlik, duelId ve userId çiftinden türetilir.

| Alan | Firestore tipi | Zorunlu | Önerilen kural |
|---|---|---|---|
| duelId | string | Evet | Düello referansı |
| userId | string | Evet | Katılımcı UID; participantIds içinde olmalı |
| status | string enum | Evet | NOT_STARTED, IN_PROGRESS, COMPLETED; kesin terk durumları genişletilebilir |
| currentIndex | integer | Evet | Açık soru indeksi 0–4 |
| currentQuestionStartedAt | timestamp veya null | Evet | Açık sorunun güvenilir başlangıcı |
| currentQuestionDeadlineAt | timestamp veya null | Evet | Başlangıç +30 sn |
| correctCount | integer | Evet | Sunucu hesabı; sonuç öncesi gizli |
| wrongCount | integer | Evet | Sunucu hesabı; sonuç öncesi gizli |
| blankCount | integer | Evet | Sunucu hesabı |
| startedAt | timestamp veya null | Evet | Katılımcının ilk çözüm başlangıcı |
| completedAt | timestamp veya null | Evet | Katılımcının çözüm bitişi |
| updatedAt | timestamp | Evet | Son işlem |
| retainedResult | map veya null | Evet | Başlangıç null; silinmiş rakipli RESOLVED geçmişte {outcome, resolutionType, lpDelta, seasonId}; PDD-06 5.4 |

Aktif katılımcı yalnız izinli kendi konum/zaman durumunu alır; rakibin cevapları ve doğru sayısı açıklanmaz. Diğer tarafa tamamlanma/bekleme gibi güvenli durum bilgileri sunulabilir.

### 6.3. `duel_answers/{answerId}` — sunucu kontrollü cevaplar

Deterministik kimlik, duelId + userId + questionIndex birleşiminden türetilir.

| Alan | Firestore tipi | Zorunlu | Önerilen kural |
|---|---|---|---|
| duelId | string | Evet | Ana düello |
| userId | string | Evet | Katılımcı UID |
| questionId | string | Evet | Sabit soru kimliği |
| versionId | string | Evet | Sabit soru sürümü |
| questionIndex | integer | Evet | 0–4 |
| selectedOptionKey | string veya null | Evet | A–E; süre dolduysa null |
| result | string enum | Evet | CORRECT, WRONG, BLANK; backend hesabı |
| questionStartedAt | timestamp | Evet | Güvenilir başlangıç |
| questionDeadlineAt | timestamp | Evet | Başlangıç +30 sn |
| lockedAt | timestamp | Evet | Nihai cevap/timeout kaydı |

Sonuç öncesi soru çözümü ve rakip cevapları direkt Firestore okumasıyla açılmaz. Cloud Functions sonuç öncesi sadece mevcut soru ve süre gibi izinli veriyi aktarır; nihai sonuçtan sonra katılımcı kontrollü cevap inceleme DTO'su alabilir.

### 6.4. `match_queue/{uid}` — lig eşleşme kuyruğu

Doküman kimliği kullanıcı UID'sidir; böylece bir kullanıcının en fazla bir güncel kuyruk kaydı olabilir.

| Alan | Firestore tipi | Zorunlu | Önerilen kural |
|---|---|---|---|
| requestId | string | Evet | Her kuyruğa girişe ait stabil talep kimliği |
| courseId | string | Evet | Kullanıcının seçtiği ders |
| leagueTier | string enum | Evet | Talep anındaki lig kademesi |
| status | string enum | Evet | WAITING, MATCHED, CANCELLED, EXPIRED |
| requestedAt | timestamp | Evet | Kuyruğa ilk giriş zamanı |
| expiresAt | timestamp | Evet | requestedAt +24 saat |
| matchedDuelId | string veya null | Evet | Eşleşme oluştuysa ilgili düello |
| updatedAt | timestamp | Evet | Son işlem |

Kullanıcı istemcisinden diğer kuyruk kayıtları veya rakip seçimi doğrudan erişilebilir olmayacaktır. Aynı lig/ders, uygun rakip, kendisi olmama, tekrar önceliği ve aktif lig düello limiti sunucu eşleşme işlemiyle doğrulanır.

### 6.5. İlişkiler ve bütünlük

```text
duels 1 ── 2 duel_participants
duel_participants 1 ── 0..5 duel_answers
duels.questionRefs ──> question_versions
users 1 ── 0..1 match_queue
match_queue.matchedDuelId ──> duels
```

- Davet FRIENDLY türünde PENDING_ACCEPTANCE düello kaydı ile temsil edilir. Gönderen önceden çözebilir; ret/süre aşımı RESOLVED değil CANCELLED olarak işaretlenir.
- Güvenilir backend eşleştirme, davet, cevap kilitleme, timeout, sonuç ve iptal geçişlerini yürütür.
- Onaylanan ek kullanıcı bütünlük alanları (Bölüm 3.1): `activeRankedDuelId` (string/null) ve `activeFriendlyDuelIds` (array<string>, en fazla 3). Sıradan istemci yazamaz. PDD-11 Bölüm 7 onayı: bekleyen giden davet gönderenin kapasitesine dahil; alıcıya gelen davet kabul edildiğinde alıcı slotu ayrılır. Gönderen yalnız kabul edilmemiş daveti geri çekebilir.
- Puan sonuçlandırma ve katılımcı limitlerinin güncellenmesi atomik ve idempotent olmalıdır.
- Tam soru listesi ve cevap anahtarları yalnız güvenilir backend'in izin verdiği anda sunulur. Aktif skor göstergesi, doğru cevabı dolaylı olarak ifşa etmeyecek güvenli ilerleme verisiyle sınırlandırılır.

Bu dört koleksiyon ve kullanıcı üzerindeki iki ek bütünlük alanı proje sahibi tarafından onaylanmıştır. Kesin durum makinesi, sayaç zamanları ve kapasite geçişi hâlâ teknik sözleşme gerektirir.

## 7. Lig dönemleri, gruplar ve puan geçmişi — ONAYLANDI

Referanslar: MOD-LEAGUE, MOD-DUEL, MOD-HOME ve MOD-PROFILE. Haftalık LP, kullanıcının kalıcı unvanı veya tüm zamanların istatistiği değildir. Yeni haftada yeni üyelik kaydı oluşturularak önceki haftanın sonucu korunur.

### 7.1. `league_seasons/{seasonId}` — haftalık dönem

| Alan | Firestore tipi | Zorunlu | Önerilen kural |
|---|---|---|---|
| startsAt | timestamp | Evet | Türkiye saatiyle pazartesi 00.00 karşılığı |
| endsAt | timestamp | Evet | Sonraki pazartesi 00.00; dönem üst sınırı hariç |
| timeZone | string | Evet | Europe/Istanbul |
| status | string enum | Evet | OPEN, CLOSING, CLOSED |
| createdAt | timestamp | Evet | Oluşturma zamanı |
| closedAt | timestamp veya null | Evet | Güvenilir dönem kapama zamanı |

Dönem kimliği ve başlangıç/bitiş hesapları deterministik olmalıdır; geçmiş haftalar silinmez veya yeniden kullanılarak yeni hafta yaratılmaz.

### 7.2. `league_groups/{groupId}` — haftalık rekabet grubu

| Alan | Firestore tipi | Zorunlu | Önerilen kural |
|---|---|---|---|
| seasonId | string | Evet | Lig dönemi referansı |
| leagueTier | string enum | Evet | SULH, ASLIYE, ISTINAF, YARGITAY, GENEL_KURUL |
| groupNumber | integer | Evet | Dönem ve lig içinde benzersiz grup numarası |
| capacity | integer | Evet | İlk sürüm 8 |
| memberCount | integer | Evet | 0–8; backend yönetir |
| status | string enum | Evet | OPEN, CLOSED |
| createdAt | timestamp | Evet | Oluşturma zamanı |
| closedAt | timestamp veya null | Evet | Grup kapanışı |

Grup büyüklüğü ve rekabet kademesi, üyelik yazımı ile atomik doğrulanmalıdır. Bir kullanıcı haftalık dönemde aynı kademede yalnız bir rekabet grubuna üye olur.

### 7.3. `league_memberships/{membershipId}` — haftalık kullanıcı üyeliği

Deterministik doküman ID'si seasonId + uid çiftinden türetilir. Böylece bir kullanıcının aynı dönemde birden fazla lig üyeliği bulunamaz.

| Alan | Firestore tipi | Zorunlu | Önerilen kural |
|---|---|---|---|
| seasonId | string | Evet | Dönem referansı |
| groupId | string | Evet | Grup referansı; dönem ve lig eşleşmeli |
| userId | string | Evet | Kullanıcı UID |
| leagueTier | string enum | Evet | Haftanın lig kademesi |
| lp | integer | Evet | Başlangıç 0, sunucu hesabı |
| wins | integer | Evet | Haftalık RANKED galibiyetleri, başlangıç 0 |
| draws | integer | Evet | Haftalık RANKED beraberlikleri, başlangıç 0 |
| losses | integer | Evet | Haftalık RANKED mağlubiyetleri, başlangıç 0 |
| correctCount | integer | Evet | Haftalık geçerli RANKED doğru cevapları |
| lpReachedAt | timestamp | Evet | Mevcut LP değerine ulaşma zamanı |
| joinedAt | timestamp | Evet | Üyelik başlangıcı |
| updatedAt | timestamp | Evet | Son değişiklik |
| finalRank | integer veya null | Evet | Kapanıştan önce null |
| transition | string enum veya null | Evet | PROMOTED, DEMOTED, STAYED; kapanış öncesi null |
| nextTier | string enum veya null | Evet | Kapanış sonucu sonraki kademe |
| finalizedAt | timestamp veya null | Evet | Üyelik sonuçlandırma zamanı |

Güncel sıralama LP, galibiyet, doğru sayısı, LP'ye ulaşma zamanı ve son deterministik eşitlik anahtarıyla hesaplanır. Sıra numarası geçici konum olarak her güncellemede kalıcı field olmak zorunda değildir; finalRank kapanışta saklanır.

### 7.4. `league_point_events/{eventId}` — düellodan gelen puan kayıtları

Deterministik doküman ID'si duelId + userId çiftinden türetilir. Her sonuçlanmış uygun RANKED düello ve katılımcı için en fazla bir olay yazılır; 0 LP'li mağlubiyet de sıralama/istatistik tekilleştirmesi için olay olarak tutulur.

| Alan | Firestore tipi | Zorunlu | Önerilen kural |
|---|---|---|---|
| duelId | string | Evet | Geçerli RANKED düello kimliği |
| userId | string | Evet | Katılımcı UID |
| seasonId | string | Evet | Güvenilir sonuç zamanındaki dönem |
| membershipId | string | Evet | User/season üyeliği |
| outcome | string enum | Evet | WIN, DRAW, LOSS |
| resolutionType | string enum | Evet | NORMAL veya FORFEIT |
| delta | integer | Evet | 0, 1, 3; MOD-DUEL kurallarına göre |
| correctCount | integer | Evet | Uygun doğru cevap sayısı |
| appliedAt | timestamp | Evet | Puan olayının güvenilir işlem zamanı |

FRIENDLY veya iptal edilen düello için LP olayı oluşturulmaz. Olay oluşturma ile haftalık üyelik LP ve sıralama metriklerinin güncellenmesi atomik/idempotent olmalıdır.

### 7.5. İlişkiler, CRUD ve dönem kapama

```text
league_seasons 1 ── N league_groups
league_groups 1 ── 0..8 league_memberships
users 1 ── N league_memberships (farklı haftalar)
league_memberships 1 ── N league_point_events
duels 1 ── 0..2 league_point_events
```

- Haftalık dönem, grup ataması, üyelik, LP ve terfi/düşme yalnız güvenilir backend tarafından oluşturulur/güncellenir/kapatılır.
- Kullanıcı kendi dönem geçmişine ve yetkili güncel grup sıralamasına erişebilir. Diğer grup üyelerinin kişisel veri ve ham puan olayları ifşa edilmez.
- Dönem kapanışı, üyeliklerin finalRank ve transition ile sonuçlandırılması ve yeni haftanın LP=0 üyelikleri oluşturulması tekrar çalıştırılabilir bir backend süreci olmalıdır.
- Ana sayfadaki kullanıcı ligi `public_profiles.leagueTier` güncel projeksiyonu ile gösterilebilir; haftalık LP ve sıralama üyelikten gelir. Yeni dönem kapanışı/başlangıcı arasında geçici durumlar iş kuralı gerektirir.
- Önerilen sorgular: sezon durumu/zaman aralığı; seasonId+leagueTier grup arama; groupId sıralama anahtarları; userId/season geçmişi; duelId ile puan olaylarını kontrol.

Bu dört yeni koleksiyon proje sahibi tarafından onaylanmıştır.

## 8. İstatistik, günlük aktivite ve başarılar — ONAYLANDI

Referanslar: MOD-HOME, MOD-PROFILE, MOD-PRACTICE, MOD-DUEL ve MOD-ACHIEVEMENTS. Sayaçlar güvenilir olaylardan üretilen sunucu projeksiyonlarıdır; kullanıcı tarafından doğrudan değiştirilemez.

### 8.1. `user_statistics/{uid}` — kullanıcı performans özeti

| Alan | Firestore tipi | Zorunlu | Önerilen kural |
|---|---|---|---|
| practice | map | Evet | correctCount, wrongCount, blankCount, completedSessionCount, abandonedSessionCount: non-negative integers |
| friendly | map | Evet | wins, draws, losses, forfeitWins, forfeitLosses: non-negative integers |
| ranked | map | Evet | wins, draws, losses, forfeitWins, forfeitLosses: non-negative integers |
| distinctCorrectCount | integer | Evet | Her iki modda farklı doğru soru sayısı; başlangıç 0 |
| currentStreak | integer | Evet | Güvenilir hesaplanmış son seri değeri |
| lastActivityDayKey | string veya null | Evet | Son uygun çalışma günü YYYY-MM-DD (Europe/Istanbul) |
| updatedAt | timestamp | Evet | Son güvenilir projeksiyon güncellemesi |

Oranlar ayrı sabit field olarak depolanmak zorunda değildir; onaylı formüller üzerinden sayaçlardan türetilir. Hükmen galibiyet ve mağlubiyet ilgili wins/losses toplamının alt kümesidir, ikinci defa toplam düello sayısına eklenmez. Seri güncel tarih ile kontrol edilmeden eski değer güncel kabul edilmez.

### 8.2. `users/{uid}/course_statistics/{courseId}` — ders bazlı çalışma özeti

| Alan | Firestore tipi | Zorunlu | Önerilen kural |
|---|---|---|---|
| correctCount | integer | Evet | Bireysel geçerli doğru cevap sayısı |
| wrongCount | integer | Evet | Bireysel geçerli yanlış cevap sayısı |
| blankCount | integer | Evet | Bireysel geçerli boş cevap sayısı |
| distinctAnsweredCount | integer | Evet | Bölüm 15 uyarınca güncel uygun soru havuzundaki farklı bireysel boş olmayan cevaplanmış sorular |
| updatedAt | timestamp | Evet | Son güncelleme |

Bireysel ve düello istatistikleri birbirine karışmaz. Ders ilerlemesi için aktif yayınlanmış soru paydası ve kaldırılan soruların farklı soru sayacına etkisi Bölüm 15 ile kesinleşmiştir. Soru ve ders kapsamı değiştiğinde projeksiyon tutarlı kalmalıdır; sayaç hiçbir durumda keyfi istemci yazımına açık değildir.

### 8.3. `users/{uid}/daily_activity/{dayKey}` — günlük çalışma kaydı

Doküman kimliği, Europe/Istanbul zaman diliminde YYYY-MM-DD biçimindeki takvim günüdür.

| Alan | Firestore tipi | Zorunlu | Önerilen kural |
|---|---|---|---|
| practiceAnsweredCount | integer | Evet | Geçerli boş olmayan bireysel cevap sayısı |
| duelAnsweredCount | integer | Evet | Geçerli ve seri şartını karşılayan düello cevap sayısı |
| firstActivityAt | timestamp | Evet | O günün ilk uygun aktivitesi |
| updatedAt | timestamp | Evet | Son uygun güncelleme |

En az bir boş olmayan güvenilir kabul edilmiş cevap bulunan gün seri açısından geçerlidir. Onaylanan PDD-11 Bölüm 9.6 uyarınca offline cevaplar sunucunun ilk kabul ettiği Europe/Istanbul gününe işlenir. Düelloda geçerli nonblank kilit anı günlük aktiviteyi bir kez artırır; sonradan iptal edilse de seri katkısı korunur. Bu sayaç question_progress.duelAnsweredCount (yalnız uygun sonuçlanmış düellolar) ile aynı değildir; iptal doğruluk, LP veya sonuç metriğine katkı vermez. İlk aktivite zamanı sunucudan alınır.

### 8.4. `badge_definitions/{badgeId}` — rozet kataloğu

| Alan | Firestore tipi | Zorunlu | Önerilen kural |
|---|---|---|---|
| name | string | Evet | Türkçe rozet adı |
| description | string | Evet | Kullanıcıya gösterilen kazanım açıklaması |
| criterionType | string enum | Evet | Onaylanan sabit kriter tipi; backend uygular |
| threshold | integer | Evet | Kriter eşiği (ör. 7 gün, 100 soru) |
| displayOrder | integer | Evet | Vitrin sırası |
| isActive | boolean | Evet | Yeni kazanımlar için aktif katalog |
| updatedAt | timestamp | Evet | Katalog güncelleme zamanı |

İlk katalog MOD-ACHIEVEMENTS'taki altı rozet koduna karşılık gelir. Bu veri kendiliğinden çalıştırılabilir kod veya kullanıcı tarafından tanımlanmış hesaplama değildir.

### 8.5. `user_badges/{awardId}` — kazanılan rozet

Deterministik ID, userId + badgeId çiftinden türetilir; kullanıcı aynı rozeti normal kullanımda bir kez kazanır.

| Alan | Firestore tipi | Zorunlu | Önerilen kural |
|---|---|---|---|
| userId | string | Evet | Kullanıcı UID |
| badgeId | string | Evet | Katalog rozet kimliği |
| awardedAt | timestamp | Evet | İlk kazanım zamanı |
| sourceEventId | string | Evet | İlgili güvenilir kazanım tetikleyici kimliği |

Unvan eşikleri ilk sürümde dört sabit onaylı backend kuralıdır; ayrı bir koleksiyon yalnızca sayıyı artırmak için açılmaz. Güncel unvan `public_profiles.title` alanına yansıtılır, ayrı kazanım/rozet bildirimi güvenilir olayla tekilleştirilir.

### 8.6. İlişkiler ve veri sahipliği

```text
users 1 ── 1 user_statistics
users 1 ── N course_statistics ──> courses
users 1 ── N daily_activity
users 1 ── N user_badges
badge_definitions 1 ── N user_badges
```

- Hesaplanan metrikleri yalnız backend oluşturur/günceller. Verinin kaynak olayları practice_answers, duel_answers ve sonuç kayıtlarıdır.
- Kullanıcı kendi ayrıntılı istatistik ve ilerleme kayıtlarını okuyabilir. Diğer standart kullanıcılar bu özel veriye erişemez.
- Katalog okunabilir fakat normal kullanıcı tarafından değiştirilemez.
- Tekrar senkronizasyon, puan işlemi ve rozet olayı sayaçları veya kazanılan rozeti ikinci kez oluşturmamalıdır.

Bu beş koleksiyon/alt koleksiyon proje sahibi tarafından onaylanmıştır.

## 9. AI açıklama, kota ve istek kayıtları — ONAYLANDI

Referans: MOD-AI, MOD-PRACTICE, MOD-DUEL. Üç sabit AI seçeneği için yayınlanmış soru versiyonuna dayanan açıklama, günlük kota ve güvenilir istek yaşam döngüsü ayrı saklanır.

### 9.1. `ai_explanations/{cacheId}` — ortak AI açıklama önbelleği

Önerilen deterministik kimlik: questionVersionId + optionCode + promptVersion + language bileşenlerinin kanonik kodlamasından türetilen hash. Şablon/çıktı sözleşmesi değiştiğinde promptVersion artırılır. Aynı sürüm ve seçenek için uygun kayıt, farklı yetkili kullanıcılar arasında da paylaşılabilir; kişisel veriler üretilen açıklamanın bir parçası değildir.

| Alan | Firestore tipi | Zorunlu | Önerilen kural |
|---|---|---|---|
| questionId | string | Evet | Sorunun kimliği |
| questionVersionId | string | Evet | Değişmez soru sürümü |
| optionCode | string enum | Evet | SIMPLIFY_ARTICLE, EXPLAIN_CORRECT_ANSWER, EXPLAIN_WITH_CASE |
| promptVersion | string | Evet | Sabit açıklama şablonu/çıktı sözleşmesi sürümü |
| language | string | Evet | İlk sürüm tr |
| status | string enum | Evet | GENERATING, READY, FAILED, INVALIDATED |
| explanation | string veya null | Evet | Doğrulanmış AI çıktısı; yalnız READY durumunda kullanılabilir |
| sourceRefs | array of strings | Evet | Onaylı kaynak referansları; uydurulan referans kabul edilmez |
| modelId | string veya null | Evet | Kullanılan modelin kimliği; gizli anahtar değildir |
| generationRequestId | string veya null | Evet | GENERATING için aktif, READY/FAILED için son üretim sahibi istek kimliği |
| generationLeaseExpiresAt | timestamp veya null | Evet | İşlemin takılı kalmasına karşı sunucu son süresi |
| createdAt | timestamp | Evet | Oluşturma zamanı |
| updatedAt | timestamp | Evet | Son güvenilir değişiklik |

Önbellek doğrudan mobil istemciye okunabilir olarak açılmaz. Bir kaydın READY olması tek başına erişim yetkisi vermez; her istek için cevap kilidi, düello sonuç durumu, hesap ve ilgili soru erişimi doğrulanır. İptal edilmiş/geçersiz içerik yeniden sunulmaz. Üretim rezervasyonu aynı cacheId için eşzamanlı gereksiz sağlayıcı çağrılarını önlemek amacıyla sunucu tarafından yönetilir.

### 9.2. `users/{uid}/ai_daily_usage/{dayKey}` — kullanıcı günlük AI kotası

Doküman kimliği, güvenilir backend saatine göre Europe/Istanbul zaman diliminde YYYY-MM-DD biçimidir. Uygulama ilk istekte ilgili günün kaydını oluşturabilir; önceki günlerin sayaçlarını fiziksel olarak sıfırlamak gerekmez.

| Alan | Firestore tipi | Zorunlu | Önerilen kural |
|---|---|---|---|
| limit | integer | Evet | FREE için ilk sürüm 5; istemci değiştiremez |
| usedCount | integer | Evet | Başarıyla tüketilen yeni açıklama sayısı; başlangıç 0 |
| reservedCount | integer | Evet | Sonucu beklenen yeni üretim rezervasyonları; başlangıç 0 |
| updatedAt | timestamp | Evet | Son güvenilir kota işlemi |

Kural: usedCount + reservedCount <= limit. Yeni üretim öncesi rezervasyon atomik yapılır. Başarıda rezervasyon bir kez usedCount değerine aktarılır; başarısızlıkta veya süresi geçen üretim güvenle sonlandırıldığında iade edilir. Cache isabeti hiçbir sayacı artırmaz. Gün değişiminden önce başlatılan yeni üretim, tamamlanma zamanı farklı olsa bile rezervasyonun ait olduğu güne yazılır (PDD-11 onaylı kural). Yalnız ortak cache üretiminin başarılı sahibi 1 hak tüketir; bekleyen diğer yetkili kullanıcılar tüketmez.

### 9.3. `ai_requests/{requestId}` — idempotent istek yaşam döngüsü

İstek kimliği, doğrulanmış kullanıcı UID ve istemcinin yeniden denemelerde aynı kullandığı benzersiz işlem anahtarından deterministik olarak türetilir. Aynı kimlik başka soru/seçenek/bağlam için tekrar kullanılamaz.

| Alan | Firestore tipi | Zorunlu | Önerilen kural |
|---|---|---|---|
| userId | string | Evet | Doğrulanmış kullanıcı UID |
| questionId | string | Evet | İstenen soru |
| questionVersionId | string | Evet | Kullanıcının inceleme hakkı olan sabit sürüm |
| contextType | string enum | Evet | PRACTICE, DUEL |
| contextId | string | Evet | Yetkilendirmede kontrol edilen oturum veya düello kimliği |
| optionCode | string enum | Evet | İzinli üç seçenekten biri |
| cacheId | string | Evet | Açıklama önbelleği referansı |
| generationRequestId | string veya null | Evet | Yeni üretim sahibinin veya ortak bekleyicinin bağlandığı üretim isteği; doğrudan READY cache isabetinde null |
| dayKey | string | Evet | İstek kabul edildiği gün, Europe/Istanbul |
| status | string enum | Evet | PENDING, SUCCEEDED, FAILED |
| quotaState | string enum | Evet | NONE, RESERVED, CHARGED, RELEASED |
| resultSource | string enum veya null | Evet | CACHE veya GENERATED; yalnız başarılı sonuçta |
| failureCode | string veya null | Evet | Güvenli sabit hata kodu; sağlayıcı ham hatası veya anahtar yok |
| createdAt | timestamp | Evet | Güvenilir kabul zamanı |
| expiresAt | timestamp | Evet | Bekleyen işlemin sonlandırma sınırı |
| completedAt | timestamp veya null | Evet | Sonuçlanma zamanı |

### 9.4. İlişkiler ve işlem kuralları

```text
question_versions 1 ── N ai_explanations
users 1 ── N ai_daily_usage
users 1 ── N ai_requests
ai_explanations 1 ── N ai_requests
ai_requests N ── 1 ai_daily_usage (dayKey, userId)
```

- Yetki ve izinli seçenek doğrulaması, cache kontrolünden önce gerçekleştirilir. Aktif düelloda AI yardımına erişim yoktur.
- Hazır ve geçerli açıklama: sağlayıcı çağrısı yok, kota tüketimi yok. Günlük hak sıfırsa da yetkili cache isabeti dönebilir.
- Cache yoksa: yeni üretim için kota ve cache üretim rezervasyonu güvenilir backend tarafından atomik alınır. Aynı içerik hâlihazırda üretiliyorsa ikinci sağlayıcı çağrısı başlatılmaz; istemci mevcut sonucu bekler veya yeniden kontrol eder.
- Başarılı üretimde uygun çıktı cache kaydına yazılır ve ilgili rezervasyon bir kez tüketilir. Başarısız/geçersiz çıktı kota harcamaz. Takılı kalan işlemlerin süre aşımında, geç gelen sonuçların ikinci tüketim yapmasını engelleyen sahiplik doğrulaması ile güvenli temizleme yapılır.
- Uygun istek tekrarı ikinci açıklama üretimini ve kota tüketimini oluşturmamalıdır. Cache ve istek kayıtları backend yönetimindedir; kullanıcı yalnız yetkili fonksiyon üzerinden açıklaması ve kendi kalan hakkını alabilir.
- OpenAI API'ye kullanıcı kimliği, kişisel profil veya e-posta gönderilmez. Gizli anahtar Firestore'da saklanmaz.
- Kesin zaman aşımı, saklama süresi, hata kodları, hash kodlama yöntemi ve sağlayıcı çıktı validasyonu teknik sözleşmede tamamlanacaktır.

Bu üç koleksiyon/alt koleksiyon ve uygun açıklamaların kullanıcılar arasında ortak önbellekten yeniden kullanılması proje sahibi tarafından onaylanmıştır.

## 10. Bildirim, rapor ve admin yönetimi — ONAYLANDI

Referanslar: MOD-NOTIFICATION, MOD-SYSTEM, PDD-01 ve PDD-03. Mobil bildirimleri ve uygulama yönetiminin ortak backend veri sözleşmeleri tanımlanır. Admin Web ayrı projedir; bu veri modeli admin arayüzünün tamamlandığı anlamına gelmez.

### 10.1. `notifications/{notificationId}` — kullanıcı bildirim geçmişi

Doküman kimliği alıcı UID + olay kimliğinden deterministik türetilir. Aynı olay aynı alıcıya ikinci kayıt oluşturmaz.

| Alan | Firestore tipi | Zorunlu | Önerilen kural |
|---|---|---|---|
| userId | string | Evet | Bildirimin tek alıcısı |
| eventId | string | Evet | Tekilleştirilen güvenilir kaynak olayı |
| type | string enum | Evet | MOD-NOTIFICATION Bölüm 3 içindeki 11 olay kodu |
| title | string | Evet | Güvenilir şablondan oluşturulmuş Türkçe başlık |
| body | string | Evet | Güvenilir Türkçe bildirim metni |
| targetType | string enum | Evet | DUEL, LEAGUE, PROFILE, BADGES, ANNOUNCEMENT |
| targetId | string veya null | Evet | Tipine göre ilgili kayıt kimliği; kimlik olmayan hedeflerde null |
| readAt | timestamp veya null | Evet | Henüz okunmadıysa null; güvenilir ilk okunma zamanı |
| createdAt | timestamp | Evet | Orijinal güvenilir kaynak olay zamanı; geç teslim bu zamanı değiştirmez |
| expiresAt | timestamp | Evet | createdAt + 90 gün |

- Yalnız backend bildirim oluşturur. Kullanıcı yalnız kendi, henüz saklama süresi dolmamış bildirimlerini yetkili backend DTO üzerinden görür ve okundu işaretleyebilir. Doğrudan Firestore okumaları kapalıdır (Bölüm 16.2).
- Okunmamış bildirim sayısı, sahibi eşleşen readAt=null ve süresi dolmamış kayıtların sayısıdır. İlk sürüm için ayrıca kalıcı sayaç kaydı önerilmez.
- Sıralama createdAt azalan, eşitlikte doküman kimliği ile deterministik; son süresi dolmuş kayıtlar fiziksel silme henüz gerçekleşmemiş olsa dahi geçmişe dahil edilmez.
- Tek veya toplu okundu işlemi kullanıcının kendi kayıtlarıyla sınırlandırılır. FCM gönderimi ile Firestore geçmişi ayrı süreçlerdir. Olay kaydı tekilleştirme, bildirim taşıma kanalının tam bir kez teslim garantisi olduğu anlamına gelmez. Onaylanan cihaz bildirimi gerçek title/body değerlerini taşır; yalnız genel bildirim metni zorunlu değildir. Telefon önizleme tercihleri ve güvenilir hedef erişim kontrolü korunur (PDD-11 Bölüm 11.4).
- Bildirim hedefi yeniden yetkilendirilir; bildirimdeki referanslar erişim hakkı sağlamaz.

### 10.2. `users/{uid}/device_tokens/{tokenId}` — cihaz bildirimi kaydı

Önerilen doküman kimliği uygulamanın kurulum kimliğidir. Token yenilendiğinde aynı kurulum kaydı atomik güncellenir.

| Alan | Firestore tipi | Zorunlu | Önerilen kural |
|---|---|---|---|
| fcmToken | string | Evet | Geçerli cihaz bildirim hedefi; hassas, public erişime kapalı |
| platform | string enum | Evet | ANDROID, IOS |
| enabled | boolean | Evet | Cihaz bildirimi izinli ve aboneliği geçerli |
| createdAt | timestamp | Evet | İlk bağlama zamanı |
| updatedAt | timestamp | Evet | Token/izin güncellemesi |
| lastSeenAt | timestamp | Evet | Son doğrulanmış kayıt yenilemesi |

Güvenilir token kayıt fonksiyonu UID ve oturumu doğrular; çıkış, izin iptali, token yenileme ve geçersizleşmede kayıt kapatılır veya temizlenir. Aynı FCM token aynı anda farklı kullanıcılara bildirim göndermek üzere etkin olmamalıdır. Hesap değişimindeki fiziksel tekilleştirme onaylı push_token_bindings ile aynı transaction içinde yapılır (Bölüm 10.9, PDD-11 Bölüm 11.4). Token doğrudan standart kullanıcı sorgularına, public profile veya admin liste ekranına açılmaz.

### 10.3. `content_reports/{reportId}` — hatalı içerik raporu

Doküman kimliği, reporterUserId + targetKind + targetId bileşenlerinden deterministik türetilir. Soru hedefi değişmez soru sürümü; AI hedefi cache açıklama kaydıdır. Yeni soru sürümü ayrı raporlanabilir.

| Alan | Firestore tipi | Zorunlu | Önerilen kural |
|---|---|---|---|
| reporterUserId | string | Evet | Doğrulanmış rapor sahibi |
| targetKind | string enum | Evet | QUESTION_VERSION, AI_EXPLANATION |
| targetId | string | Evet | versionId veya cacheId |
| questionId | string | Evet | İlgili soru |
| questionVersionId | string | Evet | Rapor anındaki sabit soru sürümü |
| reasonCode | string enum | Evet | QUESTION_TEXT, ANSWER_KEY, EXPLANATION, AI_RESPONSE, OTHER; hedef tipiyle uyumlu |
| detail | string veya null | Evet | İsteğe bağlı, temizlenmiş açıklama; en fazla 500 karakter önerilir |
| status | string enum | Evet | OPEN, IN_REVIEW, RESOLVED, DISMISSED |
| createdAt | timestamp | Evet | Rapor kabul zamanı |
| updatedAt | timestamp | Evet | Son durum değişikliği |
| reviewedBy | string veya null | Evet | Yetkili uygulama yöneticisi UID |
| reviewNote | string veya null | Evet | Yetkili inceleme notu; kullanıcıya açık değildir |
| resolvedAt | timestamp veya null | Evet | Sonlandırma zamanı |

Yalnız eriştiği içeriği raporlayabilen doğrulanmış kullanıcı, güvenilir işlemle kayıt oluşturabilir. Aynı hedefe ikinci rapor oluşturulmaz. Kullanıcı yönetici notlarını veya başka kullanıcının raporunu okuyamaz; raporun doğrudan belge okuması kapalıdır. Yetkili yönetici raporun durumunu değiştirebilir; rapor doğrudan soruyu değiştirmez. Kaynak soruya ilişkin düzeltme mevcut İçerik Stüdyosu ile koordine edilir. Yeniden üretilen aynı cacheId için raporlanabilir çıktı sürümü ve stüdyoya iletim sözleşmesi ayrıca netleştirilecektir.

### 10.4. `app_config/mobile` — uygulama sistem yapılandırması

Tek sabit doküman; Karine'nin Android ve iOS minimum sürümünü ve bakım durumunu taşır.

| Alan | Firestore tipi | Zorunlu | Önerilen kural |
|---|---|---|---|
| androidMinBuild | integer | Evet | Pozitif desteklenen minimum Android build numarası |
| iosMinBuild | integer | Evet | Pozitif desteklenen minimum iOS build numarası |
| maintenanceEnabled | boolean | Evet | İlk değer false |
| maintenanceMessage | string veya null | Evet | Varsa Türkçe bakım mesajı |
| configVersion | integer | Evet | Her yetkili güncellemede artan sürüm |
| updatedAt | timestamp | Evet | Güvenilir son değişiklik |

Minimum sürüm kontrolünde platformun monoton artan tam sayı build numarası karşılaştırılır; ekrana yönelik pazarlama sürüm metni karşılaştırma anahtarı değildir. Uygulama açılışında giriş öncesi erişilebilen güvenli yapılandırma ile kullanıcıya durum bildirilir. Hassas anahtarlar veya admin bilgileri bu dokümanda bulunmaz. Değişiklik yalnız yetkili admin backend işlemiyle yapılır; yeni oturum kısıtlamaları backend'de de uygulanır. İstemcinin bildirdiği sürümün güvenilirliği ve mevcut oturum devam politikası ayrıca kesinleştirilir.

### 10.5. `announcements/{announcementId}` — genel uygulama duyuruları

| Alan | Firestore tipi | Zorunlu | Önerilen kural |
|---|---|---|---|
| title | string | Evet | Duyuru başlığı; boş olamaz |
| body | string | Evet | Duyuru metni; boş olamaz |
| audience | string enum | Evet | İlk sürüm ALL_ACTIVE_USERS |
| status | string enum | Evet | DRAFT, PUBLISHED, CANCELLED |
| createdBy | string | Evet | Yetkili APP_ADMIN UID |
| createdAt | timestamp | Evet | Oluşturma zamanı |
| updatedAt | timestamp | Evet | Son değişiklik |
| publishedAt | timestamp veya null | Evet | Yayın zamanı; ilk değer değişmez |
| distributionStatus | string enum veya null | Evet | Taslakta null; yayında PENDING, dağıtım bitince COMPLETED, dağıtım sürerken iptalde CANCELLED |
| distributionCursor | string veya null | Evet | Son işlenen kullanıcı UID'si; yalnız çalışan yazar, hiçbir yanıtta dönmez |
| cancelledAt | timestamp veya null | Evet | İptal zamanı |

İlk sürüm için duyurular tüm uygun aktif ve doğrulanmış kullanıcılara yayınlanır; özel premium hedeflemesi veya kişiselleştirilmiş kampanya yoktur. Duyuru yayınlama web admin tarafından yapılır. Yayın olayı alıcı başına tek APP_ANNOUNCEMENT bildirimi oluşturur; tekrar çalışan dağıtım aynı kaydı çoğaltmaz. DRAFT mobilde gösterilmez. Belge kimliği backend'in ürettiği UUID v4'tür. Yayın sonrası metin değişikliği yoktur; iptal, alıcı kümesi ve sayfalı dağıtım [PDD-11 12.5](11-api-contracts.md)'te kesindir (ADMIN-API-001).

### 10.6. `admin_audit_logs/{logId}` — yönetici işlem denetimi

| Alan | Firestore tipi | Zorunlu | Önerilen kural |
|---|---|---|---|
| actorUserId | string | Evet | Doğrulanmış yetkili yönetici UID |
| actionCode | string enum | Evet | SUSPEND_USER, RESTORE_USER, UPDATE_APP_CONFIG, CREATE_ANNOUNCEMENT, PUBLISH_ANNOUNCEMENT, CANCEL_ANNOUNCEMENT; REVIEW_REPORT henüz uygulanmadı |
| targetType | string enum | Evet | USER, APP_CONFIG, ANNOUNCEMENT; CONTENT_REPORT henüz uygulanmadı |
| targetId | string | Evet | İşlem yapılan kayıt kimliği |
| operationId | string | Evet | Güvenilir tekilleştirme anahtarı |
| changes | map | Evet | İzinli ve hassas olmayan değişiklik özeti; anahtar, token, parola veya ham kişisel veri yok |
| performedAt | timestamp | Evet | Güvenilir işlem zamanı |

Yönetici denetim kaydı, ilgili başarılı yetkili mutasyonla aynı atomik işlem içinde veya güvenilir idempotent olay mekanizmasıyla oluşturulur. Mobil standart kullanıcı erişemez. Web admin istemcisi kaydı doğrudan değiştiremez veya silemez. Saklama ve hesap silme politikaları sonraki sözleşmede belirlenir.

Belge kimliği `key("admin-audit", actorUserId, operationId)`; kayıt mutasyonla aynı transaction'da bir kez oluşur, reddedilen istek kayıt bırakmaz. `changes` alanları işlem başına kesindir (ADMIN-API-001) ve hem yazarken hem okurken denetlenir; listede olmayan alan taşıyan kayıt hiç gösterilmez:

| actionCode | targetType / targetId | changes |
|---|---|---|
| SUSPEND_USER, RESTORE_USER | USER / uid | {previousStatus, nextStatus, reason} |
| UPDATE_APP_CONFIG | APP_CONFIG / mobile | {previous, next}; her biri {androidMinBuild, iosMinBuild, maintenanceEnabled, maintenanceMessage, configVersion} |
| CREATE_ANNOUNCEMENT | ANNOUNCEMENT / announcementId | {nextStatus: DRAFT}; başlık ve metin yazılmaz |
| PUBLISH_ANNOUNCEMENT | ANNOUNCEMENT / announcementId | {previousStatus, nextStatus} |
| CANCEL_ANNOUNCEMENT | ANNOUNCEMENT / announcementId | {previousStatus, nextStatus, reason} |

### 10.7. İlişkiler ve yetki

```text
users 1 ── N notifications
users 1 ── N device_tokens
users 1 ── N content_reports
question_versions 1 ── N content_reports
ai_explanations 1 ── N content_reports (AI hedefi)
announcements 1 ── N notifications (duyuru olayları)
APP_ADMIN 1 ── N admin_audit_logs
```

- Bildirimler, tokenlar, raporlar ve admin denetim kayıtları kişisel veya operasyonel veri içerdiğinden genel okuma/yazmaya açılamaz.
- APP_ADMIN yetkisi güvenilir backend'de doğrulanır; FREE kullanıcının rolünü kendisinin değiştirmesi mümkün değildir.
- Raporlar mevcut soru üretim/onay sistemiyle karıştırılmaz. Bu kayıtlar geri bildirim ve inceleme süreci içindir.
- Duyuru ve sistem yapılandırmaları yönetim yetkisi gerektirir. Admin arayüzü ayrı projede geliştirilecektir.

Proje sahibinin devam yönlendirmesi bu altı koleksiyon/alt koleksiyonun önerilen kapsamının kabulü olarak yorumlanmıştır.

### 10.8. `api_operations/{recordId}`

Doküman kimliği PDD-04 key algoritmasıyla key("api-operation", actorUserId, operationId); aynı kullanıcıda operationId başka endpoint veya payload için yeniden kullanılamaz.

| Alan | Firestore tipi | Kural |
|---|---|---|
| actorUserId | string | Güvenilir Auth UID |
| operationId | string | İstek UUID v4 |
| functionName | string | İzinli callable adı |
| contractVersion | integer | İsteğin sözleşme sürümü |
| payloadHash | string | 64 küçük harf hex SHA-256, kanonik anlamlı payload özeti |
| status | string enum | PENDING, SUCCEEDED, FAILED |
| resourceType | string veya null | PRACTICE_SESSION, DUEL, PROFILE, AVATAR, USER, APP_CONFIG, ANNOUNCEMENT vb. izinli sabit kod |
| resourceId | string veya null | İlgili kaynak kimliği |
| resultMeta | map | Endpointin izinli sınırlı sonuç özeti; parola, token, cevap anahtarı, raw kişisel veri saklanmaz |
| errorCode | string veya null | Terminal güvenli appCode; retry edilebilir taşıma hatası terminal başarısızlık sayılmaz |
| createdAt | timestamp | İlk kabul |
| updatedAt | timestamp | Son işlem |
| completedAt | timestamp veya null | Terminal işlem zamanı |

PayloadHash girdisi endpoint, contractVersion ve alan adlarına göre artan sırada sıralanmış normalize edilmiş payload'ın kanonik UTF-8 JSON gösteriminden üretilir; iç nesne anahtarları da sıralanır, array sırası korunur. İzin listesi ve tip doğrulaması hash hesaplamadan önce tamamlanır. operationId ve client sürüm meta bilgisi iş payload'ı değildir. Kanonik kök nesne, recursive UTF-16 anahtar sıralaması, JSON primitive gösterimi ve SHA-256 test vektörleri [PDD-10 v1.0](10-coding-standards.md) Bölüm 4.4.2'de kesinleştirilmiştir. Gerçek yardımcı implementasyonu ve testleri ilgili uygulama görevinde yazılır.

Yönetim işlemlerinde (ADMIN-API-001) askıya alma PENDING açılır ve onu yalnız çalışan SUCCEEDED yapar; diğer yönetim işlemleri SUCCEEDED yazılır. `resultMeta`, askı ve geri açmada {nextStatus}, ayar değişikliğinde o isteğin oluşturduğu beş ayar alanıdır; duyuru işlemlerinde boştur.

#### İşlem kuralları

- Firestore-only mutation'da güvenilir işlem kaydı ve asıl mutasyon aynı transaction'a girer. Yeni işlem için kaynak oluşturulur/update edilir ve SUCCEEDED yazılır; tekrar çağrıda gerçekleşen işlem ikinci kez yapılmaz.
- Aynı operationId ve aynı endpoint/payload hash: önceki güvenilir sonuç/referans döner. İlgili kaynağın güncel durumunu almak gerekiyorsa yeniden owner kontrolü ile güvenli DTO okunur. Eski işlem yeniden uygulanmaz; güncel kaynak ile geçmiş işlem sonucunun farkı açıktır.
- Farklı endpoint veya payload hash: OPERATION_ID_REUSED (failed-precondition), mutasyon yapılmaz.
- İşlem sonucu kaybolduğunda aynı operationId korunarak çağrı tekrarlanır; yeni UUID üretmek yeni mantıksal istek demektir.
- Storage, Auth ve diğer dış yan etkiler için PENDING kaydı ve güvenilir devam/lease/telafi sözleşmesi ayrı ilgili fonksiyonlarda belirlenir; Firestore ile dış servis arasında ortak transaction varsayılmaz. AI modülünün mevcut ai_requests özel rezervasyon kaydı gereksiz yere ikinci kez çoğaltılmaz; PDD-11 Bölüm 10.4 genel işlem kaydını referansla bağlar.
- İlk sürümde terminal işlem kayıtlarının kullanıcı hesabı silinene kadar tutulması önerilir; eski işlem ID'si için kayıt temizlenip sessizce tekrar işleme alınmaz. Üretim hacmi için saklama maliyeti ve güvenli tekilleştirme süresi ayrıca değerlendirilir. Hesap silme politikası actorUserId ile kişisel işlem kayıtlarını temizler.
- Mobil/web istemci api_operations koleksiyonuna doğrudan okuyamaz/yazamaz. Admin uygulamasının keyfi işlem kaydı düzenleme yetkisi yoktur.

PDD-11 Bölüm 5 onayıyla api_operations eklendi; Bölüm 11.4 onayıyla aşağıdaki global token bağlama koleksiyonu da envantere dahil edildi. Fiziksel Firebase kaynağı oluşturulmadı.

### 10.9. `push_token_bindings/{tokenHash}` — global cihaz tokenı tekilleştirme — ONAYLANDI

Belge ID: FCM tokenının değişmeden UTF-8 baytlarının SHA-256 özeti, 64 küçük harf hex. Token değeri değiştirilmez veya normalize edilmez; baştaki/sondaki boşluklu, boş ve geçersiz token kabul edilmez.

| Alan | Firestore tipi | Zorunlu | Kural |
|---|---|---|---|
| userId | string | Evet | Tek etkin bağlı kullanıcının UID değeri |
| installationId | string | Evet | Aynı UID altındaki device_tokens kurulum UUID v4 değeri |
| updatedAt | timestamp | Evet | Güvenilir son bind zamanı |

Sadece backend erişir; ham FCM token burada çoğaltılmaz. Etkin device_tokens kaydı için tek bir global bağ bulunmalıdır. Yeni bağlama aynı transaction içinde eski eşleşen cihaz kaydını kapatır ve yeni etkin kaydı oluşturur/günceller. Eski token yenileme, çıkış, izin iptali veya kalıcı hata temizliğinde yalnız hâlâ aynı UID/kurulum/token eşleşmesinin bağı kaldırılır. Etkin olmayan kaydın global bağı bulunmaz. Eski asenkron hata yeni bağı bozamaz. Gönderimden önce iki yönlü eşleşme ve hesabın ACTIVE durumu kontrol edilir. Hesap silme QRY-39 ile kendi bağlarını temizler; yeni kullanıcıya geçmiş bağ yanlışlıkla silinmez. Fiziksel token sahipliği doğrulaması ve dış servis teslimi ayrıca PDD-06/07 kapsamındadır.

### 10.10. `account_deletions/{uid}` — güvenilir hesap silme işi

Backend-only. Belge ID Auth UID; eksik kullanıcı profili durumunda da aynı silme kilidi kullanılır; kullanıcı veya web admin ham iş dokümanına erişemez. PDD-06 Bölüm 5 kanoniktir.

| Alan | Firestore tipi | Kural |
|---|---|---|
| operationId | string | İlk kabul UUID v4, değişmez |
| phase | enum | ACCEPTED, SHARED_CLEANUP, PRIVATE_CLEANUP, AUTH_CLEANUP, FINAL_CHECK |
| requestedAt / updatedAt | timestamp | Sunucu zamanı |
| leaseId | string veya null | Geçerli işçi kimliği |
| leaseExpiresAt | timestamp veya null | Güvenilir lease sonu |
| attemptCount | integer | Non-negative |
| lastErrorCode | string veya null | Güvenli sabit kod |

Başarılı final kontrolden önce job/username rezervasyonu kaldırılmaz. Auth silme, Storage ve Firestore tek atomik transaction değildir; tekrar çalıştırılabilir worker, lease ve sahibi eşleşen güncel iş kontrolü zorunludur.

### 10.11. `maintenance_workers/{worker}` — zamanlanmış çalışanın durumu (PDD-CLOUD-002)

Belge kimliği `league` veya `admin`. Yalnız zamanlanmış iki işlev okur ve yazar; istemciye hiçbir erişim yoktur. Belgenin yokluğu hiç çalışmamış çalışan demektir.

| Alan | Tip | Kural |
|---|---|---|
| schemaVersion | integer | 1 |
| leaseId, leaseUntil | UUID ve Timestamp, ya da ikisi birden null | 120 saniyelik kira; yalnız sahibi süresi içinde konum yazar veya kirayı bırakır |
| updatedAt | Timestamp | Son yazım |
| cursors | map | `league`: verdict, reminder, queue, searches; `admin`: suspension, announcement |
| attemptCount | integer >= 0 | Art arda başarısız tur sayısı |
| lastErrorCode | `ITEM_FAILED`, `PHASE_FAILED`, `LEASE_EXPIRED` veya null | attemptCount 0 ise null |

- Konum `{id, at}` veya null'dır. `at`, sorgunun sıraladığı alanın tam hassasiyetli değeridir: verdict, suspension ve announcement için createdAt, reminder için completionDeadlineAt, queue için requestedAt. Ziyaret edilen belgenin başka alanı kopyalanmaz.
- `searches` en çok 100 bitmemiş kuyruk aramasıdır: `{uid, id, at, recentUid}`. Sınır dolunca yeni istek alınmaz, önce bunlar sürdürülür; hiçbiri sessizce silinmez.
- Sözleşmeye uymayan belge sıfırlanmaz: tur iş yapmadan hata verir ve uyarı yazar.

## 11. Koleksiyon envanteri — ONAYLANAN KAPSAM

Buradaki sayılar mantıksal koleksiyon türlerini ifade eder. Örneğin her kullanıcının ayrı question_progress yolu bulunabilir, ancak bu tasarım envanterinde yalnız bir alt koleksiyon türü olarak sayılır.

| Veri alanı | Kök koleksiyon | Alt koleksiyon türü | Toplam | Kaynak |
|---|---:|---:|---:|---|
| Hesap ve profil | 3 | 0 | 3 | Bölüm 3 |
| Ders ve soru | 5 | 0 | 5 | Bölüm 4 |
| Bireysel çalışma | 2 | 1 | 3 | Bölüm 5 |
| Düello ve eşleşme | 4 | 0 | 4 | Bölüm 6 |
| Lig | 4 | 0 | 4 | Bölüm 7 |
| İstatistik ve başarılar | 3 | 2 | 5 | Bölüm 8 |
| AI açıklama | 2 | 1 | 3 | Bölüm 9 |
| Bildirim ve yönetim | 5 | 1 | 6 | Bölüm 10 |
| API işlem tekilleştirme | 1 | 0 | 1 | Bölüm 10.8 / PDD-11 |
| Global FCM token bağlama | 1 | 0 | 1 | Bölüm 10.9 / PDD-11 |
| Hesap silme iş kilidi | 1 | 0 | 1 | Bölüm 10.10 / PDD-06 |
| Zamanlanmış çalışan durumu | 1 | 0 | 1 | Bölüm 10.11 / PDD-CLOUD-002 |
| **Toplam** | **32** | **5** | **37** | |

Ödevin en az 15 online koleksiyon beklentisi, alt koleksiyonları dahi saymadan tasarım düzeyinde karşılanır. Gerçek teslim kanıtı için ilgili koleksiyonların çalışan uygulamada oluşturulması ve işlevsel kullanımının test edilmesi gerekir. Firebase Auth hesapları, Storage dosyaları, FCM ve Drift tabloları bu sayıya dahil değildir.

## 12. Mantıksal ilişki diyagramları

Firestore ilişkisel bir SQL veritabanı değildir. Aşağıdaki ER diyagramları referansların ve kardinalitelerin mantıksal görünümüdür. Foreign key, cascade delete veya join davranışının Firestore tarafından kendiliğinden gerçekleştirildiği varsayılmaz. Sürüm referansları, ilişkiler ve erişim kuralları güvenilir backend tarafından kontrol edilmelidir.

### 12.1. Kullanıcı, içerik ve çalışma

```mermaid
erDiagram
    USERS ||--|| PUBLIC_PROFILES : projects
    USERS ||--|| USERNAMES : reserves
    COURSES ||--o{ TOPICS : contains
    TOPICS ||--o{ QUESTIONS : contains
    QUESTIONS ||--|{ QUESTION_VERSIONS : versions
    QUESTION_VERSIONS ||--|| QUESTION_SOLUTIONS : solution
    USERS ||--o{ PRACTICE_SESSIONS : starts
    COURSES ||--o{ PRACTICE_SESSIONS : selected
    TOPICS o|--o{ PRACTICE_SESSIONS : optional_scope
    PRACTICE_SESSIONS ||--o{ PRACTICE_ANSWERS : records
    QUESTION_VERSIONS ||--o{ PRACTICE_ANSWERS : answered
    PRACTICE_SESSIONS }o--|{ QUESTION_VERSIONS : fixed_order_refs
    USERS ||--o{ QUESTION_PROGRESS : owns
    QUESTIONS ||--o{ QUESTION_PROGRESS : tracks
```

Her oturum yalnız seçilen dersin, varsa seçilen konunun sabit sürüm referanslarını içerir. questions.currentVersionId, ilgili sorunun yayınlanmış sürümlerinden birini gösterir. Geri çekilmiş sorularda geçmiş sürümlerin korunması ayrı politikaya tabidir.

### 12.2. Düello, lig ve başarılar

```mermaid
erDiagram
    USERS ||--o{ DUEL_PARTICIPANTS : participates
    DUELS ||--|{ DUEL_PARTICIPANTS : has_two
    COURSES ||--o{ DUELS : selected
    DUELS }o--|{ QUESTION_VERSIONS : five_ordered_refs
    DUEL_PARTICIPANTS ||--o{ DUEL_ANSWERS : records
    QUESTION_VERSIONS ||--o{ DUEL_ANSWERS : answered
    USERS ||--o| MATCH_QUEUE : queues
    DUELS o|--o{ MATCH_QUEUE : may_match
    LEAGUE_SEASONS ||--o{ LEAGUE_GROUPS : contains
    LEAGUE_GROUPS ||--o{ LEAGUE_MEMBERSHIPS : groups
    USERS ||--o{ LEAGUE_MEMBERSHIPS : joins
    LEAGUE_MEMBERSHIPS ||--o{ LEAGUE_POINT_EVENTS : credits
    DUELS ||--o{ LEAGUE_POINT_EVENTS : eligible_results
    USERS ||--|| USER_STATISTICS : summarizes
    USERS ||--o{ COURSE_STATISTICS : owns
    COURSES ||--o{ COURSE_STATISTICS : aggregates
    USERS ||--o{ DAILY_ACTIVITY : records
    USERS ||--o{ USER_BADGES : earns
    BADGE_DEFINITIONS ||--o{ USER_BADGES : defines
```

ER gösterimindeki N sınırı, ilgili iş kurallarını kaldırmaz: her düello tam iki farklı kullanıcı ve tam beş farklı soru içerir; her katılımcı başına en fazla beş cevap; grup başına en fazla sekiz üye; uygun sonuçlanmış RANKED düelloda tam iki LP olayı, diğer düellolarda hiç LP olayı bulunur. Kullanıcının dönem başına tek lig üyeliği ve rozet başına tek kazanımı vardır.

### 12.3. AI, bildirim ve yönetim

```mermaid
erDiagram
    QUESTION_VERSIONS ||--o{ AI_EXPLANATIONS : cache
    AI_EXPLANATIONS ||--o{ AI_REQUESTS : serves
    USERS ||--o{ AI_REQUESTS : requests
    USERS ||--o{ AI_DAILY_USAGE : quota
    AI_DAILY_USAGE o|--o{ AI_REQUESTS : quota_day
    USERS ||--o{ NOTIFICATIONS : receives
    USERS ||--o{ DEVICE_TOKENS : registers
    USERS ||--o{ PUSH_TOKEN_BINDINGS : active_owner
    DEVICE_TOKENS ||--o| PUSH_TOKEN_BINDINGS : unique_active_token
    USERS ||--o{ CONTENT_REPORTS : submits
    QUESTION_VERSIONS ||--o{ CONTENT_REPORTS : references
    AI_EXPLANATIONS o|--o{ CONTENT_REPORTS : ai_target
    USERS ||--o{ ANNOUNCEMENTS : authorized_author
    ANNOUNCEMENTS o|--o{ NOTIFICATIONS : distributes
    USERS ||--o{ ADMIN_AUDIT_LOGS : authorized_actor
    USERS ||--o{ API_OPERATIONS : idempotent_actor
    APP_CONFIG {
        string documentId PK "mobile"
        int androidMinBuild
        int iosMinBuild
        boolean maintenanceEnabled
        int configVersion
    }
```

Cache isabetinde kota dokümanı bulunmayabilir, bu nedenle AI isteği ile kota kaydı arasındaki ilişki opsiyoneldir. APP_CONFIG sabit sistem dokümanıdır; işlem hedefi olarak audit log içinde referanslanabilir. Duyuru ve denetim kayıtlarında USERS ilişkisi yalnız APP_ADMIN yetkisi bulunan kullanıcılar için geçerlidir. Diğer denetim hedefleri targetType/targetId ile polimorfik temsil edilir.

## 13. Genel erişim matrisi — ONAYLANDI

Onaylı güvenlik yaklaşımı: varsayılan ret (default deny). Firebase Auth kimlik kaynağıdır. Normal mobil erişim için doğrulanmış e-posta, uygun rol ve ACTIVE hesap durumu aranır. Yetkili, sınırlandırılmış kayıt/tamamlama fonksiyonları ve güvenli başlangıç yapılandırması açıkça tanımlanan istisnalardır. APP_ADMIN yetkisi sunucuda doğrulanır; doğrudan Firestore belge yazma hakkı değildir.

Aşağıdaki tablo mobil istemci ile güvenilir backend arasındaki sınırdır. Salt okunabilir Firestore belgelerinin yetkisi belge düzeyindedir; hassas alan içeren belge için alan gizlemeye güvenilmez. **Tüm Firestore koleksiyonlarında doğrudan mobil ve web istemcisi yazımı kapalıdır** (proje sahibi onayladı). Kabul edilen kullanıcı ve admin mutasyonları yetkili backend fonksiyonlarından geçirilir. Firebase Auth kayıt/giriş, doğrulama ve izinli Storage yükleme akışları ayrı servis sözleşmelerine tabidir.

| No | Koleksiyon | Mobil doğrudan okuma | Yetkili backend işlemi |
|---:|---|---|---|
| 1 | users | Hayır | Profil sağlama, güvenli düzenleme, hesap durumu, aktif oturumlar |
| 2 | public_profiles | Hayır | Profil projeksiyonu, lig/unvan, avatar |
| 3 | usernames | Hayır | Benzersiz kullanıcı adı rezervasyonu ve güvenli arama |
| 4 | courses | G/L aktif | Onaylı katalog yönetimi |
| 5 | topics | G/L aktif konu + aktif üst ders | Onaylı katalog yönetimi |
| 6 | questions | Hayır | Yayın, seçim, geri çekme |
| 7 | question_versions | Hayır | Yayın ve yetkili oturum soru içeriği |
| 8 | question_solutions | Hayır | Yayın ve yalnız izinli çözüm DTO'su |
| 9 | practice_sessions | Hayır | Başlat, cevapla, tamamla, sonlandır |
| 10 | practice_answers | Hayır | Cevap kabulü ve sonuç |
| 11 | users/{uid}/question_progress | Hayır | Güvenilir soru ilerleme güncellemesi |
| 12 | duels | Hayır | Davet, kabul/ret, eşleşme, sonuç için yetkili DTO |
| 13 | duel_participants | Hayır | Katılımcı yaşam döngüsü ve izinli durum DTO'su |
| 14 | duel_answers | Hayır | Süre kontrolü, cevap ve izinli nihai inceleme |
| 15 | match_queue | Hayır | Gir, iptal et, eşleştir, süre sonlandır; kendi durum DTO'su |
| 16 | league_seasons | G/L (catalogReader) | Dönem açma/kapama |
| 17 | league_groups | Hayır | Grup atama ve yetkili sıralama DTO'su |
| 18 | league_memberships | Hayır | Dönem/üyelik/LP ve terfi |
| 19 | league_point_events | Hayır | Uygun sonuçların tek seferlik işlenmesi |
| 20 | user_statistics | Hayır | Güvenilir istatistik projeksiyonu |
| 21 | users/{uid}/course_statistics | Hayır | Ders istatistik projeksiyonu |
| 22 | users/{uid}/daily_activity | Hayır | Seri ve uygun günlük aktivite |
| 23 | badge_definitions | G/L aktif | Sabit rozet kataloğu yönetimi |
| 24 | user_badges | Hayır | Kazanım tekilleştirme |
| 25 | ai_explanations | Hayır | Yetkili açıklama ve ortak cache |
| 26 | users/{uid}/ai_daily_usage | Hayır | Güvenilir kota ve kalan hak DTO'su |
| 27 | ai_requests | Hayır | Rezervasyon, üretim ve idempotent sonuç |
| 28 | notifications | Hayır | Kendi süresi dolmamış bildirim DTO'su, olay oluşturma, tek/toplu okundu, temizleme |
| 29 | users/{uid}/device_tokens | Hayır | Token bağlama, yenileme, iptal |
| 30 | content_reports | Hayır | Rapor gönderme, yönetici inceleme; gerekirse güvenli sahip DTO'su |
| 31 | app_config | Yalnız app_config/mobile G; anonim dahil, list ret | Yetkili sistem ayarı değiştirme |
| 32 | announcements | Hayır | Yetkili duyuru yayınlama, alıcı dağıtımı ve uygun detay DTO'su |
| 33 | admin_audit_logs | Hayır | Yetkili işlem kaydı ve sınırlandırılmış yönetim incelemesi |
| 34 | api_operations | Hayır | Ortak mutation tekilleştirme, güvenilir işlem sonucu ve yeniden deneme |
| 35 | push_token_bindings | Hayır | Cihaz tokenının atomik tek etkin sahipliği; yalnız backend |
| 36 | account_deletions | Hayır | Backend-only silme iş kilidi ve güvenilir worker |
| 37 | maintenance_workers | Hayır | Zamanlanmış çalışanın kirası ve konumu; yalnız backend |

PDD-06 Bölüm 6.1–6.3 kanonik G/L, katalog okuyucusu, sorgu ve varsayılan ret koşuludur; yalnız 5 koleksiyon türünün tanımlı okuması açık. Admin Web iş verisi okuma/yazması backend sözleşmesi üzerinden yürütülür; anonim app_config/mobile get istisnası rol yetkisi değildir. Mobil USER'ın admin işlemlerini çağırması reddedilir. Güvenilir sunucu SDK'sı Firestore Security Rules'u atlayabileceğinden bulut fonksiyonlarının her biri kendi kimlik, rol, sahiplik, iş kuralı ve parametre doğrulamasını yapmak zorundadır.

**Henüz Security Rules kodu veya testleri yazılmamıştır.** Doğrudan sorgu koşulları, kimlik ve erişim testleri ve yönetici yetki kaynağı PDD-06 ile tanımlıdır; gerçek Rules kodu ve testleri uygulama promptunda yazılır.

## 14. Standart alan, kimlik ve zaman sözleşmesi — ONAYLANDI

Bu bölüm aynı gereksinimleri uygulayan farklı ajanların uyumsuz şema, doküman anahtarı veya tarih davranışı üretmesini önlemek için Bölüm 3–10 tablolarına ortak teknik kurallar ekler. Proje sahibi bu genel standartları onaylamıştır; aşağıdaki sözleşme önceki belirsiz kimlik ve alan kurallarını kesinleştirir.

### 14.1. Adlandırma ve tipler

| Başlık | Standart |
|---|---|
| Koleksiyon | snake_case, İngilizce, Bölüm 3–10'da yazılan tam yollar |
| Alan | lowerCamelCase, İngilizce, tabloda tanımlı sabit yazım |
| Enum | UPPER_SNAKE_CASE string; UI etiketleri Türkçe ve ayrı eşlenir |
| Hesap kimliği | Firebase Auth UID, değiştirilmez; e-posta/kullanıcı adı kimlik yerine kullanılmaz |
| Referans | İlgili dokümanın string ID'si, Firestore DocumentReference tipi kullanılmaz |
| Sayısal sayaç | Firestore integer, negatif olmayan, backend hesaplar |
| Boolean | Firestore boolean; "true"/"false" string olarak saklanmaz |
| Boş değer | Tabloda null izinli zorunlu alan belge üzerinde bulunur ve null yazılır; boş string ile karıştırılmaz |
| Boş koleksiyon değeri | array için []; map için tanımlı anahtarlar korunur; boş sayaçlar 0 |
| Tarih/saat | Firestore Timestamp, güvenilir UTC anı; gün/hafta sınırları Europe/Istanbul |
| Kullanıcı günü | YYYY-MM-DD; Europe/Istanbul takvim günü |
| İndeks | 0 tabanlı; UI görünen numarayı index+1 olarak üretir |

Başlangıç uygulama rollerinin saklama kodları USER ve APP_ADMIN'dir. Yeni mobil kayıt yalnız USER olur. membershipPlan ilk sürümde yalnız FREE'dir, rol değildir; PREMIUM davranışı uygulanmayacaktır. Kullanıcı kendisine rol veya plan atayamaz. Belirli enum değerleri ilgili koleksiyon alan tablolarından ve kesin durum makinelerinden gelir. Tanımsız enum veya yanlış tip sessizce geçerli varsayılan değere dönüştürülmez.

Zorunlu alanlar backend veri yazımında doğrulanır. Yeni alan veya enum eklenmesi PDD veri sözleşmesi ve uyumlu göç/okuma stratejisiyle sürümlenir. Beklenmeyen yeni alanların eski istemcide okunması geriye uyumlu olmalıdır; istemci yazma girdilerinde izin listesinin dışındaki alanlar reddedilir.

### 14.2. Deterministik kimlik algoritması

Birden fazla bileşenden türetilen kimliklerde ayraçla doğrudan dize birleştirmek yerine ortak `key(namespace, parts...)` işlevi kullanılır.

1. Namespace ve tüm parçalar string olarak alınır. Tam sayı parçalar baştaki sıfırlar olmadan normal onluk gösterime çevrilir. String parçalar aynen korunur; trim, case fold veya Unicode normalizasyonu bu işlevde uygulanmaz.
2. Namespace dahil her parça UTF-8'e kodlanır.
3. Her parçanın önüne UTF-8 bayt uzunluğunun onluk ASCII gösterimi ve ":" karakteri eklenir.
4. Kodlanmış parçalar, sırasıyla ve ek boşluk/ayraç olmadan birleştirilir.
5. SHA-256 sonucu 64 karakter küçük harf hexadecimal string olarak doküman ID'si olur.

Örneğin `key("practice-answer", "session-1", 0)` için hash girdisi tam olarak `15:practice-answer9:session-11:0` olur. Bütün backend servisleri aynı ortak yardımcıyı kullanmalıdır. Aşağıdaki test vektörü farklı dillerde uygulama doğrulamasında zorunlu olacaktır.

```text
namespace = practice-answer
parts = session-1, 0
utf8 input = 15:practice-answer9:session-11:0
sha256 = 052a2ddc9af7d8b5f5044cc2ab6ab125422312b5690cc000b3432f4728f9290c
```

PDD-10 v1.0 Bölüm 4.4.1 ortak helper imzasını, safe integer/geçerli Unicode sınırını ve ek Türkçe UTF-8 test vektörünü tanımlar; implementasyon ve gerçek test henüz yoktur.

### 14.3. Koleksiyonlara göre belge kimlikleri

`key(...)` Bölüm 14.2'deki işlevdir. UUID, sunucunun oluşturduğu rastgele UUID v4 ve küçük harfli standart tireli biçimdir. İstemci çevrimdışı/tekrarlı isteklerde kullanacağı işlem UUID'sini bir kez üretir ve aynı mantıksal istekte yeniden kullanır; kimlikten bağımsız olarak sahiplik sunucuda doğrulanır.

| Koleksiyon | Belge kimliği kuralı |
|---|---|
| users, public_profiles, user_statistics, match_queue, account_deletions | Auth UID |
| usernames | Onaylı kullanıcı adı regex'ine uygun benzersiz küçük harf kullanıcı adı |
| courses | Stabil course slug; ASCII küçük harf, rakam, tire; ad düzenlense de değişmez |
| topics | key("topic", courseId, slug); stabil konu slug'ı |
| questions | key("question", sourceQuestionId); tek yetkili İçerik Stüdyosu kapsamında |
| question_versions | key("question-version", questionId, sourceVersionId) |
| question_solutions | İlgili versionId ile aynı |
| practice_sessions | Backend UUID |
| practice_answers | key("practice-answer", sessionId, questionIndex) |
| users/{uid}/question_progress | questionId |
| duels | Backend UUID |
| duel_participants | key("duel-participant", duelId, userId) |
| duel_answers | key("duel-answer", duelId, userId, questionIndex) |
| league_seasons | Dönemin başlangıç pazartesisi, Europe/Istanbul, YYYY-MM-DD |
| league_groups | key("league-group", seasonId, leagueTier, groupNumber) |
| league_memberships | key("league-membership", seasonId, userId) |
| league_point_events | key("league-point", duelId, userId) |
| users/{uid}/course_statistics | courseId |
| users/{uid}/daily_activity | dayKey |
| badge_definitions | MOD-ACHIEVEMENTS içindeki altı sabit badgeId kodu |
| user_badges | key("user-badge", userId, badgeId) |
| ai_explanations | key("ai-cache", questionVersionId, optionCode, promptVersion, language) |
| users/{uid}/ai_daily_usage | dayKey |
| ai_requests | key("ai-request", userId, clientOperationId) |
| notifications | key("notification", userId, eventId) |
| users/{uid}/device_tokens | Kurulum UUID'si, aynı kurulumda token yenilendiğinde değişmez |
| content_reports | key("content-report", reporterUserId, targetKind, targetId) |
| app_config | Sabit mobile |
| announcements | Backend UUID |
| admin_audit_logs | key("admin-audit", actorUserId, operationId) |
| api_operations | key("api-operation", actorUserId, operationId); PDD-11 Bölüm 5 |
| push_token_bindings | SHA-256(FCM token UTF-8 baytları), 64 küçük harf hex; Bölüm 10.9 |
| maintenance_workers | Sabit league veya admin; Bölüm 10.11 |

ID'nin deterministik olması tek başına idempotency sağlamaz. Aynı ID'li farklı payload reddedilmeli; aynı olayın tekrarında kayıt ve ilgili sayaçlar yalnız bir defa işlem görmelidir. Rastgele oluşturulan oturum/duello/duyuru gibi kaynaklarda istek tekrarlarını tekilleştirme sözleşmesi API tasarımında seçilecektir. İçerik Stüdyosu'nun gerçek sourceQuestionId ve sourceVersionId uyumluluğu doğrulanmadan entegrasyon başlamaz.

### 14.4. Saat sınırları

- Sunucu zamanı, cevap kabulü, düello son süreleri, LP, AI kotası, yayın ve yönetici olayları için otoritedir.
- Takvim günü ve haftalık lig aralıkları cihazın yerel saat dilimiyle değil Europe/Istanbul ile hesaplanır.
- Gün veya hafta aralığı başlangıç dahil, bitiş hariç tutulur. Pazartesi 00.00 tam anı yeni lig dönemine aittir.
- Cihazın gönderdiği saat, sunucu tarafından kabul edilmiş işlem zamanıymış gibi kullanılmaz. Offline cevapların kayıt ve kabul zamanı ayrı offline sözleşmesinde ele alınır.

## 15. Ana sayfa ders ilerlemesi — ONAYLANDI

MOD-HOME ve MOD-PRACTICE ayrı bireysel ilerleme ile MOD-PROFILE ayrı düello istatistikleri hedefi birlikte değerlendirilerek aşağıdaki kapsam proje sahibi tarafından onaylanmıştır.

- Payda: ilgili aktif dersin aktif konularındaki, güncel sürümü kullanılabilir PUBLISHED durumundaki farklı questionId sayısıdır.
- Pay: aynı soru kümesi içinde kullanıcının question_progress.practiceAnsweredCount > 0 olan farklı soru sayısıdır. Doğru veya yanlış geçerli bireysel kilitli cevap sayılır; boş cevap sayılmaz. Aynı sorunun tekrar çözümü payı ikinci kez artırmaz. Düello cevapları bu bireysel ders ilerlemesini artırmaz.
- Yüzde: payda sıfırsa 0 ve "Henüz soru yok" durumu; diğer durumda floor(100 * pay / payda). Tamamlanma yalnız tüm uygun farklı sorular bireysel olarak cevaplandığında %100 olur.
- Normal soru düzeltmesinde stabil questionId aynı kalır, önceden cevaplanmış olma korunur. Geri çekilen veya etkin olmayan konuya taşınan soru mevcut havuzdan ve ilgili ilerleme payı/paydasından çıkarılır; geçmiş cevaplar, kazanılmış unvan ve tarihsel istatistikler sırf bu nedenle silinmez. Hatalı içerik geri çekildiğinde PDD-11 Bölüm 12.7 uyarınca ACTIVE pratikte değerlendirme dışına alınan cevabın skor/istatistik etkisi bir kez çıkarılır; kazanılmış unvan, rozet ve günlük seri korunur. Önceden tamamlanmış düello sonucu değişmez.
- Test bitmeden kabul edilen her geçerli kilitli boş olmayan cevap ilerlemeye katkı verir. Offline cevap sunucuya kabul edilmeden yeni otoritatif Firestore sayacına yazılmış sayılmaz.
- course_statistics.distinctAnsweredCount alanı güncel kapsamın güvenilir projeksiyonudur. Yayın/geri çekme, ders/konu durum değişiminde bu projeksiyon güncel soru kümesine göre yeniden hesaplanır veya geçersiz kılınır. Yanlış/stale bir sayacı 100'e kırpmak çözüm değildir. Ana sayfa geçerli kapsam hesabı doğrulanmadan yanlış yüzde sunmamalıdır.

| Senaryo | Pay/payda | Beklenen |
|---|---|---|
| 200 uygun soru, 50 farklı bireysel cevap (doğru+yanlış) | 50/200 | %25 |
| Aynı 50 sorudan biri tekrar doğru cevaplanır | 50/200 | %25 |
| Yeni soru yalnız düelloda cevaplanır | 50/200 | %25 |
| Henüz cevaplanmamış soru boş bırakılır | 50/200 | %25 |
| Cevaplanmış bir soru havuzdan çekilir | 49/199 | %24 |
| Tüm uygun sorular bireysel olarak cevaplanır | 200/200 | %100 |
| Uygun soru bulunmaz | 0/0 | %0; Henüz soru yok |

Düello kazanımları ve iki modun ortak farklı doğru soru unvan sayacı mevcut onaylı kurallarıyla ayrı tutulur. Örneğin düelloda ilk kez doğru cevaplanan soru unvan ilerlemesini artırabilir, ancak bireysel ders yüzdesini artırmaz. Bireysel tekrar seçiminin düello geçmişini nasıl değerlendireceği ayrıca onaylanacak bir seçim kuralıdır.

## 16. Sorgu ve indeks planı — ONAYLANDI

Aşağıdaki sorgular veri modelinin gerçek kullanımlarını tanımlar. Eşitlik filtreleri, sıralama anahtarları ve güvenli erişim yolu birlikte planlanır. Bu tablo fiziksel indeks JSON'u veya Firebase'e kurulmuş indeks seti değildir. Fiziksel indeksler görev promptu kapsamında gerçek sorgu koduna göre `firestore.indexes.json` içinde sürümlenir ve emülatör/izinli geliştirme ortamında doğrulanır. Gereksiz indeksler eklenmez.

### 16.1. Sorgular

Gösterim: `=` eşitlik, `AC` array-contains, `ASC/DESC` sıralama yönü, ID doküman kimliğidir. Birden çok koşulu olan sorgularda tabloda listelenen sıralama ve filtre alanları birleşik indeks adayıdır. Tüm liste sorgularının son eşitlik çözümü stabil ID'dir.

| Kimlik | Koleksiyon | Filtre ve sıralama | Erişim ve kullanım |
|---|---|---|---|
| QRY-01 | courses | isActive=true; displayOrder ASC, ID ASC | İzinli mobil; ders seçimi |
| QRY-02 | topics | courseId=seçilen ders, isActive=true; displayOrder ASC, ID ASC | İzinli mobil; aktif üst ders kontrolüyle |
| QRY-03 | questions | courseId=ders, status=PUBLISHED, opsiyonel topicId=konu; ID ASC | Backend; konu seçili ve tüm konular için ayrı sorgu şekli, aktif konular ayrıca doğrulanır |
| QRY-04 | practice_sessions | userId=uid; createdAt DESC, ID DESC | Backend; doğrulanmış sahip oturum geçmişi |
| QRY-05 | practice_answers | userId=uid, sessionId=id; questionIndex ASC, ID ASC | Backend; doğrulanmış sahip oturum cevapları |
| QRY-06 | duels | participantIds AC uid; createdAt DESC, ID DESC | Backend; lobi/geçmiş güvenli DTO |
| QRY-07 | duels | participantIds AC uid, status=PENDING_ACCEPTANCE; createdAt DESC, ID DESC | Backend; initiatorId/süre ile gelen davetler güvenli cursor, en çok 20/sayfa, giden mevcut kapasiteyle sınırlı (PDD-07 3.2 / PDD-11 7.6) |
| QRY-08 | duels | status=PENDING_ACCEPTANCE, invitationExpiresAt<=now; invitationExpiresAt ASC, ID ASC | Backend; süre dolan davetleri işleme |
| QRY-09 | duels | status=ACTIVE, completionDeadlineAt<=now; completionDeadlineAt ASC, ID ASC | Backend; süresi biten kabul edilmiş düellolar |
| QRY-10 | duel_participants | status=IN_PROGRESS, currentQuestionDeadlineAt<=now; currentQuestionDeadlineAt ASC, ID ASC | Backend; uygun soru süre aşımı kontrolü |
| QRY-11 | duel_answers | duelId=id, userId=uid; questionIndex ASC, ID ASC | Backend; yalnız yetkili nihai inceleme |
| QRY-12 | match_queue | courseId=ders, leagueTier=kademe, status=WAITING; requestedAt ASC, ID ASC | Backend; süresi dolmuş, kendisi olan ve uygun olmayan rakipler ayrıca elenir |
| QRY-13 | match_queue | status=WAITING, expiresAt<=now; expiresAt ASC, ID ASC | Backend; kuyruk süresi sonlandırma |
| QRY-14 | league_groups | seasonId=dönem, leagueTier=kademe, status=OPEN; groupNumber ASC, ID ASC | Backend; kapasite doğrulaması ve grup atama |
| QRY-15 | league_memberships | groupId=id | Backend; en fazla 8 üyeyi al, onaylı lig eşitlik sırasıyla bellekte sırala |
| QRY-16 | league_memberships | userId=uid; joinedAt DESC, ID DESC | Backend; doğrulanmış sahip haftalık lig geçmişi |
| QRY-17 | league_memberships | seasonId=id | Backend; dönem kapama, sayfalı ve tekrar çalıştırılabilir |
| QRY-18 | user_badges | userId=uid; awardedAt DESC, ID DESC | Backend; doğrulanmış sahip kazanılan rozetler |
| QRY-19 | notifications | userId=uid, expiresAt>now; expiresAt DESC, ID DESC | Backend DTO; expiresAt ve createdAt aynı sıralama düzenini temsil eder (+90 gün) |
| QRY-20 | notifications | userId=uid, readAt=null, expiresAt>now; expiresAt DESC, ID DESC | Backend DTO; okunmamış sayaç ve toplu okundu |
| QRY-21 | notifications | expiresAt<=now; expiresAt ASC, ID ASC | Backend; saklama süresi sonu |
| QRY-22 | content_reports | status=seçilen durum; createdAt DESC, ID DESC | Yetkili yönetim; rapor kuyruğu |
| QRY-23 | content_reports | questionVersionId=id; createdAt DESC, ID DESC | Yetkili yönetim; ilgili içeriğin rapor geçmişi |
| QRY-24 | ai_requests | status=PENDING, expiresAt<=now; expiresAt ASC, ID ASC | Backend; süresi dolmuş rezervasyon temizliği |
| QRY-25 | announcements | status=seçilen durum; createdAt DESC, ID DESC | Yetkili yönetim |
| QRY-26 | admin_audit_logs | targetType=tip, targetId=id; performedAt DESC, ID DESC | Yetkili yönetim; hedefe ilişkin işlem geçmişi |
| QRY-27 | users | ID ASC, sayfa en fazla 25 | Backend; duyuru dağıtımı. Durum, rol ve tarih sayfada süzülür, böylece konum işareti hesap durumundan bağımsız ilerler; Auth doğrulama ayrıca yapılır |
| QRY-28 | users | status=DELETING; ID ASC | Backend; silinmekte olan profillerin mutabakatı; eksik profil için account_deletions kullanılır |
| QRY-29 | duel_participants | userId=uid; duelId ASC, ID ASC | Backend; hesap silme sırasında ilgili düelloları bulma |
| QRY-30 | content_reports | reporterUserId=uid; ID ASC | Backend; hesap silme sırasında rapor temizliği |
| QRY-31 | ai_requests | userId=uid; ID ASC | Backend; kendi AI istekleri için hesap silme işlemi |
| QRY-32 | practice_sessions | userId=uid; ID ASC | Backend; hesap silme sırasında tüm oturumları bulma |
| QRY-33 | practice_answers | userId=uid; ID ASC | Backend; hesap silme sırasında tüm cevapları bulma |
| QRY-34 | league_memberships | userId=uid; ID ASC | Backend; hesap silme sırasında lig bağlantılarını bulma |
| QRY-35 | league_point_events | userId=uid; ID ASC | Backend; hesap silme sırasında kendi LP olaylarını bulma |
| QRY-36 | league_point_events | membershipId=id; appliedAt ASC, ID ASC | Backend; lig olayları, mutabakat |
| QRY-37 | duel_answers | userId=uid; ID ASC | Backend; hesap silme sırasında kendi düello cevaplarını bulma |
| QRY-38 | api_operations | actorUserId=uid; ID ASC | Backend; hesap silme sırasında özel işlem kayıtlarını temizleme |
| QRY-39 | push_token_bindings | userId=uid; ID ASC | Backend; hesap silmede geçerli token sahibi eşleşmesiyle global bağ temizliği |
| QRY-40 | practice_sessions | status=ACTIVE; questionVersionIds AC versionId; ID ASC | Backend; geri çekilen sabit sürümden etkilenen oturumlar |
| QRY-41 | duels | status=PENDING_ACCEPTANCE veya ACTIVE (ayrı sorgular); questionVersionIds AC versionId; ID ASC | Backend; geri çekme nedeniyle tek terminal iptal |
| QRY-42 | ai_explanations | questionVersionId=id; ID ASC | Backend; geri çekilmiş sürüm için cache invalidation |
| QRY-43 | practice_answers | userId=uid; questionId=id; excludedAt=null; result=CORRECT; lockedAt DESC, ID DESC | Backend; geçerli farklı doğru dayanağı kontrolü |
| QRY-44 | practice_answers | userId=uid; questionId=id; excludedAt=null; result IN CORRECT/WRONG; lockedAt DESC, ID DESC | Backend; son geçerli bireysel nonblank cevap zamanını yeniden bulma |
| QRY-45 | users | isteğe bağlı status=seçilen durum; createdAt DESC, ID DESC | Yetkili yönetim; kullanıcı listesi |
| QRY-46 | practice_sessions | userId=uid, status=ACTIVE | Backend; askıda açık oturumun iptali |
| QRY-47 | announcements | createdAt DESC, ID DESC | Yetkili yönetim; bütün durumlar |
| QRY-48 | admin_audit_logs | isteğe bağlı targetType=tip; performedAt DESC, ID DESC | Yetkili yönetim; hedef kimliği olmadan geçmiş |
| QRY-49 | api_operations | functionName=adminSetUserStatus, status=PENDING; createdAt ASC, ID ASC | Backend; bitmemiş askılar |
| QRY-50 | announcements | status=PUBLISHED, distributionStatus=PENDING; createdAt ASC, ID ASC | Backend; bitmemiş dağıtımlar |

QRY-25, 26, 45, 48, 49 ve 50'nin bileşik indeksleri `firestore.indexes.json` dosyasındadır. Emülatör eksik indeksi hata saymaz; indekslerin buluta dağıtımı NOT RUN.

Hesap silme job taramasında account_deletions kullanılır; PDD-07 4.2: lease 120 sn, işçi 90 sn, en fazla 100 doküman yazım/silme batch; phase/lease sorgusu ve fiziksel index worker promptunda sabitlenir.

Tek dokümanın ID ile okunabildiği currentVersionId, aktif oturum işaretçileri, league season, sayaçlar, cache, gün kotası, kullanıcı adı ve deterministik cevaplar için gereksiz liste sorgusu kullanılmaz. Kullanıcıya özel alt koleksiyonlar doğrulanmış UID yolundan erişilir.

PDD-07 onaylı sayfalama: kullanıcı ve admin tarihçe/rapor ve gelen davet listelerinde en fazla 20 kayıt, son sıralama değerleri + doküman ID ile cursor. Backend bakım ve toplu işlemler sınırlı batch'lerle yürütülür; tek çağrıda sınırsız koleksiyon taramasına veya bütün kullanıcı verilerinin indirilmesine izin verilmez. İlk sürüm soru seçimi seçili ders/konu havuzu ve yalnız ilgili kullanıcının ilerlemesini sunucuda işler; büyük havuz performansı yük testinde doğrulanacak, gerekirse ayrı ölçeklendirme kararı alınacaktır.

### 16.2. Erişim matrisine onaylı düzeltme

Bölüm 13, PDD-06 Bölüm 6 ile güncellenmiştir; diğer kişisel owner sorguları da backend-only. Bildirimin süresini cihazın saatine bırakmamak ve yalnız süresi dolmamış belge okuma şartını kesin uygulamak için `notifications` doğrudan mobil okumadan backend DTO'suna alınması onaylanmıştır. Böylece QRY-19/20'de sunucu gerçek zamanı kullanır. Diğer kullanıcıya ait bildirim hiçbir durumda dönmez. Yönetici veya mobil istemci doğrudan veri yazamaz.

## 17. Saklama ve hesap silme politikası — ONAYLANDI

Bu bölüm ilk sürümün proje sahibi tarafından onaylanan genel teknik işleyiş politikasıdır. Hukuki uygunluk, yedeklerin saklanması ve üretim ortamındaki gizlilik politikası ayrıca teyit edilmeden bu tasarımın KVKK uyumlu olduğu iddia edilmez.

### 17.1. Saklama yaşam döngüsü

| Veri | Önerilen politika |
|---|---|
| Bildirim | Olay zamanından itibaren 90 gün (önceki onay); süresi dolan geçmiş backend tarafından döndürülmez, fiziksel temizlik ayrı çalışır |
| Bireysel oturum, cevap, kişisel ilerleme, istatistik, rozet | Hesap etkin kaldığı sürece çalışma geçmişi; hesap silmede temizlenir |
| Düello ve dönem geçmişi | İzinli katılımcının geçmişi korunur; silinen hesabın kişisel bağlantıları ayrıştırılır |
| Soru sürümleri/çözümleri | Referans veren geçmiş oturumlar veya geçerli içerik işlevleri varken korunur; geri çekilen içerik yeni oturuma seçilmez |
| Eşleşme kuyruğu | 24 saat sonunda WAITING kaydı EXPIRED olur; yeni kuyruk girişi aynı uid belgesini değiştirir |
| AI cache | Geçerli soru ve prompt sürümünde uygun biçimde yeniden kullanılabilir; geçersiz kayıtlar sunulmaz |
| API işlem kayıtları | İlk sürümde hesap etkin kaldığı sürece tekilleştirme; hesap silmede kaldırılır (PDD-11 Bölüm 5) |
| AI istekleri ve günlük kullanım | İlk sürümde hesap etkin kaldığı sürece idempotency kotası/işlem kanıtı korunur; hesap silmede kişisel kayıtlar kaldırılır. Uzun vadeli sıkıştırma/saklama süreleri ayrıca kararlaştırılır |
| Cihaz tokenı | Çıkış, izin iptali, hesap değişimi veya geçersizlikte kaldırılır ya da etkisizleştirilir; push_token_bindings kaydı aynı atomik sahiplik kontrolüyle temizlenir; artık gerekli olmayan kayıt temizlenir |
| Zamanlanmış çalışan durumu | Tek belge yerinde güncellenir; en çok 100 bitmemiş arama ve bir konum için UID tutar, arama bitince kaldırılır |
| Raporlar | Yönetim incelemesi için tutulur; hesap silmede kişisel rapor kaydı bütünüyle silinir (PDD-06 5.4) |
| Duyuru/yapılandırma/denetim | Yetkili yönetim işlevi için tutulur; denetim ayrıntılarının kesin süresi ve silinen hesapla bağlantısı üretim gizlilik sözleşmesine tabidir |

Bildirimde createdAt için orijinal güvenilir olay zamanı kullanılır. Geç işlenen eski olay yeniden 90 günlük süre başlatmaz. Saklama süresi bitmiş olay tekrar işlendiğinde bildirim oluşturulmaz. Fiziksel temizleme ile görünürlük süresi bağımsızdır.

### 17.2. Hesap silme

- Kullanıcı açıkça onay verir ve yeniden kimlik doğrular (MOD-AUTH).
- Onaylı yeni geçiş durumu: `users.status=DELETING`; ACTIVE erişimi kapatılır, yeni işlem/oturum/davet oluşturulamaz. Süreç, güvenilir backend tarafından kaldığı yerden devam ettirilebilir. `deletionRequestedAt` (timestamp/null) ve `deletionOperationId` (string/null) alanları silme işlemi dayanıklılığı için kullanılır; normal hesapta null.
- Aktif bireysel çalışma kapatılır; bekleyen eşleşme ve sonuçlanmamış düellolar iptal edilir, silme olayı yeni LP veya galibiyet/mağlubiyet üretmez. Daha önce kesinleşmiş rakip sonuçları ve kazanımları değiştirilmez.
- Kişiye özel profil, açık profil, avatar, cihaz tokenları ve ilgili global token bağları, bildirimler, kişisel bireysel kayıtlar ve alt koleksiyonlar, AI kullanıcı istekleri/kotaları, api_operations kişisel işlem kayıtları ve kişisel istatistik/rozet bağlantıları güvenli temizleme ile kaldırılır. Üst belge silinmesinin tek başına alt koleksiyonları temizlediği varsayılmaz.
- Sonuçlanmış ortak düello/lig tarihçesinde diğer kullanıcının meşru geçmiş kaydı korunabilir; silinen hesabın eski kullanıcı adı, avatarı, gerçek adı, e-postası ve özel kayıtlarına erişilemez. Kullanıcının eski UID'sini başka bir gösterimle saklamak tek başına anonimleştirme kabul edilmez. Rakibin geçmiş ekranında "Silinmiş kullanıcı" gösterilir. Ortak referansların kaldırılması, deletedParticipantCount, retainedResult ve güvenli DTO modeli PDD-06 Bölüm 5.4 ile belirlenir.
- Auth hesabının ve kullanıcı adı rezervasyonunun kaldırılması işlemin doğrulanmış son aşamalarına bırakılır. Tamamlanmadan kullanıcı adı başka hesaba verilmez; tamamlandıktan sonra yeniden kullanılabilir. Eski düello geçmişi yeni hesapla yanlış ilişkilendirilemez.
- Silme yürürken hata oluşursa yetki kapalı kalır, backend aynı deletionOperationId ile devam eder; işlem doğrulanmadan UI başarı göstermemelidir. Auth hesabı ve Firestore silmesi tek ortak atomik işlem değildir; telafi/tekrar mekanizması zorunludur.
- Yerel Drift cache ve oturum bilgileri cihazdaki silme/çıkış akışında kapatılır ve temizlenir. Eski offline veriler hesap kimliği/erişim kontrollerini aşamaz.

**Şema güncellemesi:** PDD-06 Bölüm 4–5 ile account_deletions, minAuthTimeSec, accountStatusOperationId, deletedParticipantCount ve retainedResult tanımlandı. Silme yaşam döngüsü ve kişisel veri envanteri PDD-06 Bölüm 5 kanoniktir; worker fencing, redakte operation kayıtları ve backup/restore açık kapıdır.

## 18. Veri bütünlüğü ve idempotency kontrol listesi — ONAYLANDI

| İşlem | Bütünlük ve tekrar kontrolü |
|---|---|
| Profil kaydı | UID + username rezervasyonu; kayıt tekrarında ikinci kullanıcı adı/çift profil oluşmaz |
| Soru yayınlama | Sabit questionId/versionId ve çözüm; eksik sürüm/cevap yoksa currentVersionId değişebilir; aynı sürüm farklı içerik olarak üzerine yazılamaz |
| Bireysel oturum açma | Kullanıcı aktif işaretçisi ile tek aktif oturum; başarısız başlangıç boş oturum bırakmaz |
| Bireysel cevap | sessionId/index deterministik tek cevap; geçerli cevap, sayaçlar ve ilerleme birlikte güvenilir işlenir |
| Düello/eşleşme | Katılımcı farklılığı, limitler, aynı ders ve sabit soru listesi; iki tarafın aktif işaretçileri tutarlı |
| Düello cevabı | duelId/userId/index tek cevap, süre ve oturum durumu sunucu kontrolü |
| Düello çözümü | Nihai durum bir kez oluşur; uygun RANKED sonuç için iki tekil LP olayı; tekrar sonuçlandırma yeni LP üretmez |
| Haftalık kapanış | Dönem ve kullanıcı üyelikleri deterministik; üyelik sonuçları/terfi tekrar işletildiğinde değişmez; kapanış yarışı teknik durum makinesinde çözülür |
| Rozet/unvan | Aynı rozet bir kez, stabil soruId başına iki modda en fazla bir farklı doğru, kazanım tekrar olayında değişmez |
| AI | Cache sahiplik rezervasyonu + kullanıcı kota rezervasyonu; başarı/başarısız/takılı işlemin tek sonuçlanması |
| Bildirim/duyuru | Olay/alıcı tekil kimliği, orijinal zaman, tekrar dağıtımda ikinci geçmiş kaydı yok |
| Cihaz tokenı | Global hash bağıyla tek etkin UID/kurulum; eski cleanup yeni bağı değiştiremez |
| Yönetici işlemi | Yetki doğrulaması, güvenilir mutation ve operationId ile bir audit kaydı |
| Hesap silme | Güvenli durum geçişi, tek silme işlem kimliği, yetki kapanışı ve tekrar çalıştırılabilen temizlik |

İşlemin birden fazla koleksiyonu etkilemesi gerekiyorsa uygun atomik sınır belirlenir. Firestore dışında Auth, Storage, FCM ve OpenAI yan etkilerinde atomik işlem varsayılmaz. Tekilleştirme anahtarları, güvenli durum makineleri ve telafi işlemleriyle tutarlılık test edilir.

## 19. İnceleme durumu ve uygulamaya geçiş kapıları

Proje sahibi 36 mantıksal koleksiyonun kapsamını, veri kimliği/alan standartlarını, bireysel ilerleme politikasını, erişim matrisini, sorgu planını, saklama ve hesap silme ilkelerini, bütünlük ve tekilleştirme yaklaşımını onayladı. Bu sürüm PR incelemesine hazır mantıksal tasarım taslağıdır. PDD-00 anlamında dosya bütünü DRAFT durumunda kalır; uygulama başlatmak için gerekli ayrıntılı sözleşmeler ayrıca onaylanır.

| Kimlik | Uygulama öncesi tamamlanacak konu | Bağlı doküman / görev |
|---|---|---|
| DB-OPEN-01 | Kayıt telafisi, rol yetki kaynağı, askıya alma, reauth ve hesap silme ortak tarihçe/backup modeli | PDD-06, MOD-AUTH, API |
| DB-OPEN-02 | İçerik Stüdyosu gerçek yayın payload, kaynak alanları, source ID eşlemesi, sürüm geçişi ve geri çekme istisnası | İçerik API sözleşmesi |
| DB-OPEN-03 | Bireysel seçimde düello geçmişi, son oturum kapsamı, rastgele seçim/test fixture ve boş havuz | MOD-PRACTICE, API |
| DB-OPEN-04 | Offline Drift şeması, çözüm erişiminin güvenlik sınırı, zaman atfı, çoklu cihaz ve senkronizasyon | PDD-03, MOD-PRACTICE, PDD-06 |
| DB-OPEN-05 | Düello durum makineleri, aktif slotlar, gecikmiş/terk cevaplar, atomik sonuç ve erken cevap ifşası testleri | MOD-DUEL, API, PDD-08 |
| DB-OPEN-06 | Haftalık lig kapanış yarışı, son eşitlik anahtarı ve doğru/LP olaylarının dönem atfı | MOD-LEAGUE, API |
| DB-OPEN-07 | Sayaç projeksiyonlarının güncellenme sınırı, günlük seri ve rozet ilerleme hesapları, geri çekme sonrası mutabakat | MOD-HOME, MOD-PROFILE, MOD-ACHIEVEMENTS |
| DB-OPEN-08 | AI hata kodları, üretim/rezervasyon süreleri, model/prompt/validasyon, cache invalidasyonu ve raporlanabilir çıktı sürümü | MOD-AI, API |
| DB-OPEN-09 | FCM token sahipliğinin güvenli doğrulanması, bildirim teslimi, admin duyuru ve rapor yönlendirmesi, kesin veri uzunluğu kısıtları | MOD-NOTIFICATION, MOD-SYSTEM, admin API |
| DB-OPEN-10 | Firestore Rules, fiziksel indeks JSON, doğrulanmış sorgular, gerçek online koleksiyonların pozitif/negatif testleri | PDD-06, PDD-08, Firebase kurulum promptu |
| DB-OPEN-11 | Saklama sürelerinin üretim gizlilik gereksinimleriyle doğrulanması; hata, audit ve yedek temizleme prosedürü | PDD-07, gizlilik ve operasyon |
| DB-OPEN-12 | Gerçek kullanıcı ve yönetici CRUD kullanım kanıtı, test fixture'ları ve FR/BR–TC–PR izlenebilirliği | PDD-08, PDD-09 |
| DB-OPEN-13 | Ortak api_operations payload hash test vektörü, endpoint sonuç meta alanları, dış servis lease/telafi ve üretim saklama eşiği | PDD-11, PDD-06/07 |

**Henüz oluşturulmayanlar:** Firebase projesi ve fiziksel koleksiyonlar, Security Rules, indeks yapılandırması, Cloud Functions, Flutter/Drift kodu ve gerçek test çıktıları. 31 kök + 5 alt koleksiyon türü tasarım varlığıdır; çalışan ödev tesliminin kanıtı değildir.

Bir sonraki tasarım adımında API ve veri işlem sözleşmeleri, UI/UX, authentication/authorization ve test belgeleri üzerinde çalışılacaktır. PDD-04 onayı, bu açık konulara bağlı kodlama izni vermez.

## 20. PDD-07 kaynak ve güvenilirlik uyumu

PDD-07 v1.0, NFR-008–014 ve NFR-020–021 kanoniktir: 5.000 sentetik soru/50 eşzamanlı test kullanıcı hedefi gerçek kapasite garantisi değildir; 20 öğe/sayfa gelen davetler dahil, güvenli cursor ve backend-only erişim. Hesap silme job'ı için 120 sn lease/90 sn işçi çalışma bütçesi, ≤100 yazım/silme batch ve 1/2/4/8/15/30 dk üst sınırlı geçici hata retry; başarılı dayanıklı ilerlemede attemptCount sıfır/lastErrorCode null. Diğer işlerin endpoint'e özgü batch sözleşmeleri korunur. Yeni koleksiyon eklenmedi: 36 tür (31 kök + 5 alt), 5 doğrudan okuma. PDD-CLOUD-002 sonradan yalnız backend'e açık `maintenance_workers` türünü ekledi: 37 tür (32 kök + 5 alt), doğrudan okuma yine 5. Gerçek yedek/restore ve maliyet planı açık; yedek geri yükleme silinmiş kimliği canlandıramaz.
