# 07 — Fonksiyonel Olmayan Gereksinimler

| Alan | Değer |
|---|---|
| Doküman kimliği | PDD-07 |
| Sürüm | 1.0 |
| Durum | APPROVED — 27 Aralık 2026; Bölüm 2–6 kalite hedefleri ve kabul ölçütleri onaylandı. Gerçek ölçüm, platform uyumu ve altyapı/yayın kapıları açık. |
| Başlangıç commit'i | 032d778 (PR #7 sonrası main) |
| Referanslar | PDD-00, PDD-02, PDD-03 v0.11, PDD-04 v0.22, PDD-05 v1.2, PDD-06 v0.12, PDD-11 v0.15 |

## 1. Amaç ve kapsam

Karine Mobile işlevlerinin hangi kalite koşullarında kabul edileceğini ölçülebilir gereksinimlerle belirlemek. PDD-02 ve modül belgeleri ne yapılacağını; PDD-07 performans, güvenilirlik, kaynak tüketimi, erişilebilirlik, bakım, ölçeklenebilirlik ve diğer kalite sınırlarını tanımlar. Onaylı PDD-08 v1.0 test stratejisi ve sonraki uygulama promptları bu gereksinimlere ve test kimliklerine bağlanır.

İlk sürüm ödev/prototip kapsamındadır; gerçek üretim SLA'sı, ücretli servis kapasitesi veya canlı yayına hazır olma garantisi verilmez. Backend için Firebase tercihi, PDD-06 güvenlik politikaları, Flutter mimarisi ve onaylanan 26 ekran korunur. Ayrı Admin Web sade kalır; İçerik Stüdyosu bu repo kapsamında yeniden geliştirilmez. Prototip görünümünü değiştirmek, kullanıcı erişim kontrollerini kaldırmak, veri uydurmak, daha hızlı görünmek için erken başarı bildirmek veya ücretli altyapı etkinleştirmek kalite hedeflerine ulaşma yöntemi değildir.

## 2. Performans ve kullanıcı etkileşimleri — ONAYLANDI

### 2.1. Ölçülebilir kabul hedefleri

Proje sahibinin 27 Aralık 2026 tarihli devam yönlendirmesi performans hedeflerine onay olarak kaydedildi. Değerler ilk sürüm için hedeflerdir; ölçülmemiş performansın kanıtı değildir.

| Gereksinim ID | İşlem | Ölçülebilir hedef |
|---|---|---|
| NFR-001 | Uygulama açılışı | Cold-start'tan ilk işlevsel ve güvenli açılış/giriş/loading durumuna kadar p95 ≤ 2 sn. Native splash veya boş frame yeterli sayılmaz. |
| NFR-002 | Mevcut doğrulanmış çevrimiçi oturum | Cold-start'tan session/config kontrolü ve ilk home DTO sonrası kullanılabilir ana sayfaya kadar p95 ≤ 5 sn. Yetki kontrolü atlanmaz. |
| NFR-003 | Normal online ekran verisi | Ana sayfa, katalog, lig, profil ve bildirimlerin ilk izinli DTO'su için çağrı başlangıcından UI'da gerçek veriye kadar p95 ≤ 2 sn (ısınmış backend). Avatarlar, ağ yokluğu ve AI üretimi ayrı ölçülür. |
| NFR-004 | Soru çözümünde kilit ve ilerleme | Bireysel cevap kabulü, sonraki soru geçişi ve sonuç DTO'su için her normal online işlem p95 ≤ 2 sn (ısınmış backend). Yalnız güvenilir backend sonuçları kabul sayılır. |
| NFR-005 | Düello cevap kabulü | Geçerli süre içindeki seçimden güvenilir kabul/ret durumunun UI'da yansımasına kadar p95 ≤ 1,5 sn (ısınmış backend, normal bağlantı). Sunucu deadline ve idempotency PDD-11'deki gibidir; yavaş istek yeni süre veya ikinci cevap hakkı vermez. |
| NFR-006 | Yerel UI etkileşimi | Şık seçimi, CTA tetiklemesi ve mevcut state'li navigasyonda ilk görsel geri bildirim p95 ≤ 100 ms. Ağ cevabı beklerken kontrolün durumu açık; erken başarı gösterilmez. |
| NFR-007 | Ekran akıcılığı | Profil/release test derlemesinde 60 Hz referans ekran için scroll ve geçişlerde UI/raster frame sürelerinin ayrı ayrı p95 ≤ 16,7 ms hedefi. Daha yüksek Hz cihaz için performans ayrıca raporlanır; 120 FPS garantisi yok. |

### 2.2. Ölçüm yöntemi ve sınırlar

- Mobil uçtan uca ölçüm: işlem tetikleyen monotonic saat ile ilk anlamlı ve sözleşmeye uygun UI state render'ı arasındaki süre. İlk ekran yükleme, salt okuma, mutation ve cevap gönderimi ayrı raporlanır. Hatalı, yarım kalan veya sahte başarılı istek hızlı başarı örneği olarak sayılmaz; hata oranı ve timeout sayısı ayrıca kaydedilir.
- Başlangıç ölçümü profil/release build, en az 20 bağımsız cold-start denemesi; normal API/etkileşim ölçümü her senaryoda en az 40 deneme. p95, küçükten büyüğe sıralanmış n örnekten ceil(0,95 × n). sıradaki değerdir. Ortanca p50 ve maksimum da raporlanır. Android ilk referans; iOS ayrı doğrulanır. Cihaz modeli, OS, derleme modu, ağ gecikme/bant genişliği, Firebase bölgesi ve fixture sürümü sonuçla birlikte kaydedilir.
- NFR-003–005 için gerçek online dev ortamında ısınmış backend hedefleri ölçülür; cold-start çağrıları ayrı raporlanır ve normal kullanıcı deneyiminden sessizce atılmaz. NFR-002 uçtan uca açılışta cold backend etkisi de ayrıca rapora girer. Daha düşük gecikme için ücretli minInstances, başka bölge/servis ya da güvenlik bypass'ı otomatik seçilmez. Emulator, mock veya fake dış servis performansı gerçek production gecikmesine kanıt değildir.
- NFR-007: en az 30 sn gerçekçi scroll/geçiş akışı; frame profili ve cihaz yenileme hızı kaydedilir. Soru ekranı, ana sayfa ve uzun geçmiş/bildirim listesi örnekleri kullanılır; boş ekran ölçümü kabul edilmez.
- Ağ yavaşsa loading/pending, güvenli hata ve PDD-06/11 idempotent tekrar davranışı uygulanır. Uygulama mevcut 30 sn düello soru zamanını değiştirmez; server deadline'dan sonra yeni seçim kabul edilmez. AI üretim süresi ayrı gereksinimdir; PDD-11'deki 45 sn lease, 60 sn expiry teknik önerileri henüz kesin timeout değildir.
- Uygulama promptlarında her NFR için açık fixture, ölçüm aracı, sonuç kaydı ve sınır testi bulunur. Kesin online test bölgesi/cihazı, test yükü, timeout ve maliyet/proje kurulumu sonraki bölümlerde tanımlanacak; canlı/ücretli servis açılmaz.

### 2.3. Aday kabul testleri

| Kimlik | Bağlı gereksinim | Senaryo ve beklenen |
|---|---|---|
| NFR-PERF-TC-001 | NFR-001 | 20 cold-start, ilk anlamlı güvenli durum ≤ 2 sn p95; yetkisiz içerik yok. |
| NFR-PERF-TC-002 | NFR-002 | Geçerli UID, online cold-start; gerçek ana sayfa p95 ≤ 5 sn. Offline veya geçersiz UID ile READY gösterilmez. |
| NFR-PERF-TC-003 | NFR-003 | Her izinli normal ekran ilk DTO'su, 40 deneme, ısınmış online backend; gerçek render p95 ≤ 2 sn, hata ayrı kaydedilir. |
| NFR-PERF-TC-004 | NFR-004 | Kilit, ilerleme ve sonuç çağrıları ayrı ölçülür; p95 ≤ 2 sn, aynı işlem tekrarında çift sayaç yok. |
| NFR-PERF-TC-005 | NFR-005 | Düello geçerli cevap, yavaş/geç cevap ve aynı operationId tekrar; normal koşul p95 ≤ 1,5 sn, deadline ihlali kabul edilmez. |
| NFR-PERF-TC-006 | NFR-006 | 40 yerel etkileşim; ilk feedback p95 ≤ 100 ms, bekleyen sunucu işlemi gerçek başarı değildir. |
| NFR-PERF-TC-007 | NFR-007 | 60 Hz referans cihazda 30 sn scroll/geçiş; UI/raster p95 ≤ 16,7 ms. Ölçüm dosyası kaydedilir. |
| NFR-PERF-TC-008 | NFR-002–005 | Cold ve warm seri ayrı; timeout ve ağ hataları saklanmaz, ölçülmemiş cihaz/ortam PASS sayılmaz. |

Bu testler taslaktır; henüz uygulama ya da ölçüm yoktur.

## 3. Kapasite, kaynak ve maliyet kontrolü — ONAYLANDI

Proje sahibinin 27 Aralık 2026 tarihli onayıyla prototip için ölçülebilir ve düşük maliyetli doğrulama kapsamı belirlendi. Bu değerler gerçek kullanıcı sayısı tahmini, üretim kapasite garantisi veya Firebase ücret planı onayı değildir. Aşağıdaki gereksinimler mevcut PDD-04/06/11 veri ve güvenlik sınırlarını değiştirmez; yalnız gelen davet sayfalamasındaki açık API kararını kesinleştirmeyi önerir.

### 3.1. Ölçeklenebilirlik ve test kapsamı

| Gereksinim ID | Konu | İlk sürüm kabul hedefi |
|---|---|---|
| NFR-008 | Soru havuzu | Sentetik fixture: en az 5.000 geçerli aktif PUBLISHED soru ve sürüm/çözüm ilişkisi; en az 5 farklı ders, her derste en az 5 konu. Seçim sadece izinli ders/konu ve onaylı tekrar/eksik havuz kurallarından. Soru havuzu cihazda bütünüyle saklanmaz. |
| NFR-009 | Eşzamanlı kullanım | 50 farklı doğrulanmış test kullanıcısı; 10 dakika kontrollü yük, kullanıcı başına 10 sn arayla en fazla bir yeni eylem (aynı iş sürerken yeni istek başlatılmaz). Başarılı normal iş akışlarında taşıma/sunucu kaynaklı hata oranı ≤ %1; yetki ihlali, çift işlem/puan/kayıt = 0. NFR-003–005 ölçüm hedefleri aynı raporda karşılaştırılır. |
| NFR-010 | Sorgu ve liste sınırı | İzinli geçmiş, bildirim, admin ve gelen davet listesi en fazla 20 öğe/sayfa, güvenli opak cursor; tüm kullanıcı/soru bankasını mobil istemciye indirmek yok. Mevcut sabit boyutlu DTO'lar korunur. |
| NFR-011 | Veri transferi | Ölçüm hedefi: standart ekran JSON cevabı ≤ 128 KiB, en fazla 10 soruluk offline bundle ≤ 512 KiB, tek getProfileAvatar AVAILABLE JSON cevabı ≤ 384 KiB. Geçerli soruyu kesmek, eksiltmek veya farklı konu eklemek çözüm değildir; hedef aşılırsa alanlar/performans gözden geçirilir. |
| NFR-012 | Arka planda gereksiz isteklerin önlenmesi | Kuyruk/bekleme ekranı görünürken en sık 15 sn'de bir sorgu; AI PENDING ekranı görünürken en sık 2 sn'de bir durum sorgusu. Ekran arka plana geçerse/sayfa kapanırsa poll durur; sayaç için saniyelik ağ çağrısı yok. Her kaynak için aynı anda en fazla bir in-flight durum sorgusu. |
| NFR-013 | Ücretli işlem kontrolü | Mevcut AI 5 yeni başarılı üretim/kullanıcı/gün ve cache/idempotency sözleşmesi korunur; tüm test/CI çalışmaları gerçek OpenAI/FCM yan etkisi olmadan. Online projeye deploy, faturalandırma, gerçek sağlayıcı çağrısı ve yük testi ayrı maliyet/onay gerektirir. |
| NFR-014 | Kaynak kullanımı ve izleme | Kontrollü testte kullanım raporu (Firestore read/write/delete, Functions invocation ve hata, Storage/transfer, AI cache ve sağlayıcı çağrı sayısı) üretilebilmeli. Veriye erişim ve secret güvenliği PDD-06'yı ihlal etmez. |

NFR-009 yük testi planı: 50 benzersiz sentetik USER, 20 bireysel test kullanıcısı, 20 normal özet/katalog/geçmiş ekranı kullanıcısı, 10 düello katılımcısı (5 izinli eşleşme). Kullanıcı başına sırayla geçerli eylemler; mevcut session biterse sözleşmeye uygun yeni session ya da izinli ekran sorgusu. Tamamlanmayı bekleyen işlemler çakışacak şekilde zorlanmaz. Sabit fixture ve workload sürümü PDD-08 test promptunda yazılır; yük testi bilinçli kötü niyet/ret senaryolarından ayrıdır. Hata oranı beklenmeyen sunucu/taşıma hatalarının başlatılan geçerli istek sayısına oranıdır; retlerin gerekçesi ayrıca raporlanır. Test öncesi lokal emülatör, daha sonra yalnız onaylı ayrı online dev ortamı; gerçek üretime yük bindirilmez. 50 eşzamanlı kullanıcı üstü kapasite gereksinimi ayrı ölçek kararıdır; bu değer kayıtlı kullanıcı limiti değildir. 5.000 soru da gerçek soru havuzuna zorunlu alt veya üst sınır koymaz.

### 3.2. Sayfalama ve sorgu kaynakları

- Mevcut PDD-11 geçmiş/lig/bildirim ve admin liste sözleşmelerindeki 20 öğe/sayfa, sahip ve sıralamaya bağlı cursor korunur. Onaylanan lobi sayfalama sözleşmesi: `getDuelLobby` payload={incomingCursor:string/null}; ilk sayfa null, data mevcut alanlarına `incomingNextCursor:string/null` eklenir. Yalnız incomingInvites sayfalanır (20/sayfa, createdAt DESC, ID DESC; güncel süre ve sahiplik kontrolü ve doğru sonraki cursor); outgoing/active listeleri mevcut 3/1 kapasite kurallarına göre tam döner. Yeni endpoint veya koleksiyon gerekmez. UI ilk açılışta ilk sayfayı, daha fazla gelen davet için yükleme aksiyonunu gösterir, tekrar/duplikasyon önlenir; sadece ilk 20 davet varmış gibi davranılmaz. Kabul/ret/yenileme sırasında güncel ilk sayfa ve kapasite/aksiyon bayrakları doğrulanır. Cursor yabancı kullanıcı/filtre/sıralama ile kullanılamaz; geçersiz cursor güvenli hata. PDD-04 QRY-07, PDD-11 7.1/7.6/8.3 ve PDD-05 lobi UI sözleşmesi uyumlaştırıldı. İzinli getDuelState mevcut güvenli DuelLobbyItem projeksiyonunu belirli duelId için de sağlar; ilk sayfada bulunmayan davet, bildirimden güvenli açılabilir. Yeni endpoint yok.
- Query filtre, sıralama ve gerekirse Firestore composite index PDD-04'e bağlanır. Soru seçiminde onaylı tekrar önceliği, tüm uygun havuzun güvenilir değerlendirilmesi ve seçilen konu sınırı değişmez; backend profiling sonucu gerekirse ayrı indeks/algoritma kararı. İstemciye tam koleksiyon taraması yok, salt okunabilir kataloglar PDD-06 6.3 kapsamındadır. Backend bakım ve kullanıcı silme işleri küçük, tekrar çalıştırılabilir batch kullanır; kesin worker batch/lease PDD-07 güvenilirlik ve uygulama promptlarında.
- PDD-06 mevcut sınırları aynen: fotoğraf giriş ≤5 MiB, işlenmiş JPEG ≤256 KiB/512×512; Base64 JSON için NFR-011 ölçüm hedefi, 3 eşzamanlı avatar okuma/5 dk bellek cache, 15 dk izinli özet cache, yalnız izinli tek 1–10 soru paketi şifreli Drift. JSON hedefleri transfer edilen UTF-8 uygulama yanıtının boyutudur, ağ sıkıştırması varsayılmaz. Bunlar dosya/cevap doğrulama üst sınırı değil; NFR-011 hedef aşımı raporlanır, veri kaybı veya DTO'ları izinsiz kırma yok.
- 15 sn kuyruk/bekleme ve 2 sn AI poll süreleri görünür aktif ekranda geçerli; önceki çağrı beklerken paralel yeni poll yok. Döngü, terminal sonuç/ayrılma/uygulama arka planı/oturum reddi/ağ yokluğunda durur; tekrar girişte tek güncel okuma ve normal aralık. Kullanıcının manuel yenilemesi devam eden isteği çoğaltmaz; PDD-06 rate limitleri ayrıca geçerli. Aktif düello countdown için cihaz monotonik tahmin + PDD-11 güvenilir server timestamp; cevap kabulü/timer otoritesi sunucuda kalır.

### 3.3. Firebase ve OpenAI masraf kontrolü

- Şimdilik Firebase planı, bölge veya aylık para tutarı kesinleştirilmez. Gerçek Firebase online dev/prod kullanımı öncesi hizmetlerin o günkü resmî kota/plan koşulları, öngörülen kullanım, bütçe tutarı ve varsa ücretli özellikler proje sahibine sunulur; onay olmadan billing veya canlı servis açılmaz.
- Faturalandırma açılırsa her proje için proje sahibinin onayladığı aylık bütçe ve %50, %80, %100 gerçekleşen kullanım uyarıları önerilir. Google Cloud bütçe uyarısı otomatik harcama kesme garantisi değildir. Uyarı alıcısı gerçek proje sahibidir; alarm, maliyet incelemesi ve gerekirse ücretli test/AI üretiminin kontrollü durdurulması operasyonel karar. Otomatik proje silme, faturalandırma kapatma ya da tüm servisleri devre dışı bırakma yapılmaz.
- Prod için minInstances artışı, autoscaling/parallelism, job zamanlama ve kapasite artırımı ölçüm ve masraf incelemesinden sonra ayrı kararla. CI ve yerel emülatör gerçek OpenAI çağrısı yapmaz. AI geliştirme testi varsayılan fake; gerçek entegrasyon smoke testinde çağrı adedi ve maksimum token/masraf ayrı onaylanır. PDD-11 AI cache, 5/gün kota, aynı mantıksal isteğin tekilleştirilmesi ve güvenli yaşam döngüsü korunur. OpenAI model adı, sınırlar ve gerçek token fiyatı AI uygulama promptunda; yeni global kullanıcı kotası veya yeni koleksiyon bu kararla eklenmez. Gerçek sağlayıcı üretimini durdurabilmek için operasyonel kontrol tasarlanır; Admin Web'e yeni kapsam eklenmez.
- İzleme yalnız operasyonel sayaçlar ve performans bilgisi; ham kullanıcı verisi, ses/görüntü, secret, FCM tokenı, soru çözümü içeriği veya AI prompt'u loglanmaz. Bütçe kontrolü gerçek maliyetin sıfır veya bir sabit tutarla sınırlı olacağı iddiası değildir.

Resmî teknik referans: [Google Cloud bütçe ve uyarılar](https://cloud.google.com/billing/docs/how-to/budgets).

### 3.4. Aday kabul testleri

| Kimlik | Bağlı gereksinim | Senaryo ve beklenen |
|---|---|---|
| NFR-CAP-TC-001 | NFR-008 | 5.000 soruluk fixture, belirli konu dolu/yetersiz; doğru konu, tekrar ve actualCount kuralları; tam soru bankası istemciye dönmez. |
| NFR-CAP-TC-002 | NFR-009 | 50 benzersiz USER, 10 dk yük; beklenmeyen hata oranı ≤ %1, 0 yetki ihlali/çift iş; warm/soğuk gecikme raporlanır. |
| NFR-CAP-TC-003 | NFR-010 | 21+ geçmiş/bildirim/gelen davet, yabancı ve bozuk cursor; en çok 20/sayfa, kalanlar görülebilir, yetki atlanmaz. |
| NFR-CAP-TC-004 | NFR-011 | Tam izinli ekran, offline bundle, en büyük işlenmiş avatar; JSON boyutu sınır hedefleri ölçülür, veri kırpılmaz. |
| NFR-CAP-TC-005 | NFR-012 | Queue/wait ve AI pending poll, ağ kesintisi, uygulama arka planı; 15 sn/2 sn sınırı, paralel istek/arka plan poll yok. |
| NFR-CAP-TC-006 | NFR-013 | CI ve local fixture akışı; gerçek ücretli AI/FCM yan etkisi yok, aynı çağrı ikinci kez kota tüketmez. |
| NFR-CAP-TC-007 | NFR-014 | Kontrollü yük öncesi/sonrası kullanım metriği; gerçek sayaçlar raporlanır, özel içerik loglanmaz. |
| NFR-CAP-TC-008 | NFR-013–014 | Faturalandırma/ayrı dev proje onayı yok; online deploy/yük testi yapılmaz, bütçe uyarısı hard cap olarak raporlanmaz. |

Bu bölüm onaylandı; testler henüz yürütülmemiştir. 50 eşzamanlı kullanıcı/5.000 sentetik soru, kaynak ve sayfalama kararları test/uygulama promptlarına aktarılır.

## 4. Güvenilirlik, hata telafisi ve veri kaybı — ONAYLANDI

İlk sürüm, bağlantı veya işlem hatası halinde yanlış sonucu kesinleşmiş gibi göstermemeli; güvenilir sunucu durumunu koruyarak mümkün olduğunda devam etmelidir. Bu bölüm PDD-06 güvenlik kuralları ve PDD-11 idempotency sözleşmesinin yerine geçmez. Proje sahibinin 27 Aralık 2026 tarihli onayıyla aşağıdaki süreler ilk sürüm uygulama davranışı için kabul edildi; hizmet SLA'sı, canlı çalışma garantisi veya ücretli altyapı onayı değildir.

### 4.1. Timeout ve güvenli yeniden deneme

| Gereksinim ID | Konu | Ölçülebilir kabul kriteri |
|---|---|---|
| NFR-015 | Online bekleme sınırı | Normal callable read/mutation ve session/config çözümlemede her tekil istemci beklemesi en fazla 10 sn; düello cevap gönderimi/senkronizasyon çağrısında 5 sn. Gerçek cevabı bilmeden başarı/başarısızlık kesinleşmiş sayılmaz. |
| NFR-016 | Retry ve idempotency | Geçici bağlantı/timeout hatasında aynı mantıksal mutasyon yalnız aynı operationId ve değişmez payload ile uzlaştırılır/yeniden denenir; çift iş, sayaç, sonuç, AI ücreti veya bildirim oluşmaz. Auth/rol/validasyon/iş kuralı retleri kör retry edilmez. |
| NFR-017 | Offline çalışma güvenilirliği | PDD-06 8 uyarınca geçerli same-process/UID/installation bundle ile 24 saatten az mevcut bireysel test; pending şifreli korunur, ilk güvenilir kabul ve doğru sırayla sync. Cold-start offline yeni cevap yok, düello ve AI offline başlatılmaz. |
| NFR-018 | Durumlar ve güvenli zaman | Sunucu zamanı ve transaction commit sırası soru süresi, günlük aktivite, işlem sonuçları ve kota otoritesidir. UI saat değişimi veya ağ kaybı hak/süre uzatmaz; önceki güvenilir kabul korunur. |
| NFR-019 | AI üretim telafisi | Önerilen 45 sn güvenilir üretim lease'i, 60 sn istek expiry, dış sağlayıcı I/O için en fazla 30 sn (ayrıca kalan lease/expiry süresinden kısa). Başarısız/sona ermiş üretimden hak kaybı ve tekrarlı ücretli çağrı oluşmaz. |
| NFR-020 | Arka plan işlerinin dayanıklılığı | Tekil iş kimliği, sınırlı batch, güncel lease/fencing ve retry; işlem yarım kalınca güvenli son durumdan devam. İşçi/cleanup tekrarında çift yan etki veya kişisel veri yeniden oluşması yok. |
| NFR-021 | Veri geri yükleme | Prototipte sürümlü şema ve sentetik fixture'dan yerel ortam yeniden kurulabilir. Gerçek üretimden önce ayrı yedek/restore ve silinen veri canlanmasını önleme planı doğrulanır; önerilen RPO ≤24 saat ve RTO ≤4 saat (gerçek ölçüm/onay koşullu). |
| NFR-022 | Güvenli hata/operasyon görünürlüğü | Hata kodu, function, zaman ve izinli correlation ID ile teşhis; ham kişisel veri ve secret loglanmaz. Başarısız işlem, bekleyen iş ve kurtarma durumu raporlanabilir; başarısız iş kullanıcıya başarılı diye gösterilmez. |

**Bekleme süresi ile iş süresi farklıdır.**

- 10 sn veya 5 sn istemci UI bekleme sınırı: isteğin başlamasından monotonic süre. Bu sınır geçince loading sonsuza kadar kalmaz; PDD-05 güvenli hata/belirsiz işlem durumu gösterilir. Server daha önce işlemi kabul etmiş olabilir; istemci timeout'unun backend mutasyonunu iptal ettiği varsayılmaz. Sunucuya özgü function timeout, runtime sınırı ve worker trigger ayarları uygulama promptunda sabitlenir.
- Salt okumalarda (poll hariç) geçici ağ hatasında, bağlantı geri gelmiş/ekran görünür ve UID aynıysa ilk hatadan sonra 1 sn bekleyip en fazla 1 otomatik tekrar; sonrasında kullanıcının manuel tekrar aksiyonu. RATE_LIMITED varsa güvenilir retryAfterSeconds dolmadan tekrar yok. PDD-06/11 koruma kontrolleri her tekrarda uygulanır.
- Normal mutation belirsizliğinde güvenli kaynak durumunu yeniden sorgula; işlem kesinleşmişse yeniden uygulama, aksi halde yalnız aynı operationId ve payload ile kullanıcıya güvenli tekrar seçeneği. Sonuç bilinmeden ikinci mantıksal işlem için yeni UUID yok; kesin iş kuralı reddinden sonra yeni kullanıcı kararı yeni işlem sayılabilir.
- Bireysel offline pending işçisi PDD-06 8.4 sırası ve 1, 2, 4, 8, 16, 30 sn üst sınırlı retry sözleşmesini kullanır; bağlantı kaybında bekler, permission/invalid-state hatasında blind retry yok. Pending veriler sırf ağ hatası veya uygulama yeniden başlayınca silinmez; onaylı logout ve zorunlu güvenli kapatma istisnaları korunur.
- Düelloda 5 sn bekleme sona ererse doğru/yanlış/boş uydurulmaz. Güncel syncDuelState/getDuelState ile kaynak durumu alınır; aynı soru hâlâ gerçek sunucu süresinde ve ilk seçim kesinleşmemişse yalnız aynı operationId/aynı seçim yeniden gönderilebilir. UI yeni seçenek açmaz, güvenilir deadline geçmişse yeni cevap kabul edilmez. Rakibin sonucu, süre ve kendi cevap lock otoritesi PDD-11 Bölüm 8.
- Avatar yükleme istisnası: izinli Storage stage upload için 60 sn istemci bekleme sınırı, commit işlem yanıtı için 30 sn. Bekleme bittiğinde geçerli rezervasyon/pointer ve önceki upload operation durumu doğrulanır; aynı mantıksal işlemi yeniden başlatırken ikinci avatar/pointer oluşturulmaz. 15 dakikalık sunucu rezervasyonu ve 5 MiB / 256 KiB sınırları aynen geçerli. AI kabul çağrısı 10 sn normal kural; asenkron bekleme güvenilir expiry ile sınırlı.
- AI `requestAiExplanation` kabulü sonrası PENDING yalnız görünür ekranda 2 sn poll. Provider I/O 30 sn azami ve geçerli lease/expiry'den önce güvenli sonucu yazmak için yeterli zaman kalmış olmalı; süre yetersizse başlatma. 45 sn lease veya 60 sn request expiry bittiğinde geç sonuç kullanılmaz; mevcut lease/rezervasyon sözleşmesiyle güvenli FAILED/EXPIRED ve kota iadesi bir defa. Provider tarafında önceden işlenen bir çağrının dış faturalandırmasını geri alma garantisi yok; Karine kullanıcı kotası ve dış sağlayıcının faturası ayrı. Yeni sağlayıcı isteği yalnız kullanıcı açıkça yeniden istediğinde ve güncel koşullar uygunsa. PDD-11 Bölüm 10 idempotency/cache kuralları korunur.

### 4.2. Dayanıklı arka plan işleri

- Hesap silme (PDD-06 Bölüm 5), askı telafisi (Bölüm 4), soru geri çekme, AI rezervasyon cleanup, bildirim ve lig kapanışı: işin kanonik kimliği ve mevcut durum/fazı doğrulanır; güncel owner/reference ve izinler işlem transaction'ında tekrar değerlendirilir. Her tekrar aynı mantıksal işi işlemeli; yeni işlem oluşturup çift kullanıcı kazanımı üretmemeli. Güvenlik nedeniyle kapalı hesap sırf worker hatasında tekrar açılmaz. Auth/Storage/FCM ile Firestore arasında ortak atomik transaction varsayılmaz.
- Hesap silme job'ı için öneri: her sahiplenmede yeni rastgele leaseId, server lease süresi 120 sn; işçi en fazla 90 sn çalışıp yeni phase/batch için dayanıklı ilerleme kaydeder. Her atomik batch en fazla 100 doküman yazma/silme işlemi (daha büyük iş sayfalanır; güvenli transaction'ın bütünlüğü bozulmaz). İşçi başlamadan, dış servis çağrısından önce ve sonuç yazarken güncel leaseId, phase, UID/işaretçi ve son süreyi kontrol eder; yeni lease alan işçi eski işi devralabilir ama eski worker'ın yazısı reddedilir. Dış işlem geri alınamazsa sahiplik tekrar doğrulanır, güvenilir telafi/final kontrol yapılır. Kişisel silme DELETING aşamasında kalır; final doğrulaması yapılmadan Auth/username/iş kilidi uygunsuz sırada bırakılmaz.
- Başarılı dayanıklı ilerlemede mevcut attemptCount=0 ve lastErrorCode=null; geçici hata durumunda attemptCount artar, güvenli lastErrorCode ve updatedAt kaydedilir. Önerilen bekleme 1, 2, 4, 8, 15, ardından en fazla 30 dakika; aynı hata 5 kez gerçekleşirse güvenli operasyon uyarısı üret, job ve kapalı erişim korunur, tekrar planı devam eder. Lease edinimi transaction'ında lastErrorCode ve attemptCount/updatedAt üzerinden bekleme şartı uygulanır; yeni iş alanı veya koleksiyon gerekmez. Tam worker trigger, zamanlayıcı, hacim ve indeks işlemleri uygulama promptunda; kaynak maliyeti onaylanmadan gerçek zamanlayıcı kurulmaz. Anlık scheduler gecikmesi yeni yetki/süre oluşturamaz.
- Diğer işlerde PDD-11 endpoint'e özgü güvenli batch/lease sözleşmesi (ör. markAllNotificationsRead için en fazla 200 belge ve sabit cutoffAt) korunur. Genel bir 100 yazım sınırı var olan özel sözleşmeleri değiştirmez. Hesap durum geçişinde accountStatusOperationId fencing ve PDD-06 restore ön koşulu aynen korunur. Dayanıklı iş kimliği/worker trigger henüz kesinleşmemişse ajan kendi başına yeni tablo/queue oluşturmaz; ilgili prompt önce sözleşmeyi sabitler.
- Zamanlanmış iki dev çalışanı (PDD-CLOUD-002) her dakika bir tur dener. Tur 120 saniyelik kirayı alır, 75. saniyeden sonra yeni iş başlatmaz, platform onu 90. saniyede keser. Her fazın kendi bitiş anı vardır (lig: 25, 45, 55, 65, 75; yönetim: 45, 75 saniye); kullanılmayan süre sonrakine kalır, uzun süren faz diğerlerini aç bırakmaz. Konum her fazdan sonra, yalnız bitmiş iş kadar ilerler. Bir kaydın veya fazın hatası sonrakileri durdurmaz ama tur başarısız sayılır; art arda beşinci başarısız turdan itibaren uyarı yazılır, iş sürer ve hiçbir veri silinmez. 1–30 dakikalık bekleme planı hesap silme işine özgüdür, bu turlara uygulanmaz.
- Prototipin toparlanma hedefi: emülatör kapanır/worker yarıda kesilir, yeniden başlatınca bekleyen işler/fixture kontrollü şekilde tekrar yürütülür. Gerçek dev ortamında süresi geçmiş AI ve diğer iş kayıtlarının keşif/cleanup süresi ölçülür; 1 dakikalık kontrol aralığı önerilir, ücret/plan ve tetikleme mekanizması onaya tabidir. Bu süre anlık fiziksel temizleme veya mutlak uptime garantisi değildir.

### 4.3. Yedekleme ve operasyonel gözlem

- Local/CI'da sentetik fixture, sürümlü Firestore indeks/rule/config ve güvenli schema/migration ile yeniden kurulum; gerçek üretim verisi yedeği local veya Git repo'ya alınmaz. Firebase backup/PITR/Storage soft-delete seçenekleri henüz seçilmiş/etkin değildir.
- Gerçek kullanıcıyla yayından önce önerilen başlangıç hedefi: en fazla 24 saatlik kabul edilmiş veri kaybı penceresi (RPO), en fazla 4 saatte güvenli servis geri dönüşü (RTO). Ölçekte/plan maliyetinde uygunluğu kanıtlanmadan SLA olarak sunulmaz. Günlük yedek stratejisi ve önerilen 7 günlük saklama süresi, Firebase Auth/Firestore/Storage verilerinin tutarlı geri dönüşünü ve yasal/gizlilik politikasını kapsamlı inceleme sonrasında finalize et; Firestore yedeği tek başına tüm servis kurtarma kanıtı değildir. Hedefler ve yedek maliyeti onaya tabidir.
- Restore önce izole dev/kurtarma ortamında sahiplik, role, hesap silme işleri, eski kimlik bağlantıları ve tutarlılık kontrolüyle doğrulanır; silinmiş kullanıcı verisini canlandıran restore production'a açılmaz. Uygunluk ve silme/backup yaşam döngüsü release öncesi ayrı görev, burada gerçek yedekleme veya gerçek kullanıcı silme yapılmaz.
- PDD-06 10.5 yapılandırılmış güvenli loglar; işlem/hata sayıları, bekleyen işler, tekrar ve recovery gözlemi. Salt gözlem/prototip için yeni yönetim paneli veya izleme servisi yok; mevcut Firebase/Cloud araçlarının plan/erişim şartları kurulumda doğrulanır. UI ham stack trace göstermez. Log saklama süreleri ve erişim yetkisi production hazırlığında ayrıca değerlendirilir.

### 4.4. Aday kabul testleri

| Kimlik | Bağlı gereksinim | Senaryo ve beklenen |
|---|---|---|
| NFR-REL-TC-001 | NFR-015 | Normal ve düello çağrısı güvenilir cevap vermez; 10 sn/5 sn bekleme sınırı, sahte kesinlik yok; geç gelen sonuç güncel bağlam ve sunucu durumuyla uzlaşır. |
| NFR-REL-TC-002 | NFR-016 | Mutation sunucuda kabul edildi ancak yanıt kayboldu; aynı UUID tekrarında tek sonuç/sayaç, farklı payload'da ret. |
| NFR-REL-TC-003 | NFR-016–017 | Ağ kesintisi, süreç yeniden açılması; şifreli pending korunur, PDD-06 guard ile sıraya göre sync; başka UID açamaz. |
| NFR-REL-TC-004 | NFR-018 | Cihaz saati değişir ve düello isteği deadline sonrası ulaşır; süre uzamaz, yeni cevap kabul edilmez. |
| NFR-REL-TC-005 | NFR-019 | Provider süresi dolar, lease değişir, eski sonuç gelir; kullanıcı rezervasyonu en fazla bir kez iade, eski sonuç yayınlanmaz, otomatik yeni ücretli üretim yok. |
| NFR-REL-TC-006 | NFR-020 | Hesap silme batch ortasında process kapanır; yeni worker geçerli lease ile kalan işe devam, eski işçi yazamaz, final kontrol sağlanmadan iş tamamlanmaz. |
| NFR-REL-TC-007 | NFR-020 | Beş ardışık geçici worker hatası; bekleme ve uyarı, iş kaydı korunur, askı/silme nedeniyle kapatılan erişim kendiliğinden açılmaz. |
| NFR-REL-TC-008 | NFR-021 | Local sentetik yeniden kurulum; fiziksel online yedek/restore testi ancak onaylı ortamda. Geri yükleme silinmiş UID'yi yeniden erişime açmaz. |
| NFR-REL-TC-009 | NFR-022 | Hata, pending worker ve retry incelenir; güvenli sınıflandırma/korrelasyon ile rapor, private payload veya secret yok. |
| NFR-REL-TC-010 | NFR-015–016 | Avatar upload/commit zaman aşımı; önceki geçerli avatar korunur, eski işlem yeni pointer'ı ezmez. |

Bu gereksinimler onaylandı; gerçek uygulama ve test çalıştırması yoktur. Timeout, AI lease ve işçi telafi süreleri PDD-06/11 ile uyumlaştırılacak, gerçek üretim yedek planı ayrıca açık kalacaktır.

## 5. Kullanılabilirlik, erişilebilirlik ve platform uyumu — ONAYLANDI

Proje sahibi 27 Aralık 2026 tarihinde Bölüm 5–6 hedeflerini onayladı. PDD-05 görsel tasarım ve onaylı 26 ekran referansı korunur. Aşağıdaki gereksinimler daha erişilebilir bir Flutter uygulaması için kalite ölçütleridir; yeni ekran, tema veya ürün işlevi talebi değildir.

| Gereksinim ID | Konu | Ölçülebilir hedef |
|---|---|---|
| NFR-023 | Duyarlı mobil yerleşim | 320, 390 ve 430 dp genişlikte, normal ve 2.0 metin ölçeğinde ekranların temel verileri/CTA erişilebilir; yatay taşma, örtülmüş metin/klavye nedeniyle ulaşılamayan işlem yok. Gerekli alan scroll ile açılır, metin ölçeği zorla düşürülmez. |
| NFR-024 | Dokunma ve semantik | Etkileşimli kontroller için en az 48×48 dp dokunma alanı; görsel boyut küçük kalabilir. Form etiketi, seçili/devre dışı durum, ikon buton adı, hata ve kritik işlem geribildirimi ekran okuyucuya anlaşılır şekilde iletilir. |
| NFR-025 | Görsel erişilebilirlik | Bilgi taşıyan normal metin için ≥4,5:1 kontrast, büyük metin için ≥3:1 hedefi; renk tek başına doğru/yanlış/seçili/boş durumunu belirtmez. Kaynak marka görseli değişikliği gerekirse tasarım onayı alınır. |
| NFR-026 | Hareket ve sistem ayarları | Sistem azaltılmış hareket tercihi uygulanır; açılış/terfi geçişleri işlevi bloke etmez, animasyon bitişi Auth guard-ı bekletmez. Sistem SafeArea, ekran çentiği ve klavye davranışı korunur. |
| NFR-027 | Yerelleştirme | İlk sürüm Türkçe (tr-TR), Türkçe karakter ve UTF-8 içerik bozulmaz. Gün/hafta hesaplarında güvenilir sunucu Europe/Istanbul; API timestamp UTC ISO. UI sabit Türkçe hata eşlemesi, cihaz duvar saati iş kuralı kaynağı değildir. |
| NFR-028 | Android/iOS uyumu | İki platformda aynı iş kuralları ve izinli ekranlar; Android ilk geliştirme, Android ve iOS bağımsız build/özellik doğrulaması. Önerilen destek tabanı Android 10 (API 29) ve iOS 15; seçilecek FlutterFire/Flutter/plugin sürümleriyle uyumlu olup olmadığı kurulum promptunda doğrulanır. |
| NFR-029 | Güvenli platform izinleri | Fotoğraf seçici, bildirim izni reddi veya kapalı olması temel pratik ve geçerli uygulama erişimini bloklamaz. Gereksiz kamera/konum/rehber izni, bildirim zorlaması veya veri erişim bypass'ı eklenmez. |

### 5.1. Doğrulama yöntemi ve kapsam

- 320/390/430 dp ve Android/iOS değişen güvenli alan, uzun Türkçe soru/şıklar, uzun kullanıcı adı, açık klavye ve 2.0 text scaling testleri. 26 ekranın gerekli durumları widget/golden ve cihaz üzerinden doğrulanır; sayı yeni ekran sayımı değildir. Scroll, normal içerik akışı ve PDD-05 bileşenleri korunur. İlk sürüm için özel tablet görünümü veya Flutter Web mobil istemcisi kapsam dışı; daha geniş mobil ekranlar temel işlevlerini erişilebilir biçimde sunmalı.
- Özellikle sınav soru seçimi, boş bırakma, cevap kilidi, sayaç, AI sabit seçenekleri, bildirim, giriş/doğrulama ve onay dialog'ları Android TalkBack ve iOS VoiceOver ile sınanır. Sayaç saniye saniye ekran okuyucuyu kesen announcement üretmez; anlamlı durum değişimi ve süre bitişi güvenli geribildirim. İkonlar yalnız dekoratif ise tekrar okunmaz. PDD-05 renk/tema/marka kuralları, kontrast hedefleri ve ikon+metin durumları birlikte korunur.
- Destek tabanı teklifidir, henüz SDK yapılandırılması yapılmadı. Paket uyumu veya mağaza/platform şartları bu tabanı zorunlu yükseltiyorsa proje sahibi bilgilendirilir; sessizce Android/iOS kapsamı daraltılmaz. En düşük destek tabanı ve güncel cihaz/OS sürümü doğrulama matrisi PDD-08 ve kurulum promptunda kesinleştirilir. Android'de derlenmesi iOS desteğini kanıtlamaz, emülatör/simülatör gerçek cihaz güvenlik ve push testinin yerine geçmez. Canlı mağaza yayını ayrı karar.
- Normal metin/büyük metin kontrast ölçüm kriteri W3C WCAG kontrast yaklaşımını referans alır; bütün WCAG uygunluğu veya erişilebilirlik sertifikasyonu iddiası değildir. Ajan renk/marka tasarımını sessizce değiştirmez; uyumsuzluk tespit edilirse onaylı tasarım tokenlarıyla düzeltme önerir.

### 5.2. Aday kabul testleri

| Kimlik | Bağlı gereksinim | Senaryo ve beklenen |
|---|---|---|
| NFR-UX-TC-001 | NFR-023 | 320, 390, 430 dp × 1.0, 2.0 yazı; uzun soru ve klavye; CTA okunur/erişilebilir, taşma yok. |
| NFR-UX-TC-002 | NFR-024 | Önemli CTA ve ikon butonları ölçülür; ≥48×48 dp hit area, TalkBack/VoiceOver anlamlı semantik. |
| NFR-UX-TC-003 | NFR-025 | Açık ve koyu temalarda bilgi metni/durum kartı; kontrast hedefleri, renk dışında durum ipucu. |
| NFR-UX-TC-004 | NFR-026 | Reduce motion ve sistem SafeArea/klavye; geçerli Auth çözülünce beklemeden izinli rota. |
| NFR-UX-TC-005 | NFR-027 | Türkçe özel karakter ve gece yarısı zaman atfı; doğru görünüm ve güvenilir Türkiye günü. |
| NFR-UX-TC-006 | NFR-028 | Android ve iOS ayrı build ve ilk/güncel destek sürümü smoke; gerçek cihaz gerektiren kontroller ayrıca kayıtlı. |
| NFR-UX-TC-007 | NFR-029 | Bildirim veya fotoğraf izni yok; temel soru çözümü devam, güvenli avatar fallback, izinsiz işlem yok. |

Resmî tasarım referansı: [W3C, WCAG Minimum Contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum).

## 6. Bakım yapılabilirlik, güvenlik ve kabul kapıları — ONAYLANDI

| Gereksinim ID | Konu | Ölçülebilir hedef |
|---|---|---|
| NFR-030 | Mimari bağımlılık | PDD-03 feature-first/Clean Architecture, Riverpod, GoRouter ve ortak Result/DTO katman sınırları ihlal edilmez. Presentation doğrudan Firebase SDK kullanmaz; domain saf ve test edilebilir. |
| NFR-031 | Sürümlü bağımlılık ve reproducible build | Flutter/Dart, Node/TypeScript ve gerçek bağımlılık sürümleri kurulum promptunda sabitlenir; uygulama lockfile'ları ve sürümlü Firebase Rules/indeksler repo'da. Aynı commit/lockfile ile destekli ortamda tutarlı build/test; gizli değerler örnek konfigürasyonla karıştırılmaz. |
| NFR-032 | Kod kalite kapısı | İlgili code PR'da Flutter statik analiz hata/uyarı yok, TypeScript typecheck ve tanımlı lint/test işleri başarıyla tamamlanır; zorunlu CI başarısızsa merge edilmez. Üretim verisi veya gerçek API anahtarı CI'da yok. |
| NFR-033 | Testlenebilir kritik iş kuralları | Yeni saf domain ve backend iş kuralı kodunda önerilen satır coverage hedefi ≥%80 (uygun instrument edilen, üretilmemiş kod). Coverage tek başına yeterli değil: rol/Rules, sahiplik, puan/kota, timeout/idempotency, offline veri güvenliği, negatif ve yarış testleri senaryo bazında zorunlu. |
| NFR-034 | Güvenlik ve gizlilik | PDD-06 Bölüm 2–10 ve SEC-GATE-01–04 korunur. 37 koleksiyondan yalnız 5 izinli doğrudan okuma, hiçbir doğrudan Firestore istemci yazımı, güvenli Storage staging, ayrı admin rolü ve server secret. Negatif testlerde yetkisiz erişim/çift yan etki sayısı 0. |
| NFR-035 | Doküman ve test izlenebilirliği | Her uygulama PR'ı için PDD prompt ID/sürümü, başlangıç commit, ilgili FR/BR/NFR/TC, geçerli dosya kapsamı ve gerçek çalıştırılan test sonucu kayıtlı. Kabul edilmemiş varsayımlar açık engel; test edilmemiş senaryo PASS değildir. |
| NFR-036 | Dağıtım ve üretim kapısı | Lokal/emulator ve dev/prod ayrımı; yanlış ortam, başarısız zorunlu test, secret sızıntısı veya eksik kritik SEC gate ile üretim yok. Gerçek Firebase/mağaza dağıtımı ve maliyet ayrı proje sahibi onayına tabidir. |

### 6.1. Kapsam ve kabul

- Bu NFR'ler mevcut mimariyi değiştirmez. Kodlama standardı ve CI, PDD-08/10 ve uygulama promptlarında kesin araç/komut/dosya düzeyine indirilecek. Coverage sınırı başlangıç önerisidir; generated DTO/mapper ve platform boot kodu için hariç tutma listesi test stratejisinde açıkça gerekçelendirilecek, kapsamı yapay olarak küçülterek PASS uydurulmayacak. Onaylı istisna PR açıklamasında kaydedilir.
- Güvenlik testleri PDD-06 içindeki 125 aday SEC kimliği ve API/UI testleriyle referanslanır. Gerçek kullanıcı verisine geçişten önce backup/restore, App Check release, provider planı, gerçek cihaz ve gizlilik politikası kapıları ayrıca doğrulanır. Ödev tasarım envanteri çalışan koleksiyon/ekran teslim kanıtı değildir; öğretim elemanının çoklu rol şartı için ayrı web admin kapsamı teyidi açık kalır.
- Mevcut UI ve Admin Web sade kapsamı korunur; ilk sürümde ileri MFA/özel admin session veya ayrı monitoring dashboard kurulmaz. Kullanıcının daha sonra istediği premium, Google/Apple girişleri ve başka dil desteği kapsam dışındadır.
- PDD-09 güvenlik/UI/API indeksine NFR gereksinimleri ve aday test aralıkları eklenir. PDD-08 fixture/test komutu, PDD-10 coding standard, uygulama promptu PR ile bağlanır. Test çıktısı içermeyen formal doküman kontrolü gerçek uygulama test sonucu sayılmaz.

### 6.2. Aday kabul testleri

| Kimlik | Bağlı gereksinim | Senaryo ve beklenen |
|---|---|---|
| NFR-QUAL-TC-001 | NFR-030 | Katman bağımlılığı kontrolü; presentation → Firebase veya domain → Flutter/SDK ihlali bulunmaz. |
| NFR-QUAL-TC-002 | NFR-031 | Aynı repo commit/lockfile ve destekli temiz ortamda build/test; gizli anahtar gerekmez, yanlış ortam fail-closed. |
| NFR-QUAL-TC-003 | NFR-032 | Flutter analyze, TypeScript typecheck/lint, unit/widget/integration/rules testleri tanımlı komutlarla yürütülür; başarısız zorunlu kontrol merge kapısını kapatır (CI kurulunca). |
| NFR-QUAL-TC-004 | NFR-033 | Coverage raporu, kritik iş kuralı senaryoları ve negatif/yarış testleri; eşik ve test kapsamı ayrı doğrulanır. |
| NFR-QUAL-TC-005 | NFR-034 | PDD-06 security gate ve 36/5 erişim matrisi, yanlış UID/rol ve doğrudan yazma; tüm izin dışı erişimler reddedilir. |
| NFR-QUAL-TC-006 | NFR-035 | Örnek uygulama PR'ında PDD prompt, commit, FR/BR/NFR/TC, sonuç ve engel bağları eksiksiz; NOT RUN, PASS sayılmaz. |
| NFR-QUAL-TC-007 | NFR-036 | PR CI, yanlış project ID ve canlı deploy denemesi; izinsiz üretim yok, gerçek servis onayı ve gerekli SEC gate olmadan yayın engellenir. |

## 7. Tamamlama ve sonraki adım

Bölüm 2–6 onaylandı; 36 NFR gereksinimi ve 40 benzersiz aday TC indeksi PDD-09 ile uyumlaştırıldı. PDD-03/04/05/06/11 ve ilgili modüllerde gelen davet sayfalaması, timeout, recovery ve kalite hedefleri bu belgeye bağlandı. PDD-08 v1.0 test stratejisi ve PDD-10 v1.0 kodlama standardı onaylandı; kurulum ve ilgili uygulama promptları tamamlanmadan uygulama görevleri tüm teknik kararları kesinleşmiş varsayamaz. Bu dokümanda belirtilen performans, ölçek, RPO/RTO, coverage ve cihaz testi değerleri hedeflerdir; gerçek test/ölçüm yoktur. Üretim Firebase, gerçek ücretli servis, kişisel veri, deploy veya mağaza yayını yapılmamıştır.
