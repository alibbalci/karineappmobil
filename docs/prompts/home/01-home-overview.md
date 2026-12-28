# PDD-HOME-001 — Ana sayfa, güvenilir özet ve alt navigasyon

| Alan | Değer |
|---|---|
| Görev | PDD-HOME-001 |
| Sürüm | 1.0 |
| Durum | APPROVED — 28 Aralık 2026; yalnız local, proje sahibinin exact SHA ile yürütme talimatı gerekli |
| Tasarım başlangıç SHA | 38d9d4a6d2435eae5f087d2c51c1b968befbd6c4 (PR #14 sonrası main) |
| Branch | feature/home-overview |
| Repo | alibbalci/karineappmobil |
| Önkoşul | PDD-AUTH-001 v1.1 tamamlandı, 6 CI job PASS |

## 1. Hedef ve kapsam

Geçici HomeEntryPage yerine gerçek UI-HOME-001: Karine'nin özgün tasarımı, kendi kullanıcı adı değil gerçek firstName, bildirim sayısı, ders ilerlemesi, aktif bireysel oturum özeti, lig/davet kartı, beş sekmeli alt navigasyon. Veriler gerçek Firebase SDK + local callable üzerinden. Prototipteki demo sayı ve isimler uygulama sabiti olmaz. Soru motoru ve diğer modüller henüz bağlı değil; yerel test verisi yalnız emulator fixture/seed. Diğer sekmeler ve kart hedefleri dürüst geçici yüzeyler, gerçek Home ile aynı anda tüm modülleri kodlama yok.

AGENTS.md ve CLAUDE.md zorunlu. Başlangıç SHA kanonik belgeleri: [PDD-03](../../03-technical-architecture.md) §3–8, [PDD-04](../../04-database-design.md) §3–7, 10.1, 10.4, 14–16, [PDD-05](../../05-ui-ux-guidelines.md) §2–4, 10, 16, [PDD-06](../../06-authentication-authorization.md) §3,6,10, [PDD-08](../../08-testing-strategy.md), [PDD-09](../../09-requirements-traceability.md), [PDD-10 v1.1](../../10-coding-standards.md), [PDD-11](../../11-api-contracts.md) §2,4.2,7.3/7.6,9.2/9.3,11.6, [MOD-HOME](../../modules/home.md), [MOD-LEAGUE](../../modules/league.md), [MOD-PRACTICE](../../modules/practice.md), [PDD-AUTH-001 v1.1](../auth/01-firebase-email-auth.md), [özgün prototip](../../design-reference/Karine.html) home(s), dock(view) ve son CSS. Onaylı kurallar prototip simülasyonundan üstündür.

Handoff: origin/main = tasarım SHA, origin/feature/home-overview = proje sahibinin verdiği exact prompt commit SHA, temiz worktree; mevcut branch'te uygulama commit'leri ve PR -> main; push/PR izinli, merge sadece proje sahibi. Kozmetik ayrıntılar için tekrar onay isteme; gerçek blocker, güvenlik, ücret ya da kapsam değişikliğinde dur. SDK/native sürüm yükseltme, cloud Firebase, gerçek e-posta, deploy, App Check, stüdyo entegrasyonu, quiz/düello/lig/profil/bildirim mutation, offline DB/lease, hesap silme, açılış animasyonu ve mağaza yayını kapsam dışı.

## 2. Mimari ve izinli dosyalar

PDD-10 §2–4 feature-first, SDK-free domain, data adapter, repository, use case, Riverpod controller, app/di wiring, merkezi GoRouter. Mevcut auth güvenliğini ve Result/AppFailure'ı koru. Test paketi pinleri rules-unit-testing 5.0.1 ve firebase 12.19.0 PR14 onayıyla PDD-10 v1.1'de düzeltildi; başka paket yok. Native pinler, mevcut font/brand hash, pubspec.lock ve functions/package-lock.json değişmez. Firebase sadece debug + APP_ENV=local + FIREBASE_PROJECT_ID=demo-karine-test, önceki host/port/Rules korunur.

| Yol | Sorumluluk |
|---|---|
| lib/features/home/domain/entities/home_overview.dart | immutable HomeOverview, HomeCourse, ActivePracticeSummary, LeagueCard ve enum'lar; §3 DTO |
| lib/features/home/domain/repositories/home_repository.dart | abstract interface class HomeRepository; Future<Result<HomeOverview>> getHomeOverview() |
| lib/features/home/domain/usecases/get_home_overview.dart | GetHomeOverview(repository), Future<Result<HomeOverview>> call() |
| lib/features/home/data/{datasources,models,mappers,repositories}/ | API DTO strict validation, SDK çağrısı, Result |
| lib/app/di/home_providers.dart | repository/usecase wiring, mevcut Firebase ve clientBuild provider |
| lib/features/home/presentation/controllers/home_controller.dart | tek immutable loading/refresh/success/error state, UID/generation lifecycle |
| lib/features/home/presentation/pages/home_page.dart | gerçek HomePage; eski home_entry_page.dart kaldır |
| lib/features/home/presentation/widgets/{duel_hero,practice_card,continue_card,course_row,home_skeleton}.dart | §5 tasarım |
| lib/shared/widgets/karine_bottom_nav.dart, lib/shared/theme/karine_colors.dart | callback'li 5 tab, yalnız gerekli hero token ekleme |
| lib/app/routing/{app_router,main_shell,feature_preview_page}.dart, lib/app/app.dart | guard, shell, geçici hedefler, lifecycle |
| lib/core/{config,firebase}/, mevcut auth data/model/mapper/importları | ClientBuild ve callable envelope/error helper gerçekten ortak gerektiğinde core'a taşı; tek ortak sözleşme, davranış korunur |
| functions/src/features/home/{domain,application,data,presentation}/ | Home read DTO/iş kuralı, store, callable |
| functions/src/index.ts, functions/src/features/auth/data/firestore-account-store.ts, functions/src/core/auth/ | mevcut guard ve transaction-aware ortak account reader reuse, composition injection; auth semantiği değişmez |
| functions/test/{unit,fixtures,integration,rules}/ | §7 testler, önceki auth regresyonu |
| functions/scripts/seed_home_local.ts, functions/package.json | ayrı opt-in local seed komutu, önceki seed korunur |
| firestore.indexes.json | sadece gerçek Home sorgu indeksleri; Firestore/Storage rules gevşetilmez |
| assets/art/{gavel,items-sprite}.png, pubspec.yaml | orijinal asset, offline render |
| test/features/home/, test/features/auth/, test/app/, test/architecture/, integration_test/{auth_flow_test,home_overview_test}.dart | Home ve auth regresyon |
| scripts/check_architecture.dart, scripts/check_docs.py, scripts/test_check_docs.py, scripts/check_flutter.sh, scripts/check_emulator.sh, .github/workflows/ci.yml | görev whitelist/graph, iki E2E suite, önceki gate'ler |
| README.md, docs/09-requirements-traceability.md | kullanım, kanıt, TC eşleme |

Presentation başka feature controller veya SDK import etmez; app/routing UID ve navigation callback composition. Home backend auth internal import yerine index.ts üzerinden mevcut verified identity/account guard inject; ortak reader gereken minimum refactor. Yeni global singleton, yeni Error/Result, dummy data adapter, boş feature klasörü yok.

## 3. getHomeOverview güvenilir backend

PDD-11 §2/4.2 exact: onCall us-central1 local, read operationId=null, payload tam {}, ANDROID/IOS pozitif build, contractVersion=1. Standart {contractVersion,operationId,serverTime,data} response ve HttpsError details, mevcut runCallable/verifyIdToken(token,true)/local environment. Payload UID/role/score vb. extra alan ret. UID yalnız verified token. Normal READY kullanıcı şartı; mevcut auth account consistency (role, ACTIVE, silme yok, email claim+güncel Auth verified, auth_time) ve PDD-06 §3.4 önceliği. PROFILE_REQUIRED, EMAIL_NOT_VERIFIED, ACCOUNT_SUSPENDED, ACCOUNT_DELETING, ROLE_NOT_ALLOWED, SESSION_INVALID mevcut güvenli kodlar. İş verisi okunmadan guard; account durumunu Home kayıtlarıyla aynı read-only Firestore snapshot'ında kontrol et, mevcut readRecords reuse. Güncel app_config/mobile yok/bozuk TEMPORARILY_UNAVAILABLE, minBuild altı UPDATE_REQUIRED, ardından MAINTENANCE. Yeni home gösterimi ikisinde kapalı. Geçerli backend hata güvenli retry, hiçbir default demo success. Tek serverNow. Hiçbir iş verisi yazılmaz; no membership creation, repair, readAt, score/progress update.

Başarılı data yalnız şu alanlar:

- firstName:string = kendi users.firstName.
- unreadNotificationCount:int >=0: QRY-20 kendi userId, readAt=null, expiresAt>serverNow; tam expiry dahil değil, diğer UID/okunmuş hariç.
- activePractice:null veya {sessionId:string,courseId:string,topicId:string/null,actualCount:int,excludedCount:int,evaluatedCount:int,answeredCount:int,currentIndex:int}. users.activePracticeSessionId null ise null. Aksi ACTIVE exact owner, PDD-04 §5.1 tutarlı refs/boundaries: actualCount=refs.length 1–10; excludedQuestionIndexes benzersiz sıralı geçerli, evaluatedCount=actualCount-excludedCount >0, answeredCount=correctCount+wrongCount+blankCount <= evaluatedCount; currentIndex 0-based geçerli konum. İşaretçi/owner/terminale karşılık, pinned version geri çekme mutabakatı eksik veya diğer tutarsızlıkta güvenli hata; Home'da otomatik onarım/başlatma/advance yok. Soru/çözüm/refs raw DTO'ya çıkmaz.
- courses:Array<{courseId:string,name:string,displayOrder:int,eligibleQuestionCount:int,distinctAnsweredCount:int,progressPercent:int}>. **Bütün aktif dersler**, order ASC sonra courseId artan UTF-8. Aktif alt topic + PUBLISHED question + geçerli currentVersionId (version relationship, withdrawnAt=null ve mevcut çözüm ref); inactive/withdrawn çıkar, eksik/tutarsız yayın güvenli hata. Payda farklı uygun questionId; pay aynı kümede kullanıcının users/{uid}/question_progress/{questionId}.practiceAnsweredCount>0 olan farklı ID'ler; yoksa 0, invalid sayı veri hatası. Düello-only, boş ve tekrar yeni pay oluşturmaz; stable questionId yeni versiyonla artmaz. floor(100*pay/payda), payda0=>0. course_statistics stale projeksiyonuna güvenme, PDD-04 §15 exact set intersection hesapla; read-only, repair yok. QRY-01/02/03, bounded batch get ve owner progress; global tüm kullanıcı taraması/ham cevap anahtarı yok.
- leagueCard:{state:'READY'|'PENDING_MEMBERSHIP',leagueTier:'SULH'|'ASLIYE'|'ISTINAF'|'YARGITAY'|'GENEL_KURUL'|null,seasonId:string/null,lp:int/null,rank:int/null,groupSize:int/null,promotionZone:'IN_ZONE'|'OUT_OF_ZONE'|'NOT_APPLICABLE'|null,incomingInviteCount:int}. Istanbul pazartesi 00.00 dahil-sonraki pazartesi hariç, seasonId YYYY-MM-DD. PDD-04 key("league-membership",seasonId,uid); mevcut sezon yok/üyelik yok/rollover CLOSING/CLOSED ise PENDING_MEMBERSHIP, bilinen public_profiles.leagueTier ve varsa ilgili seasonId, lp/rank/groupSize/promotionZone tümü null. OPEN season ve membership varsa doğru group/tier/UID, 1–8 üye, memberCount eşit; QRY-15 yalnız own group; lp DESC,wins DESC,correctCount DESC,lpReachedAt ASC,userId UTF-8 ASC. Rank 1-based. zone NOT_APPLICABLE grup<6 veya GENEL_KURUL, diğerinde rank<=3 ve lp>0 ise IN_ZONE, aksi OUT_OF_ZONE. Tutarsız ilişki/enum/sayılarda güvenli hata. Yeni üyelik/LP/terfi/21 LP eşiği yok. Davet sayısı bağımsız QRY-07; UID participant, FRIENDLY PENDING_ACCEPTANCE, expiry>now, initiatorId farklı geçerli karşı participant. Outgoing, expired/eşit, diğer status/ranked hariç; tüm geçerli say, 20 lobi pagination sınırı toplamı kesmez.

Gerçek query/index eşleşmesi firestore.indexes.json, PDD-04 §16 QRY-01/02/03/07/20 ve gerekli tekil field indeksleri. Client rules eskisi gibi sadece /app_config/mobile get, tüm diğer doğrudan read/list/write ve Storage deny; katalog istisnaları sonraki görev. Bu local correctness görevinde exact hesap, gerçek hacim sorgu maliyeti/p95 ve projection optimizasyonu canlı gate; benchmark/deploy iddiası yok.

## 4. Flutter state, erişim, refresh

Strict DTO envelope ve alanları/enum/null/count/index doğrula, bad response Failure invalidResponse, client rank/LP/progress hesaplamaz (yalnız progressPercent/100 çizimi ve currentIndex+1 metni). SDK yalnız data. Controller immutable Result/state tek in-flight, loading/success/error/refresh. UID değişimi/logout/non-READY/dispose'da state temizle, stale async response generation ile discard. App/router READY ve kendi UID olmadan Home controller çağırmaz; auth/config foreground recheck, Home tab girişi/dönüşü/pull-to-refresh/retry getHomeOverview. Restricted/session error private data clear ve merkezi auth recheck. Refresh'te ancak aynı UID ve güncel READY guard varsa son özet + spinner + "Gösterilen bilgiler güncel olmayabilir."; offline disk cache/lease yok. Auth non-READY ise önceki private DTO gösterme. Yeni offline çalışma/düello/continue yok. No mutations.

## 5. UI: PDD-05 §10 ve özgün prototip

Açık krem #FAF7EF mevcut Inter/KarineBrand. 390dp referans, normal margin18 (320dp 16), gruplar arası16, üst appbar ve alt nav sabit, içerik scroll + SafeArea. Önceki status bar düzeltmeleri korunur. Asset manifest doğrula, byte-identical kopyala:

| Kaynak docs/design-reference/assets/art/ | Hedef | SHA-256 |
|---|---|---|
| gavel.png | assets/art/gavel.png | e4965f6bf7365bd4348eeeee7058ff8c4d7288f2d715d5b0ca320d71be222c92 |
| items-sprite.png | assets/art/items-sprite.png | 150b9ed988fd9d42a4a4ad6ea3b0aed5ec6796c5858f5a46790ef49c6b95ba42 |

Kitap sprite yalnız sol üst (0,0,384,384) 768×768 içinden clip/source rect; hero 600×337 gavel sağ üst dekor, metin/CTA örtülmez. Orijinal asset değişmez, network image, yeni logo/emoji yok. SDK Material icons: home, menu_book, gavel, emoji_events_outlined, person_outline, notifications_none, arrow_forward, play_arrow, chevron_right, account_balance.

Sıra ve metin:

1. Sabit appbar sol mevcut KarineBrand, sağ notifications icon hit48; count>0 badge ve semantics sayısı, 0 badge yok → /notifications.
2. "Merhaba, {firstName}." Inter 800 29sp aşağı "Bugün hangi dosyayı açıyoruz?". Uzun metin wrap.
3. Koyu Düello hero radius23 padding16–18; gradient #3D654A→#224734 (%52)→#183324, gavel. Tier chip Sulh Ligi vb. isim, null chip yok. "Düello", "5 soru · Her soru 30 sn". READY "{rank}. sıra · {lp} LP"; zone IN_ZONE "Terfi hattındasın", OUT_OF_ZONE "Terfi hattının dışındasın", NOT_APPLICABLE "Bu dönem terfi hattı yok"; pending "Lig eşleşmen hazırlanıyor.", sıra/LP uydurulmaz. Linen CTA min49 radius15 "Düello lobisine git" veya "{N} tebligat · Düelloya git" → /duel. Terfi LP barı yok.
4. Açık Soru çöz kartı radius20 padding14–16 outline, sol ~64dp kitap görseli, "Soru çöz", "Ders ve konu seç", sağ arrow-disc → /practice. Tam kart tıklanır.
5. Devam et kartı yalnız activePractice!=null, play icon, "Devam et", ders adı + " · {currentIndex+1}. soru", eşleşme yok "Kaldığın soruya dön". /practice/session/:id yalnız o aktif ID. Şimdilik geçici hedef; gerçek soru devamı sonraki görev.
6. "Derslerim" 19sp, "Tüm konular"→/practice. Her server sıralı ders kartı court tile, isim 16sp, 5–6dp progress bar, "{distinctAnsweredCount}/{eligibleQuestionCount}", semantik yüzde. Havuz0 0/0, %0, "Bu derste henüz soru yok."; courses empty "Henüz aktif ders yok.". Satır /practice?courseId=... ön seçim, no auto start.
7. Alt nav PDD-05 §4: Ana sayfa, Soru çöz, Düello, Lig, Profil, min74dp+SafeArea, merkez 64dp yükseltilmiş yuvarlak gavel, selected copper halo. Gerçek selected semantics ve renk/işaret, min48 hit. 320dp ve 2.0 metin ölçeğinde gerekirse label wrap/nav height artar, CTA/scroll örtülmez. Düello/lig geçici yüzeyi koyu, diğerleri açık.

Loading skeleton (greeting/hero/study/course, demo ad/sayı/continue/badge yok). İlk error "Ana sayfa yüklenemedi." / "Tekrar dene". Offline "İnternet bağlantısı yok. Gösterilen bilgiler güncel olmayabilir."; cache yok "Çevrimdışıyken gösterilecek kayıtlı bilgi yok."; mevcut bundle henüz yok "Bu oturuma devam etmek için internet bağlantısı gerekiyor.". Pull-to-refresh, retry. Görsel tema korunur; alakasız yeni kart, demo skor, lorem ipsum yok.

### 5.1. Gerçek shell, geçici hedefler

PDD-AUTH-001 guard aynen; yalnız READY allowed protected routes. ShellRoute/MainShell beş root: /home ui-home-001 (eski temporary home route name değişir), /practice ui-practice-001, /duel ui-duel-001, /league ui-league-001, /profile ui-profile-001. Tab go(root); Home geri dönüşte refresh. Auth/launch/verify/recovery/blocked guard ve stack korunur. /notifications ui-notif-001, /practice/session/:id ui-practice-002 nav yok, geri /home. Resume sadece o UID'nin mevcut overview.activePractice.sessionId eşleşiyorsa; diğer ID /home ret. /practice?courseId=<tek URL-encoded ID> yalnız mevcut DTO'daki aktif course ön seçimi, geçersizse /practice generic; diğer query/fragment unknown fail closed. Route extra/URI'de email, token, private DTO yok.

Practice/Duel/League/Profile/Notifications/Resume bu PR'da canonical başlık + "Bu bölüm henüz hazırlanıyor." ve geri/tab, yalnız practice önseçimde gerçek course adı; sahte işlev/CTA yok. Profile geçici sayfada çalışan "Oturumu kapat" mevcut auth callback; önceki E2E auth logout Home→Profile→çıkış olarak değişir, security/regression assertion korunur. Geçici rotalar tamamlanmış fonksiyonel ekran olarak sayılmaz. Sonraki PDD-PRACTICE ile ilk hedef gerçeğe dönüşür.

## 6. Ekranda görünür local katalog

Ayrı functions/scripts/seed_home_local.ts, npm --prefix functions run seed:home:local; mevcut seed:local config komutu da README. Local assertEnvironment demo-karine-test ve 127.0.0.1 Auth/Firestore env; seed hiçbir gerçek ortamda çalışmaz. Opt-in, idempotent create-if-absent; çakışan mevcut veri üzerine yazma yok. Aktif dersler: Anayasa Hukuku (anayasa-hukuku order1), Medeni Hukuk (medeni-hukuk order2), Ceza Hukuku (ceza-hukuku order3); her birinde aktif "Genel" topic, sırasıyla 5/3/0 PUBLISHED sentetik test sorusu (PDD-04 canonical IDs ve version/solution ilişkileri tam; "Yerel test sorusu N", sentetik 5 şık). Yeni kayıt kullanıcı 0/5,0/3,0/0. Gerçek HMGS/stüdyo içeriği iddiası yok; seed profil/üyelik/progress değiştirmez, gerçek account yaratmaz. App açılışında auto seed yok. Enriched test fixtures sadece isolated test harness (readiness, progress, activePractice, invites, league); no normal production mock. Local demo ekranında gösterilen sayılar emulator veri kaynağından gelir.

## 7. Kabul testleri (PDD-08, PDD-10 §6)

Sentetik FX-AUTH-A/B/U/S/D/P/M/OLD/ANON, T0 2026-12-21T09:00:00Z ve injected unit clock; gerçek emulator timestamp/owner koşullu integration. Her test bağımsız; yalnız demo host reset. PDD-09'a exact test name, gerçek komut/exit, coverage, test SHA/CI.

| Suite | Zorunlu test / bağlı ID |
|---|---|
| functions/test/unit/home_overview.test.ts | API-HOME-TC-001–006, TC-HOME-001–005/011–015: 50/200=%25, repeat/duel-only/blank excluded, 49/199=%24 withdrawal, 200/200, 0/0, active course ordering, inactive/withdrawn/version mismatch; active counts/nil/invalid owner; read/expiry equality, 2 valid+expired+outgoing, 21 valid toplamı; pending, rank tie tüm anahtarlar, grup5/6/8, lp0/top-tier, Istanbul week boundary |
| functions/test/integration/home.test.ts | API-HOME-TC-001–006, gerçek SDK+callable A/B farklı own firstName/progress/count; anonymous/unverified/profile-required/suspended/deleting/admin/stale auth denied, forged payload uid/role rejected; exact DTO, active fixture vs corrupt marker, courses, pending/READY league, config invalid/minBuild/maintenance priority; no mutation before-after |
| functions/test/rules/home.rules.test.ts | TC-HOME-015/SEC-RULES: A/B/anon/non-ready direct users/course/question/solution/progress/invite/league/notification read/list/write ret; app_config/mobile anon get only; previous Rules PASS |
| test/features/home/data/home_dto_test.dart | valid ready/pending, exact fields, bad type/enum/null/count/index/wire, shared errors |
| test/features/home/home_page_test.dart | UI-HOME-TC-001–011/014–015, TC-HOME-006/016–019: greeting/badge 2 vs0, 50/200 bar25, order, unworked/empty, active vs absent, exact CTA/zone/pending, skeleton/error/retry, pull refresh, 320dp 2.0 no overflow, navigation callbacks |
| test/features/home/home_controller_test.dart | UI-HOME-TC-011–012/015, TC-HOME-017/018/021/023: one inflight, refresh on focus/retry, stale A response after B/logout discarded, offline no fake data, restricted clear+recheck |
| test/app/app_router_test.dart + prior auth tests | UI-HOME-TC-007/008, guard: all root routes, selected tab, notification, valid courseId/activeSession, invalid query/ID/URI, nonREADY no home/data, Profile logout stack safe |
| integration_test/home_overview_test.dart | real emulator fresh verified account→ actual firstName, 3 seeded courses 0/5,0/3,0/0, pending; enriched fixture+refresh actual data; five tabs, notification, course preselection, owned resume placeholder, logout, other UID no leak |
| integration_test/auth_flow_test.dart | E2E-TC-001 prior signup/verify/login/reset/session security; Home welcome changed, logout from Profile. No fake repository in E2E. |

UI-HOME-TC-006/007/008/015 ve TC-HOME-008/009/010/013 diğer modül iş akışları yalnız kart/rota/fetch kısmi; gerçek çalışma/başlatma/lobi henüz yok. TC-HOME-020/022, UI-HOME-TC-012/013 gerçek şifreli offline cache/lease kısmı NOT RUN; gerçek league lifecycle/production p95/dev cloud sonraki gate. Genel PASS ile kapatma yok.

## 8. CI ve teslim

Mevcut 6 CI job full scope, docs-check/flutter-check/backend-check/firebase-emulator-check/android-e2e/pdd-gate required success; whitelist/graph yalnız yeni görev yolları, old guard kapsamı aynı. Android E2E her iki ayrı suite (auth ve home), bağımsız fixture reset/seed ve aynı local portlar; iOS simulator ikisi ve manuel görüntü. Test kapsamı gevşetilmez. Unit Dart ve backend saf iş kuralları coverage ayrı >=80, mevcut SDK-only istisnalar gerekçeli iş mantığı dışarı atılmaz. Lock diff yok. Önceki auth regressions PASS.

Komutlar root: flutter pub get --enforce-lockfile; python3 -m unittest discover -s scripts -p test_check_docs.py; ./scripts/check_flutter.sh; npm --prefix functions ci; ./scripts/check_backend.sh; ./scripts/check_emulator.sh; PDD-AUTH-001 §7 iki debug build (aynı dart-define); ./scripts/check_emulator.sh DEVICE_ID ile iki E2E suite; git diff --check ve python3 scripts/check_docs.py --base <tasarım SHA> --head <uygulama SHA>. README'ye emulator start/seed ve flutter run komutu. PDD-09 scope ve kanıt. Zorunlu FAIL/BLOCKED/NOT RUN merge önerilmez.

DoD: gerçek Home getHomeOverview, orijinal gavel/book, 5 tab + target routes, güvenli auth guard, loading/error/empty/progress ve tests, 2 debug build, simulator screenshot Home ve Profile logout. Test verisi sentetik ve diğer modüller geçici diye açık belirt. PR oluştur, merge etme. Son rapor: PR, ekran görüntüsü, test/derleme ve kalan risk; sıradaki PDD-PRACTICE.
