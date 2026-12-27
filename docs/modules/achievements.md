# Unvan ve Rozet Sistemi — Modül Gereksinimleri

| Alan | Değer |
|---|---|
| Doküman kimliği | MOD-ACHIEVEMENTS |
| Sürüm | 0.3 |
| Durum | DRAFT — temel unvan ve rozet koşulları onaylandı; teknik sözleşmeler açık |
| Referanslar | PDD-01, MOD-PROFILE, MOD-PRACTICE, MOD-DUEL, MOD-LEAGUE, Karine.html |

## 1. Amaç

Kullanıcının kalıcı öğrenme ilerlemesini rekabetçi haftalık lig sisteminden bağımsız olarak uygulama içi unvan ve rozetlerle görünür kılmak. Unvanlar mesleki yeterlilik, resmî meslek unvanı veya sınav sonucu değildir.

## 2. Unvan kademeleri — onaylanan kurallar

| Sıra | Uygulama içi unvan | Gereken farklı doğru cevap |
|---:|---|---:|
| 1 | Stajyer | 0 |
| 2 | Avukat | 100 |
| 3 | Kıdemli Avukat | 500 |
| 4 | Hâkim | 1000 |

| Kimlik | Gereksinim / iş kuralı |
|---|---|
| FR-ACH-001 | Kullanıcı mevcut unvanını ve sıradaki unvana ilerlemesini profilinde görebilmelidir. |
| BR-ACH-001 | Başlangıç unvanı Stajyer'dir. |
| BR-ACH-002 | Kullanıcının unvanı doğru cevapladığı farklı soru kimlikleri sayısına göre belirlenir; eşiklere ulaşıldığında uygun unvan kazanılır. |
| BR-ACH-003 | Aynı sorunun tekrar doğru cevaplanması unvan sayacına tekrar eklenmez. |
| BR-ACH-004 | Yanlış veya boş cevap unvan ilerlemesine doğru cevap olarak eklenmez. |
| BR-ACH-005 | Kazanılan unvan haftalık lig sıfırlaması veya lig değişikliği nedeniyle kaybedilmez; normal kullanımda unvan geri alınmaz. |
| BR-ACH-006 | Unvanlar uygulama içi oyunlaştırmadır; erişim rolü, ücretli üyelik veya gerçek hukuk meslek statüsü değildir. |

Bireysel ve düello kapsamı Bölüm 4’te belirlenmiştir. Aynı soru kimliğinin sürümleri ve uygunsuz/geri çekilmiş soru istisnaları ayrıca kararlaştırılacaktır. Unvan hesabı güvenilir backend tarafında yapılır; kullanıcı kendi unvan alanına doğrudan yazamaz.

## 3. İlk test senaryoları

| Test kimliği | Senaryo | Beklenen sonuç |
|---|---|---|
| TC-ACH-001 | Kullanıcının henüz doğru cevabı yok | Stajyer. |
| TC-ACH-002 | 99 farklı doğru cevap var | Stajyer; Avukat için 1 farklı doğru cevap kalır. |
| TC-ACH-003 | 100. farklı doğru cevap kabul edildi | Avukat. |
| TC-ACH-004 | 500. farklı doğru cevap kabul edildi | Kıdemli Avukat. |
| TC-ACH-005 | 1000. farklı doğru cevap kabul edildi | Hâkim. |
| TC-ACH-006 | Daha önce doğru cevaplanan aynı soru tekrar doğru cevaplandı | Farklı doğru cevap sayısı artmaz. |
| TC-ACH-007 | Kullanıcı yanlış veya boş cevap verdi | Farklı doğru cevap sayısı artmaz. |
| TC-ACH-008 | Haftalık lig puanı sıfırlandı | Uygulama içi unvan korunur. |

## 4. Kazanım kaynakları ve rozetler — onaylanan kurallar

| Kimlik | Gereksinim / iş kuralı |
|---|---|
| FR-ACH-002 | Kullanıcı ilk sürümün altı rozetini, kazanım durumlarını ve ilerlemesini profil vitrininde görebilmelidir. |
| FR-ACH-003 | Rozet kazanıldığında kullanıcıya bildirim gönderilmelidir. |
| BR-ACH-007 | Bireysel ve düello modlarındaki geçerli farklı doğru cevaplar aynı kalıcı unvan ilerleme sayacına katkı sağlar. |
| BR-ACH-008 | Bir soru iki farklı modda doğru cevaplanmış olsa dahi unvan sayacında yalnız bir farklı soru olarak sayılır. |
| BR-ACH-009 | Her rozet bir kullanıcı tarafından yalnız bir kez kazanılabilir ve kazanım normal kullanımda kalıcıdır. |
| BR-ACH-010 | Rozet kazanımı ve bildirimi güvenilir backend tarafından tekilleştirilir; yinelenen olay aynı rozeti veya bildirimi tekrar oluşturmamalıdır. |

Aktif düellonun doğru cevabını unvan/rozet ilerleme değişikliği üzerinden dolaylı olarak ifşa etmemek için düello kaynaklı doğru cevapların kullanıcıya görünür kazanım etkisi sonuçtan önce yayınlanmaz. Bu güvenlik önlemi MOD-DUEL'in erken cevap açıklamama kuralından türetilmiştir.

### 4.1. İlk rozet kataloğu

| Önerilen kalıcı kod | Rozet | Kazanım koşulu |
|---|---|---|
| FIRST_FILE | İlk Dosya | İlk tamamlanmış bireysel soru oturumu |
| PRECEDENT | Emsal Karar | Bir sonuçlanmış düelloda 5/5 doğru cevap |
| CASE_LAW_STREAK | İçtihat Serisi | Art arda 5 lig düellosu galibiyeti |
| CONSISTENT_LAWYER | İstikrarlı Hukukçu | 7 günlük çalışma serisi |
| LAW_SCHOLAR | Hukuk Kurdu | 100 farklı doğru cevap |
| APPEAL_PATH | Temyiz Yolunda | Yargıtay Ligi'ne yükselme |

Katalog kodları sabit teknik kimlik önerileridir; veri modeli onayında kesinleşir. İçtihat Serisi için kesin olay sırası, hükmen galibiyetler, iptal/beraberlik ve dönem sınırının seri etkisi detaylı kural olarak netleştirilecektir. Emsal Karar, iptal edilmiş bir daveti tamamlanmış düello olarak saymaz.

| Test kimliği | Senaryo | Beklenen sonuç |
|---|---|---|
| TC-ACH-009 | Kullanıcı bir soruyu bireyselde ve daha sonra düelloda doğru cevaplar | Ortak ilerleme sayacı aynı soru için bir kez artar. |
| TC-ACH-010 | İlk bireysel oturum tamamlanır | İlk Dosya kazanılır. |
| TC-ACH-011 | Sonuçlanan düelloda 5/5 doğru | Emsal Karar kazanılır. |
| TC-ACH-012 | Art arda 5 uygun lig galibiyetine ulaşılır | İçtihat Serisi kazanılır. |
| TC-ACH-013 | Çalışma serisi 7 güne ulaşır | İstikrarlı Hukukçu kazanılır. |
| TC-ACH-014 | 100. farklı doğru cevap kabul edilir | Hukuk Kurdu kazanılır; Avukat unvan eşiği de karşılanır. |
| TC-ACH-015 | Kullanıcı Yargıtay Ligi'ne terfi eder | Temyiz Yolunda kazanılır. |
| TC-ACH-016 | Daha önce kazanılmış rozet olayının tekrar işlenmesi | İkinci rozet kaydı veya tekrar kazanım bildirimi oluşturulmaz. |
| TC-ACH-017 | Aktif düello cevapları işlenirken kullanıcı profilini inceler | Unvan/rozet ilerlemesinden doğru cevap bilgisi erken ifşa edilmez. |

## 5. Açık kararlar

- Soru kimliği/sürüm, iptal edilen düellolar, cevap geçmişinin kesin uygunluğu ve geri çekme politikası.
- İçtihat Serisi sınır durumları, rozet ilerleme yüzdeleri ve bildirimin veri sözleşmesi.
- Rozet ve unvan kazanımının güvenilir, idempotent veri sözleşmesi.
- Unvan yükseltme ve rozet detayları UI akışı.

Onaylanan geri çekme istisnası (PDD-11 Bölüm 12.7): aktif bireysel oturumda hatalı cevabın farklı doğru ve istatistik katkısı gerektiğinde çıkarılır; yalnız başka geçerli doğru dayanağı yoksa farklı doğru sayacı azalır. Kazanılmış unvan, rozet ve günlük çalışma serisi geri alınmaz; sonraki yeni eşikler geçerli güncel metriklerden hesaplanır. Önceden sonuçlanmış düello sonuçları ve kazanımları korunur.

Bu doküman uygulama başlatma izni vermez.
