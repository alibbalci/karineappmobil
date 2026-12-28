# ADMIN-API-AUTH-001 — Admin Web için güvenilir Firebase yetki temeli

| Alan | Değer |
|---|---|
| Görev | ADMIN-API-AUTH-001 |
| Sürüm | 1.0 |
| Durum | APPROVED — mevcut güvenlik kararları ve yerel kapsam; yürütme için proje sahibinin exact prompt SHA talimatı zorunlu |
| Repo | alibbalci/karineappmobil |
| Branch | feature/admin-api-auth |
| Tasarım başlangıç SHA | 23368d6a360e80969d5cd2217220a5590d325f5e |
| Bağımlı web repo | alibbalci/karineapp, PR #2 merge SHA 758d27b811b78b4886dcd2cdb95ea81c98c07a26 |

## 1. Hedef / sınırlar

Mevcut Firebase backend'e ayrı, güvenilir APP_ADMIN yetki kontrolü kazandır. Web uygulamasının gerçek girişinden sonra çağıracağı ilk korumalı read endpoint olarak, PDD-11 §12.2'de zaten tarif edilmiş adminGetMobileConfig'i çalışır hale getir. İlk yerel admin hesabını güvenli ve tekrarlanabilir operatör seed komutuyla oluşturabil; normal mobil kullanıcı veya sahte WEB payload'ı yönetici olamaz. Java web repo bu görevde değişmez; sonraki ADMIN-AUTH-001, bu görevin merge SHA'sını kullanır.

Zorunlu referanslar [AGENTS.md](../../../AGENTS.md), [PDD-03](../../03-technical-architecture.md), [PDD-04](../../04-database-design.md) §3, 10, 13–16, [PDD-06](../../06-authentication-authorization.md) §2–6,10, [PDD-08](../../08-testing-strategy.md), [PDD-09](../../09-requirements-traceability.md), [PDD-10](../../10-coding-standards.md), [PDD-11](../../11-api-contracts.md) §2,3,11.6,12.1–12.2,12.5, [Admin Web foundation](https://github.com/alibbalci/karineapp/blob/758d27b811b78b4886dcd2cdb95ea81c98c07a26/docs/03-technical-architecture.md).

Yalnız demo-karine-test Auth/Functions/Firestore emulator. Gerçek admin hesabı, canlı Firebase, deployment/App Check, Java session, web UI, yeni login/register JWT endpointi, adminSetUserStatus/adminUpdateMobileConfig, kullanıcı listesi, duyuru ve audit mutation, içerik stüdyosu, AI, FCM kapsam dışı. Mevcut mobil UI/feature/API davranışı değişmez. Yeni collection veya bağımlılık yok.

## 2. İzinli dosyalar (backend scope)

| Yol | Sorumluluk |
|---|---|
| functions/src/core/auth/ | mevcut verified identity reuse, ayrı ReadReadyAdmin guard type |
| functions/src/core/contract/ | ayrı WEB envelope ve strict admin parser, mevcut mobile contract değişmez |
| functions/src/features/auth/{domain,application,data,presentation}/ | APP_ADMIN domain guard, local provision service, admin config read ve admin callable |
| functions/src/index.ts | adminGetMobileConfig export, mevcut onCall composition |
| functions/scripts/seed_local.ts | mevcut local seed'e ayrı --admin modu (başka script yolu ekleme) |
| functions/test/{unit,integration,rules,fixtures}/ | ayrı admin auth testleri |
| README.md, docs/06-authentication-authorization.md, docs/09-requirements-traceability.md, docs/11-api-contracts.md | exact local provision, test kanıtları ve WEB read sözleşmesi |

Mevcut auth feature altında admin yetki modülü; mobile ReadReadyAccount ve admin ReadReadyAdmin ayrı. Yeni klasör whitelist eklemek için scripts/check_docs.py veya CI değişikliği gerekmez. Firestore/Storage Rules değiştirme, mobil Dart/Gradle/dependency/toolchain değişikliği yapma. Mevcut fixture'ları genişletmek gerekirse dar değişiklik; test beklentisi gevşetilmez.

## 3. Güvenlik ve kesin API sözleşmesi

Mevcut runCallable boundary, assertLocalEnvironment, verifyIdentity (iptal kontrolü, live Auth getUser, password provider, disabled/email/token doğrulaması), safe AppError/log reuse. Her web callable backend tarafında gerçek Admin UID, canonical users/{uid}.role=APP_ADMIN, status=ACTIVE, Auth emailVerified=true hem token hem live kayıt, integer usable auth_time >= minAuthTimeSec, account_deletions yok, tutarlı profil/rezervasyon denetimi. Role claim/client beyanı/başka UID asla otorite değil. Guard iş verisi okumadan önce ve aynı read-only transaction (ileride mutation transaction) içinde. Auth dış servisi ve DB arasında atomiklik iddiası yok. Mobil guard değişmez ve APP_ADMIN mobil USER işlemlerinde ROLE_NOT_ALLOWED alır.

### WEB envelope

Mevcut parseEnvelope ve MobilePlatform yalnız ANDROID/IOS, pozitif buildNumber; aynen korunur. Yeni admin parser:
- contractVersion=1 (yanlış integer version INVALID_CONTRACT_VERSION; diğer malformed INVALID_INPUT).
- exact top-level keys {contractVersion,operationId,client,payload}; client exact {platform:"WEB",buildNumber:null}. ANDROID/IOS veya buildNumber non-null reddedilir.
- read operationId=null, gelecek mutation UUID v4; yalnız read çağrı bu görevde.
- payload adminGetMobileConfig için exact {}. role/uid/password/email/unknown alan kabul edilmez. Guard önce gerçek kimlik ve admin yetkisi, sonra request parse (önce yetki, sonra payload; yetkisizler iş verisini öğrenemez). Mevcut response {contractVersion:1,operationId:null,serverTime, data} UTC ISO string; mevcut error details.

### Admin profil modeli (local)

Kanonik users/{uid} PDD-04 §3.1 tüm zorunlu alanları mevcut initialDocuments().user ile aynı başlangıç alanları (firstName,lastName,username mevcut validasyon; role APP_ADMIN, membershipPlan FREE, status ACTIVE, trusted timestamps, aktivite/deletion/avatar/rate sınırlayıcı alanları null/[]/{}, minAuthTimeSec=0). usernames/{username} rezervasyon tekil, uid eşleşmesi ve timestamp. APP_ADMIN için public_profiles veya user_statistics, league membership, daily_activity oluşturulmaz; böylece mobil rakip/lig profili oluşmaz. Mevcut mobile USER creation dört belgeyle değişmez. Admin guard private user tam alanları (mevcut shape validator reuse/ortak saf helper), geçerli reservation, no deletion, role/status ve minAuthTime doğrular; admin guard mobile public/stats şartını taşımaz. Admin'e ait mobil active slot alanları başlangıç boş kalır; admin mobile gameplay yazamaz. Rol değişimi uygulama endpointi yok.

Guard hata önceliği:
1. no token AUTH_REQUIRED; invalid/expired/revoked/disabled/missing Auth SESSION_INVALID; geçici provider hatası TEMPORARILY_UNAVAILABLE.
2. deletion job veya DELETING ACCOUNT_DELETING; SUSPENDED ACCOUNT_SUSPENDED. Eksik user PROFILE_REQUIRED.
3. USER veya yetkisiz rol ROLE_NOT_ALLOWED (malformed rol/durum güvenli INTERNAL_ERROR, izin yok); role custom claim geçersiz.
4. eksik/bozuk admin private record/reservation INTERNAL_ERROR; doğrulanmamış e-posta EMAIL_NOT_VERIFIED; invalid/stale auth_time SESSION_INVALID. Yetkisiz işlem hiçbir mutation ve korumalı data dönmez.

### Endpoint: adminGetMobileConfig

onCall us-central1 mevcut demo guard, App Check daha sonra kendi onaylı gate. Payload {}, WEB read. Başarı data exact PDD-11 §11.6 config DTO {androidMinBuild:int,iosMinBuild:int,maintenanceEnabled:boolean,maintenanceMessage:string/null,configVersion:int,updatedAt:string}. Read-only, admin guard aynı Firestore read transaction, config validate mevcut core helper reuse/export; unknown stored fields DTO'ya sızdırılmaz. Eksik/bozuk config TEMPORARILY_UNAVAILABLE. WEB korumalı yönetim read, mobile minBuild veya maintenance ile bloklanmaz: admin bakım durumunu okuyup sonraki görevde düzeltebilmelidir. Normal mobil USER, config doc anonim izinli olduğu için bu protected callable'a yetkili sayılmaz. Başarılı çağrı web uygulamasının admin giriş yetkisi kontrolü olarak kullanılacak; her sonraki yönetim callable aynı guard'ı tekrar kullanmalıdır. Yeni adminSessionState, login, custom JWT veya auth server yok.

## 4. Lokal admin provisioning

Mevcut npm --prefix functions run seed:local komutunun args olmayan davranışı aynen kalır. Ayrı mod: npm --prefix functions run seed:local -- --admin --email <benzersiz-example.test> --username <3-20 geçerli> --first-name <ad> --last-name <soyad> [--verified-fixture]. Şifre yalnız stdin'den tek satır (terminalde kullanıcı gizli girdi veya CI pipe; argv, hardcode, stdout/log, repo env dosyası, Firestore yok). Mevcut 8+ büyük/küçük/rakam parola politikası. Bu mod yalnız .test e-posta, demo project + iki localhost emulator env kesin doğrulanınca işe başlar; malformed args/duplikasyon fail closed. --verified-fixture yalnız sentetik emulator CI/test için Auth emailVerified true, normal mode false ve emulator doğrulaması gerekir. Gerçek e-posta ve canlı proje asla kullanılamaz.

Yeni ve ayrı Auth hesabı: mevcut e-posta/UID'yi admin'e yükseltme, upsert etme, şifre değiştirme veya rezervasyon devralma yok. Auth createUser initially disabled=true (emailVerified flag yalnız explicit demo fixture). Ardından Firestore read-before-write transaction: username reservation, user, deletion lock, public/stats yok kontrolü; create users ve username reservation atomik, kanonik rol APP_ADMIN. Sonra Auth enable; ancak iki aşama da başarılıysa success. Cross-service crash/ambiguous commit durumunda hesabı otomatik silme veya eski hesabı yükseltme yok; disabled bırak ve güvenli hata/controlled local operator cleanup talimatı. Kaldırma/reset yalnız disposable emulator ortamı ve açık operatör işlemi. Birleşik local race'de username aynı anda iki hesap olsa en fazla biri başarılı; diğerinin etkin admin hesabı oluşmaz. Tekrar aynı var olan email/username hatayla çıkabilir; state değişmez. Şifreyi veya raw provider hata metnini stdout/stderr'e yazma. Success özetinde yalnız sentetik gerekli kimlik ve status; token yok. Script komutları ve fixture örneği README. Varsayılan seed'e gizli kullanıcı ekleme yok.

## 5. Kabul matrisi

| Suite | Senaryo ve beklenen |
|---|---|
| Unit | strict WEB envelope (unknown keys, buildNumber null, UUID/read, invalid role payload); mobile parser WEB'i halen reddeder; admin guard bütün hata öncelikleri, valid admin yalnız kendi kayıtları; config DTO exact/extra alan yok, bakım true/minbuild yüksek iken OPEN. |
| Unit provision | input/wrong host/wrong project, .test, duplicate, disabled-before-write, transaction race, enable order, hata/ambiguous commit güvenli; no raw password log, existing USER değişmez. |
| Firebase integration | actual Auth emulator password sign-in ile provisioned verified-fixture APP_ADMIN WEB adminGetMobileConfig 200 exact; unverified, disabled/revoked/deleted token, stale auth_time, SUSPENDED/DELETING/missing/malformed, role kaybı veya role claim sahteciliği reddi. USER WEB/valid mobile token admin endpoint reddi; APP_ADMIN mobile createUserProfile/getHomeOverview ve practice/duel girişinde ROLE_NOT_ALLOWED; direct backend map veya auth bypass oluşmaz. |
| Provision integration | gerçek emulator Auth+Firestore: normal USER email/username yükseltme girişimi reddi ve tüm kayıtlar unchanged, duplicate admin email/username, ayrı admin iki kayıt ve public/stat/league yok; doğru fixture admin login; normal mode email unverified gating; role restriction sonrası private veriler yok. |
| Rules | APP_ADMIN ve USER ham users/public_profiles/usernames/audit/notifications read/list/write yapamaz; config/mobile yalnız önceki get izni ve config write denied. Mevcut Rules coverage korunur. |
| Regresyon | Önceki auth/session, profile, home, practice/duel/league, notifications backend unit+integration testleri. Eski client envelope ve normal kayıt USER/FREE dört belge unchanged. |

İlgili SEC-ROLE-TC-001–010, SEC-AUTH ve API guard testleri PDD-09'a bağlanır; stüdyo yetki kontrolü implementasyon kapsam dışı ise NOT RUN. Emulator testlerinde gerçek SDK/HTTP; sentetik actor, gerçek fixture, production yok.

## 6. Test hızı, teslim ve CI

Backend-only iş: Flutter kaynakları/kontrat ve native değişmez. Mevcut check_docs scope=backend → docs-check, backend-check, firebase-emulator-check, pdd-gate başarı; flutter-check/android-e2e mevcut gate mantığı gereği SKIPPED (gerekçeli scope, PASS denmez). iOS/Android cihaz E2E yeniden çalıştırma yok. Mevcut CI workflow veya scope classifier'ı değiştirme; zorunlu shared whitelist değişikliği gerçekten çıkarsa önce bildir, tam gate'i atlatma. Geliştirme sırasında yalnız etkilenen unit/integration testleri, finalde ./scripts/check_backend.sh ve ./scripts/check_emulator.sh (ci aynı SHA kanıtı varsa lokal tam suite gereksiz tekrar yok; test çıktısını raporla), python3 -m unittest discover -s scripts -p test_check_docs.py, python3 scripts/check_docs.py --base 23368d6a360e80969d5cd2217220a5590d325f5e --head <tested SHA>, git diff --check. Mevcut coverage/quality eşikleri. PR'da emulator command, actual counts/exit/tested SHA/CI, provision CLI ve backend URL sözleşmesini açık yaz. Web repo için sonraki göreve referans olan merge SHA'yı sahibi kaydeder. Feature branch push + PR, merge owner. Gerçek Firebase, üretim servis hesabı, gerçek ücret, deploy ve Java UI bu görevde yapılmaz.
