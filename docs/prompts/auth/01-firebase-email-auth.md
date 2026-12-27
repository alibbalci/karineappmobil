# PDD-AUTH-001 — Firebase e-posta kimlik doğrulama ve kayıt

| Alan | Değer |
|---|---|
| Görev | PDD-AUTH-001 |
| Sürüm | 1.1 |
| Durum | APPROVED — 27 Aralık 2026; yalnız local geliştirme, proje sahibinin exact SHA ile yürütme talimatı gerekli |
| Tasarım başlangıç SHA | 132ad8d6ab9d945d4a4c0103e76d518f2dcd580d (PR #13 sonrası main) |
| Branch | feature/firebase-auth |
| Repo | alibbalci/karineappmobil |
| Önkoşul | PDD-SETUP-001 ve PDD-UI-001 main'e merge edildi |
| Fixture | PDD-08 §3.1; demo-karine-test; bu prompt §8 |

## 1. Hedef ve yürütme izni

Kullanıcı simülatörde Karine'yi açıp gerçek Firebase SDK ile hesap oluşturabilmeli, kullanıcı adını rezerve edebilmeli, doğrulama maili isteyebilmeli, doğrulama sonrası giriş yapabilmeli, oturumunu koruyabilmeli, çıkış yapabilmeli ve şifre sıfırlama isteyebilmelidir. **Gerçek SDK + yerel Firebase Emulator Suite**, fake login değil. Orijinal marka, renk, font, giriş/kayıt/reset yerleşimi PDD-UI-001 ile aynen kalır. Çalışan auth sonrasında geçici korumalı home giriş yüzeyi görünür. Tam ürün ana sayfası bir sonraki PDD görevidir.

AGENTS.md ve CLAUDE.md zorunludur. Referanslar bu başlangıç SHA'sındaki kanonik belgeler: [PDD-00](../../00-pdd-workflow.md), [PDD-03](../../03-technical-architecture.md) §3–8, [PDD-04](../../04-database-design.md) §3, 8.1, 10.4, 10.8, 13–14, [PDD-05](../../05-ui-ux-guidelines.md) §2–3, 9, 16.1, [PDD-06](../../06-authentication-authorization.md) §2–3, 6, 10–11, [PDD-08](../../08-testing-strategy.md) §3–5, [PDD-09](../../09-requirements-traceability.md), [PDD-10](../../10-coding-standards.md) §2–6, [PDD-11](../../11-api-contracts.md) §2–3, 5, 11.6, [MOD-AUTH](../../modules/authentication.md), [UI-001](../ui/01-brand-auth-preview.md). Kanonik alan adları, gereksinimler, error/DTO, security ve test kuralları yeniden tasarlanmaz.

Handoff: proje sahibi branch'i, bu APPROVED sürümü ve exact prompt commit SHA'sını verir. origin/main yukarıdaki tasarım SHA'sı, origin/feature/firebase-auth handoff SHA'sı, worktree temiz olmalı. Aynı branch'te kod commit'leri, PR -> main; ayrı docs PR gerekmez. Push ve PR açma görev dahil, merge yalnız proje sahibine ait. Başka repo/branch, force push, main'e push, global SDK, ücretli servis, deploy veya hesap oluşturma yetkisi yok. Eksik teknik karar ve ciddi uyumsuzlukta dur; UI'daki küçük kozmetik ayrıntılar için tekrar tekrar onay isteme, önceki UI'ya sadık kal.

**Kapsam dışı:** canlı Firebase dev/prod projesi, gerçek e-posta teslimi, Google/Apple, premium, admin provisioning/web paneli, gerçek App Check enforcement, FCM, offline practice, hesap silme worker/reauth, katalog/quiz/düello/istatistik API'ları, tam Home UI, 3.15 sn marka animasyonu ve mağaza dağıtımı. Ayrı canlı dev kurulum onayı sonraki görevde; bu PR'da gerçek Firebase project ID, gerçek credentials, service account, secret, gerçek e-posta/hesap, public endpoint, release veya ücretli çağrı yok. Emülatör parola policy, gerçek token revocation ve enumeration korumasının desteklemediği kanıtlar dev/platform gate olarak açık kalır; gerçek sağlayıcı güvenliği PASS sayılmaz.

## 2. SDK, çalışma ortamı ve bağımlılıklar

Flutter 3.47.5 revision 6a19cca56475dbfba1478ee68d7bd0c2ef891da1 / Dart 3.13.4; mevcut toolchain.json, applicationId ve bundle ID tr.com.karineapp.mobile, Gradle 9.9.4, native tabanlar ve SVG/fontlar değişmez. Exact direct Flutter eklemeleri: firebase_core 5.3.0, firebase_auth 7.2.0, cloud_firestore 7.3.0, cloud_functions 7.2.0, flutter_secure_storage 11.2.0 (yalnız cooldown), uuid 4.7.0; dev integration_test sdk:flutter. PDD-10 §5.2'nin diğer paketleri eklenmez. Mevcut direct pinler ve OFL/asset hash'leri korunur. İlk çözüm flutter pub get, sonra committed lock ve --enforce-lockfile. SwiftPM tercih edilir, çözülmüş native lock kaydı korunur; SDK/minSdk yükseltme, dependency_overrides veya sahte native config yok.

Node 22.24.0/npm 10.9.9, .nvmrc=22.24.0; emulator Java Temurin 25.0.5+8; Gradle önceki başarılı JDK 21 koşumuyla ayrı tutulur (JVM target 17 korunur). İzole proje/CI PATH; global kaldırma/yükseltme yok. PDD-10 §5.3 CommonJS Node16 module/target ES2022 ve tüm strict flags. functions/package.json engines.node="22", packageManager="npm@10.9.9", main=lib/index.js.
- Runtime: firebase-functions 7.4.1, firebase-admin 14.7.0.
- Dev: firebase-tools 15.40.0, typescript 6.0.3, @types/node 22.20.8, vitest 5.1.2, @vitest/coverage-v8 5.1.2, @firebase/rules-unit-testing 5.0.1, firebase 12.19.0, eslint 10.17.0, typescript-eslint 8.77.0, prettier 3.10.3.
- v1.1 değişikliği (27 Aralık 2026, proje sahibi kararı): v1.0'daki @firebase/rules-unit-testing 6.0.0 ve firebase 13.5.1 paketleri Node >=24.12 ister; sabitlenen Node 22.24.0 ile `EBADENGINE` uyarısı verirler. İkisi yalnız test paketidir ve Node 22'yi destekleyen birlikte uyumlu sürümlere indirildi. Node, runtime paketleri ve diğer pinler aynıdır.
- Registry/peer/engine ve native uyumu doğrula. Bunlar PDD-10 pinli adaylar; başka sürüm zorunlu olursa somut blocker ve en küçük öneri. Audit sonucu saklanmaz; güvenlik/uyumluluk değişikliği yeni explicit karar. No --force, --legacy-peer-deps, auto-upgrade veya extra runtime framework.
- npm install sadece bu ilk lock oluşturma; sonra npm --prefix functions ci. Build çıktısı/cache/credentials ignored.

### 2.1. Local bağlantı (fail closed)

Yalnız debug + APP_ENV=local + FIREBASE_PROJECT_ID=demo-karine-test. Eksik veya farklı define, desteklenmeyen platform veya release/profile başlatma: Firebase SDK/iş veri çağrısı yapmadan dur; hiçbir fallback yok. Mevcut debug gate sürer. Firebase.initializeApp için yalnız demo proje konfigürasyonu (resmî FlutterFire demo init API; gerçek firebase_options.dart veya gerçek GoogleService dosyası üretme); doğrulanmış projectId. SDK'lar ilk işlemden önce emulator'a bağlanır, Auth languageCode tr, Firestore persistence kapalı, config sadece server kaynaklı. Android emulator host 10.0.2.2; iOS simulator 127.0.0.1. Android auto host eşlemesini iki kez uygulama. Fiziksel cihaz/IP override yok.
- firebase.json: 127.0.0.1 bind, auth 9099, firestore 8080, functions 5001, storage 9199, emulator UI 4000; functions region us-central1 **sadece local**, gelecekte cloud region ayrıca seçilir. .firebaserc varsa yalnız demo-karine-test, deploy komutu yok.
- Local Functions Admin SDK başlangıç ve test/helper süreçleri (seed/reset dahil) demo proje ve doğru emulator host/port env eşleşmesini doğrular; auth/firestore emulator env eksikse Admin SDK veri işlemi çalışmaz. Local tests dışında unsigned token kabul eden yol yok; Firebase Admin SDK emulator desteği dışında token decode/bypass yok.
- Native HTTP/ATS gereksiniminde sadece debug host/localhost'a izin, release manifest/Info.plist genel cleartext istisnası yok; yeni klavye/font/SDK ayarı ya da launcher değişikliği yok.
- Lock, cfg, emulator UI ve run komutlarını README'ye kaydet. Referans: https://firebase.google.com/docs/emulator-suite/connect_auth ve https://firebase.google.com/docs/emulator-suite/connect_functions .

## 3. Dosya ve mimari kapsamı

PDD-10 §2–4 layer/import kuralları kesin; tek shared Result, AppFailure, AppErrorCode, feature-first, manuel Riverpod, merkezi GoRouter. Presentation SDK import etmez; domain Flutter/Firebase bağımlılığı içermez. SDK yalnız data/bootstrap, DI provider wiring app/di. Pure validation/state/cooldown helpers domain. UI state immutable, pending tek iş, mounted/dispose, farklı UID/eskimiş async response göz ardı; logout ve route değişiminde hassas controller state temizlenir.

| İzinli yol | Sorumluluk |
|---|---|
| lib/main.dart, lib/app/bootstrap/firebase_bootstrap.dart | debug/local guard, SDK init ve emulator bağlama |
| lib/core/errors/{result,app_failure,app_error_code}.dart | PDD-10 §3.2 exact ortak Result/Failure/Unit ve hata kodu modeli |
| lib/features/auth/domain/entities/{auth_session,registration_input,session_access,app_config}.dart | Auth kimliği (UID/email, doğrulama), normalize profil input, enum access state, güvenilir config; parola entity persistence yok |
| lib/features/auth/domain/repositories/auth_repository.dart | aşağıdaki AuthRepository |
| lib/features/auth/domain/usecases/{auth_validation,verification_cooldown,resolve_access,auth_actions}.dart | saf PDD validasyon, cooldown, state resolver, akış usecase'leri |
| lib/features/auth/data/{datasources,models,mappers,repositories}/ | auth Firebase SDK, callable DTO tam şema, config ve cooldown adapters; domain repository implementasyonu |
| lib/app/di/auth_providers.dart | sadece bağımlılık wiring, injected clock ve UUID; Provider override yalnız test composition |
| lib/features/auth/presentation/controllers/auth_controller.dart | PDD-10 §3.3 Notifier, async akışlar, immutable auth state; refresh ve navigation için tek state source |
| lib/features/auth/presentation/pages/{launch_page,login_page,register_page,forgot_password_page,verify_email_page,auth_blocked_page}.dart | §6 tam davranış |
| lib/features/auth/presentation/widgets/{auth_field,auth_layout}.dart | mevcut ortak tasarım + alan hatası ve pending; preview notu kaldır |
| lib/app/{app,routing/app_router}.dart | mevcut tema, route guard, deterministic redirect; lifecycle observer |
| lib/features/home/presentation/pages/home_entry_page.dart | yalnız korumalı geçici Home giriş yüzeyi |
| functions/src/core/{auth,errors,contract,keys}/, functions/src/features/auth/{domain,data,application,presentation}/, functions/src/index.ts | PDD-10 §4; iki callable, common metadata/errors/hash/auth, profile transaction |
| functions/test/{unit,rules,integration,fixtures}/, functions/scripts/seed_local.ts | fixture, unit/rules/integration, açık local config seed |
| functions/{package.json,package-lock.json,tsconfig.json,tsconfig.test.json,vitest.config.ts,eslint.config.mjs,.prettierrc.json,.prettierignore}, .nvmrc, firebase.json, firestore.rules, firestore.indexes.json, storage.rules, .firebaserc | backend test/build ve local yapılandırma |
| pubspec.yaml, pubspec.lock, .gitignore, toolchain.json, android/app/src/debug/, iOS native dependency lock/config (debug local scope) | onaylı step; generated platform registration değişikliği ve lock gerekçesini raporla |
| test/features/auth/, test/app/, test/architecture/, integration_test/auth_flow_test.dart | §8, mevcut UI regresyonları, deterministic harness |
| scripts/check_architecture.dart, scripts/check_docs.py, scripts/test_check_docs.py, scripts/check_flutter.sh, scripts/check_toolchain.dart, scripts/check_backend.sh, scripts/check_emulator.sh, .github/workflows/ci.yml | kalite kapıları, testleri atlamadan genişlet |
| README.md, docs/09-requirements-traceability.md | komutlar, test ID/kanıt, açık gate |

Yeni modül veya shared widget kütüphanesi/repo refactor yok. Mevcut tema ve brand dosyaları değişmez. Liste içindeki alt dizinlerde tek sorumlulukla snake_case Dart / PDD-10 TypeScript isimlendirmesi; aynı işlevin iki farklı implementasyonu yok. Yeni kapsam/dosya ailesi gerçekten gerekliyse sor.

AuthRepository domain portu (PDD-10 Result; bütün operasyonlar Firebase data adapter üzerinden):

```dart
abstract interface class AuthRepository {
  Stream<Result<AuthSession?>> watchAuth();
  Future<Result<AuthSession>> signIn(String email, String password);
  Future<Result<AuthSession>> signUp(String email, String password);
  Future<Result<Unit>> createUserProfile(RegistrationInput input, String operationId);
  Future<Result<SessionAccess>> getSessionState();
  Future<Result<AuthSession>> refreshIdentity();
  Future<Result<Unit>> sendEmailVerification();
  Future<Result<Unit>> sendPasswordReset(String email);
  Future<Result<AppConfig>> getAppConfig();
  Future<Result<Unit>> signOut();
}
```

AuthSession yalnız uid/email/emailVerified; SessionAccess state enum, profileComplete, emailVerified; RegistrationInput firstName/lastName/username (şifre yok); AppConfig PDD-04 §10.4 alanları. Son başarılı gönderim zamanı için ayrı domain portu VerificationCooldownStore.read(uid)/write(uid, utcEpochMillis), Future<Result<int?>>/Future<Result<Unit>>; secure storage adapter ve UID bazlı anahtar. Son başarılı zamanı logout sonrası aynı UID cooldown bozulmasın diye koru; başka hesabın UI'sına sızdırma, parola/token saklama yok. Yerel saat manipülasyonu global güvenlik garantisi değildir; clock geri giderse mevcut beklemeyi erken tamamlamış sayma. Saat ve UUID üreticileri injectable; production UUID v4 gerçek random.

## 4. Backend sözleşmesi

Sadece iki 2nd gen onCall export: createUserProfile, getSessionState. PDD-11 §2.2–2.5, 3.3–3.4 exact envelope/DTO/error details; parse contractVersion=1 integer, client Android/iOS buildNumber positive integer, whitelist, mutation UUID v4, read operationId null + {}. client/platform UID/role kanıtı değildir. WEB bu iki normal mobil callable için izin verilmez; eksik/yanlış alan INVALID_INPUT, version INVALID_CONTRACT_VERSION; normal USER olmadan korumalı veri yok. Parola, tekrar, email, role, uid, plan, verified, timestamp profil mutation payload'ında reddedilir. UID yalnız doğrulanmış request token. Auth required, revocation-aware Admin verifyIdToken(token,true), mevcut Admin Auth kullanıcı (disabled yok), token/current emailVerified birlikte; geçici altyapı hatası ile geçersiz tokenı ayır. PDD-06 §3.4 önceliği aynen; account_deletions kilidi, APP_ADMIN, SUSPENDED, DELETING, tutarsız profil, stale auth_time; hiçbirinde READY uydurma. Admin provisioning bu aşamada yok ve canlı kurulum izinli değil: APP_ADMIN mevcut fixture reddedilir, gelecekteki provisioning rezervasyonunun path/flow kararı açık gate; yeni reservation koleksiyonu icat etme.

createUserProfile: server firstName/lastName validasyonu (Unicode White_Space trim, Cc/2028/2029 ham girdide yasak, codepoint 2–50), username tam ASCII regex hiçbir trim/lowercase yok. Transaction tüm önceki okumaları yazmalardan önce yapar; users/{uid}, public_profiles/{uid}, usernames/{username}, user_statistics/{uid}, account_deletions/{uid}, mevcut profile username bağı (gerekirse) ve api_operations key("api-operation",uid,operationId). PDD-04 §3.1–3.3 ve §8.1 **tüm** alanlar ve timestamp tipleri; başlangıç USER/FREE/ACTIVE, bütün null işaretçiler/boş array/map/sayaçlar, minAuthTimeSec=0, avatarPath=null, leagueTier=SULH, title=STAJYER. practice/friendly/ranked map tam sıfır. Firestore e-posta/credential yok. Güvenilir Timestamp, aynı transaction; ilk başarı dört profil/rezervasyon/statistics belgesi + işlem kaydı; başarısız collision veya ret hiçbir iş belgesi oluşturmaz. Aynı username iki UID concurrent → tek kazanan; ret USERNAME_TAKEN, UID ifşa yok. Aynı UID+aynı normalize payload/UUID tekrar → ALREADY_CREATED, ikinci yazma/sayaç yok, timestamp değişmez; sonraki session gereksinimi güncel doğrulama ile belirlenir. Aynı UUID farklı payload/endpoint → OPERATION_ID_REUSED, izinli kod taşıması PDD-11 §5.2. Aynı UID yeni UUID fakat farklı profil değerleri → PROFILE_ALREADY_CREATED, üzerine yazma yok. Eksik/çelişkili dört ilişki → INTERNAL_ERROR, otomatik onarım yok. Canonical hash/key ve operation kaydı PDD-04 §10.8/14.2, PDD-10 §4.4, PDD-11 §5; SUCCEEDED, resourceType=PROFILE, resourceId=uid, resultMeta yalnız {profileStatus:"CREATED" veya "ALREADY_CREATED"}, errorCode=null, güvenilir created/updated/completedAt. Hash/kayıt PII payload içermez.

getSessionState: salt read; PDD-06 §3.4 exact sıra. PROFILE_REQUIRED sadece Auth var, silme lock yok ve private profil yok (orphan records tutarsızsa güvenli hata); PROFILE_REQUIRED profili tamamlamadan verify/home yok. EMAIL_VERIFICATION_REQUIRED e-posta verified veya token claim eksikse. READY için bütün dört profile ilişkisi valid + role/status/auth_time + doğrulama. Dönen veri yalnız {state,profileComplete,emailVerified}; sessiz privileged data, email veya raw document yok. Guard işlem sırasında eski erişim kararını güvenilir diye yeniden kullanmaz. App config kontrolleri Flutter tarafında ayrıca zorunlu; bu aşamada başka protected backend endpoint yok.

## 5. Rules ve sistem config

Firestore rules v2: yalnız /app_config/mobile tek belge get (anonim dahil); liste yok. Diğer bütün doğrudan read/list/write ve alt koleksiyonlar default deny; **PDD-06 §6.2** users, public_profiles, usernames, user_statistics ve api_operations doğrudan okunmaz; katalog izinleri daha sonraki modülde açılır. Storage her path read/write deny. firestore.indexes.json boş indexes ve fieldOverrides (bu sorgular document get/transaction). Güvenilir Admin SDK seed_local.ts sadece demo emulator'ı doğrular ve yoksa app_config/mobile oluşturur: androidMinBuild=1, iosMinBuild=1, maintenanceEnabled=false, maintenanceMessage=null, configVersion=1, updatedAt Timestamp. Mevcut test config'i sessizce üzerine yazma yok. Client buildNumber mevcut pubspec 1; gerçek build metadata ile aynı değer; mismatch toolchain/test fail. Eksik/bozuk config ve offline server-get hatasında READY erişimi yok; UPDATE_REQUIRED öncelikli sonra MAINTENANCE. Local mağaza URL yok; sahte update linki yok. Config UI'da Auth/kısıt önceliğinden sonra ve yeniden öne gelince kontrol edilir. App Check, gerçek cloud password policy/verification/enumeration, revocation platform ve account deletion ayrıca dev/release gate, bu görev bunları tamamlandı diye işaretlemez.

## 6. UI ve iş kuralları

Route isimleri PDD-05: /launch ui-auth-001, /login ui-auth-002, /register ui-auth-003, /verify-email ui-auth-004, /forgot-password ui-auth-005, /home (home). Merkezi redirect: initial /launch; async loading, safe block/retry kullanıcının durumuna göre aynı launch yüzeyinde. Auth yok /login; guest login/register/reset gezilebilir. PROFILE_REQUIRED yalnız /register recovery; EMAIL_VERIFICATION_REQUIRED yalnız /verify-email; READY+config izinli /home; yanlış route/query/fragment/derin link ve eski history güvenli duruma replace. Kayıt sürerken geçişi körlemesine auth stream ile tetikleme; pending akışın son güncel session sonucuna göre yönlen. Gerçek auth/config çözüm bekleme, sabit splash delay yok; PDD-UI-001 statik launch aynen, animasyon ayrı. Async refresh eski UID ya da generation'a aitse discard. Foreground'da ve login, doğrulama kontrolü, başlangıç, doğrudan korumalı route erişimi öncesi refresh; ağ hatasında korumalı veri yok, logout mümkün.

- Login: mevcut tasarım; geçerli email + boş olmayan parola; parola trim/değiştirme yok. Submit yeşil, pending disabled "Giriş yapılıyor…". Yanlış parola/hesap yok aynı "E-posta veya şifre hatalı.". Ağ "Bağlantı hatası. Tekrar dene."; rate "Çok fazla deneme yapıldı. Bir süre sonra tekrar dene.". Başarı yalnız SDK + getSessionState + config sonucuna göre. Raw provider mesajı yok. E-posta biçimi PDD-06 §3.1 (trim Unicode White_Space, tam bir @, domain noktalı >=2 dolu parça, içeride White_Space/Cc yok).
- Register: mevcut altı alan, aynı sıra. Ad/soyad Unicode codepoint 2–50; username tam regex; e-posta yukarıdaki; şifre >=8 codepoint, ASCII büyük/küçük harf/rakam; tekrar birebir. PDD-05 §9.4 exact alan hata metinleri. Boş/geçersiz hiçbir SDK çağrısı yapmaz. CTA "Kayıt ol", pending "Hesap oluşturuluyor…". Önce SDK signUp, sonra profil callable; auth oluşturulup profile başarısızsa aynı UID ile recovery (başlık "Profilini tamamla", yalnız üç ad/soyad/username alanı, e-posta salt okunur, şifre alanı yok); yeni Auth hesabı açma, parola temizle. "Bu kullanıcı adı kullanılıyor. Başka bir kullanıcı adı seç." alan altında. "Profilin henüz tamamlanmadı. Bilgilerini tamamla." genel; recovery'de "Profili tamamla", çıkış. Taşıma hata retry aynı normalize input+UUID; yeni düzenleme yeni UUID. Restart recovery'de önce getSessionState, profile hazırsa tekrar yazma; profile yoksa yeni mantıksal input. Başarılı profil creation ardından ilk doğrulama maili bir kez; mail hatası hesap tekrar yaratmaz.
- Verify: PDD-05 §9.5, başlık "E-posta adresini doğrula", metin "E-postana gönderilen doğrulama bağlantısını aç. Ardından buraya dönüp doğrulamayı kontrol et."; mevcut kullanıcı emaili; "Doğruladım, kontrol et" → reload + forced ID token refresh + getSessionState. Hâlâ değilse "E-posta adresin henüz doğrulanmadı." İlk gerçek SDK başarı "Doğrulama e-postası gönderildi."; local emulator OOB link, gerçek teslimat iddiası yok. "Yeniden gönder" CTA, başarıdan 0…59s disabled "Yeniden gönder (N sn)" (ceil kalan); 60s enabled. Zaman UID+installation storage; başarısız gönderim zamanı değiştirmez, app restart otomatik mail yok; ilk mail pending double submit yok. Store read/write hatasında güvenli hata ve resend engeli, başarı uydurma yok. Çıkış butonu.
- Forgot: aynı bir email alanı, "Bağlantı gönder" pending "Gönderiliyor…"; geçerli biçim SDK sendPasswordResetEmail, bilinen/bilinmeyen kullanıcı ortak "Bu e-posta adresiyle bir hesap varsa şifre sıfırlama bağlantısı gönderilecektir."; ağ/rate ayrı güvenli hata. Sağlayıcının OOB reset akışı, özel SMS/OTP/endpoint yok. Giriş ekranına dön.
- Blocked: PDD-05 §16.1 metinleri, retry ve logout. Hesap silme/reauth sonraki görev; bu PR'da çalışmayan delete CTA yok. READY + config geçerli Home entry aynı krem/yeşil marka: app bar Karine, "Hoş geldin", "Karine hesabın hazır.", yeşil "Oturumu kapat". Sahte istatistik, sahte ders, alt bar veya başka modül linki yok. Bu geçici ekran release değildir. Sonraki PDD tam home ile değiştirecek.
- signOut SDK, private form/controller/provider/cache temizliği; logout sonrası back/deep link home açamaz. FCM/drift henüz yok; onlara dair sahte cleanup sonucu yok. Pending async iş eski hesaba dönmez; parola ve parola tekrarı route, local storage, crash/log, callable payload içermez. Auth SDK oturum persistence girişin tekrar istenmemesini sağlar.
- Marka/font asset'leri, (PDD-UI-001) 320 dp/1.3 yazı/scroll ve independent password visibility korunur; yeni UI'da aynı component, erişilebilir disabled/pending/hata.

## 7. Tooling ve CI

PDD-10 §6 + PDD-08 §4 standardı. Mevcut docs-check ve flutter-check, backend-check, firebase-emulator-check, android-e2e, pdd-gate job adlarını koru. Scope docs/flutter/backend/full (full değişiklik hem Flutter hem functions/rules/config ya da ortak ilgili CI/script; docs-only yalnız docs; backend/rules tekil değişiklik ilgili backend+emulator; auth cross-layer full). check_docs path whitelist §3 ve değişiklik testi; unknown path, yanlış secret, symlink, eksik referans reddi korunur; OFL hash/whitespace istisnası yalnız iki immutable lisans. check_architecture yeni graph ve izinli katman import'ları, cycle/symlink/unknown kontrolü; yasak import testleri zorunlu. Toolchain + lock testlerini pin eklemeleriyle genişlet. flutter-check Dart format (lib test scripts integration_test), analysis fatal, tests + >=80% eligible Dart domain/core mantığı; backend-check typecheck (src ve test), typed lint sıfır warning + Prettier check, unit >=80% hand-written business logic, build. Açıklanmış generated/types/SDK bootstrap istisnaları dışında kapsamdan iş mantığı çıkarma. Emulator-check gerçek CLI auth/firestore/functions/storage; rules, integration script ayrı; emulator seed/reset fail closed. android-e2e kritik auth akışı E2E-TC-001; Android runner gerçek AVD ve local suite ile (Linux ubuntu-24.04, emulator port/SDK/runner action pin ve gerekli JDK ayrı). Gerekli job'lar artık full PR için success; daha önceki false koşullarını bu scope için kaldır, pdd-gate skipped/cancelled/failure ise fail. Docs-only mevcut davranış korunur; backend-only bağımsız test; güvenli push permission sadece contents: read, deployment yok. Açık emulator E2E altyapı engeli varsa BLOCKED; gerçek cihaz/CI koşusu yerine fake başarı veya gate bypass yok.

Root komutları:
```sh
flutter pub get --enforce-lockfile
python3 -m unittest discover -s scripts -p test_check_docs.py
./scripts/check_flutter.sh
npm --prefix functions ci
npm --prefix functions run typecheck
npm --prefix functions run lint
npm --prefix functions run test:unit
npm --prefix functions run build
./scripts/check_emulator.sh
flutter build apk --debug --no-pub --dart-define=APP_ENV=local --dart-define=FIREBASE_PROJECT_ID=demo-karine-test
flutter build ios --simulator --debug --no-pub --dart-define=APP_ENV=local --dart-define=FIREBASE_PROJECT_ID=demo-karine-test
```
check_emulator.sh PDD-08 exact komut: ./functions/node_modules/.bin/firebase emulators:exec --project demo-karine-test --only auth,firestore,functions,storage "npm --prefix functions run test:rules && npm --prefix functions run test:integration". Ortam guard önce; seed_local test setup veya ayrı npm script seed:local; manuel start emulators:start --project demo-karine-test --only auth,firestore,functions,storage ve local seed. Android E2E aynı emulators:exec içinde seed + flutter test integration_test/auth_flow_test.dart -d DEVICE_ID --dart-define=APP_ENV=local --dart-define=FIREBASE_PROJECT_ID=demo-karine-test. iOS sim için aynı komut cihaz ID ile. READY uygulaması flutter run -d DEVICE_ID --dart-define=APP_ENV=local --dart-define=FIREBASE_PROJECT_ID=demo-karine-test. Pinli official tool metadata ve lock/build SHA gerçek logdan. Git diff --check (sadece hash-tamam iki OFL istisnası) ve docs checker --base tasarım SHA --head implementation SHA; lock diff exit 0.

## 8. Kabul testleri ve fixture

PDD-08 §3.1 FX-AUTH-A/B/U/S/D/P/M/OLD/ANON; sentetik fixture, T0, deterministik UUID dizisi ve bağımsız setup. Gerçek SDK integration fixture UID'leri/emulator Auth hesapları; unit testte test clock T0. Yeni hesap örneği: Ada / Test / karine_test_001 / karine_test_001@example.test / Test1234 / Test1234; farklı ikinci UID ve email aynı kullanıcı adıyla yarışır. Profil için normalize alanlar, timestamp/semantic DTO sonuçları karşılaştır. password policy dev kontrolü ve gerçek mail teslimi iddiası yok. Auth emulator OOB API/UI kullanılarak sentetik e-posta doğrulama ve reset code test harness'ta tüketilir; OOB code/token production UI veya loglarda yok. Fixture config T0, build 1. Test verisini demo host dışında asla resetleme.

| Test dosyası / suite | Bağlı test ID | Zorunlu assert |
|---|---|---|
| test/features/auth/domain/auth_validation_test.dart | TC-AUTH-007–015, SEC-AUTH-TC-001–005, UI-AUTH-TC-006–007 | 1/2/50/51 codepoint, Unicode boşluk/ham newline/Cc; username ali_07 / Ali / aliç / trailing newline / 2/21; email ali@example.com trim, iki @, boş domain parçası, space; şifrenin ASCII sınıfı / 7/8 codepoint / mismatch / raw koruma; login composition zorlamaz |
| test/features/auth/domain/verification_cooldown_test.dart | SEC-AUTH-TC-009/015, API-AUTH-TC-014–015, UI-AUTH-TC-010–011 | 59/60, önceki başarılı zaman, reopen, farklı UID, başarısız send, paralel send, clock geri, storage hata |
| test/features/auth/domain/resolve_access_test.dart | TC-AUTH-001/003/016–017, SEC-AUTH-TC-007/008/012/014 | §6 tüm guard state, config invalid/offline/version/maintenance önceliği, logout ve eski UID sonucu |
| test/features/auth/auth_flow_test.dart | UI-AUTH-TC-001–020 (ilgili), SEC-AUTH-TC-006/010/015 | injected repository ile login/reset güvenli hata, validate no SDK, double submit, normal recovery username collision, ağ kesintisi aynı UUID, restart profil kurtarma, OOB refresh flow, verify UI, reset sonucu, logout, private veri/route yok; önceki UI/brand regresyonu |
| test/app/app_router_test.dart | UI-AUTH-TC-001–002/014, TC-AUTH-001/003 | /home, guest/recovery/verify/block/ready, direkt ve geçmiş route, query/fragment, auth değişikliğinde refresh ve logout |
| functions/test/unit/{auth_validation,auth_state,contract_keys}.test.ts | SEC-AUTH-TC-003–005/007–008/011/014, API-AUTH-TC-006/007/009 | client/server aynı validator, strict envelope, hash/key PDD-10 vektörleri, role/lock/stale/session priority ve güvenli hata |
| functions/test/integration/auth.test.ts | API-AUTH-TC-001–004/006–009, SEC-AUTH-TC-006–008/011, TC-AUTH-004–005 | gerçek emulator SDK Auth + callable; atomik dört belge+operation, collision Promise.all aynı anda, tek UID, tekrar aynı/different hash, malformed payload ve role/UID injection ret, incomplete consistency, unverified claim, token refresh sonrası ready, suspended/deleting/admin lock, anonymous no mutation, provider-supported revoke/disable |
| functions/test/rules/auth.rules.test.ts | TC-AUTH-002, SEC-RULES ilgili auth/privacy senaryoları | anonim config get yalnız; list/write deny; A, B, U, S, D, P, M, OLD doğrudan users/public_profiles/usernames/statistics/operations ve nested doc read/list/write deny; Storage read/write deny |
| integration_test/auth_flow_test.dart | E2E-TC-001, FR-AUTH-001–007/009 | Android emulator ve iOS simulator: yeni signup → profile commit → verify ekranı, /home engelli → gerçek emulator OOB verify ve token refresh → geçici Home → logout → doğru parola login → session yeniden açış, reset istemi/OOB reset ve yeni parola login; Firestore doğrulanmış tek profil/rezervasyon, sıfır istatistik, parola/e-posta yok, farklı UID kontrolü |

PDD-09'da kapsamı kısmi olan TC'leri genel PASS sayma (ör. API-AUTH-TC-005 startPracticeSession henüz yok; hesap silme API-AUTH-TC-010/011, SEC-AUTH-TC-013; real-provider policy API-AUTH-TC-013 ve SEC-AUTH-TC-001 sağlayıcı alt testi; gerçek e-posta/enum/revoke doğrulama; UI-AUTH-TC-021–023 animasyon). Yerel unit vs gerçek emulator vs platform sonuç ayrı. E2E restart gerçek app process fırsatı test runner sınırlaması varsa ayrı manuel simulator yeniden açış ve state kanıtı; fake restart iddiası yok. E2E test ve CI birden fazla iş üstleniyorsa aynı hedef assert'ler korunur. Rules suite tüm yetki sınırları gözlemlenir.

## 9. Definition of Done

PDD-10 §6.5: en küçük gerekli dosyalar; format/analyze/typed lint/build PASS; Dart/TS unit coverage ayrı >=80; gerçek Rules/callable integration ve Android E2E PASS; iOS/Android debug build ve iOS simulator manuel gerçek signup/verify/login/logout (sentetik). Hedef ekranları cihazda göster: login (aktif yeşil CTA), registration, verification, Home giriş yüzeyi, password reset. Ekran görüntüsü ve build/test kanıtı, private credential/token/OOB kodu yok. PDD-09 §bu görev tablosu exact test file/test name, test edilen SHA, fixture, komut/exit code, sayılar/coverage, CI link ve kalan risk. Zorunlu test FAIL/NOT RUN/BLOCKED ise merge önerme; kullanıcının onayıyla başka göreve erteleme varsa prompt sürüm değişikliği ve gerekçe. Önceki PR'daki Gradle uyumluluk uyarısı varsa gizleme, ayrı upgrade yok. Prompt/dev dışı servis, admin ve yayın izinleri verilmemiştir. PR merge asla ajan tarafından yapılmaz.

Son rapor kısa: ne çalıştı, PR URL, CI, iki build/cihaz, ekran görüntü yolu, sapma/engel ve sıradaki Home görevi. Proje sahibinin incelemesini bekle.
