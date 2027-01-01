# PDD-CLOUD-001 — Firebase Development ortamına hazırlık

| Alan | Değer |
|---|---|
| Görev | PDD-CLOUD-001 |
| Sürüm | 1.0 |
| Durum | APPROVED — proje sahibi 1 Ocak 2027 tarihinde tasarımı onayladı; exact SHA ile kodlama talimatı ayrıca gerekir |
| Repo | alibbalci/karineappmobil |
| Branch | feature/firebase-cloud-development |
| Tasarım başlangıç SHA | 091c29cc1c9899d9eb03b05aa5cb7d2e6c8a18e2 (PR #22 merge) |
| Yürütme başlangıç SHA | Onaylı prompt commit'inin tam SHA'sı; proje sahibi iletecek |

## 1. Amaç ve çalışma sınırı

Mobil uygulamanın ve mevcut callable backend'in ayrı online geliştirme ortamına bağlanmasına imkân verecek kodu hazırla. Mevcut yerel emülatör ve CI davranışı aynı kalır. Bu aşama kod hazırlığıdır; canlı dağıtım, veri yazma, API açma, IAM değişikliği, maliyet oluşturacak işlem, gerçek Firebase çağrısı ve mağaza dağıtımı yetkisi değildir. Bunlar ayrı açık onay olmadan YAPILMAZ. Admin Web ve içerik stüdyosu repolarına dokunma.

Proje sahibi Firebase Console'da karine-dev projesini, Email/Password girişini, Standard Firestore (default), production rules başlangıcını ve Android/iOS uygulama kayıtlarını hazırladı. Bildirilen konum Frankfurt, europe-west3; Blaze planı ekran görüntüsüyle doğrulandı; proje sahibi projeye özel 25 TRY bütçe uyarısını oluşturduğunu bildirdi. Bölge, proje kimliği, gerçek hesap durumu, kayıtlı uygulamalar ve bütçeyi dağıtımdan önce ayrıca doğrula. Bütçe uyarısı harcama üst sınırı değildir. İlk Google ödeme hesabının durumu ve inceleme sonucuna bu görevde müdahale etme.

Zorunlu kaynaklar: AGENTS.md ve CLAUDE.md; PDD-00, PDD-03 §3–10, PDD-04, PDD-06 §6 ve §10, PDD-07, PDD-08, PDD-09, PDD-10 ve PDD-11; mevcut setup, auth ve modül promptları. Mevcut iş kuralları, API sözleşmeleri, hata kodları ve roller değişmez. Okuma sırasında uyuşmazlık veya aşağıdaki seçimleri uygulanamaz kılan bir SDK kısıtı görürsen DUR; sessizce farklı servis veya mimari seçme.

## 2. Ortam sözleşmesi

| Özellik | Local | Development |
|---|---|---|
| APP_ENV | local | dev |
| FIREBASE_PROJECT_ID | demo-karine-test | karine-dev |
| Functions bölgesi | us-central1 | europe-west3 |
| Flutter hedefleri | Android/iOS debug emülatör | Android/iOS debug, simülatör veya test cihazı |
| Veri | yerel sentetik fixture | yalnız açık onayla yüklenen sentetik demo veri |
| Gerçek Firebase | hayır | yalnız sonraki dağıtım onayıyla |

- Ortam ve proje ID açık olarak verilmelidir. Eksik, yanlış, başka proje, prod, release/profile, desteklenmeyen platform veya karışık konfigürasyonda Firebase çağrısından önce fail closed. APP_ENV=local için eski başarılı komut, host, port ve demo app ayarı değişmez. Development seçilince emulator bağlantısı yapılmaz. Production desteği eklenmez.
- Android applicationId ve iOS bundle ID: tr.com.karineapp.mobile. Mevcut SDK ve toolchain pinlerini değiştirme. Android/iOS için Firebase Console'dan indirilen config dosyalarını yalnız okuma amaçlı kullan; kullanıcıdan yerini iste, başka Google projesiyle eşleşen dosyayı kabul etme. Dosyalar bulunamazsa tahmin etme: BLOCKED.
- Gerçek Firebase config değerleri (API key dahil) kaynak kod, Git commit, test fixture, PR, log ve CI artifact'ına yazılmaz. Lokal ignore edilen config dosyası kullanılır; CI gerçek config veya Firebase giriş bilgisi istemez. Native SDK kurulumunu tekrarlama, bağımlılık güncelleme. Android/iOS için platforma özel FirebaseOptions, yalnız dev modunda açık parametrelerle sağlanır; eksik/yanlış proje/uygulama konfigürasyonu reddedilir. SDK başlatıldıktan sonra app.options.projectId eşleşmesini de doğrula.
- Önerilen kesin dev giriş arayüzü: gitignore içindeki config/karine-dev.local.json, Flutter --dart-define-from-file. Bu dosya düz üst seviye JSON nesnesidir: APP_ENV=dev, FIREBASE_PROJECT_ID=karine-dev, FIREBASE_MESSAGING_SENDER_ID, FIREBASE_ANDROID_APP_ID, FIREBASE_ANDROID_API_KEY, FIREBASE_IOS_APP_ID, FIREBASE_IOS_API_KEY, FIREBASE_IOS_BUNDLE_ID=tr.com.karineapp.mobile. Platform appId doğru platform ve sender ID ile tutarlı olmalı; key boş olamaz; config değerlerini loglama. Firebase Storage, FCM, OAuth, Dynamic Links, App Check provider kurulumu ve yeni plugin bu görevde yok. Firestore persistenceEnabled=false ve Auth dili tr korunur. Kullanıcı doğrulama ve reset e-postası cloud kabul görevinde gerçek test hesabıyla doğrulanır. YAML/JSON örnekleri yalnız sahte placeholder içerir.
- lib/app/bootstrap/firebase_bootstrap.dart: requireLocalEnvironment imzasını ve local sonuçlarını koru. Yeni dev doğrulaması saf fonksiyon olarak test edilebilir olmalı. lib/main.dart mevcut debug kapısını korur. lib/core/firebase/firebase_environment.dart ortam/region için tek ortak kaynak olarak eklenir; data source'lar FirebaseApp.options.projectId üzerinden yalnız bu iki proje için ortak region çözümünü kullanır. Bilinmeyen ID'de hata. lib/features/*/data/datasources/*_remote_data_source.dart dosyalarındaki bölge kullanımı ile emulator bootstrap aynı kurala bağlanır. Başka ekran, DTO, domain, hata veya rota değişikliği yok.

## 3. Backend ortamı ve güvenlik

- functions/src/core/auth/local-environment.ts içindeki assertLocalEnvironment ve yerel seed/worker/admin provisioning kontrolleri aynen kalır.
- functions/src/core/auth/runtime-environment.ts yeni saf ortam doğrulayıcısı: local yalnız mevcut üçlü eşleşmede (GCLOUD_PROJECT=demo-karine-test, birebir Auth/Firestore emulator host); dev yalnız platform tarafından verilen FIREBASE_CONFIG JSON içindeki projectId=karine-dev ve açık KARINE_ENV=dev ile; GCLOUD_PROJECT/GCP_PROJECT varsa aynı ID olmalı, Auth/Firestore/Storage/Database emulator env'lerinden herhangi biri doluysa dev reddedilir. JSON hatası, boş, prod, başka proje ve karışık değerler reddedilir. Runtime'da request payload, platform beyanı, header veya istemci tarafından gönderilen proje ID asla güvenilir ortam kanıtı değildir. Dev için Functions runtime varsayılan kimliği/ADC; service-account JSON anahtarı üretme veya kullanma. initializeApp yalnız doğrulanmış proje bağlamında; mevcut default app varsa onun projectId'si de güvenilir hedefle eşleşmeli. Callable guard hiçbir Firestore/Auth iş verisi erişiminden önce tamamlanmalı.
- functions/src/index.ts yalnız callable composition için runtime doğrulayıcıya geçer. assertLocalEnvironment ile korunan CLI ve scriptleri hiçbir zaman cloud'a açma. Firebase callable giriş noktaları ve endpoint adları korunur. Ortak options dosyası functions/src/core/contract/callable-options.ts: mevcut firebase-functions/params defineString tabanlı bölge parametresi KARINE_FUNCTIONS_REGION (local varsayılanı us-central1; dev için europe-west3); bütün onCall tanımlarına tek ortak options uygula. İki ortamda minInstances=0, maxInstances=1 (her callable için, bütün proje için değil), enforceAppCheck=false sadece local ve geliştirme hazırlığı kapsamındadır. Diğer mevcut varsayılanları değiştirme. Parametrelerin emulator/discovery aşamasında doğru çözümlendiğini pinned SDK ve testle kanıtla; bölge çözümünü tahmin etme. Dev runtime guard KARINE_FUNCTIONS_REGION=europe-west3 ister. Gitignore edilen functions/.env.karine-dev dosyasında yalnız KARINE_ENV=dev ve KARINE_FUNCTIONS_REGION=europe-west3 tanımlanır. Local ortam yapılandırmasında dev parametreleri etkin olmaz. Dev olmayan deployment kapsam dışıdır.
- .firebaserc default demo-karine-test olarak kalır; dev alias karine-dev eklenir. Bir sonraki onaylı dağıtımda her komutta --project karine-dev açıkça yazılır; bare firebase deploy, firebase use ile default'u değiştirme, production target ve otomatik CI deploy yasaktır. Firebase SDK'ları, Rules, indexes, storage ve auth sınırları aynı kalır. Admin APP_ADMIN guard'ı, verified email, rol, ownership, AppConfig, suspension, idempotency, lig ve soru kuralları gevşetilemez.
- Mevcut firestore.rules yalnız app_config/mobile tekil get sağlar; diğer direct read/write yasaktır. Storage kullanılmıyor. Gerçek test kullanıcıları gelmeden önce ayrı App Check ve kota/harcama incelemesi yapılır. Bu hazırlık App Check uygulanıp doğrulandı iddiası değildir; sonraki cloud smoke yalnız paylaşılmayan kontrollü test ortamında, proje sahibinin açık risk onayıyla yapılabilir.

## 4. Değişiklik kapsamı ve sonraki görev

İzinli dosyalar: .firebaserc, .gitignore (sadece ignore edilen dev config yolu), lib/main.dart, lib/app/bootstrap/firebase_bootstrap.dart, lib/core/firebase/firebase_environment.dart, mevcut yedi feature remote data source dosyası, functions/src/index.ts, functions/src/core/auth/runtime-environment.ts, functions/src/core/contract/callable-options.ts, mevcut dokuz feature callable tanım dosyası, test/app/firebase_bootstrap_test.dart ve yeni environment testleri, functions/test/unit/runtime_environment.test.ts, functions/test/unit/callable_options.test.ts, scripts/check_docs.py ve scripts/test_check_docs.py (yalnız yeni tam yolları izinli yapmak ve test etmek; guard veya secret taraması gevşetilmez), README.md, PDD-03, PDD-06, PDD-09, PDD-11 ve bu prompt. Mevcut testlerde yalnız açık ortam konfigürasyonu nedeniyle gerekliyse değişiklik için önce proje sahibine gerekçe sun. Native config kurulumunda pinned SDK zorunlu olarak ek dosya gerektirirse onay iste.

PDD-CLOUD-002 için açık kalanlar: cloud scheduler (mevcut league worker ve admin worker'ın güvenli dev adaptasyonu, kalıcı cursor/lease gereksinimleri ve mevcut zamanlama sözleşmeleri); yalnız dev'e özel idempotent config/rozet/sentetik katalog başlangıç yüklemesi ve kontrollü admin provision; App Check, gerçek deploy & mobil/iki hesap online smoke, gerekiyorsa web admin online bağlantısı. Local seed/worker scriptini gerçek projeye yönlendirme. Bu görev sonrasında lig süreleri ve admin duyuru dağıtımı bulutta hazır kabul edilmeyecek. Prod, public dağıtım, yeni iş kuralı ve mağaza işleri ayrı taleptir.

## 5. Kabul kriteri

| ID | Beklenen gerçek kanıt |
|---|---|
| CLOUD-TC-001 | Önceki local emulator platform/host/region ve komut testleri PASS; default ile cloud çağrısı yok. |
| CLOUD-TC-002 | Android/iOS dev yalnız doğru proje, doğru platform appId/bundleId ve tam config ile hazırlanıyor; yanlış/pending/prod/release/boş config SDK'dan önce reddediliyor. Saf birim testinde gerçek key kullanılmıyor. |
| CLOUD-TC-003 | Her remote source ve bootstrap iki ortam için aynı region çözümünü kullanıyor; bilinmeyen FirebaseApp ID reddediliyor. |
| CLOUD-TC-004 | Local backend guard ve scriptler eski koşullarıyla PASS; cloud/yanlış config local seed ve admin provisioning için FAIL (beklenen ret). |
| CLOUD-TC-005 | Dev runtime guard kabul/ret koşullarının tümü unit test; çağrı verisi ortamı değiştiremiyor; yanlış proje veriye erişmeden reddediliyor. |
| CLOUD-TC-006 | Bütün callable endpoint adları ve sözleşme regresyonları korunuyor; local emu region us-central1, dev parametre europe-west3 ve maxInstances=1, minInstances=0. |
| CLOUD-TC-007 | Firestore rules ve callable integration testleri aynı gerçek emülatörlerle PASS, rol/owner retleri değişmedi. |
| CLOUD-TC-008 | Yeni config ve private key/token repo/CI/PR dışında; .firebaserc default demo ve açık dev alias; otomatik canlı çağrı/deploy yok. |
| CLOUD-TC-009 | CI mevcut pdd-gate PASS; hedefli yerel testler ve CI gerekli regresyonları koşturuyor. Gereksiz tekrar yapılmıyor. |
| CLOUD-TC-010 | Gerçek Firebase çağrısı, seed, scheduler, App Check, cloud deploy ve gerçek cihaz smoke NOT RUN; kapsam dışı açıkça belgeleniyor. |

Önce scripts/check_flutter.sh, scripts/check_backend.sh ve docs gate; emulator kural/integration regresyonu scripts/check_emulator.sh ile gerçek yerel emulator. Yerel cihaz E2E'de sadece auth başlangıç ve practice temel akışı bir platformda bir kez; aynı akışı tekrar tekrar koşturma. CI mevcut zorunlu full gate'i atlamaz; tüm Android E2E'yi CI koştursun. iOS cloud smoke sonraki görev. Yerelde eksik SDK varsa indirme/kurulumdan önce var olan pinli araçları kontrol et; CI sonuçları ayrıdır. Başarısız test beklentisini gevşetme.

## 6. Teslim ve Git

Prompt APPROVED değilse veya exact yürütme SHA/yetki yoksa kodlama yapılmaz. Onay sonrasında yalnız feature/firebase-cloud-development üzerinde çalış. Başlangıç SHA ve clean worktree doğrulaması zorunlu. README'ye local komutların değişmediğini, dev config dosyasının nasıl hazırlanacağını (sır göstermeden), gerçek dağıtımın engelli olduğunu ve bir sonraki görev sınırını ekle. PDD-09'a CLOUD-TC kimlikleri, dosyalar, test SHA, gerçek kanıt ve NOT RUN maddelerini bağla. Çelişen PDD dokümanlarındaki local-only ibarelerini iki ortamın sınırlarını yansıtacak biçimde güncelle; geçmiş test kanıtlarını değiştirme. Durum ve varsa onaylı sapmaları raporla.

Ajan hiçbir koşulda kendiliğinden deploy veya merge yapmaz. Push/PR yalnız proje sahibinin açık yürütme talimatında yetkilendirilmişse; tek PR ve CI, merge kararı proje sahibinde. PR açıklaması test sonuçları, bilinen riskler, gerçek Firebase işlemlerinin yapılmadığı ve sonraki deployment önkoşullarını içermeli.
