# Hukuk Düellosu — Modül Gereksinimleri

| Alan | Değer |
|---|---|
| Doküman kimliği | MOD-DUEL |
| Sürüm | 0.13 |
| Durum | DRAFT — temel fonksiyonel kararlar belirlendi; teknik sözleşmeler açık |
| Referanslar | PDD-01, PDD-11, MOD-AUTH, MOD-HOME, MOD-PRACTICE, Karine.html |

## 1. Amaç

Doğrulanmış iki gerçek kullanıcının aynı hukuk soru setini, eş zamanlı bağlanma zorunluluğu olmadan adil koşullarda çözmesini ve sonuçların güvenilir backend tarafından belirlenmesini sağlamak.

## 2. Temel düello kuralları

Proje sahibinin temel kurallar sunulduktan sonraki devam yönlendirmesi, aşağıdaki kuralların kabulü olarak yorumlanmıştır.

| Kimlik | Gereksinim / iş kuralı |
|---|---|
| FR-DUEL-001 | Kullanıcı düello lobisinden bir düello başlatabilmeli veya kendisine gelen davete erişebilmelidir. |
| FR-DUEL-002 | Katılımcılar farklı zamanlarda aynı düello oturumuna ait soruları çözebilmelidir. |
| FR-DUEL-003 | Katılımcı kendi çözümünü tamamladıktan sonra diğer tarafı bekleyebilmeli ve iki taraf tamamladığında kararı görebilmelidir. |
| BR-DUEL-001 | Düello tam 5 sorudan oluşur. |
| BR-DUEL-002 | Her soru için 30 saniye süre verilir. |
| BR-DUEL-003 | Her iki katılımcının soru kimlikleri ve sırası aynıdır. Oturum boyunca set değiştirilmez. |
| BR-DUEL-004 | Cevap seçimi doğrudan kilitlenir; bireysel çalışma modundaki ikinci onay adımı bulunmaz. |
| BR-DUEL-005 | Soru süresi sona erdiğinde kilitlenmiş cevap yoksa soru boş kabul edilir. |
| BR-DUEL-006 | Düello cevaplama sırasında açıklama, doğru cevap ve AI yardımı kapalıdır. |
| BR-DUEL-007 | Olağan sonuç, iki katılımcının da kendi soru çözümünü tamamlamasının ardından hesaplanır. |
| BR-DUEL-008 | Düello ayrı bir oturum türüdür; bireysel testin aktif bulunması düelloyu tek başına engellemez. |

Soru başına süre ve kabul edilebilir cevap, Flutter istemcisinin değiştirebildiği saate veya yerel puan hesabına emanet edilmez. Zaman kaynağı, teslim sınırı, ağ kesintisi, yeniden bağlantı, süresi dolan davet/düello ve katılımcı terk durumları ayrıntılı sunucu sözleşmesinde tanımlanacaktır.

## 3. Ekran referansları

Prototipte aşağıdaki akışlar mevcuttur:

- Düello lobisi / gelen davetler / arkadaş daveti / ligden rakip.
- Aktif düello, sıra numarası ve sayaç; son 10 saniye görsel durumu.
- Karşı taraf bekleniyor.
- Düello sonucu: lehine karar, uzlaşma ve aleyhine karar.
- Tamamlanan düellonun soru dökümü.

Son 10 saniye gösterimi ayrı bir ekran olarak sayılmaz; aktif düellonun bir durumudur. Sonuç çeşitleri aynı sonuç rotasının durumları olabilir. Kesin ekran envanteri UI/UX dokümanında oluşturulacaktır.

## 4. İlk test senaryoları

| Test kimliği | Senaryo | Beklenen sonuç |
|---|---|---|
| TC-DUEL-001 | Yeni geçerli düello oluşturuldu | Oturumda tam 5 soru bulunur. |
| TC-DUEL-002 | İki katılımcı kendi oturumlarını farklı zamanlarda açar | Soru kimlikleri ve sırası aynıdır. |
| TC-DUEL-003 | Kullanıcı bir seçeneği seçer | Seçim kilitlenir; sonraki değiştirme denemesi kabul edilmez. |
| TC-DUEL-004 | 30 saniye içerisinde geçerli cevap gönderilmez | Soru boş kaydedilir. |
| TC-DUEL-005 | Aktif düelloda AI veya çözüm açıklamasına erişim denenir | Erişim engellenir; doğru cevap istemciye erken açıklanmaz. |
| TC-DUEL-006 | Yalnız bir katılımcı tamamladı | Sonuç beklemededir; olağan nihai karar açıklanmaz. |
| TC-DUEL-007 | İki katılımcı da tamamladı | Güvenilir backend sonuç hesaplama sürecini başlatır. |
| TC-DUEL-008 | Kullanıcının aktif bireysel soru oturumu var | Bu durum tek başına düello başlatılmasına engel değildir. |

## 5. Arkadaş daveti — onaylanan kurallar

| Kimlik | Gereksinim / iş kuralı |
|---|---|
| FR-DUEL-004 | Kullanıcı arkadaşına kullanıcı adı üzerinden düello daveti gönderebilmelidir. |
| FR-DUEL-005 | Davet edilen rakip bir düello bildirimi almalı ve daveti kabul veya reddedebilmelidir. |
| BR-DUEL-009 | Daveti gönderen kullanıcı, karşı tarafın kabulünü beklemeden kendi sorularını çözmeye başlayabilir. |
| BR-DUEL-010 | Davetin kabul süresi, oluşturulmasından itibaren 24 saattir. |
| BR-DUEL-011 | Davet edilen katılımcının kabul işleminden itibaren kendi çözümünü tamamlamak için 24 saati bulunur. |
| BR-DUEL-012 | Davet reddedilirse veya kabul süresi dolarsa düello iptal edilir. |
| BR-DUEL-013 | Bu şekilde iptal edilen davet tarafların LP değerini etkilemez. |

Süreler güvenilir backend zamanına göre takip edilir. Kabul sonrasındaki süre dolumu, kabul eden tarafın başlamamış olması, davet gönderenin tamamlamamış olması ve devam eden çözümün son tarihle kesişmesi ayrı karar gerektirir.

| Test kimliği | Senaryo | Beklenen sonuç |
|---|---|---|
| TC-DUEL-009 | Geçerli kullanıcı adına davet gönderilir | Rakibe davet bildirimi oluşur; gönderen kendi çözümüne başlayabilir. |
| TC-DUEL-010 | Davet edilen 24 saatlik kabul süresi dolmadan kabul eder | Davet kabul edilir; 24 saatlik çözüm süresi başlar. |
| TC-DUEL-011 | Davet 24 saat kabul edilmez | Davet iptal edilir; LP değişmez. |
| TC-DUEL-012 | Davet edilen daveti reddeder | Davet iptal edilir; LP değişmez. |
| TC-DUEL-013 | Gönderen ilk çözümünü tamamlamışken davet reddedilir | Düello iptal edilir; tamamlayan tarafa LP verilmez ve rakip LP kaybetmez. |

## 6. Düello türleri ve LP — onaylanan ayrım

| Özellik | FRIENDLY (arkadaş düellosu) | RANKED (lig düellosu) |
|---|---|---|
| Rakip | Kullanıcı kendisi seçer (kullanıcı adıyla davet) | Sistem aynı ligden uygun rakip seçer |
| Soru sayısı | 5 | 5 |
| Süre | 30 saniye/soru | 30 saniye/soru |
| Tamamlanmış düello istatistiği | Dahil | Dahil |
| Lig puanı etkisi | Yok | Var |

| Kimlik | Gereksinim / iş kuralı |
|---|---|
| FR-DUEL-006 | Kullanıcı lobiden arkadaş düellosu veya lig düellosu başlatabilmelidir. |
| BR-DUEL-014 | Arkadaş düellosunda tarafların LP değeri, sonuçtan bağımsız olarak değişmez. |
| BR-DUEL-015 | Lig düellosunda rakip aynı ligdeki uygun kullanıcılar arasından sistem tarafından seçilir; kullanıcı belirli rakibi seçemez. |
| BR-DUEL-016 | Her iki türün tamamlanmış sonuçları düello istatistiklerine dahil edilir; tür bilgisi ayrı tutulur. |
| BR-DUEL-017 | Lig puanını yalnız geçerli lig düellosu sonuçları etkileyebilir. |

Arkadaş düellosu sonucunun LP değişikliğine dönüştürülememesi ve türün kullanıcı tarafından sonuç sonrasında değiştirilememesi sunucu tarafında korunmalıdır. Lig eşleştirmesinin uygunluk kriterleri ve LP sonucu sözleşmesi ayrı kararlaştırılır.

| Test kimliği | Senaryo | Beklenen sonuç |
|---|---|---|
| TC-DUEL-014 | Arkadaş düellosunda bir kullanıcı kazanır | İki tarafın LP değeri değişmez; tamamlanmış düello sonucu istatistikte bulunur. |
| TC-DUEL-015 | Lig düellosu oluşturulur | Rakip aynı ligdeki uygun kullanıcılar arasından sistemce seçilir. |
| TC-DUEL-016 | Kullanıcı arkadaş düellosunu sonuçtan sonra lig düellosu olarak işaretlemeye çalışır | İşlem yetkisizdir ve LP değişmez. |

## 7. Olağan düello sonucu ve lig puanı

Proje sahibinin puanlama önerisinden sonra devam yönlendirmesi, olağan sonuç kurallarının kabulü olarak yorumlanmıştır.

| Sonuç | Doğru sayıları | FRIENDLY LP | RANKED LP |
|---|---|---:|---:|
| Lehine karar / galibiyet | Kullanıcının doğru sayısı rakibinden yüksek | 0 | +3 |
| Uzlaşma / beraberlik | İki tarafın doğru sayısı eşit | 0 | +1 |
| Aleyhine karar / mağlubiyet | Kullanıcının doğru sayısı rakibinden düşük | 0 | 0 |

| Kimlik | Gereksinim / iş kuralı |
|---|---|
| FR-DUEL-007 | İki tarafın tamamladığı olağan düelloda sistem doğru cevap sayılarını karşılaştırarak sonucu hesaplamalıdır. |
| BR-DUEL-018 | Yanlış cevaplar doğruları götürmez; doğru sayısı yüksek katılımcı kazanır. |
| BR-DUEL-019 | Doğru sayıları eşitse beraberliktir; cevaplama süresi eşitlik bozucu değildir. |
| BR-DUEL-020 | Geçerli lig düellosu galibiyetinde kazanana 3 LP, mağluba 0 LP verilir; beraberlikte iki tarafa da 1 LP verilir. |
| BR-DUEL-021 | Bir düello sonucuna ait LP değişikliği güvenilir backend tarafından her katılımcı için yalnız bir kez uygulanır. |
| BR-DUEL-022 | Arkadaş düellosunda olağan galibiyet, mağlubiyet veya beraberliğin LP etkisi sıfırdır. |

Puan ve karar Flutter'da güvenilir sonuç olarak üretilmez. Terk, süre aşımı ve iptal gibi olağan olmayan sonuçlar bu tablonun dışındadır; ayrı iş kuralları onaylanmadan puanlama yapılmaz.

| Test kimliği | Senaryo | Beklenen sonuç |
|---|---|---|
| TC-DUEL-017 | Lig düellosunda A 4, B 2 doğru | A kazanır: +3 LP. B kaybeder: +0 LP. |
| TC-DUEL-018 | Lig düellosunda A ve B 3 doğru; cevap süreleri farklı | Beraberlik; iki tarafa +1 LP. |
| TC-DUEL-019 | A 2 doğru, 3 yanlış; B 1 doğru, 4 boş | A kazanır; yanlışlar doğru sayısından düşülmez. |
| TC-DUEL-020 | Aynı lig düellosu sonucu tekrar işlenmek istenir | LP daha önce verilmişse ikinci kez verilmez. |
| TC-DUEL-021 | Arkadaş düellosu tamamlandı | Sonuç istatistikte bulunur; LP değişmez. |

## 8. Süre kesintisi ve tamamlanmayan düello — onaylanan kurallar

| Kimlik | İş kuralı |
|---|---|
| BR-DUEL-023 | Aktif sorunun 30 saniyelik sayaç süresi uygulama kapatıldığında veya bağlantı kesildiğinde durmaz. |
| BR-DUEL-024 | Süre dolduğunda kabul edilmiş geçerli cevabı olmayan soru boş kabul edilir. |
| BR-DUEL-025 | Kullanıcı yeniden bağlandığında yalnız halen geçerli ve devam edilebilir olan düellosuna dönebilir; sona ermiş soru süresi yeniden başlatılmaz. |
| BR-DUEL-026 | Davet kabul edilmeden süre dolduğunda düello iptal edilir ve LP değişmez. |
| BR-DUEL-027 | Kabul edilmiş veya kurulmuş bir düelloda çözüm son tarihinde yalnız bir taraf tamamlamışsa tamamlayan taraf hükmen kazanır; diğer taraf hükmen kaybeder. |
| BR-DUEL-028 | Hükmen lig galibiyetinde tamamlayan taraf +3 LP, tamamlamayan taraf 0 LP alır. Arkadaş düellosu LP etkisi 0'dır. |
| BR-DUEL-029 | Kabul edilmiş veya kurulmuş bir düelloda çözüm son tarihinde iki taraf da tamamlamamışsa düello iptal edilir; LP değişmez. |

Davet kabul süresi, kabul sonrası çözüm son tarihi ve eşleşmenin tutarlı biçimde tek kez sonuçlandırılması güvenilir backend tarafından kontrol edilmelidir. Ortak bitiş tarihleri Bölüm 9 ve 11’de belirlenmiştir. Açıkça terk etmenin süreçteki yeri ve hükmen sonuç istatistiklerinin ayrı gösterimi ayrıca kesinleştirilir.

| Test kimliği | Senaryo | Beklenen sonuç |
|---|---|---|
| TC-DUEL-022 | Kullanıcı soru başladıktan 10 saniye sonra uygulamayı kapatır ve 35 saniye sonra döner | Zamanlayıcı sıfırlanmaz; geçerli cevap yoksa soru boş kabul edilir. |
| TC-DUEL-023 | Kullanıcı bağlantı geri geldiğinde henüz sona ermemiş düellosuna döner | Geçerli oturum durumundan devam edebilir. |
| TC-DUEL-024 | Kabul edilmiş lig düellosunda son tarihte A tamamladı, B tamamlamadı | A hükmen kazanır ve +3 LP; B 0 LP. |
| TC-DUEL-025 | İki taraf da çözüm son tarihinde tamamlamadı | Düello iptal edilir; LP yok. |
| TC-DUEL-026 | Arkadaş düellosunda bir taraf hükmen kazanır | LP değişmez. |
| TC-DUEL-027 | Davet kabul edilmeden sona erdi; gönderen kendi çözümünü tamamladı | Davet iptal edilir; LP yok. |

## 9. Lig eşleştirmesi — onaylanan kurallar

| Kimlik | Gereksinim / iş kuralı |
|---|---|
| FR-DUEL-008 | Kullanıcı “Rakip bul” aksiyonu ile lig eşleşme kuyruğuna katılabilmelidir. |
| FR-DUEL-009 | Eşleşme oluşturulduğunda her iki kullanıcıya bildirim gönderilmelidir. |
| BR-DUEL-030 | Rakip aynı ligdeki uygun gerçek kullanıcılar arasından seçilir; kullanıcı kendisiyle eşleştirilemez. |
| BR-DUEL-031 | Diğer koşulları sağlayan alternatif rakip varsa son 24 saat içinde karşılaşılmış rakip tekrar seçilmez. |
| BR-DUEL-032 | Her kullanıcının aynı anda en fazla bir aktif lig düellosu bulunabilir. |
| BR-DUEL-033 | Uygun rakip yoksa kullanıcı eşleşme kuyruğunda bekler; sahte kullanıcı veya bot rakip üretilmez. |
| BR-DUEL-034 | Lig eşleşmesi kurulduktan sonra her iki katılımcının çözüm süresi eşleşme anından itibaren 24 saattir. |

Kuyruktaki kullanıcılar için eşleşme iptali, kuyruk kaydının son kullanma süresi, adayların kesin ders uygunluğu, aynı anda gelen eşleşme taleplerinin atomik işlenmesi ve lig değişikliği güvenilir backend sözleşmesinde tanımlanacaktır.

| Test kimliği | Senaryo | Beklenen sonuç |
|---|---|---|
| TC-DUEL-028 | Uygun rakip bulunmuyor | Kullanıcı kuyrukta kalır; sahte rakip oluşturulmaz. |
| TC-DUEL-029 | Sistemde iki farklı ligden kullanıcı bekliyor | Farklı ligler arasında eşleşme oluşturulmaz. |
| TC-DUEL-030 | Aday kayıt kendisine ait | Eşleşme reddedilir. |
| TC-DUEL-031 | Son 24 saatte aynı rakiple karşılaşılmış, başka uygun rakip var | Alternatif rakip tercih edilir. |
| TC-DUEL-032 | Kullanıcının aktif lig düellosu bulunuyor | İkinci aktif lig düellosu oluşturulmaz. |
| TC-DUEL-033 | Geçerli eşleşme kurulur | Her iki kullanıcı bildirim alır ve ortak 24 saatlik çözüm süresi başlar. |

## 10. Düello soru seçimi ve sonuç inceleme

Proje sahibinin soru seçimi önerisinden sonraki devam yönlendirmesi, aşağıdaki kuralların kabulü olarak yorumlanmıştır.

| Kimlik | Gereksinim / iş kuralı |
|---|---|
| FR-DUEL-010 | Davet veya lig eşleşmesi talebi oluşturulurken bir ders seçilmelidir. |
| FR-DUEL-011 | Nihai düello sonucu üzerinden soru dökümü ve onaylı açıklamalar incelenebilmelidir. |
| BR-DUEL-035 | Arkadaş düellosunda dersi davet gönderen seçer; ligde adaylar aynı dersi seçmiş olmalıdır. |
| BR-DUEL-036 | Soru havuzu, seçilmiş dersin tüm konularındaki uygun yayınlanmış sorularla sınırlıdır. |
| BR-DUEL-037 | Önce iki katılımcının da daha önce cevaplamadığı sorular seçilir; yeterli değilse seçili dersten daha önce cevaplanmış sorularla tamamlanır. |
| BR-DUEL-038 | Seçili derste 5 benzersiz uygun soru bulunmuyorsa düello oluşturulmaz. |
| BR-DUEL-039 | Her iki kullanıcıya aynı 5 soru, aynı soru versiyonları, aynı sıra ve aynı seçenek sırası sunulur. |
| BR-DUEL-040 | Doğru cevaplar ve açıklamalar nihai düello sonucu oluşturulmadan düello akışında açılmaz. |

Seçim, iki katılımcının geçmişi karşılaştırılarak güvenilir backend tarafında gerçekleştirilir. Onaylanan kural: normal yayın düzeltmesi sabit oturum referanslarını değiştirmez; hatalı sabit soru sürümü geri çekildiğinde henüz RESOLVED olmamış düello iptal edilir, taraflara LP/win/loss verilmez. Önceden sonuçlanmış düellonun puanı ve sonucu değişmez (PDD-11 Bölüm 12.7). Bir kez cevaplamış ve iki tarafça cevaplanmış adayların kesin önceliği, eşitlik ve test rastgeleliği teknik dokümanda tanımlanacaktır. Yanıt anahtarı ve açıklama aktif düellonun istemci verisinde bulunmamalıdır. Paylaşılan soru havuzunda daha önce bilinen veya başka kaynaklardan öğrenilen cevapları tamamen önlemek mümkün değildir; uygulama yalnızca aktif düello üzerinden erken ifşayı engeller.

| Test kimliği | Senaryo | Beklenen sonuç |
|---|---|---|
| TC-DUEL-034 | Aynı ligde olup farklı dersleri seçen iki kullanıcı var | Eşleştirilmez. |
| TC-DUEL-035 | Seçilen derste yalnız 4 uygun soru var | Düello oluşturulmaz; başka dersle tamamlanmaz. |
| TC-DUEL-036 | İki kullanıcı için de daha önce cevaplanmamış en az 5 uygun soru var | Seçilen 5 soru bu gruptan olur. |
| TC-DUEL-037 | Ortak cevaplanmamış sorular 3, toplam uygun soru 8 | 3 ortak yeni soru ve 2 uygun tekrar soru seçilir. |
| TC-DUEL-038 | İki katılımcı soru setini farklı zamanlarda açar | Soru ve seçenek sıraları aynıdır. |
| TC-DUEL-039 | Nihai sonuç oluşmadan açıklama/cevap istenir | Düello üzerinden erken erişim engellenir. |
| TC-DUEL-040 | Nihai sonuç oluştu | İzinli katılımcı soru dökümünü inceleyebilir. |

## 11. Aktif düello kısıtları ve kuyruk yaşam döngüsü

Proje sahibinin devam yönlendirmesi aşağıdaki önerilerin kabulü olarak yorumlanmıştır.

| Kimlik | Gereksinim / iş kuralı |
|---|---|
| FR-DUEL-012 | Kullanıcı eşleşme gerçekleşmeden önce lig eşleşme talebini iptal edebilmelidir. |
| BR-DUEL-041 | Her kullanıcı en fazla 3 aktif arkadaş düellosuna sahip olabilir. |
| BR-DUEL-042 | Her kullanıcı en fazla 1 aktif lig düellosuna sahip olabilir (BR-DUEL-032). |
| BR-DUEL-043 | Aynı iki kullanıcı arasında devam eden arkadaş düellosu bulunuyorsa yeni arkadaş düellosu daveti oluşturulamaz. |
| BR-DUEL-044 | Bekleyen lig eşleşme talebi, oluşturulmasından itibaren 24 saat içinde eşleşmemişse kapanır. |
| BR-DUEL-045 | Arkadaş düellosunda davet kabul edildiği andan başlayarak her iki katılımcının ortak bitiş zamanı 24 saat sonrasıdır; gönderen kabul öncesinde bitirdiyse yeniden çözmez. |
| BR-DUEL-046 | Düelloda çevrimdışı soru çözmeye izin verilmez. Bağlantı kaybı aktif sayaç veya çözüm son tarihini durdurmaz. |

Proje sahibi PDD-11 Bölüm 7 ile bekleyen giden davetin gönderenin üç arkadaş düellosu slotuna dahil edilmesini, gelen davetin alıcının slotunu ancak kabul edilince kullanmasını, göndericinin yalnız PENDING_ACCEPTANCE davetini geri çekebilmesini onaylamıştır. Aynı anda kabul/iptal/eşleşme yarışı güvenilir backend transaction ile korunur. Limitler Flutter buton kontrolüyle değil, güvenilir backend tarafından uygulanmalıdır. Lig eşleşme talebinin kapatılması (eşleşme yokken) LP değişikliği oluşturmaz.

| Test kimliği | Senaryo | Beklenen sonuç |
|---|---|---|
| TC-DUEL-041 | Kullanıcı 3 aktif arkadaş düellosuna sahip; dördüncü başlatılmak istenir | Limit nedeniyle reddedilir. |
| TC-DUEL-042 | Kullanıcıyla aynı rakip arasında devam eden arkadaş düellosu var | Yeni davet oluşturulmaz. |
| TC-DUEL-043 | Kullanıcı henüz eşleşmeden lig kuyruğunu iptal eder | Talep kapanır ve düello oluşturulmaz. |
| TC-DUEL-044 | Kuyrukta 24 saat eşleşme oluşmaz | Talep sona erer; LP verilmez. |
| TC-DUEL-045 | Arkadaş daveti kabul edildi; gönderen kendi çözümünü önceden bitirdi | Ortak 24 saatlik bitiş zamanı oluşur; gönderen tekrar çözmez. |
| TC-DUEL-046 | Cihaz çevrimdışı iken düello cevabı göndermeye çalışır | Çevrimdışı cevap kabul edilmez; güvenilir süre işlemeye devam eder. |

## 12. Açık kararlar

- Kullanıcı adı ile arama, davet güvenliği ve kuyruk yarış koşulları.
- Soru seçim önceliğinin kalan detayları, uygunluk/yayın durumu, onaylı geri çekmenin yarış/iptal ve inceleme teknik sözleşmesi.
- Arkadaş düellosu kapasitesinin kesin durum filtresi ve eşzamanlı davet/kabul yarış koşulları.
- Açık terk, yeniden bağlantı, güvenilir zaman ve geçişler; ortak 24 saatlik bitiş kuralı belirlenmiştir.
- Olağan olmayan sonuçlar, terk/süre aşımı istatistikleri, LP işlem sözleşmesi ve idempotent sonuçlandırma.
- Sonuçtan sonra AI erişimi, iptal edilen düellolarda inceleme erişimi.
- Yetkilendirme, zaman damgaları, bildirimin kaynağı ve sunucu veri sözleşmesi.

Bu doküman uygulama başlatma izni vermez.

### PDD-06 güvenlik uyumu

PDD-06 4–5: askıya alınan/silinen hesabın sonuçlanmamış düellosu veya daveti güvenilir şekilde CANCELLED/ACCOUNT_SUSPENDED veya ACCOUNT_DELETED; yeni sonuç/LP ve rekabet kazanımı yok. Önceki kesinleşmiş karşı tarafın kendi sonucu ve cevapları korunur; silinmiş rakibin eski kimliği ve kişisel skoru dönmez. 20/dk tam username araması, 10/saat yeni davet, mevcut aktif limitler ayrıca uygulanır (PDD-06 10.2).

### PDD-07 kalite uyumu

Gelen davetler 20/sayfa, incomingCursor/incomingNextCursor ve ilgili güncel güvenli lobi item'ı; eski davet için bildirimden getDuelState ile yetkili detay (PDD-11 7.6/8.3). Kuyruk/bekleme 15 sn en sık, tek in-flight görünür poll; düello cevap/sync istemci beklemesi 5 sn, güvenilir sunucu 30 sn soru deadline değişmez. 50 eşzamanlı kullanıcı yük testi ve 1,5 sn warm p95 cevap hedefi PDD-07; gerçek ölçüm yok.
