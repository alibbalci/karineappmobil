# 08 — Test Stratejisi

| Alan | Değer |
|---|---|
| Doküman kimliği | PDD-08 |
| Sürüm | 1.1 |
| Durum | APPROVED — 27 Aralık 2026; Bölüm 2–5 test stratejisi onaylandı. Gerçek test kodu, CI, ölçüm ve yayın kapıları açık. 28 Aralık 2026: Bölüm 4.5 seçmeli test yürütme standardı proje sahibinin isteğiyle eklendi (PDD-LEAGUE-001 Bölüm 10). |
| Başlangıç commit'i | 855f97a (PR #8 sonrası main) |
| Referanslar | PDD-00, PDD-02, PDD-03 v0.11, PDD-04 v0.22, PDD-05 v1.2, PDD-06 v0.12, PDD-07 v1.0, PDD-09 v0.7, PDD-10 v1.0, PDD-11 v0.15, MOD-*, prompt şablonu |

## 1. Amaç ve kapsam

Karine Mobile'ın aynı onaylanmış gereksinim ve promptu okuyan farklı geliştirme ajanlarında eşdeğer işlevsel sonuç göstermesini doğrulamak. Test tasarımının kaynağı uygulama kodu değil, sürümlü FR/BR/NFR/UI/API/SEC sözleşmeleridir. Kod görevi, beklenen davranışın test fixture'ını, açık eşiklerini ve hatalı/negatif senaryolarını baştan referans alır. Aynı PDD görevi iki ajanla yürütülürken aynı başlangıç commit'i, bağımlılık kilidi, test verisi, saat, kimlik, beklenen sonuç ve test komutu kullanılır; kaynak kodunun birebir eşitliği değil, sözleşmenin karşılanması beklenir.

PDD-09 gereksinim/test indeksindeki MOD/API/UI/SEC/NFR testleri aday senaryolardır. Bu belge testin nasıl yazılacağını ve uygulanacağını tanımlar; mevcut durumda Flutter/Firebase kodu, gerçek CI, çalışan test dosyaları veya ölçülmüş performans yoktur. PDD-06 SEC-GATE-01–04 ve PDD-07 kalite hedefleri korunur. Bu repo mobil, güvenilir backend, rules ve ilgili testlerini kapsar. Admin Web'in sade kapsamı için backend rol/DTO testleri burada; ayrı web projesinin UI testleri ilgili repoda. Mevcut İçerik Stüdyosu yeniden geliştirilmez; güvenilir yayın sözleşmesi sentetik fixture ile ve gerçek entegrasyon onaylandıktan sonra ayrıca sınanır.

## 2. Test katmanları ve araçları — ONAYLANDI

Proje sahibinin 27 Aralık 2026 tarihli onayıyla test katmanları, araç yönelimi ve dosya organizasyonu kabul edildi. Kesin paket sürümleri henüz kurulmadı.

### 2.1. Test mimarisi

| Katman | Araç/teknik önerisi | Kapsam ve otorite |
|---|---|---|
| Flutter Unit | Dart/Flutter SDK test API (`flutter_test`), saf fake clock/repository gerekirse | Domain entity/usecase, mapper, controller state, validasyon, hata dönüşümü ve yerel iş mantığı. Ağ ve Firebase canlı servis yok. |
| Flutter Widget | `flutter_test`, Riverpod test override | PDD-05 UI durumları, Türkçe metin, hata/empty/loading/offline, etkileşim ve navigasyon, 320/390/430 dp × 1.0/2.0 metin ölçeği, semantik. |
| Flutter görüntü regresyonu | `flutter_test` golden testi, kontrollü font/cihaz/ölçü | Onaylı Karine prototipi ve görsel tokenlara dayanan kritik ekranlar (Auth, ana sayfa, pratik, düello, lig, profil); sürümlü beklenen golden referansı. Piksel testi davranış/erişilebilirlik testini yerine geçirmez. |
| Backend Unit | TypeScript + Vitest önerisi | İş kuralları, server time, skor/lig, soru seçimi, validasyon, DTO allowlist, idempotency hash, hata eşlemesi. Dış servislere istek yok. |
| Firebase Rules | Firebase Local Emulator Suite + `@firebase/rules-unit-testing` + Vitest runner | Gerçek sürümlü firestore.rules / storage.rules; anonim, authenticated, USER/APP_ADMIN, sahiplik, query ve negatif erişim. Admin SDK fixture hazırlığı izinli kullanıcı davranışının kanıtı değildir. |
| Backend Integration | Auth/Firestore/Functions/Storage emülatörleri + Vitest | Callable protokolü, gerçek emulator transaction/iş sonuçları, yarış, retry, rol/owner, hesap yaşam döngüsü, AI cache/kota fake sağlayıcı, FCM fake; ham DTO ve bütünlük. |
| Flutter E2E | SDK `integration_test`, emulator bağlı gerçek uygulama ve Android/iOS cihaz/simülatör | Kullanıcının girişten başlayarak UI → domain → data → callable → güvenilir veri → UI akışının kontrolü. Auth/Firestore/Functions emulator çağrıları, gerçek fixture; production yok. |
| Platform/online doğrulama | Profil/release cihaz ölçümü ve ayrı onaylı Firebase dev projesi | App Check, gerçek Firebase Auth/Storage, şifreleme/backup, FCM, native izin/picker, TalkBack/VoiceOver, performans ve PDD-07 50 eşzamanlı kullanıcı testi. Yalnız emülatör sonucu gerçek cihaz/provider kanıtı sayılmaz. |

TypeScript için tek test runner önerilir (Vitest); runner, paket ve runtime kesin sürümleri PDD-10/kurulum promptunda sabitlenir. Flutter integration_test native işletim sistemi izin dialogları veya gerçek push teslimi gibi tüm native UI davranışlarını tek başına sınayamaz; gereken gerçek cihaz adımları fixture ve beklenen sonuçla manuel/platform testine ayrılır. Yeni harici test altyapısı, ücretli servis veya test cihazı sağlayıcısı bu kararla kurulmaz.

### 2.2. Test dosya organizasyonu (öneri)

```text
karineappmobil/
├── test/
│   ├── unit/
│   │   ├── core/
│   │   └── features/<feature>/
│   ├── widget/
│   │   └── features/<feature>/
│   ├── golden/
│   ├── fixtures/
│   └── helpers/
├── integration_test/
│   ├── flows/
│   └── helpers/
├── functions/
│   ├── src/
│   └── test/
│       ├── unit/
│       ├── rules/
│       ├── integration/
│       ├── fixtures/
│       └── helpers/
├── firestore.rules
├── storage.rules
├── firebase.json
└── docs/
    ├── 08-testing-strategy.md
    ├── 09-requirements-traceability.md
    └── prompts/
```

- Flutter test dosyaları `*_test.dart`; TypeScript test dosyaları `*.test.ts`. Özellik adları PDD-03 feature klasörlerinden türetilir. Sınıf/dosya/fixture adları ve exact komutlar ilgili uygulama promptunda açıkça listelenir. Üretilmiş test çıktıları, log ve coverage raporları güvenli CI artifact alanda; kullanıcı verisi, anahtar veya gerçek sınav/üretim verisi fixture olarak repo'ya yazılmaz.
- Aynı davranış gerekirse birden çok seviyede doğrulanır: örneğin cevap kilidi domain validasyonunun unit testi, salt sahip erişiminin Rules/backend negatif testi, sunucunun atomik sayaç testleri ve UI'da erken başarı olmadığı integration/widget testi. Yalnız widget ile doğrulanmış bir kural sunucuda güvenli kabul edilmez.
- Gerçek backend entegrasyonunda emulator verisi asıl iş kuralları ile işlenir. Test doubles yalnız clock/UUID, AI/FCM dış yan etkileri ve kontrollü hata enjeksiyonu gibi açık ayrım noktalarında. Üretim kodunda test-only bypass, sahte hazır profil, bypass role/Rules veya gizli test endpoint yok.
- PDD-07 NFR-033: yeni saf domain ve backend iş kuralı kodu için ayrı ayrı ≥%80 satır coverage hedefi; test kapsamı ve hariç tutma listesi sonraki bölümde belirlenir. Başarılı coverage, kritik negatif ve yarış senaryolarını çalıştırma gerekliliğinin yerine geçmez.

### 2.3. Ajan için test kabul sözleşmesi

Her uygulama promptunda test tablosu, ilgili test seviyesine göre en az aşağıdaki alanları doldurur:

| Alan | Zorunlu içerik |
|---|---|
| Test kimliği | Mevcut MOD/API/UI/SEC/NFR TC kimliği ya da onaylı yeni TC ID |
| Referans | FR/BR/NFR/UI ve PDD dosya/sürüm/bölüm |
| Hazırlık | Sabit fixture/rol/UID, güvenilir zaman, veri önkoşulu ve test yalıtımı |
| Eylem | Tam payload veya UI etkileşimi, caller, sıra; varsa race/timeout koşulu |
| Beklenen | Kesin status/appCode/DTO, veri/sayaç ve değişmemesi gereken kayıtlar; state, hedef rota veya görsel şart |
| Doğrulama | Test seviyesi/dosya yolu, çalıştırılacak komut, gerçek çıktı/PR ve PASS/FAIL/NOT RUN/BLOCKED |

Aynı fixture ve test oracle'ı ile iki ajan farklı implementasyonlar üretebilir; onaylanan sonuçlar ve kurallar eşit olmalı. Kabul testi, yazılan koda uydurmak için sessizce gevşetilmez. Belirsiz gereksinim, çelişki veya eksik test verisi önce PDD kararına döner. Başarısız testi kaldırma, sürekli skip kullanma, dummy assert veya sahte fixture ile live doğrulama yaptığını ileri sürme kabul edilmez.

Resmî teknik referanslar:
- [Flutter test katmanları](https://docs.flutter.dev/testing/overview)
- [Flutter entegrasyon testleri](https://docs.flutter.dev/cookbook/testing/integration/introduction)
- [Firebase Security Rules testleri](https://firebase.google.com/docs/rules/unit-tests)
- [Firebase Emulator Suite çalışma akışı](https://firebase.google.com/docs/emulator-suite/connect_and_prototype?database=Firestore)

## 3. Deterministik test verileri ve kritik iş akışları — ONAYLANDI

Proje sahibinin 27 Aralık 2026 tarihli onayıyla deterministik fixture ve kritik akış tasarımı kabul edildi. Farklı ajanların aynı sözleşme ile sınanması için test verisi ve beklenen sonuçları sabitlemek gerekir. Aşağıdaki veri seti test amaçlı sentetiktir; gerçek HMGS sorusu, gerçek kullanıcı, gerçek e-posta hesabı veya gerçek OpenAI/FCM anahtarı kullanılmaz.

### 3.1. Fixture, zaman, kimlik ve test yalıtımı

| Fixture kimliği | Sentetik başlangıç durumu |
|---|---|
| FX-AUTH-A | uid=fixture-user-a, username=test_a, e-posta test_a@example.test, doğrulanmış ACTIVE USER, FREE, minAuthTimeSec=0 |
| FX-AUTH-B | uid=fixture-user-b, username=test_b, doğrulanmış ACTIVE USER, FREE; A ile başka hesaplar arası sahiplik ve düello |
| FX-AUTH-U | uid=fixture-user-u, username=test_u, USER ACTIVE, e-posta doğrulanmamış |
| FX-AUTH-S | uid=fixture-user-s, username=test_s, USER SUSPENDED; geçerli Auth kimliği ama modül erişimi yok |
| FX-AUTH-D | uid=fixture-user-d, username=test_d, USER DELETING; mevcut güvenilir account_deletions lock |
| FX-AUTH-P | uid=fixture-user-p, e-posta/şifre Auth var ancak private profil/username rezervasyonu yok ve APP_ADMIN provisioning rezervasyonu yok |
| FX-AUTH-M | uid=fixture-admin-m, username=test_admin, doğrulanmış ACTIVE APP_ADMIN; ayrı güvenilir yönetici hesabı |
| FX-AUTH-OLD | uid=fixture-user-old, ACTIVE USER, minAuthTimeSec=T0 epoch saniyesi, kontrollü token auth_time=minAuthTimeSec-1; restore sonrası eski oturum negatifi |
| FX-ANON | Auth bağlamı yok; app_config/mobile tek anonim G istisnası dışındaki korumalı erişim reddedilir |
| FX-CONTENT | Yalnız yetkili servis kimliği test double; USER ve APP_ADMIN içerik üretim/yayın yetkisini otomatik kazanmaz |

Tüm normal başlangıç profillerinde onaylı PDD-04 alanları, test istatistik sayaçları ve ilgili ilişkiler eksiksiz; boş başlangıç aktif işaretçileri, lig SULH/0 LP, kullanıcı unvanı STAJYER ve avatar null. Gerçek e-posta teslimi beklenmez; Auth emulator hesapları sentetik. Controls için geçerli doğrulanmış claim ile emulator hesabının gerçek durumu tutarlı olmalıdır. Rules testinde kontrollü Auth context, backend entegrasyonunda gerçek Auth emulator SDK ve test hesabı kullanılır; biri diğerinin yerine PASS sayılmaz. Geçersiz/iptal Auth, yanlış role/status enum, eksik profil, yanlış veri tipi ve silme işi bulunan tutarsız profil senaryoya özel oluşturulur.

- Ortak güvenilir test saati T0=2026-12-21T09:00:00.000Z. Europe/Istanbul takvim günü 21 Aralık 2026. Gün ve hafta sınırı örneği: 2026-12-27T20:59:59.999Z önceki hafta; 2026-12-27T21:00:00.000Z yeni pazartesi ve yeni hafta. Düello soru deadline D=min(start+30 sn, geçerli davet/ortak düello deadline); normal 30 sn vektöründe toplam deadline daha ileridedir. D-1 ms geçerli, D ve sonrası süre dolmuş. Reauth auth_time 300 sn dahil, 301 sn red. 60 sn doğrulama UI cooldown ve 24 saat offline/düello sınırları PDD-06/11'e göre açık test saatleriyle doğrulanır. Unit/worker testlerinde injected clock/monotonic test saati, gerçek bekleme yok. Gerçek emulator zamanına bağlı Rules request.time testlerinde gerçek başlangıç zamanı ile güvenli önce/sonra fixture; üretim kodu saati test uğruna değiştirilmez.
- Deterministik UUID v4 fixture dizisi: `00000000-0000-4000-8000-000000000001`, `00000000-0000-4000-8000-000000000002`, ...; yalnız test sağlayıcısı. Tekrar aynı mantıksal istekte aynı UUID. PDD-04 key algoritmasıyla türetilen belge id'leri kanonik hesaplanır; bu tabloda Q01 gibi kısa işaretler fixture alias'ı, gerçek Firestore belge anahtarı değildir.
- RNG, testte açık enjekte edilen sıralama/shuffle sağlayıcısı; exact seçki ve sıralama testi için identity shuffle, belirli seed/dizi gerekiyorsa promptta kesin değer. Gerçek üretim RNG'nin sabit seed/identity kullanması yasak. Üretim algoritmasının kabul testi izinli kümeyi, önceliği, farklı questionId ve sabit saklanan sırayı sınar; rastgele son diziyi tahmine dayalı eşitlik ile test etmez.
- Her test bağımsız setup/teardown; aynı PDD sürümü ve fixture sürümü ile sıfırdan hazırlanır. Önceki testin state'i, sırası, cihaz saati, ağ veya gerçek hesaplara bağlı değil. Emulator temizliği yalnız açık yerel test project ID ve host kontrolüyle; prod/dev verisi silinmez. Test clock, fake AI/FCM ve identity RNG yalnız test composition'ında; uygulama release build'de erişilebilir test-only bypass yok. Eşzamanlı testlerde kontrollü barrier ve yan etki sayımı, rastgele sleep ile race kanıtı yok. Rules testleri sıralı/izole test bağlamında çalıştırılır; paralel fixture temizliğinin başka testi bozmasına izin verilmez.

### 3.2. Soru ve seçim fixture'ı

Katalogda `course_test_a` ve `course_test_b` aktif, `course_test_off` pasif; bunlar mantıksal alias olup gerçek courseId'ler PDD-04 slug biçimine uygun türetilir. Aktif ders A'da üç konu: `small` (3 uygun), `priority` (6 uygun), `full` (10 uygun). Aktif ders B'de diğer dersin 5 uygun sorusu; ayrı pasif konu ve geri çekilmiş, eksik sürüm/çözüm adayları. Hatalı fixture kayıtları negatif senaryolarda özellikle eklenir; normal PUBLISHED fixture tam A–E seçenekli ve tek güvenilir doğru, onaylı version/solution ilişkisi ile oluşturulur. Soru metin ve seçenekleri hukuk sorusu yerine sentetik “Fixture Qxx”, “Seçenek A...E”; doğru A, yanlış B (senaryo özelinde değişiklik açıkça yazılır). Mobil çözüm erişimi normal PDD-06/11 izinlerine bağlı; ham banka istemciye verilmez.

- FX-PRACTICE-SMALL: small konu Q01–Q03 ve ilişkili geçerli sürüm/çözümler; requestedCount=10 → actualCount=3, başka konudan veya dersten soru yok. 0 uygun soru senaryosu ayrı boş aktif konu; NO_ELIGIBLE_QUESTIONS, aktif session belgesi yok. full konu Q11–Q20; requestedCount 5 veya 10 → aynı adette distinct questionId. Pasif ders/konu ve geri çekilmiş/eksik aday seçilmez.
- FX-PRACTICE-PRIORITY: priority konu Q31–Q36. A'nın COMPLETED son bireysel oturumunda Q33 (BLANK) ve Q36 (nonblank) ilişkileri; fixture gerçek önceki oturumun en az 1, en fazla 10 geçerli soru/cevap koşulunu korur. Q31 ve Q32 hiç bireysel yanıtlanmamış ve son oturum dışında. Q34 ve Q35 daha önce cevaplanmış, son oturum dışında; lastPracticeAnsweredAt sırasıyla T0-3 gün ve T0-2 gün, practiceAnsweredCount=1. Q36 son oturumda cevaplanmış; practiceAnsweredCount=1. Q33 yalnız boş ve son oturum içinde; practiceAnsweredCount=0. Q32 daha önce yalnız düelloda cevaplanmış olabilir; bireysel önceliği düşmez. test identity shuffle; requestedCount=5 → seçilen küme tam Q31,Q32,Q33,Q34,Q35; Q36 yok. Üretimde son liste random karıştırılır, saklanan snapshot/sürüm değişmez. Bu vektör PDD-11 Bölüm 6.3 kurallarını örnekler; gerçek RNG çıktısına dayalı değildir.
- FX-DUEL: A/B aynı aktif ders/lig, ikisi ayrı UID, normal başlangıç 5 sabit benzersiz soru, 30 sn soru süresi, kabul/eşleşme sonrası 24 saat. İzinli ranked normal sonuç için A 4 doğru/1 yanlış ve B 2 doğru/3 yanlış, A WIN +3 LP, B LOSS +0 LP; aynı resolve tekrarında çift LP yok. FRIENDLY aynı örnekte sonuç var ama iki tarafta 0 LP. Gerçek kabul edilmeyen/timeout/geri çekilmiş durumlar ayrı fixture ve PDD-11 kurallarıyla. Bu fixture'daki skorlar güvenilir test cevap kayıtlarından türetilir, istemci sayaç yazamaz.
- FX-LOAD: PDD-07 test hedefi için ayrı 5.000 PUBLISHED soru, en az 5 ders ×5 konu, örnek eşit dağılım 200 soru/konu; 50 ayrı USER (20 bireysel, 20 özet, 10 düello = 5 eşleşme). Temel küçük fixture'a gereksiz tüm yük verisi eklenmez. Yalnız onaylı dev yük testinde gerçek online ölçüm; CI normal fake/local, gerçek kullanıcı veya ücretli provider yok.

### 3.3. Kritik uçtan uca akışlar

Aşağıdaki E2E-TC kimlikleri çok adımlı kabul senaryosudur; bağlı MOD/API/UI/SEC testlerinin tamamı yerine geçmez. Her senaryoda cihaz ekran çıktısı ve emulator güvenilir veri durumu, gerekli hallerde farklı hesabın negatif kontrolü birlikte doğrulanır. Kesin dosya yolu ve test komutu uygulama promptunda verilecek; beklenen sayılar/iş kuralları aşağıdaki referanslara bağlanır.

| Test ID | Fixture / kullanıcı akışı | Beklenen sonuç ve referans |
|---|---|---|
| E2E-TC-001 | Auth yeni sentetik hesap; kayıt, doğrulamadan home denemesi, e-posta doğrulama, yeniden login | USER/FREE tek profil/username/statistics ilişkisi; doğrulanmamışken korumalı ekran yok; READY sonrası home; PDD-06 2–3, MOD-AUTH. Gerçek mail servisi değil emulator akışı. |
| E2E-TC-002 | A ile small konu; 10 soru iste, ilk A doğru, ikinci B yanlış, üçüncü blank; kilit ve tamamla | actualCount=3, doğru=1 yanlış=1 boş=1; yeni soru/konu yok, yalnız kabul edilmiş kayıtlar ve güvenilir sonuç; MOD-PRACTICE/PDD-11 6. |
| E2E-TC-003 | A mevcut pratik bundle; ağ kes, geçerli lease içinde seçim; bağlantı geri gelir, aynı işlem yeniden ilet | Offline doğru/AI açılmaz; pending korunur, bir kez kabul/sayaç; cold-start offline yeni cevap yok; PDD-06 8. |
| E2E-TC-004 | A→B FRIENDLY davet; B kabul/başlat, iki kullanıcı sırayla bitirir | Aynı 5 referans, karşı taraf cevap/çözüm gizli, server sonucunda A WIN, iki taraf LP=0; tek bildirim/resolve; MOD-DUEL/PDD-11 7–8. |
| E2E-TC-005 | A/B uygun RANKED eşleşmesi; A 4 doğru, B 2 doğru; tekrar resolve | A +3/B +0 LP, tek kazanım ve lig tablosu izinli güncel DTO; haftalık kapanış ayrı sınır fixture; PDD-11 8–9. |
| E2E-TC-006 | A kilitlenmemiş pratikte AI isteği; sonra kilit, fake provider başarı, cache tekrar ve başarısız üretim | Kilit öncesi ret; ilk izinli üretim tek kota düşüşü; aynı cache/UUID yeni üretim yok; hata kotası iade (dış sağlayıcı faturası ayrı); MOD-AI/PDD-11 10. |
| E2E-TC-007 | A/B profil ve FCM fake; B, A'ya geçerli FRIENDLY daveti gönderir (DUEL_INVITE); A kendi bildirim detayını açar/okundu, B yabancı bildirim kaydına erişir | Kendi bildirimi güvenli detay/okundu; yabancı ret, gerçek push yok; PDD-11 11, PDD-06. |
| E2E-TC-008 | A profil fotoğrafı begin/stage/commit; B izinli bağlam, yabancı ham path; kötü dosya | İzinli byte DTO veya varsayılan; doğrudan published Storage read ret; geçersiz dosya mevcut avatarı değiştirmez; PDD-06 7. |
| E2E-TC-009 | USER A admin API dener; M A'yı askıya alır, A eski session; M geri açar ve A geçerli parolasıyla yeniden login | USER admin ret, askıda modül ve yeni kabul yok, pending işler PDD-06 4 ile kapanır; eski auth_time ret; yeni yetkili giriş; admin UI ayrı repo. |
| E2E-TC-010 | A kendi hesabını açık onay + yakın reauth ile siler; worker ortada durup tekrar çalışır | Tek DELETING job, yeni erişim yok; izinli sentetik kişisel veriler temizlenir, B'nin kendi güvenilir tarihçesi silinmez; eski UID public DTO'da yok; PDD-06 5. |
| E2E-TC-011 | Sentetik studio yayın/geri çekme; USER aynı işlemi dener | Yetkisiz yayın yok; yalnız gerçek PUBLISHED fixture mobil havuza girer; geri çekilmiş sabit sürüm inceleme/aktif oturum politikası PDD-11 12.7; gerçek stüdyo yok. |
| E2E-TC-012 | Zorunlu güncelleme/bakım ve geçersiz oturum; bildirim linkiyle korumalı ekrana gitme | Güvenilir uygulama durumu ve auth guard'a göre izin/ret, yeni uygunsuz oturum yok; özel UI veri sızıntısı yok; MOD-SYSTEM/PDD-11 11.6. |

### 3.4. Rules ve güvenlik matrisi doğrulaması

- PDD-06 Bölüm 6.2 tam 37 tür ve izin matrisi kanoniktir. Her tür için fixture ve anonim, iki ayrı doğrulanmış ACTIVE USER, doğrulanmamış, askıda/silinen, eski auth_time ve APP_ADMIN context; G/L/create/update/delete tabanındaki izin/ret ayrı test edilir. Root ve 5 alt koleksiyon türü ile bilinmeyen path için default deny. Sadece 4 katalog türünün kurallı G/L ve app_config/mobile anonim G istisnası açık; 32 backend-only türde kendi owner UID'si dahil doğrudan okumalar kapalı. Doğrudan her Firestore yazımı ret. Ham belge erişimi ile callable DTO erişimi birbirine karıştırılmaz.
- Katalog query testi PDD-06 6.3 aktif ders/konu, üst ders, ilgili filtre/sıralama/limit, hatalı veya eksik query filtreleri; genişletilmiş yetki, sorgu limiti aşıldığında ret ve başka app_config dokümanı/collection list ret. G/L erişimleri pozitif örneksiz yalnız negatif testlerle yeterli sayılmaz.
- Storage testleri PDD-06 7 izinli kendi staging create, geçerli MIME/size/rezervasyon ve Auth; yabancı UID, expired reservation/DELETING, metadata, overwrite/list/read; published tüm doğrudan istemci işlemleri ret. Gerçek SDK upload ve byte dönüşümü, IAM ve Storage/Firestore bağlantı davranışı ayrı onaylı gerçek dev testi; test fixture Admin erişiminin istemci izni kanıtı yok.
- Backend normal guard ve istisnaları ile Rules testi birbirinden bağımsızdır: getSessionState/createUserProfile/requestAccountDeletion dar izinleri; USER/APP_ADMIN ayrımı ve kaynak sahipliği, revocation, auth_time, silme lock, App Check. Negatif durumlarda hem beklenen güvenli hata hem mutasyon/puan/lock/yan etki sayısı değişmediği doğrulanır. App Check gerçek attestation, gerçek Auth iptali ve platform şifre/backup testleri emulator fake başarısıyla tamamlanmış gösterilmez.

Bölüm 3 fixture kararları ve E2E testleri onaylandı; gerçek test/fixture dosyaları henüz oluşturulmadı. PDD-09 v0.6 E2E indeksi eklendi; tek tek kesin dosya/komut eşleştirmesi ilgili uygulama görevlerinde tamamlanacak.

## 4. Test komutları, coverage ve CI kabul kapıları — ONAYLANDI

Proje sahibinin 27 Aralık 2026 tarihli onayıyla test komut sözleşmesi, coverage ve CI kabul kapıları kabul edildi. Bu bölüm gelecekte kurulacak test çalıştırma düzenini belirler. Aşağıdaki araçlar/script'ler henüz repo'da oluşturulmuş veya çalıştırılmış değildir. PDD-10 v1.0 Bölüm 5 aday sürümlerini, Bölüm 6 format/lint/mimari kalite kapılarını belirler. Proje kurulum promptu gerçek uyumluluğu, SDK/runner pinlerini ve lockfile'ları doğrulayacak; farklı ajanlar aynı versiyon ve komutları kullanacaktır.

### 4.1. Standart komut sözleşmesi (kurulumdan sonra)

Aşağıdaki komutların çalışma dizini repo kökü `karineappmobil/`. Kurulum görevi gerekli bağımlılık, lockfile, executable script, config ve test fixture sağlayacaktır. Şimdiki doküman-only repo üzerinde bu komutlar çalışırmış gibi kabul edilmez.

| Adım | Komut | Beklenen |
|---|---|---|
| Flutter bağımlılık | `flutter pub get` | Sabitlenen SDK ve version control altındaki pubspec.lock, bağımlılık uyuşmazlığı varsa dur. |
| Flutter format | `dart format --output=none --set-exit-if-changed` (ilgili mevcut Dart dizinleri; kesin argümanlar görevde) | PDD-10 6.1; biçim farkı varsa FAIL. |
| Flutter analiz | `flutter analyze --fatal-infos --fatal-warnings` | Herhangi analyzer error/warning/info nedeniyle başarısız olan kontrol code PR'ı bloklar; kasıtlı istisna ancak ayrı onay ve tanımlı standarda göre. |
| Flutter unit/widget/golden | `flutter test --coverage` | İlgili testler PASS, coverage/lcov.info; golden'lar salt karşılaştırılır, CI'da baseline güncellenmez. |
| TypeScript bağımlılık | `npm --prefix functions ci` | Repo'daki functions/package-lock.json ile temiz kurulum. |
| Backend typecheck | `npm --prefix functions run typecheck` | PDD-10 6.2; src ve test tsconfig ayrı `tsc --noEmit` kontrolleri; tip hatası yok. |
| Backend lint | `npm --prefix functions run lint` | PDD-10 6.2 ESLint sıfır warning + Prettier check; düzeltme/format mutasyonu CI'da otomatik yapılmaz. |
| Backend unit/coverage | `npm --prefix functions run test:unit` | Script, Vitest unit testlerini ve coverage raporunu çalıştırır; gerçek emulator/cloud erişimi yok. |
| Backend build | `npm --prefix functions run build` | TypeScript derleme, emulator'ün kullanacağı fonksiyon entrypoint; gerçek deploy yok. |
| Firebase emulator test | `./functions/node_modules/.bin/firebase emulators:exec --project demo-karine-test --only auth,firestore,functions,storage "npm --prefix functions run test:rules && npm --prefix functions run test:integration"` | Yerel kurallar, callable ve veri bütünlüğü; gerçek servis yok. |
| Android/iOS E2E | `./scripts/check_emulator.sh DEVICE_ID` (yedi test) veya `./scripts/check_emulator.sh DEVICE_ID --suite auth\|home\|practice\|duel\|ranked\|profile\|notifications` (tek test); ne zaman hangisi: 4.5 | DEVICE_ID, önceden başlatılmış test emulator'ü veya cihazın gerçek Flutter ID'si ile değiştirilir. Local emulator düzgün bağlı ve doğrulanmış olmalı; Android host mapping/iOS simulator ayarı kurulum promptunda. |
| Doküman kontrolü | `git diff --check` ve kurulacak doküman doğrulama scripti | Markdown bağlantı yolu, benzersiz gereksinim/test ID, izlenebilirlik, aktif referans sürümleri. Doküman-only test actual app testi değildir. |

functions/package.json script adları `typecheck`, `lint`, `build`, `test:unit`, `test:rules`, `test:integration` sabittir; Vitest test scope sırasıyla functions/test/unit, rules, integration. Rules ve integration ayrıdır; test runner her seferinde yalnız hedef suite'i çalıştırmalı, eksik testte başarı üretmez. Firebase CLI sürümü functions devDependency ve lockfile ile sabitlenir, global/latest sürüme bağımlı runner yok. Repo kökündeki firebase.json ve onaylı Rules/indeksler emulators:exec tarafından kullanılır. Gerçek Flutter SDK/CLI flags davranışı seçilen sürümün kurulum testinde doğrulanır; uyumsuzluk sessizce farklı komuta/map'e çevrilmez.

- Emir sırası: bağımlılıkları hazırla → analiz/typecheck/lint → unit/widget/golden → backend build → Rules + callable integration → ilgili Android E2E. iOS simulator/gerçek cihaz ayrı platform gate. Code PR'da ilgili olmayan seviyeler gerekçeli N/A; ilgili seviyenin eksik veya çalıştırılamaz oluşu PASS değildir.
- `demo-karine-test` demo test project ID; emulator hostları/local dizin/env guard doğrulanmadan test yazması/temizliği yok. CI fake AI ve FCM bağlayıcıları kullanır. Emulator dışı Google/OpenAI çağrısı, gerçek deploy, production credential ve production verileri yok. Android E2E'de emulator servisi test süresince ayakta; yalnız test bitiminde kontrollü kapanış/temizlik. Exact startup/call command ve host/port mapping PDD kurulum promptunda; local port yanıt vermiyor diye internet Firebase hedefe fallback olmaz.

### 4.2. Coverage ve bağımsız başarı ölçümü

- Onaylı NFR-033: Flutter'da yeni saf domain iş kuralı kodu ve TypeScript'te yeni güvenilir backend iş kuralı kodu **ayrı ayrı ≥%80 satır coverage**. Birinin yüksek oranı diğerinin eksikliğini telafi etmez. Ölçüm için Flutter LCOV ve Vitest coverage raporu; coverage sağlayıcısı Vitest ile uyumlu, sürümlü devDependency (ör. V8 plugin) kurulumda seçilir.
- Kapsama açık dosyalar: Flutter lib/features/*/domain altındaki hand-written entity/usecase/repository iş kuralı implementasyonu ve core'daki saf iş mantığı; backend functions/src içindeki hand-written validasyon, güvenilir durum makinesi, soru/skor/kota/rol/time/idempotency gibi iş kuralı modülleri. Görev promptunda kapsam içi globs ve hariç dosya listesi sürümlenir; test çağrısı almayan iş kuralı dosyası rapordan çıkarılamaz (coverage 0 olarak hesaba katılır). Yalnız gerçekten üretilmiş kod, test fixture'ı, SDK config/platform bootstrap ve içeriğinde business logic olmayan tip arayüzü hariç tutulabilir; istisnalar gerekçeli PR onayı. Güvenlik/iş kurallarını coverage kapsamı dışına taşımak için paket veya klasör refactor yasak.
- Form doğrulama, yetkilendirme, puan, quota, idempotency, deadline, offline ve silme testlerinde her kabul senaryosu, geçersiz girdi, retry ve kritik boundary/race testleri ayrıca zorunlu. Coverage eşik üstünde olsa bile SEC/BR/API/TC testlerinden biri FAIL/NOT RUN/BLOCKED ise ilgili code PR kabul edilmez. Snapshot karşılaştırması gerçek iş mantığı assertion'ı yerine geçmez.
- Her test koşumunda gerçek test sayısı, PASS/FAIL/SKIP ve kapsamlı rapor; no tests found veya boş coverage dosyası başarı değil. Sıfır eligible iş kuralı dosyası varsa ör. boş kurulum görevi, coverage metrik sonucu N/A ve gerekçe; %100 olarak raporlanmaz. Geri kalan kod kalite yükümlülükleri devam eder. CI flaky tekrarı ilk başarısız koşumu saklamaz; deterministik hata giderilmeden merge kapısı açılmaz.

### 4.3. CI/CD (yalnız doğrulama) — GitHub PR süreci

Kurulum promptu `.github/workflows/ci.yml` ve görev script'lerini tanımlayacaktır. Bu aşamada workflow veya branch protection etkin değil; işlem gerçek deploy içermez. Workflow PR -> main bütün değişikliklerde çalışır; doc/code ayrımı job seviyesinde ve kapsam kanıtıyla. GitHub Actions planı ve kullanım/maliyet koşulları kurulum öncesi doğrulanacaktır.

| Sabit check/job adı | Çalışma zamanı ve kapsam | Zorunlu sonuç |
|---|---|---|
| docs-check | Her PR (doküman veya kod) | Doküman statüsü, gereksinim/TC referansı, secret kontrolü, diff whitespace; PASS |
| flutter-check | Flutter kodu, Dart config, UI/ortak ilgili kod değişikliği | Analyze + unit/widget/golden + coverage; PASS |
| backend-check | Functions, npm config ve backend ilgili değişiklik | Typecheck + lint + unit/coverage + build; PASS |
| firebase-emulator-check | Functions, rules/index/config, Firebase veri sözleşmesiyle ilgili kod | Gerçek local Rules ve callable integration; PASS |
| android-e2e | E2E çalışır altyapı oluşturulunca kritik mobil akışı veya sözleşmeyi değiştiren code PR | İlgili 12 E2E akışından uygulanabilir olanlar ve önceki kritik akış regresyonu; PASS |
| pdd-gate | Her PR, yukarıdaki job'lar sonlanınca (failure/skip/cancel dahil) | Scope için beklenen işlerin sonucu doğrulanır. Başarısız, eksik veya uygunsuz skipped/cancelled job varsa FAIL. Yalnız belgelenen N/A job'lar atlanabilir. |

- `pdd-gate` tek sabit zorunlu birleştirme kontrolü olarak önerilir (repo yetkileri/plan uygunluğuna göre branch protection ve doğrudan main push kısıtı kurulumda). Docs-only PR için docs-check gerekli; gerçek Flutter/Firebase testleri N/A ve NOT RUN ayrımı raporlanır. Henüz ilgili modül yoksa ör. ilk Flutter skeleton, gerçekten mümkün olmayan E2E için onaylı görev kapsamı ve açık uygulama gate; kritik akış implementasyonundan sonra aynı test otomatik required. Workflow'yu tamamen path filtresi ile atlayarak korunmuş check beklemede bırakma veya koşulu değiştirme ile bypass yasak.
- Kod PR'ı için ilgili kapı başarısızsa merge edilmez; çalışma sırasında kullanıcı onayı alınmış gereksinim değişikliği olmadan test/assertion eşiğini azaltma veya scope dışına çıkarma yok. Otomatik production deploy yok. Her PR review açıklaması kullanılan prompt, başlangıç SHA, test sürümü, test komutları, gerçek sonuç ve açık engelleri içerir. User merge yetkisi korunur.
- GitHub Actions sadece gerekli repo okuma erişimi; prod/service account/OpenAI gerçek secret CI job'ına verilmez. Dış servis erişimi gerektiren ücretli online/kurtarma/gerçek cihaz testleri ayrı manuel onayla; workflow_dispatch yalnızca güvenli test ortamı ve onaylı parametreyle mümkün. Build ve test artifacts özel veri/secret içermemeli; gerçek hesap verisi repo dışı bile olsa test artifaktı olamaz.
- Test komutları, SDK sürümleri, runner OS kurulumu, emulator portları ve gerçek workflow job dependency/koşul mantığı PDD-10 ve proje kurulum promptunda açıkça yazılır. "CI kurulmuş" veya "branch protection var" ifadesi yapılandırma ve çalışma kanıtı görülmeden kullanılamaz.

### 4.4. Cihaz ve performans doğrulama kapısı

- Android 10/iOS 15 önerilen minimum destek tabanı, seçilen FlutterFire/SDK/plugin ve hedef mağaza/platform gerekleriyle doğrulanmadan kesin minimum sürüm değildir. Ayrı Android/iOS profile veya release build, gerçek cihaz özellikleri; native izin dialog/picker, OS background/foreground/kill, offline şifreleme, App Check, FCM, hesap değişimi ve bildirim deep-link PDD-06/07 gereksinimlerine göre ayrı test edilir. Emülatör/simülatör yeterli olduğu testler ayrıca etiketlenir, gerçek cihaz işi yerine geçmez. iOS cihaz/build erişimi yoksa BLOCKED; destek tamamlandı denmez.
- PDD-07 performans ölçümü ayrı koşum: 20 cold start (NFR-001/002), her normal warm API/etkileşim en az 40 deneme, 30 sn gerçek scroll/frame, p95 = sıralı ceil(0,95*n). örnek; p50, max, hata ve timeout sayısı ayrıca. Uygulama profile/release, cihaz/OS/ağ/fixture/proje bölgesi/commit kayıtlı. Emülatör sonucu local regresyon için kullanılabilir, online production SLA olarak sunulmaz.
- PDD-07 50 eşzamanlı sentetik USER/5.000 soru/10 dk workload ve hata ≤%1, 0 çift yan etki/yetki ihlali. Gerçek online dev yük testi ayrı maliyet/onay; CI'da gerçek ücretli AI/FCM yok. İzinli dev performans sonucuyla Firebase kapasitesi doğrulanmadan gerçek kullanıcı üst sınırı/garanti ilan edilmez.
- PDD-06 SEC-GATE-01 tasarım, SEC-GATE-02 uygulama test PR, SEC-GATE-03 dev/platform ve SEC-GATE-04 yayın öncesi. Yayın öncesi yedek/restore ve kullanıcı silme, secret/IAM, App Check, PDD-07 RPO/RTO, gerçek platform ve gizlilik kapıları doğrulanır; bütçe, gerçek servis ve mağaza dağıtımı ayrı proje sahibi onaylı. Şimdiki kapsam dokümantasyon, hiçbir gate gerçek uygulama PASS kabul edilmez.

Resmî teknik referanslar:
- [Flutter CLI](https://docs.flutter.dev/reference/flutter-cli)
- [Firebase Emulator Suite ve Rules kurulumu](https://firebase.google.com/docs/rules/emulator-setup)
- [GitHub workflow atlama ve required check davranışı](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/skip-workflow-runs)

Bölüm 4 onaylı komut/test/CI sözleşmesidir; gerçek paket/CI kurulumu veya test çalıştırması yoktur.

### 4.5. Seçmeli test yürütme standardı — ONAYLANDI

Proje sahibinin 28 Aralık 2026 tarihli kararıyla geliştirme boyunca bütün akışlar tekrar tekrar çalıştırılmaz. Bu bölüm, eski görev promptlarındaki "bütün cihaz testlerini yerelde yeniden çalıştır" talimatlarının yerine geçer ve sonraki promptlarda aynen kullanılır.

| Aşama | Çalıştırılan | Çalıştırılmayan |
|---|---|---|
| Kod yazarken | Yalnız değişen koda ait unit/widget dosyaları ve ilgili Rules/integration dosyası (Vitest ve `flutter test` dosya seçimiyle) | Cihaz testlerinin tamamı, ilgisiz emülatör dosyaları |
| Ortak kod değişince | Doğrudan etkilenen testler | Etkilenmeyen cihaz akışları |
| Yalnız test veya doküman değişince | O test veya doküman kontrolü | Cihaz testleri |
| PR'ın son kodu, yerel | `check_flutter.sh`, `check_backend.sh`, cihazsız `check_emulator.sh`, doküman kontrolleri; her biri bir kez | Tam Android E2E |
| PR'ın son kodu, iOS (Mac) | Yeni veya davranışı değişen akış için `check_emulator.sh DEVICE_ID --suite AD`, bir kez | Değişmeyen akışlar; ancak giriş, native veya genel bir değişiklik ya da gerçek bir hata belirtisi varsa eklenir |
| CI | Altı iş ve Android'de yedi E2E testinin tamamı | Yok; hiçbir CI kapısı azaltılmaz |

- `--suite` tek bir testi aynı `demo-karine-test` güvenlik kontrolleri, aynı hazırlık verisi ve boş emülatörlerle çalıştırır. Cihaz kimliği tek başına verilirse yedi test sırayla, her biri kendi boş emülatörleriyle çalışır. Hatalı parametre hiçbir şey çalıştırmadan sıfırdan farklı kodla biter; bu, `scripts/test_check_docs.py` içinde sahte programlarla denenir.
- Bir hata düzeltilince yalnız başarısız olan ve düzeltmeden etkilenen testler yeniden çalışır. Aynı dosyalarla geçmiş bir koşu tekrarlanmaz.
- E2E testinin içindeki uygulama derlemesi, aynı SHA ve hedef için debug derleme kanıtıdır; ayrıca derlenmez.
- Raporda her sonucun test edilen SHA'sı ve kapsamı yazılır. Bu PR'da çalıştırılmayan eski bir akış "bu PR'da çalıştırılmadı, son geçtiği PR" olarak belirtilir; PASS sayılmaz.

## 5. Gereksinim izlenebilirliği ve test kanıtı — ONAYLANDI

Proje sahibinin 27 Aralık 2026 tarihli devam onayıyla rapor, izlenebilirlik ve eşdeğerlik protokolü kabul edildi.

### 5.1. Uygulama öncesi: tekil eşleştirme

Her uygulama görevi PDD-00 ve PDD-09'a göre tek bir görev ID ve prompt sürümü ile başlar. Ajana gönderilmeden önce onaylı referans dosyaları/bölümleri/sürümleri, başlangıç commit SHA'sı, izinli dosya kapsamı, test fixture ve kabul kriterleri sabitlenir. Ajan görevin başında `git rev-parse HEAD` ve çalışma ağacı durumunu kontrol eder; farklı başlangıç veya çelişkili sözleşmede durur ve karar ister.

- Her kapsamdaki FR/BR/NFR/UI/API/SEC gereksinimi için PDD-09'da ilgili kesin TC kimliği, test seviyesi, fixture varyantı, dosya yolu ve görev kimliği eşleştirilir. Tek gereksinimin birden fazla testi olabilir; tek test birden fazla gereksinimi ancak her biri için açık assertion varsa kanıtlayabilir. Aralık indeksi birebir eşleştirme değildir.
- Modül veya API aday testindeki sabit parametre ve beklenen sonuç değiştirilmez. Örneğin PDD-11 API-PRACTICE-TC-001'de 10 istek/7 uygun soru vardır. Bölüm 3'teki 10 istek/3 uygun E2E fixture bunun alternatifi değil, ayrı regresyon örneğidir. Gerektiğinde fixture türevi promptta açıkça tanımlanır.
- Test adı veya test runner raporu TC ID'yi taşımalı; parametreli testte case varyantı izlenebilir olmalı. Bir TC birden çok test dosyası veya koşumda kanıtlanıyorsa bütün zorunlu assertion'lar karşılanmadan TC PASS olmaz. Yeniden adlandırma varsa izlenebilirlik bağlantısı aynı PR'da güncellenir.
- PDD-09 test envanterinde E2E-TC-001–012 indekslenir; bunlar MOD/API/UI/SEC/NFR test toplamlarıyla birleştirilip çalışan test sayısı gibi sunulmaz. Ekran/26, koleksiyon/37 sayıları bu aşamada tasarım envanteri; gerçek uygulama ve cihaz kanıtı ayrı tutulur.

### 5.2. Sonuç durumları ve kanıt kuralları

Doküman tasarım durumu, test implementasyon durumu ve koşum sonucu birbirinden ayrıdır. Örneğin APPROVED test stratejisinde henüz test yazılmadıysa test tasarımı DRAFT, koşumu NOT RUN olarak kaydedilebilir.

| Durum | Kesin anlam |
|---|---|
| DRAFT | Senaryo dokümanı var, henüz uygulanmış test veya onaylı ayrıntılı görev sözleşmesi yok; test koşumu değildir. |
| READY | Test kodu, fixture, referans ve komut tanımlı; çalıştırma kanıtı henüz yok. |
| PASS | Belirtilen commit, sürüm, komut ve ortamda bütün zorunlu assertion'lar başarıyla çalıştı, çıktı kayıtlı. |
| FAIL | Test/analiz veya kabul eşiği başarısız; başarısızlık kaydı ve gözlenen sonuç korunur. |
| NOT RUN | Çalıştırılmadı; neden ve hangi aşamada çalışacağı belirtilir. |
| BLOCKED | Başlatmak veya tamamlamak mümkün olmadı; gerçek engel ve çözüm koşulu belirtilir. |
| N/A | Bu görevin onaylı kapsamına gerçekten uygulanmaz; gerekçe zorunlu, PASS sayılmaz. |

SKIP test runner'ın gözlenen sonucudur; ilgili zorunlu testin koşum durumunu PASS yapmaz. Uygulanabilir test skip edilirse NOT RUN veya BLOCKED olarak ve gerekçesiyle raporlanır. Bir test için “PASS” yalnızca test dosyasının varlığı, örnek kod üretimi, doküman onayı, CI yeşil simgesi veya manuel gözlem varsayımı ile yazılamaz. Gerekli rapor veya çıktısı eksik test PASS kabul edilmez. Önceki SHA'daki başarı yeni SHA'da çalışmış sayılmaz; değişen koddan etkilenen testler tekrar çalışır. Başarısız deneme sonrasında tekrar test yapılırsa ilk hata ve düzeltme, son koşumdan ayrı kaydedilir.

### 5.3. Her uygulama PR'ında zorunlu test raporu

Rapor PR açıklamasında veya PR açıklamasından bağlantılı repo/CI artifact içinde erişilebilir olmalıdır. Secret, token, özel kullanıcı bilgisi ve gerçek sınav içeriği içeren ham log paylaşılmaz. Güvenli özet, başarısızlık bilgisi, komut/exit code ve artifact bağlantısı korunur. Rapor ve test kodu aynı uygulama commit'ini kanıtlamalıdır; rapor kaydı ayrıca commit edilirse test edilen commit açıkça belirtilir ve son PR head'de ilgili kontroller yeniden doğrulanır.

| Rapor alanı | Zorunlu içerik |
|---|---|
| Kimlik | Görev ID, prompt dosyası/sürümü ve onaylı referans sürümleri |
| Git | Başlangıç SHA, test edilen SHA, branch, PR bağlantısı |
| Ortam | Çalıştırma tarihi/saat dilimi, SDK/Node/CLI ve lockfile, OS/cihaz, local/dev, Firebase project ID, fixture sürümü, gerekli clock/UUID/RNG |
| Değişiklik | Değişen dosyalar, görev kapsamı ve kapsam dışı alanlar |
| Kabul matrisi | Her gereksinim ID → TC ID → fixture/eylem/beklenen → dosya/test adı → gözlenen sonuç → durum |
| Komut kanıtı | Çalışma dizini, tam komut, exit code, PASS/FAIL/SKIP sayıları, gerekli log/CI run ve artifact bağlantısı |
| Coverage | Flutter domain ve backend iş kuralları ayrı ayrı: kapsam, ölçülen satır sayıları/oran, hariç tutulanlar ve gerekçe |
| Cihaz ve online | Gerekiyorsa cihaz/OS, app build modu, ağ koşulu, gerçek p95/diğer NFR ölçümü ve ayrı platform/veri kanıtı |
| Engeller | FAIL/NOT RUN/BLOCKED/N/A gerekçesi ve sonraki çözüm adımı, kalan riskler |
| Karar | READY FOR REVIEW, NOT READY veya DOCS ONLY; proje sahibi PR inceleme/merge kararı ayrı |

Örnek (sadece raporlama biçiminin gösterimi, çalışan test yok):

| Gereksinim | Test ID | Fixture ve kabul | Test dosyası | Gözlenen | Sonuç |
|---|---|---|---|---|---|
| BR-PRACTICE-001, BR-PRACTICE-003 | TC-PRACTICE-001, API-PRACTICE-TC-001 | Seçili konuda 7 uygun soru, hedef 10; actualCount=7, başka konudan soru yok | Görev promptunda kesinleştirilecek | Çalıştırılmadı | NOT RUN |
| BR-PRACTICE-004 | TC-PRACTICE-004, API-PRACTICE-TC-002 | Sıfır uygun soru; NO_ELIGIBLE_QUESTIONS, oturum oluşmaz | Görev promptunda kesinleştirilecek | Çalıştırılmadı | NOT RUN |
| E2E akışı | E2E-TC-002 | FX-PRACTICE-SMALL; 10 istek, 3 gerçek soru, 1 doğru/1 yanlış/1 boş | Görev promptunda kesinleştirilecek | Çalıştırılmadı | NOT RUN |

Örnek bir test komutu raporu: `flutter test --coverage`, repo kökü, exit code=NOT RUN, test sayısı=ölçülmedi, coverage=ölçülmedi. Bu satır test komutu çalışmış anlamına gelmez.

### 5.4. İki ajanın eşdeğerliğini gösterme protokolü

Öğretim amaçlı karşılaştırmada A ve B ajanına aynı onaylı prompt metni/sürümü, kaynak commit, lockfile, test fixture ve kabul matrisi verilir. Ayrı branch veya bağımsız çalışma ağacı ve temiz emulator state kullanılır; bir ajanın ürettiği implementasyon diğerine başlangıç girdisi yapılmaz. Model/araç ve yürütme koşulları kaydedilir. Karşılaştırma gerekli ise, iki görev ayrı ayrı proje sahibi tarafından başlatılır; her normal PR için iki ajan çalıştırılması zorunlu değildir.

1. Her ajan, prompttaki izinli dosya kapsamı ve aynı kabul testlerine göre çözüm üretir. Kabul testlerinin assertion/fixture'ını kendi çözümüne göre sessizce değiştiremez.
2. Her çözüm aynı ortak kontrol komutları ve bağımsız senaryolarla değerlendirilir. Test oracle'ı onaylı PDD sözleşmesi ve sabit beklenen sonuçtur; diğer ajanın çıktı kodu değildir.
3. Karşılaştırma tablosu her TC için beklenen davranış, A'nın gerçek sonucu ve kanıtı, B'nin gerçek sonucu ve kanıtı, eşdeğerlik kararını içerir. Gerekirse modülün katman sınırları, role/sahiplik, API payload/DTO ve UI sözleşmesi ayrıca incelenir.
4. “Eşdeğer” ancak her iki uygulama bütün uygulanabilir kabul testlerini geçerse ve aynı sözleşmeye uyarsa; aynı hata veya aynı eksik davranış başarı değildir. Kaynak kodu satırlarının, dosya içi algoritmanın, harcanan sürenin veya metinsel ajan açıklamalarının birebir aynı olması şart değildir. Bir ajan BLOCKED/NOT RUN ise eşdeğerlik kanıtlanmadı.
5. Testler gerçek uygulama başlamadan yazılı adaydır. Bu belge iki ajanın şimdiden çalıştığını veya sonuçlarının eşit olduğunu iddia etmez.

### 5.5. Doküman ve PR kabul listesi

- [x] PDD-08 tüm kararları proje sahibi tarafından onaylandı; son sürüm ve durum alanı güncel.
- [x] PDD-09'da 12 E2E aday senaryosu indekslendi; gerçek sonuçlar NOT RUN, test ve PR yolları yalnız mevcutsa yazıldı.
- [x] PDD-00, uygulama prompt şablonu ve GitHub PR şablonu rapor formatı/kanıt ayrımı ile uyumlu; kapsam dışı gereksinimler değiştirilmedi.
- [x] PDD-03/PDD-06/PDD-07/PDD-11 ile test katmanı, fixture, süre, coverage ve kabul kuralları çapraz kontrol edildi; bulunan çelişkiler kullanıcı kararı veya ayrı kayıtla çözüldü.
- [x] Markdown yerel bağlantıları, benzersiz E2E kimlikleri, belge sürümleri ve `git diff --check` kontrol edildi; gerçek test/CI/coverage varmış gibi işaretlenmedi.
- [x] Dokümantasyon branch'inde değişiklikler incelemeye hazır; main'e merge proje sahibine bırakılır.

PDD-08 doküman onayı yalnız test stratejisinin kabulüdür. Flutter/Firebase proje kurulumu, test altyapısı, gerçek işlevsel test sonuçları, platform ve yayın doğrulaması ayrı aşamalardır. PDD-10 v1.0 kodlama standardı ve DoD onaylıdır; gerçek sürüm/lock uyumluluğu, mimari kontrol scripti, CI ve ilk proje kurulum promptu sonraki çalışma kapsamıdır.
