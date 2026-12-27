# Soru Çözümü — Modül Gereksinimleri

| Alan | Değer |
|---|---|
| Doküman kimliği | MOD-PRACTICE |
| Sürüm | 0.12 |
| Durum | DRAFT — temel akış belirlendi; teknik sözleşmeler açık |
| Referanslar | PDD-01, PDD-11, MOD-AUTH, MOD-HOME, Karine.html |

## 1. Amaç

Yetkili standart kullanıcının belirli ders ve konu içindeki onaylanmış sorulardan bireysel soru çözme oturumu oluşturması, soruları cevaplaması, açıklamaları incelemesi ve oturum sonuçlarını görmesi.

## 2. Soru seçimi — onaylanan kurallar

| Kimlik | Gereksinim / iş kuralı |
|---|---|
| FR-PRACTICE-001 | Kullanıcı ders, konu (veya seçili dersin tüm konuları) ve hedef soru sayısı seçebilmelidir. |
| FR-PRACTICE-002 | İlk sürümde prototipteki 5 ve 10 soru seçimi referans alınır. |
| BR-PRACTICE-001 | Oturum yalnız seçilmiş dersin ve seçilmiş konunun uygun yayınlanmış sorularını içerir. |
| BR-PRACTICE-002 | “Tüm konular” seçildiğinde yalnız seçilen dersin konuları havuza alınır; diğer derslerden soru eklenmez. |
| BR-PRACTICE-003 | Seçilen kapsamda hedef sayıdan daha az uygun soru varsa oturum mevcut uygun soru sayısıyla oluşturulabilir; başka konu veya ders ile tamamlanmaz. |
| BR-PRACTICE-004 | Seçilen kapsamda sıfır uygun soru varsa boş durum gösterilir ve yeni oturum oluşturulmaz. |

Hedef soru sayısı 5 veya 10, uygun soru sayısı N ise oturumun gerçek soru sayısı min(hedef, N) olarak belirlenir. N=0 durumunda oturum başlatılmaz. Başlangıçta gösterilen soru sayısı, oturum ilerlemesi ve sonuç hesabı gerçek soru sayısı üzerinden yürütülmelidir.

Bu kurallar prototipin eksik soru havuzunu diğer konularla tamamlama davranışının yerine geçer. Soruların uygunluğu ve tekrar seçiminin ayrıntıları Bölüm 3 ile sonraki kararlarda tanımlanır.

| Test kimliği | Önkoşul ve eylem | Beklenen sonuç |
|---|---|---|
| TC-PRACTICE-001 | Seçili konu 7 uygun soru içeriyor; kullanıcı 10 soruyu seçiyor | 7 soruluk oturum; diğer konulardan soru eklenmez. |
| TC-PRACTICE-002 | Seçili konu 20 uygun soru içeriyor; kullanıcı 5 soruyu seçiyor | 5 soruluk oturum, hepsi seçili konu içinde. |
| TC-PRACTICE-003 | Seçili konu 3 uygun soru içeriyor; kullanıcı 5 soruyu seçiyor | 3 soruluk oturum. |
| TC-PRACTICE-004 | Seçili konu 0 uygun soru içeriyor | Oturum başlatılmaz; boş durum gösterilir. |
| TC-PRACTICE-005 | “Tüm konular” seçilir | Sadece seçilen dersin uygun soruları kullanılır; başka dersten soru gelmez. |

## 3. Soru seçim önceliği — onaylanan ilke

| Kimlik | İş kuralı |
|---|---|
| BR-PRACTICE-005 | Seçili kapsamda daha önce cevaplanmamış uygun sorular, daha önce cevaplanmış sorulardan önce seçilir. |
| BR-PRACTICE-006 | Cevaplanmamış uygun soru sayısı hedef gerçek oturumu doldurmaya yetmezse eksik kalan sayı, aynı kapsamda daha önce cevaplanmış uygun sorulardan tamamlanabilir. |
| BR-PRACTICE-007 | Bir oturum içindeki soru kimlikleri benzersiz olmalıdır. |
| BR-PRACTICE-008 | Seçilen soru listesi rastgele sıralanır; oturum oluşturulduktan sonra saklanan sıra devam akışında korunmalıdır. |
| BR-PRACTICE-009 | Daha önce cevaplanmış soruların sık tekrarını önleyecek seçim önceliği olmalıdır. Aynı küçük soru alt kümesinin sürekli tekrar seçilmesi hedef davranış değildir. |

### 3.1. Tekrarları azaltma algoritması — onaylanan öncelikler

1. Seçili ders/konunun uygun soru havuzunu oluştur; gerçek oturum sayısını Bölüm 2'ye göre hesapla.
2. Önce daha önce hiç bireysel olarak boş olmayan cevap verilmemiş sorular gelir; boş ve yalnız düelloda verilen cevap bireysel tekrar geçmişine katılmaz.
3. Her cevap geçmişi grubunda son bireysel oturum dışındaki adaylar önce gelir. Dört grup sırası [PDD-11 Bölüm 6.3](../11-api-contracts.md) ile onaylandı: cevaplanmamış/önceki oturum dışında, cevaplanmamış/önceki oturum içinde, cevaplanmış/dışında, cevaplanmış/içinde.
4. Daha önce cevaplanmış adaylarda en uzun süre önce cevaplanmış olan önce gelir.
5. Son cevaplama zamanı eşitse daha az cevaplanmış olan önce gelir; tam eşitliklerde rastgele seçim yapılır.
6. Bir oturum içinde her soru kimliğini en fazla bir kez seç. Tam listeyi rastgele sırala ve bu listeyi/sırayı oturumla birlikte sakla.
7. Aktif oturuma devam edilirken seçim algoritması yeniden çalıştırılmaz.

Proje sahibi hiç bireysel cevaplanmamış sorulara mutlak öncelik verilmesini ve her cevap grubunda son oturumdan kaçınılmasını onaylamıştır. Küçük havuzda başka uygun soru bulunmaması tekrarın tamamen engellenemeyeceği bir sınır durumudur.

Zaman ve tekrar sayısı yalnız geçerli cevap işlemlerinden türetilmelidir. Son oturumun kesin durum filtresi, rastgele seçim eşitlik sözleşmesi, test için kontrol edilebilir rastgelelik ve tarih kaynağı teknik tasarımda tanımlanacaktır.

| Test kimliği | Önkoşul / eylem | Beklenen sonuç |
|---|---|---|
| TC-PRACTICE-006 | 20 uygun, daha önce cevaplanmamış soru var; hedef 10 | Seçilen 10 sorunun tamamı daha önce cevaplanmamış. |
| TC-PRACTICE-007 | 3 cevaplanmamış ve 12 cevaplanmış uygun soru var; hedef 10 | 3 yeni soru ve aynı kapsamdan 7 tekrar soru seçilir. |
| TC-PRACTICE-008 | Tek oturumdaki soru kimlikleri kontrol edilir | Bir kimlik birden fazla kez bulunmaz. |
| TC-PRACTICE-009 | Kaydedilmiş oturumun devamı açılır | Önceden belirlenmiş soru listesi ve sırası yeniden oluşturulmaz. |
| TC-PRACTICE-010 | Tüm adaylar cevaplanmış, diğer koşullar eşit; iki adayın son cevaplama tarihleri farklı | Daha eski son cevaplama zamanına sahip aday önce seçilir. |
| TC-PRACTICE-011 | İki tekrar adayının son cevaplama zamanı eşit; cevap sayıları farklı | Daha az cevaplanmış aday önce seçilir. |
| TC-PRACTICE-012 | Aynı cevap geçmişi grubunda son oturum dışındaki adaylar hedefe yeter | Son oturumdaki hiçbir soru yeni oturuma seçilmez. |
| TC-PRACTICE-013 | Aynı cevap geçmişi grubunda son oturum dışındaki uygun aday sayısı grup kota ihtiyacının altında | Eksik sayı kadar son oturum sorusu seçilebilir; yine aynı oturumda soru tekrarı olmaz. |

## 4. Diğer modüllerden gelen bağlayıcı kararlar

- Kullanıcının geçerli oturumu ve doğrulanmış e-postası bulunmalıdır (MOD-AUTH).
- Kullanıcı başına en fazla bir aktif bireysel oturum bulunabilir (MOD-HOME).
- Kullanıcı yarım kalan oturumuna devam edebilir; aktif oturum varken yeni oturum istenirse mevcut oturuma dönüş veya sonlandırma seçeneği sunulur.
- Ders ilerlemesinde doğru/yanlış cevaplanan farklı sorular birer kez sayılır; boş bırakılmış sorular dahil edilmez.
- Çevrimdışıyken yeni test başlatılamaz. Aktif teste yalnız gerekli soru verileri önceden kaydedilmişse devam edilebilir.

## 5. Soru ekranı görsel referansı

Proje sahibinin paylaştığı Karine soru ekranı, cevap seçilmiş fakat henüz kilitlenmemiş durumu göstermektedir. Görsel prototip referansıdır; örnek soru içeriği üretim havuzuna eklenmiş sayılmaz.

Ekranda görülen hiyerarşi, yukarıdan aşağıya:

1. Geri navigasyon ikonu, “Soru çöz” ekran başlığı ve Karine marka işareti.
2. Ders adı, mevcut soru numarası (örnek: 1/5) ve bölümlemeli oturum ilerleme göstergesi.
3. Soru metni.
4. A–E olarak etiketlenen beş seçenek; seçili kart çerçeve ve seçim işaretiyle ayırt edilir.
5. Kilitli “Yapay zekâya sor” kartı; “Cevabını kilitleyince açılır.” metni.
6. Alt sabit birincil “Cevabı kilitle” aksiyonu ve “Boş bırak” ikincil aksiyonu.

Seçim durumu doğru/yanlış sonucunun açıklanmış olduğu durum değildir. Geri ikonu, boş bırakma sonrası açıklama ve kilitli cevap ekranının davranışları Bölüm 6’da tanımlanmıştır. Boş cevap sonrası AI erişimi ve kesin seçenek sayısı ayrıca netleştirilir.

## 6. Cevaplama, açıklama ve geri navigasyon

Proje sahibinin soru ekranı referansı ve devam etme yönlendirmesi, aşağıdaki akışın kabulü olarak yorumlanmıştır. Kesin teknik sözleşmeler bu kararların uygulama promptuna aktarılmasından önce doğrulanacaktır.

| Kimlik | Gereksinim / iş kuralı |
|---|---|
| FR-PRACTICE-003 | Kullanıcı ekrandaki seçeneklerden birini seçebilmeli, seçimini onaylayabilmeli veya soruyu boş bırakabilmelidir. |
| FR-PRACTICE-004 | Kullanıcı cevap kilitlendikten sonra doğru cevabı ve onaylanmış açıklamayı görebilmelidir. |
| FR-PRACTICE-005 | Kullanıcı test sırasında üstteki geri aksiyonu ile ilerlemesini kaybederek değil, oturumu kaydederek ana sayfaya dönebilmelidir. |
| FR-PRACTICE-006 | Oturum tamamlandığında kullanıcı soruları ve açıklamalarını inceleyebilmelidir. |
| BR-PRACTICE-010 | Soruya cevap seçilmemişken “Cevabı kilitle” aksiyonu pasif olmalıdır. |
| BR-PRACTICE-011 | Cevap seçildikten sonra ve kilitlenmeden önce seçim değiştirilebilir. Doğru cevap ve AI açıklama erişimi bu aşamada kapalıdır. |
| BR-PRACTICE-012 | Cevap onaylandıktan sonra kilitlenir; yeniden değiştirilemez. Doğru cevap ve onaylı açıklama gösterilir. |
| BR-PRACTICE-013 | Boş bırakılan soru doğru veya yanlış sayılmaz; doğru cevap ve açıklama gösterilir. |
| BR-PRACTICE-014 | Bireysel oturumda soru başına veya oturum genelinde süre sınırı bulunmaz. |
| BR-PRACTICE-015 | Test devam ederken önceki soruya dönüp cevap değiştirme işlemi bulunmaz. Sol üst geri butonu oturumun kaydedilerek ana sayfaya dönülmesi içindir. |

### 6.1. Durum geçişi

| Mevcut durum | Kullanıcı eylemi | Sonuç |
|---|---|---|
| Cevap seçilmemiş | Seçenek seç | Seçim görünür; kilitleme etkin |
| Cevap seçilmiş | Başka seçenek seç | Seçim değişir |
| Cevap seçilmiş | Cevabı kilitle | Cevap değiştirilemez; doğru cevap ve açıklama açılır |
| Kilitlenmemiş | Boş bırak | Boş cevap olarak kilitlenir; açıklama açılır |
| Kilitlenmiş | İleri | Son soru değilse sonraki soru |
| Son soru kilitlenmiş | İleri/sonuç | Oturum sonuç akışı |
| Aktif oturum | Üst geri ikonu | İlerleme kaydedilerek ana sayfaya dönüş |

Boş olarak online sunucuda kilitlenmiş soruda AI erişimine izin verilir (MOD-AI). Proje sahibi PDD-11 ile çevrimdışı cevapların önce yerel bekleyen kayıt olmasını, doğru cevap/açıklama ve AI erişiminin güvenilir online kabul sonrasına bırakılmasını onayladı. Cevap anahtarı çözülmemiş sorular için önceden indirilmez. Sonuç butonu ve kesin senkronizasyon ayrıntıları ayrı teknik sözleşmedir.

| Test kimliği | Senaryo | Beklenen sonuç |
|---|---|---|
| TC-PRACTICE-014 | Hiç seçim yapılmadı | Kilitleme pasif, doğru cevap ve AI kapalı. |
| TC-PRACTICE-015 | Önce A, sonra B seçildi; henüz kilitlenmedi | Seçim B olur; doğru cevap görünmez. |
| TC-PRACTICE-016 | B seçilip kilitlenir, daha sonra A seçilmeye çalışılır | Kayıtlı cevap B kalır. |
| TC-PRACTICE-017 | Soru boş bırakılır | Boş olarak kilitlenir; sonuç doğru/yanlış değildir; açıklama gösterilir. |
| TC-PRACTICE-018 | Aktif oturumda geri ikonu kullanılır | Ana sayfa açılır; oturumun kaydedilmiş soru konumu korunur. |
| TC-PRACTICE-019 | Kullanıcı aktif oturumda önceki soruyu değiştirmeye çalışır | İşlem izinli değildir. |
| TC-PRACTICE-020 | Bireysel soruda uzun süre beklenir | Cevap süre dolumu nedeniyle otomatik kilitlenmez. |
| TC-PRACTICE-021 | Tamamlanmış oturumdaki soru incelemeye açılır | Kayıtlı cevap ve açıklama görünür; cevap değiştirilemez. |

## 7. Oturum sonucu ve başarı hesabı — onaylanan kurallar

| Kimlik | Gereksinim / iş kuralı |
|---|---|
| FR-PRACTICE-007 | Tamamlanmış oturumun sonuç ekranında doğru, yanlış, boş, toplam soru ve başarı oranı gösterilir. |
| FR-PRACTICE-008 | Sonuç ekranında soruların dökümü ve her sorunun değiştirilemeyen cevap/açıklama incelemesi bulunur. |
| FR-PRACTICE-009 | Tamamlanmış oturum sonuçları ilgili kullanıcının geçmişine ve istatistiklerine kaydedilir. |
| BR-PRACTICE-016 | Başarı oranı = doğru cevap sayısı / gerçek toplam soru sayısı × 100. |
| BR-PRACTICE-017 | Yanlış cevaplar doğru cevapları götürmez. |
| BR-PRACTICE-018 | Boş cevaplar gerçek toplam soru sayısına dahildir, ancak doğru veya yanlış sayılmaz. |
| BR-PRACTICE-019 | Bireysel oturum sonucu düello lig puanını (LP) değiştirmez. |

Sonucun toplam soru sayısı, başlangıçtaki hedef sayı değil, oluşturulan oturumun gerçek soru sayısıdır. Tamamlanmış oturum için doğru + yanlış + boş = gerçek toplam soru sayısı olmalıdır. 0 sorulu oturum oluşturulmaz. Oranın ekranda kaç basamağa yuvarlanacağı UI sözleşmesinde ayrıca kesinleştirilir.

| Test kimliği | Senaryo | Beklenen sonuç |
|---|---|---|
| TC-PRACTICE-022 | 10 soru; 6 doğru, 3 yanlış, 1 boş | Doğru 6, yanlış 3, boş 1, başarı %60. |
| TC-PRACTICE-023 | 5 soru; 0 doğru, 0 yanlış, 5 boş | Başarı %0; doğru/yanlış sayısı 0. |
| TC-PRACTICE-024 | Hedef 10 ancak oturum 7 soru; 7 doğru | Başarı %100; payda 7. |
| TC-PRACTICE-025 | 5 soru; 4 doğru, 1 yanlış | Başarı %80; net hesabıyla düşürülmez. |
| TC-PRACTICE-026 | Oturum tamamlanır ve geçmiş ekranı sonradan açılır | Aynı oturum, cevap dökümü ve sonuçlar görüntülenebilir. |
| TC-PRACTICE-027 | Bireysel test tamamlanır | Düello LP değeri bu işlem nedeniyle değişmez. |

## 8. Soru yapısı, veri tutarlılığı ve oturum yönetimi

Proje sahibinin devam etme yönlendirmesi aşağıdaki önerilerin kabulü olarak yorumlanmıştır. Kesin veri alanları ve senkronizasyon protokolü teknik tasarımda kararlaştırılacaktır.

| Kimlik | Gereksinim / iş kuralı |
|---|---|
| BR-PRACTICE-020 | Her soru beş seçenek (A–E) ve yalnız bir doğru cevap içerir. |
| BR-PRACTICE-021 | Kullanıcı cevap kilitlediğinde veya boş bıraktığında ilgili oturum cevabı kaydedilir. |
| BR-PRACTICE-022 | Aktif oturum manuel sonlandırılırsa daha önce geçerli şekilde kaydedilmiş cevaplar kullanıcı istatistiklerinde kalır; oturum tamamlanmamış olarak işaretlenir. |
| BR-PRACTICE-023 | Ağ bağlantısı kesilirse önceden kaydedilmiş oturumun gerekli soru verileri cihazda mevcut olduğu sürece devam edilebilir; yeni oturum açılamaz. |
| BR-PRACTICE-024 | Online gönderilemeyen kayıtlar, bağlantı geri geldiğinde Firebase ile senkronize edilir. |
| BR-PRACTICE-025 | Aynı oturum-soru cevabının yeniden gönderilmesi tekrar istatistik artışı veya ikinci cevap kaydı oluşturmamalıdır. |
| BR-PRACTICE-026 | Aktif oturumda kullanılan soru içeriği ve seçenekleri oturum süresince sabit kalır. Soru havuzundaki normal güncellemeler mevcut soruyu değiştirmez. |

**Sınırlar:** çevrimdışı devam, aynı UID/installation ve süreçte geçerli online bundle sonrası 24 saatten az mevcut oturumla sınırlıdır (PDD-06 8). Cold-start offline yeni cevap yok; pending korunur. Başka kullanıcının önbelleği kullanılamaz. Cevap anahtarı erişimi, senkronizasyon sırası, güvenlik ve sunucu tarafında idempotency mekanizması mimari/güvenlik dokümanlarında belirlenir. Onaylanan içerik geri çekme istisnası: mevcut oturumdaki hatalı yayın değerlendirme dışı bırakılır, diğer sabit sorularla devam edilir. Hatalı pozisyon için başka soru eklenmez, yanlış/boş sayılmaz. Çevrimdışı bekleyen cevap kabul anında geri çekilmişse uygulanmaz. PDD-11 Bölüm 12.7: tüm sorular çekilirse sistem CANCELLED, kullanıcı terki veya tamamlanmış test sayılmaz. Hatalı cevabın aktif oturum skor ve genel/ders istatistik etkisi bir kez kaldırılır; kazanılmış rozet, unvan ve günlük seri korunur. Veri sözlüğü PDD-04 v0.21. Tamamlanmış geçmiş pratik tarihçesinin teknik yorumu ve mutabakat uygulaması açık ayrıntıdır.

| Test kimliği | Senaryo | Beklenen sonuç |
|---|---|---|
| TC-PRACTICE-028 | Dört seçenekli veya birden fazla doğru cevaplı soru oturum havuzuna aday olur | Uygun soru kabul edilmez. |
| TC-PRACTICE-029 | Kullanıcı cevap kilitler, uygulamayı kapatıp açar | Kaydedilmiş kilitli cevap korunur. |
| TC-PRACTICE-030 | Kullanıcı üç cevap verdikten sonra oturumu manuel sonlandırır | Oturum tamamlanmamış; üç geçerli cevap istatistiklerde kalır. |
| TC-PRACTICE-031 | İnternet bağlantısı kesilir, sorular yerelde mevcut | Mevcut uygun oturuma devam edilebilir. |
| TC-PRACTICE-032 | Çevrimdışı kayıt sonrası ağ geri gelir | Bekleyen geçerli cevaplar Firebase'e senkronize edilir. |
| TC-PRACTICE-033 | Aynı kaydedilmiş cevap yeniden senkronize edilir | İkinci cevap kaydı ve çift istatistik artışı oluşmaz. |
| TC-PRACTICE-034 | Aktif oturumdaki bir sorunun havuz sürümü normal biçimde güncellenir | Aktif oturumdaki soru metni ve seçenekler değişmez. |

## 9. Açık kararlar

- Yayınlanmış soru uygunluğu, son oturum filtresi, onaylanan önceliklerin birlikte uygulanma yorumu, zaman kaynağı ve testte kontrol edilebilir rastgelelik.
- Kullanıcının daha önce verdiği cevap ve soru sürümü ilişkisi.
- Soru alanlarının kesin veri sözleşmesi ve açıklama erişiminin teknik tasarımı; AI boş cevap erişimi MOD-AI ile belirlendi.
- Bireysel oturumlarda süre sınırı bulunmaz; bırakılan oturumun azami saklama süresi kararlaştırılacak.
- Yarım kalmış oturumun kesin durum geçişleri, çevrimdışı kayıt/senkronizasyon protokolü ve idempotency.
- Başarı oranının yuvarlanması, sonuç geçmişi ve istatistiklere kayıt sözleşmesi.
- Veri sözleşmeleri, erişim kuralları, tam ekran envanteri ve test senaryoları.

Bu doküman uygulama başlatma izni vermez.

### PDD-06 güvenlik uyumu

Şifreli Drift, lease, doğrulanmış server dönüşü, pending sync ve çıkış PDD-06 8 kanoniktir. Account SUSPENDED olduğunda aktif pratik CANCELLED/ACCOUNT_SUSPENDED; önceki güvenilir cevap ve kazanımlar korunur, yeni tamamlanma/terk sayacı yok. Restore eski aktifi açmaz (PDD-06 4).
