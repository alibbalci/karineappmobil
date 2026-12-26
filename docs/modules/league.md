# Lig Sistemi — Modül Gereksinimleri

| Alan | Değer |
|---|---|
| Doküman kimliği | MOD-LEAGUE |
| Sürüm | 0.3 |
| Durum | DRAFT — temel fonksiyonel kararlar belirlendi; teknik sözleşmeler açık |
| Referanslar | PDD-01, MOD-HOME, MOD-DUEL, Karine.html |

## 1. Amaç

Kullanıcıların rekabetçi düellolarla elde ettiği lig puanları üzerinden haftalık sıralamaya katılmasını ve lig seviyeleri arasında ilerlemesini sağlamak.

## 2. Lig kademeleri ve sezon döngüsü — onaylanan kurallar

Kademelerin düşükten yükseğe sırası:

| Kademe | Lig |
|---:|---|
| 1 | Sulh |
| 2 | Asliye |
| 3 | İstinaf |
| 4 | Yargıtay |
| 5 | Genel Kurul |

| Kimlik | Gereksinim / iş kuralı |
|---|---|
| FR-LEAGUE-001 | Kullanıcı mevcut ligini, haftalık LP'sini, sıralamasını ve dönem bilgisini görebilmelidir. |
| FR-LEAGUE-002 | Kullanıcı terfi, düşme veya mevcut ligde kalma sonucunu dönem sonunda görebilmelidir. |
| BR-LEAGUE-001 | Her yeni kullanıcı Sulh Ligi'nde 0 LP ile başlar. |
| BR-LEAGUE-002 | Lig dönemi bir haftadır. |
| BR-LEAGUE-003 | Haftalık sıralama LP üzerinden belirlenir. |
| BR-LEAGUE-004 | Haftanın ilk 3 kullanıcısı bir üst lige yükselir. |
| BR-LEAGUE-005 | Haftanın son 2 kullanıcısı bir alt lige düşer. |
| BR-LEAGUE-006 | Terfi/düşme grubu dışında kalan kullanıcılar mevcut liginde kalır. |
| BR-LEAGUE-007 | Lig değişiklikleri dönem sonunda gerçekleşir; anlık LP eşiğiyle terfi yapılmaz. |
| BR-LEAGUE-008 | Yeni hafta başladığında haftalık LP sıfırlanır. |

Bu kurallar prototipin görünümündeki haftalık ilk 3/son 2 çizgilerini korur ve örnek akıştaki anlık 21 LP terfi koşulunun yerine geçer. Sıralama grupları, yetersiz katılımcı, başlangıç saati ve kademe sınırları Bölüm 5’te tanımlanmıştır; LP eşitliği ve dönem kesişen düellolar ayrıca kararlaştırılacaktır.

## 3. Düello ile ilişki

- Lig puanı yalnız geçerli RANKED düellosu sonucuyla değişir (MOD-DUEL).
- Galibiyet +3, beraberlik +1, mağlubiyet +0 LP; hükmen sonuçların kuralları MOD-DUEL'de tanımlanır.
- FRIENDLY düello ve bireysel soru çözümü LP üretmez.
- Aynı düellonun puanı tekrar işlenmemelidir.
- Sıralama, haftalık kapatma ve puan değişimi güvenilir backend tarafından gerçekleştirilmelidir; mobil istemci haftalık puanı yazamaz.

## 4. İlk test senaryoları

| Test kimliği | Senaryo | Beklenen sonuç |
|---|---|---|
| TC-LEAGUE-001 | Yeni standart kullanıcı lig sistemine alınır | Sulh Ligi, 0 LP. |
| TC-LEAGUE-002 | Aynı sıralamadaki A 10, B 8 LP | A, B'den önce sıralanır. |
| TC-LEAGUE-003 | İlk 3 kuralının uygulanabildiği dönem sona erdi | İlk 3 uygun kullanıcı bir üst kademeye terfi eder. |
| TC-LEAGUE-004 | Son 2 kuralının uygulanabildiği dönem sona erdi | Son 2 uygun kullanıcı bir alt kademeye düşer. |
| TC-LEAGUE-005 | Kullanıcı herhangi terfi/düşme grubuna girmedi | Mevcut lig korunur. |
| TC-LEAGUE-006 | Dönem devam ederken yüksek LP elde edilir | Lig anlık olarak değişmez. |
| TC-LEAGUE-007 | Yeni hafta açılır | Haftalık LP 0 ile başlar. |
| TC-LEAGUE-008 | Bireysel veya arkadaş düellosu tamamlanır | Haftalık LP değişmez. |

## 5. Rekabet grupları, hafta ve terfi sınırları — onaylanan kurallar

| Kimlik | Gereksinim / iş kuralı |
|---|---|
| BR-LEAGUE-009 | Her lig, en fazla 8 kullanıcıdan oluşan rekabet gruplarına ayrılır; haftalık terfi/düşme sıralaması grup içinde uygulanır. |
| BR-LEAGUE-010 | Dönem sonundaki grup katılımcı sayısı 6'dan küçükse o dönem terfi veya düşme işlemi yapılmaz. |
| BR-LEAGUE-011 | Haftalık LP'si 0 olan kullanıcı terfi edemez; ilk 3 içinde yeterli pozitif LP'li kullanıcı yoksa terfi sayısı 3'ten az olabilir. |
| BR-LEAGUE-012 | Haftalık dönem pazartesi 00.00 Türkiye saatiyle başlar ve sonraki pazartesi 00.00'dan önceki dönemi kapsar. Zaman dilimi: Europe/Istanbul. |
| BR-LEAGUE-013 | Genel Kurul Ligi'nin üstüne terfi yoktur. |
| BR-LEAGUE-014 | Sulh Ligi'nin altına düşme yoktur. |

Örnek: 8 kullanıcılı Asliye grubunda pozitif LP'li ilk 3 İstinaf'a yükselir, son 2 Sulh'a düşer; diğerleri Asliye'de kalır. 5 kullanıcılı grupta dönem sonu tüm üyelerin lig seviyesi korunur. Genel Kurul ve Sulh sınırında yalnız mümkün olan yönde lig değişir.

Eşleşme kuyruğunda aynı lig şartı MOD-DUEL'den gelir; gruplar arası eşleşmeye izin verilir (Bölüm 6). Grup dağıtımı, haftanın ortasında kayıt, grup büyüklüğünün değişmesi ve tam eşitlik ayrıca tanımlanır.

| Test kimliği | Senaryo | Beklenen sonuç |
|---|---|---|
| TC-LEAGUE-009 | 8 kişilik orta kademe grup ve eşitlik olmayan pozitif LP'ler | İlk 3 yükselir, son 2 düşer, 3 kişi kalır. |
| TC-LEAGUE-010 | Dönem kapanışında 5 kişilik grup | Terfi ve düşme yapılmaz. |
| TC-LEAGUE-011 | İlk 3 içinde 0 LP'li kullanıcı var | 0 LP'li kullanıcı terfi etmez. |
| TC-LEAGUE-012 | Sulh grubunun son 2 kullanıcısı belirlenir | Bu kullanıcılar Sulh'un altına düşmez. |
| TC-LEAGUE-013 | Genel Kurul grubunun ilk 3 kullanıcısı belirlenir | Bu kullanıcılar en üst kademe üzerinde yeni lige çıkmaz. |
| TC-LEAGUE-014 | Türkiye saatiyle pazartesi 00.00 dönem sınırı | Yeni haftalık dönem açılır. |

## 6. Sıralama eşitliği, grup üyeliği ve dönem geçişi

Proje sahibinin devam yönlendirmesi aşağıdaki önerilerin kabulü olarak yorumlanmıştır.

| Kimlik | Gereksinim / iş kuralı |
|---|---|
| FR-LEAGUE-003 | Kullanıcı dönem sonunda terfi veya düşme bildirimi alabilmelidir. |
| FR-LEAGUE-004 | Geçmiş haftaların lig sonuçları kayıt altında tutulmalıdır. |
| BR-LEAGUE-015 | Grup sıralaması aşağıda tanımlanan önceliklere göre belirlenir. |
| BR-LEAGUE-016 | Kullanıcının rekabet grubu üyeliği dönem boyunca sabit kalır. |
| BR-LEAGUE-017 | Lig düellosunda aynı kademedeki başka rekabet gruplarından rakip bulunabilir; aynı grup şartı yoktur. |
| BR-LEAGUE-018 | Bir düellodan elde edilen LP, düellonun güvenilir backend tarafından sonuçlandığı haftaya yazılır. Başladığı hafta esas alınmaz. |

### 6.1. Sıralama anahtarları

Aşağıdaki anahtarlar sırayla uygulanır. Bir anahtar eşitse sonraki anahtara geçilir:

1. Haftalık LP (azalan).
2. Haftalık lig düellosu galibiyet sayısı (azalan).
3. Haftalık lig düellolarındaki geçerli toplam doğru cevap sayısı (azalan).
4. Mevcut haftalık LP değerine ulaşılan güvenilir zaman (artan; daha önce ulaşan önde).

Tüm anahtarlar aynı olduğunda deterministik son sıralama anahtarı (ör. kullanıcı UID'si) teknik sözleşmede belirlenmelidir. Arkadaş düelloları bu sıralama anahtarlarına dahil edilmez.

Örnek: A 12 LP ve 4 galibiyet, B 12 LP ve 3 galibiyet sahibiyse A önce sıralanır. A ve B'nin galibiyet ve doğru sayıları eşitse mevcut LP'ye daha erken ulaşan önce sıralanır.

### 6.2. Dönem geçişi

Düello pazar günü başlayıp pazartesi yeni dönem açıldıktan sonra tamamlanırsa LP yeni döneme yazılır. Bu kararın lig değişikliğiyle, aynı anda sonuçlandırma/hafta kapama ve gecikmiş işlemlerle ilişkisi teknik durum makinesinde kesinleştirilecektir. Kapanmış dönemlere tekrar puan yazılmamalı ve haftalık kapatma işlemi tekrar çalıştırılsa dahi kullanıcı iki kez terfi ettirilmemelidir.

| Test kimliği | Senaryo | Beklenen sonuç |
|---|---|---|
| TC-LEAGUE-015 | A ve B eşit LP'ye sahip; A'nın RANKED galibiyeti daha fazla | A önce sıralanır. |
| TC-LEAGUE-016 | LP ve galibiyet eşit; B'nin RANKED doğru sayısı daha fazla | B önce sıralanır. |
| TC-LEAGUE-017 | LP, galibiyet ve doğru sayısı eşit; A daha erken mevcut LP'ye ulaştı | A önce sıralanır. |
| TC-LEAGUE-018 | Dönem ortasında mevcut üyeye başka grup önerilir | Grup üyeliği değişmez. |
| TC-LEAGUE-019 | Aynı lig fakat farklı gruptan iki uygun RANKED kullanıcı | Grup farkı tek başına eşleşmeyi engellemez. |
| TC-LEAGUE-020 | Düello ilk dönemde başladı, sonraki dönemde sonuçlandı | LP sonuçlandığı döneme bir kez işlenir. |
| TC-LEAGUE-021 | Dönem sonunda kullanıcının ligi değişti | Uygun terfi/düşme bildirimi ve dönem geçmişi kaydedilir. |

## 7. Açık kararlar

- Grup dağıtım algoritması, sabit haftalık üyelik ve haftanın ortasında yeni kullanıcı.
- Hareketsiz kullanıcıların ve dönem içinde hesap silme/askıya almanın grup etkisi.
- Dönem sonu geç gelen puan, açık düello ve sonuç tarihi sözleşmesi.
- Tam eşitlikte son deterministik sıralama anahtarı.
- Lig değişikliği sırasında açık düello ve eşleşme kuyruğu.
- Terfi/düşme bildirimi veri sözleşmesi, dönem geçmişi gösterimi, ana sayfadaki haftalık terfi çizgisi göstergesi.
- Haftalık işlemin atomik ve tekrar çalıştırılabilir veri sözleşmesi.

Bu doküman uygulama başlatma izni vermez.
