# PDD-PROFILE-001 — Profil, istatistikler, geçmiş ve kazanımlar

| Alan | Değer |
|---|---|
| Görev | PDD-PROFILE-001 |
| Sürüm | 1.0 |
| Durum | APPROVED — önceki onaylı ürün kapsamı; yürütme için proje sahibinin exact prompt SHA talimatı zorunlu |
| Tasarım başlangıç SHA | 05908a98bd665f3f70d0fdcad077c17548e85ca7 (PR #18 sonrası main) |
| Branch | feature/profile-achievements |
| Repo | alibbalci/karineappmobil |
| Önkoşul | PDD-LEAGUE-001 tamamlandı ve PR #18 merge edildi |

## 1. Amaç ve sınır

Profil sekmesindeki geçici ekranı kaldır. Gerçek hesap kimliği, bireysel ve iki tür düello istatistikleri, çalışma serisi, unvanlar, altı rozet, iki geçmiş listesi, ayarlar ve ad/soyad düzenleme çalışsın. Önceki görevlerin güvenilir backend sayaçları, geçmiş ve karar API'leri yeniden kullanılır. Yeni oyun motoru, yeni veri koleksiyonu, istemci tarafı kazanım hesabı yok.

Zorunlu referanslar: AGENTS.md, CLAUDE.md; [PDD-03](../../03-technical-architecture.md), [PDD-04](../../04-database-design.md) §3, 6–9,14–16; [PDD-05](../../05-ui-ux-guidelines.md) §3–4,14; [PDD-06](../../06-authentication-authorization.md); [PDD-07](../../07-non-functional-requirements.md); [PDD-08](../../08-testing-strategy.md); [PDD-09](../../09-requirements-traceability.md); [PDD-10](../../10-coding-standards.md); [PDD-11](../../11-api-contracts.md) §2,3.3,4.3–4.4,5,6.7,8.7,9.6–9.7,11.2,12.7; [MOD-PROFILE](../../modules/profile.md), [MOD-ACHIEVEMENTS](../../modules/achievements.md), [PDD-LEAGUE-001](../league/01-ranked-league.md), [prototip](../../design-reference/Karine.html).

Yalnız local Firebase demo-karine-test. Avatar yükleme/indirme/silme, hesap silme/reauth worker, gerçek Firebase, FCM ve bildirim liste ekranı, AI açıklama, çevrimdışı pratik, cloud scheduler ve gerçek stüdyo entegrasyonu ayrı görevlerdir. Avatar ve hesap silme için etkin gibi görünen sahte işlem yok; ayar ve düzenleme ekranında gerekiyorsa görünür pasif “Yakında”. PDD-05 §14.5–14.6 içindeki bu iki özellik için NOT RUN/kapsam dışı kaydı. Diğer güvenlik şartları korunur.

## 2. İzinli dosyalar ve mimari

| Yol | Sorumluluk |
|---|---|
| functions/src/features/profile/{domain,application,data,presentation}/ | owner DTO, istatistik projeksiyonları ve ad/soyad mutation |
| functions/src/features/achievements/{domain,application,data,presentation}/ | kazanım eşikleri, katalog, güvenilir award ve query |
| functions/src/features/{auth,home,practice,duel,league}/ | yalnız mevcut verinin okunması ve mevcut güvenilir transaction/event entegrasyonu |
| functions/src/core/{auth,contract,errors,keys}/, functions/src/index.ts | ortak guard, exact validation, resource type ve idempotency, callable export |
| functions/test/{unit,integration,rules,fixtures}/, functions/scripts/, functions/package.json, firestore.indexes.json | fixture/seed, indeks, hedefli test, gerekirse demo-only bounded backfill |
| lib/features/profile/{domain,data,presentation}/, lib/app/di/profile_providers.dart | typed DTO/model, repository/use case, controller/pages/widgets |
| lib/features/{auth,home,practice,duel,league}/, lib/app/{routing,di}/, lib/app/app.dart | mevcut geçmiş/sonuç akışı, DI, profil linki, yenileme ve logout |
| lib/core/{errors,firebase,config}/, lib/shared/{theme,widgets}/ | dar ortak bileşen ve kontrat değişikliği |
| test/features/, test/app/, test/architecture/, integration_test/ | yeni ve etkilenen testler |
| scripts/{check_architecture.dart,check_docs.py,test_check_docs.py,check_flutter.sh,check_backend.sh,check_emulator.sh,check_toolchain.dart}, .github/workflows/ci.yml | yeni feature whitelist ve E2E suite, mevcut gate korunur |
| README.md, docs/08-testing-strategy.md, docs/09-requirements-traceability.md | komutlar ve gerçek test kanıtı |

Flutter feature-first, SDK-free domain, immutable Result, app DI ile composition; backend mevcut transaction helper ve store mimarisini koru. Profile UI diğer feature'ın data katmanına doğrudan erişmez. History API ve route tekrar yazılmaz. Mevcut tema, font, assets/art/items-sprite.png, platform/SDK/Gradle/paket sürümleri ve asset hash korunur. Yeni dependency yok.

## 3. API ve güvenlik

Mevcut us-central1 callable envelope contractVersion=1, read operationId=null, write UUID v4; yalnız verified ACTIVE USER ve owner UID Auth context'ten, PDD-06 guard ve config/minBuild uygulanır. Başka UID, rol, e-posta, public profile veya hesaplanan metrikleri payload'dan kabul etme. Ham Firestore özel veri read/write kapalı; Rules gevşetme yok.

| Endpoint | Payload | Success data |
|---|---|---|
| getMyProfileOverview (read) | {} | PDD-11 §4.3 exact profile,practice,friendly,ranked,streak,titleProgress,coursePerformance |
| updateMyProfile (mutation) | {firstName,lastName} | PDD-11 §4.4 exact {firstName,lastName,updatedAt} |
| getAchievementOverview (read) | {} | PDD-11 §9.7 exact {titleProgress,badges}, altı badge |
| getPracticeHistory / getDuelHistory (read, mevcut) | {cursor:string/null} | mevcut PDD-11 §6.7,8.7 DTO ve sahip cursor |

E-posta yalnız Firebase Auth'tan owner DTO'suna; Firestore ve public_profiles'a yazılmaz. Ad/soyad aynı createUserProfile Unicode/trim validasyonu (2–50) ve strict key allowlist; yalnız iki alan ve updatedAt değişir. Tek transaction api_operations ile replay, duplicate/parallel update ve stale response yeni düzenlemeyi ezemez. Maintenance safe reads ve mevcut aktif oturum/düelloların bitirilmesi korunur; updateMyProfile maintenance'da kapalı. Invalid config/old build/blocked account guard atlanmaz. Yeni internal award işlevi callable olarak export edilmez. Error mapping mevcut PDD hata sözleşmesine uyar.

## 4. İstatistik ve kazanım

- user_statistics, course_statistics, question_progress, günlük activity, lig olayları, terminal practice/duel kayıtları ve public_profiles mevcut şema kaynakları. Projeksiyonları yalnız trusted backend günceller. Yeni hesabın sıfır projeksiyonu createUserProfile'da mevcut şekliyle oluşturulur; geçmişi bulunan kişinin eksik/bozuk projeksiyonu sessizce sıfırlanmaz. Aktif çalışılmamış ders 0; arşivlenen geçmiş ders korunur. coursePerformance sırası aktif önce, displayOrder ASC, courseId ASC.
- practice total=correct+wrong+blank; accuracy=floor(100*correct/total), 0 payda null. Geçerli her farklı session cevabı sayılır; replay tekrar sayılmaz. Benzersiz ders ilerlemesi ve tarihsel başarı ayrı. FRIENDLY/RANKED total=wins+draws+losses ve floor win%; hükmen alt sayaçlar tekrar eklenmez, CANCELLED dışarıda. Practice sayacına düello cevabı eklenmez. Streak Europe/Istanbul trusted kabul günü; son gün bugün/dün değilse görünür 0. Boş, geçersiz ve timeout seri oluşturmaz; aynı gün iki mod bir gün. İptal edilen düelloda önceki güvenilir nonblank seri katkısı korunur, doğru/LP/kazanım katkısı yok.
- Unvan tek distinctCorrectCount = iki moddaki uygun doğru questionId birleşimi (sürüm değişse tekrar değil). Eşikler STAJYER=0, AVUKAT=100, KIDEMLI_AVUKAT=500, HAKIM=1000. Kazanılan en yüksek title public_profiles.title; haftalık lig, içerik geri çekme veya normal düşüş bunu düşürmez. nextTitle/nextThreshold/remainingDistinctCorrect en yüksek HAKIM'de null; diğerinde kalan max(0,threshold-count). PDD-11 §12.7 geçerli farklı doğru düzeltmesine uy. Aktif düello sonucundan önce doğru bilgisi ve doğruluk kaynaklı kazanım/ilerleme görünmez.
- badge_definitions ve user_badges şeması PDD-04 §8.4–8.5; mevcut altı kod, katalog sırası aşağıdaki sıraya göre displayOrder, eşik ve Türkçe ad sabit. Açıklama kısa ve gerçek kriteri söyler; earned=true daima progressValue=targetValue, progressPercent=100, awardedAt gerçek trusted zaman. Henüz değilse awardedAt=null, progressValue 0..target, floor yüzde. Her read exact altı badge, displayOrder+badgeId ASC.

| Kod | Ad | Kaynak ve hedef |
|---|---|---|
| FIRST_FILE | İlk Dosya | ilk COMPLETED bireysel oturum; 1 |
| PRECEDENT | Emsal Karar | RESOLVED normal veya tamamlayan forfeit kendi 5/5 doğru; en iyi uygun sonuç/5 |
| CASE_LAW_STREAK | İçtihat Serisi | art arda 5 RANKED WIN; hükmen WIN dahil, DRAW/LOSS reset, CANCELLED/FRIENDLY/hafta geçişi etkilemez; appliedAt ASC,eventId ASC |
| CONSISTENT_LAWYER | İstikrarlı Hukukçu | currentStreak / 7, nonblank trusted gün |
| LAW_SCHOLAR | Hukuk Kurdu | distinctCorrectCount / 100 |
| APPEAL_PATH | Temyiz Yolunda | YARGITAY'a gerçek terfi; SULH=0, ASLIYE=1, ISTINAF=2, YARGITAY ve üzeri=3, target=3 |

Kazanım işlemlerini mevcut practice answer/complete, duel nonblank acceptance (yalnız streak), duel terminal resolve, league closure/terfi transaction veya aynı güvenilir idempotent olay işleyicisine bağla. Transaction read-before-write ve retry kurallarına uy; eşzamanlı tekrar veya worker restart ikinci award yaratmaz. Key("user-badge",uid,badgeId); TITLE_EARNED ve BADGE_EARNED deterministik key ile aynı güvenilir award işlemi içinde PDD-11 §11.2 notification kaydı (PROFILE/null ve BADGES/null), 90 gün ve readAt null. Mevcut helper eksik resource type içeriyorsa yalnız sözleşmedeki türleri ekle. Bildirim okuma UI/FCM yok. İstemciye award yetkisi yok. Önceki görevde oluşmuş geçerli kayıtlar için local-only katalog seed ve gerekirse sınırlı idempotent backfill CLI (gerçek source eventleri, sahte kazanım yok, komut README, production guard); get çağrıları salt okuma kalır. Üretim migration/deploy yapılmaz.

## 5. UI — altı gerçek ekran

PDD-05 §14 ve Karine.html tasarım referansına uy; mevcut açık krem theme, koyu yeşil metin, mevcut typography, 19dp kart, 18dp margin, min48dp dokunma alanı, 320dp ve text scaling 2.0. Logo ve mevcut sprite kullanılır. Sadece root shell'de alt bar; alt rotalarda geri, başlık, küçük marka. Yeni görsel tasarlama yok.

| Rota / name | İçerik ve davranış |
|---|---|
| /profile — ui-profile-001 | “Profil”, ayarlar; avatar username uppercase ilk Unicode karakter (yoksa kullanıcı ikonu), gerçek ad/@username/unvan/lig; “Profili düzenle”; üç sayaç Soru, Başarı, Düello; Tüm istatistikler; çalışma serisi; dört aşamalı unvan yolu, kalan sayı ve bar; iki sütun dar ekranda bir sütun altı rozet (kilit/ilerleme vs kazanıldı; detay paneli); iki geçmiş linki; ayarlar ve çıkış |
| /profile/statistics — ui-profile-002 | “İstatistikler”; ilk Bireysel, sonra Arkadaş düellosu, Lig düellosu segmentleri; ayrı sayaçlar/yüzdeler, tamamlanan/yarım kalan, ders performansı ve arşiv etiketi; hükmen alt metrikler; sıfır payda “—” ve empty state |
| /profile/practice-history — ui-profile-003 | “Soru çözüm geçmişi”; owner getPracticeHistory, max20, createdAt DESC/ID DESC, cursor; COMPLETED “Tamamlandı”, ABANDONED “Yarım kaldı”, CANCELLED “İptal edildi”; izinli sonuç/inceleme mevcut rotalar, iptalde güvenli özet, aktif geçmişte yok |
| /profile/duel-history — ui-profile-004 | “Düello geçmişi”; owner getDuelHistory, max20, mevcut server sırası; tür, ders, güvenli rakip, tarih, karar, hükmen/iptal, ranked LP vs friendly değişmedi; mevcut result/review, canReview ve retainedResult kısıtları, silinmiş kullanıcı anonim |
| /profile/settings — ui-profile-005 | “Hesap ayarları”; gerçek username ve doğrulanmış e-posta readonly, düzenleme linki, “Oturumu kapat”, hesap silme pasif “Yakında” |
| /profile/edit — ui-profile-006 | “Profili düzenle”; avatar varsayılan, fotoğraf işlemi pasif “Yakında”; Ad, Soyad düzenlenebilir, kullanıcı adı/e-posta readonly; geçerli değişiklikte “Değişiklikleri kaydet”, loading'de disabled, başarı “Profilin güncellendi.”, stay+refetch; dirty back confirmation |

Rozet görsel ilişkileri PDD-05 §14.1: kitap, kupa, kalkan, kitap, kalkan, mahkeme. Unvan etiketi Stajyer, Avukat, Kıdemli Avukat, Hâkim; uygulama içi unvan. Profile total duel display için friendly+ranked, istatistikler birleşmez. Geçmiş “Daha fazla göster” tek aktif request, duplicate ID yok; cursor reset refresh, footer retry. İstanbul tarih gösterimi, doğru/yanlış/boş ve hükmen metinleri renk dışında da okunabilir. İzin yoksa eski özel veriyi göstermeden safe hata.
Ortak çıkış confirmation “Oturumu kapatmak istiyor musun?” / “Oturumu kapat” / “Vazgeç”; auth logout akışını reuse; UID-değişiminde cache/controller geçmişi temizle. Update retry aynı operationId, stale response guard. Overview başarısızsa retry; yalnız achievement başarısızsa kimlik/metrikler korunur ve “Rozetler yüklenemedi.” ayrı retry. Entry, foreground, manuel refresh, düzenleme/practice/duel sonucu dönüşünde authoritative veriyi yenile. Offline varsa yalnız aynı UID için önceki güvenli bellek cache ve stale label; mutation kapalı. Yeni kalıcı offline cache yok. Auth guard READY, maintenance mevcut tamamlanmış sonuç erişim kuralları korunur; deep link yeni yetki sağlamaz.

## 6. Kabul ve testler

| Suite | Kabul |
|---|---|
| Backend unit/integration | TC-PROFILE-001–016 (avatar dışı), TC-ACH-001–017, API-PROFILE ve API-ACH ilgili senaryolar; gerçek owner DTO, cross-account deny, e-posta privacy, forbidden payload, idempotent update replay, nullable yüzdeler, archived courses, ayrı friendly/ranked, hükmen/iptal, Istanbul midnight ve same-day dual-mode |
| Backend award integration | 99→100/499→500/999→1000; aynı questionId practice+duel; completed practice FIRST_FILE, 5/5 PRECEDENT, 5 ranked incl forfeit/rollover, draw reset, streak 7, gerçek YARGITAY terfi; replay/concurrent award+notification tam bir kez; aktif düello doğru erken görünmez; cancelled streak korunur; sticky title/badges ve §12.7 düzeltmesi; seed/backfill idempotency |
| Rules | own/foreign direct private profile/statistics/badge write/read ve unauthorized award reddi, mevcut testler korunur |
| Flutter unit/widget/router | PDD-05 §14.8 kapsam içi UI TCs: 6 route, 3 segment, zero, rozet locked/earned, retry, cursor and dedupe, deleted opponent, readonly/dirty edit+logout confirm, no old UID cache, small width/scaling, maintenance/guard |
| integration_test/profile_flow_test.dart | gerçek demo Auth ile farklı iki hesap; yeni hesap sıfır/altı rozet; mevcut practice UI ile tamamlanmış oturum ve backend assertion, profile gerçek değişen sayaç/İlk Dosya, history→result, edit ad/soyad+refresh, sign-out ve ikinci hesapta veri izolasyonu; mevcut backend emulator fixture kullanabilir, normal UI fake data yok |

Mevcut auth/home E2E çıkış akışı artık confirmation gerekiyorsa gerçek onay action ile güncelle; eski gerçek beklentileri gevşetme. İlgili duel/ranked integration'ı kazanım entegrasyonu nedeniyle rerun. E2E fixture izolasyonu, no cloud/secrets. Gerçek avatar/delete/FCM, live deployment ve offline mutation NOT RUN. PDD-09 TC/FR bazlı gerçek kanıt.

## 7. Hızlandırılmış test politikası ve teslim

Önceki PDD-LEAGUE-001 §10 ve PDD-08 standardı geçerli. Geliştirme boyunca sadece değişen dosyanın unit/widget/backend testi; her düzeltmede bütün simülatörleri tekrar başlatma. scripts/check_emulator.sh suite listesine profile ekle (DEVICE_ID --suite profile), mevcut suite ve no-arg davranışı koru. Full Android CI artık 6 suite: auth,home,practice,duel,ranked,profile. CI 6 mevcut iş + bütün static/unit/backend Rules+integration kontrolleri ve mevcut coverage eşikleri korunur. Lokal tam Android tekrarı yok. Mac iOS'ta final behavior SHA için yalnız profile E2E; diğer iOS suite ancak gerçekten ilgili cihaz/platform/shared UI regresyonu varsa. E2E başarılı debug build kanıtıysa aynı SHA standalone build tekrarı yok. Hata olursa ilgili testi tekrar çalıştır. CI geçmeden hazır deme; docs-only düzeltmeler nedeniyle gereksiz cihaz build tekrarı yapma.

Git diff --check; python3 -m unittest discover -s scripts -p test_check_docs.py; python3 scripts/check_docs.py --base 05908a98bd665f3f70d0fdcad077c17548e85ca7 --head <tested SHA>. Format, lint, analyze, coverage ve toolchain mevcut gate. README/PDD-08 yeni suite komutu, PDD-09 gerçek sayılar/exit/CI SHA/kapsam dışı. Görsel kanıt: profile, statistics, iki history, edit/settings mümkünse tek final iOS run sırasında; sentetik fixture varsa belirt. PR açıklamasında gerçek çalışanlar, testler, sapmalar ve kalan iş kısa. Ortak helper dosyalarında zorunlu küçük değişiklikleri kapsamla sınırlı tut ve PR'da kaydet; gerçek iş kuralı/kontrat/güvenlik/dependency/maliyet çelişkisinde dur. Proje sahibi exact prompt commit SHA ile talimat verdikten sonra aynı branch üzerinde implement et; feature push ve PR → main, merge yalnız sahibi. Sıradaki göreve kendiliğinden geçme.
