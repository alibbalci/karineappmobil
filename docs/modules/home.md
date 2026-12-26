# Ana Sayfa — Modül Gereksinimleri

| Alan | Değer |
|---|---|
| Doküman kimliği | MOD-HOME |
| Sürüm | 0.7 |
| Durum | DRAFT — temel iş kuralları onaylandı; teknik sözleşmeler açık |
| Referanslar | PDD-01, PDD-04, MOD-AUTH, Karine.html |

## 1. Amaç

Oturumu açık, e-posta adresi doğrulanmış standart kullanıcının çalışma ve düello işlemlerine tek noktadan ulaşması, çalışma ilerlemesini ve lig durumunu görmesi.

## 2. Prototip kaynaklı ekran bölümleri

| Bölüm | Gösterilecek işlev |
|---|---|
| Karşılama | Kullanıcının adı |
| Düello kartı | Lig, sıralama, puan, terfiye ilerleme ve gelen davetler |
| Soru çöz | Ders/konu seçimi ekranına yönlendirme |
| Devam et | Yarım kalan soru oturumunu sürdürme |
| Derslerim | Ders bazlı ilerleme |
| Alt navigasyon | Ana sayfa, Soru çöz, Düello, Lig, Profil |

Bu bölüm `Karine.html` prototipinden türetilmiştir. Temsili sayılar, isimler ve süreler gerçek kullanıcı verisi olarak kullanılmaz.

## 3. Erişim ve başlangıç koşulu

- Ana sayfa korumalı bir mobil ekrandır.
- Geçerli kimlik doğrulama ve e-posta doğrulaması zorunludur (MOD-AUTH).
- Admin web paneli bu ekranın parçası değildir.
- Gerçek uygulama verileri online Firebase entegrasyonundan alınmalıdır. Loading/error/empty durumları UI ve backend sözleşmesinde tanımlanır.

## 4. Ders ilerlemesi — onaylanan kurallar

| Kimlik | Gereksinim / iş kuralı |
|---|---|
| FR-HOME-001 | Ana sayfa ders bazlı çalışma ilerlemesini göstermelidir. |
| BR-HOME-001 | Doğru veya yanlış cevaplanmış her farklı soru ilgili ders ilerlemesine bir soru olarak dahil edilir. |
| BR-HOME-002 | Boş bırakılmış ve cevaplanmamış sorular ilerlemeye dahil edilmez. |
| BR-HOME-003 | Daha önce cevaplanmış bir sorunun tekrar cevaplanması ilerleme sayacını artırmaz. |
| BR-HOME-004 | Hiç çalışılmamış aktif dersler de ders listesinde gösterilir. |
| BR-HOME-005 | İlerleme oranı ve cevap doğruluk oranı ayrı metriklerdir. |

**İlerleme oranı = (cevaplanan farklı soru sayısı / ilgili dersin toplam soru sayısı) × 100.**

Örnek: 200 sorudan 50 farklı soru cevaplanmışsa ilerleme %25'tir. Bu sorular yanlış veya doğru cevaplanabilir; doğruluk oranı ayrı hesaplanır.

| Test kimliği | Önkoşul | Beklenen sonuç |
|---|---|---|
| TC-HOME-001 | 200 sorudan 50 farklı soru cevaplanmış | İlerleme %25. |
| TC-HOME-002 | Yeni, daha önce cevaplanmamış bir soruya yanlış cevap verilmiş | Cevaplanan farklı soru sayısı 1 artar. |
| TC-HOME-003 | Daha önce cevaplanmış soruya tekrar cevap verilmiş | İlerleme sayısı aynı kalır. |
| TC-HOME-004 | Cevaplanmamış soru boş bırakılmış | İlerleme artmaz. |
| TC-HOME-005 | Aktif ders var, kullanıcı hiç soru cevaplamamış, dersin soru havuzu boş değil | Ders listelenir; ilerleme %0. |

Bu bölümün kesin kapsamı [PDD-04 Bölüm 15](../04-database-design.md) ile onaylandı: aktif uygun yayınlanmış sorular, yalnız farklı boş olmayan bireysel cevaplar, geri çekilmiş soru hariç, sunucu kabulünde güncelleme, aşağı yuvarlama ve boş havuzda %0. Düello cevapları bireysel ders ilerlemesini artırmaz. Projeksiyon mutabakatı ve offline kabul protokolü açık teknik karardır.

## 5. Yarım kalan soru oturumu — onaylanan kurallar

| Kimlik | Gereksinim / iş kuralı |
|---|---|
| FR-HOME-002 | Kullanıcı yeni bireysel soru oturumu başlatmak için ana sayfadan soru seçim ekranına ulaşabilmelidir. |
| FR-HOME-003 | Yarım kalan bireysel soru oturumu mevcutsa ana sayfada “Devam et” aksiyonu gösterilmeli ve kullanıcı kaldığı soruya yönlendirilebilmelidir. |
| BR-HOME-006 | Bir kullanıcı aynı anda en fazla bir aktif bireysel soru çözme oturumuna sahip olabilir. |
| BR-HOME-007 | Uygulama kapanıp açıldığında kaydedilmiş aktif oturum ve ilerlemesi korunmalıdır. |
| BR-HOME-008 | Aktif bireysel oturum bulunmadığında “Devam et” aksiyonu gösterilmemelidir. |
| BR-HOME-009 | Aktif oturum varken kullanıcı yeni oturum başlatmak isterse önceki oturuma devam etme veya onu sonlandırma seçenekleri sunulur. |
| BR-HOME-010 | Düello oturumları bireysel soru oturumu sınırlamasından bağımsızdır. |

İkinci bireysel oturum ilk oturum aktif kaldığı sürece başlatılamaz. Önceki oturumun sonlandırma durumu, cevapların kalıcılığı, senkronizasyonu, çoklu cihaz yarış koşulları ve devam edilecek soru indeksi Soru Çözümü modülü ve backend sözleşmesinde kesinleştirilmelidir.

| Test kimliği | Önkoşul / eylem | Beklenen sonuç |
|---|---|---|
| TC-HOME-006 | Aktif oturum yok; ana sayfa açılır | “Devam et” görünmez. |
| TC-HOME-007 | Aktif oturumda kullanıcı uygulamayı kapatır ve yeniden açar | Kaydedilmiş oturum korunur; “Devam et” görünür. |
| TC-HOME-008 | Kullanıcı “Devam et”e basar | Aktif oturumun kaydedilmiş soru konumu açılır. |
| TC-HOME-009 | Aktif oturum varken yeni bireysel oturum istenir | Mevcut oturuma dönüş veya sonlandırma seçeneği sunulur; ikinci aktif oturum oluşturulmaz. |
| TC-HOME-010 | Aktif bireysel oturum varken düello başlatılır | Bireysel oturum sınırı tek başına düelloyu engellemez. |

## 6. Ana sayfa düello kartı — onaylanan kurallar

| Kimlik | Gereksinim / iş kuralı |
|---|---|
| FR-HOME-004 | Ana sayfada kullanıcının ligi, lig puanı (LP), sırası, terfi ilerlemesi ve gelen davet sayısı gösterilir. |
| FR-HOME-005 | Düello kartının birincil aksiyonu kullanıcıyı düello lobisine yönlendirir. |
| BR-HOME-011 | Lig, LP, sıralama ve davet sayısı gerçek kullanıcı verilerinden alınır; temsili değer kullanılmaz. |
| BR-HOME-012 | LP ve sıralama Flutter istemcisinin kararıyla hesaplanmaz; güvenilir backend verisi kullanılır. |
| BR-HOME-013 | Gelen davet olmadığında buton metni “Düello lobisine git” olur. |
| BR-HOME-014 | Gelen davet varsa buton metni davet sayısını içeren “N tebligat · Düelloya git” olur; birden fazla davette kullanıcı lobide seçim yapar. |

Prototipin 5 soru ve 30 saniye/soru gösterimi Düello modülünün onaylı iş kurallarına bağlanacaktır. Davetlerin geçerli durumları MOD-DUEL, LP hesaplama ve sıra eşitliği MOD-LEAGUE dokümanlarına bağlıdır. Terfi yalnız haftalık grup sıralaması sonucunda gerçekleşir; sabit/anlık 21 LP eşiği kullanılmaz. Ana sayfadaki terfi ilerlemesinin kesin gösterim kuralı UI sözleşmesinde belirlenecektir.

| Test kimliği | Önkoşul / eylem | Beklenen sonuç |
|---|---|---|
| TC-HOME-011 | Kullanıcının geçerli gelen daveti yok | “Düello lobisine git” gösterilir. |
| TC-HOME-012 | Kullanıcının iki geçerli gelen daveti var | “2 tebligat · Düelloya git” gösterilir. |
| TC-HOME-013 | Birden fazla davet varken kart aksiyonuna basılır | Lobi açılır; kullanıcı davetlerden seçim yapabilir. |
| TC-HOME-014 | Kullanıcının güvenilir lig verisi yüklenir | Lig, sıra ve LP gerçek değerlerle gösterilir. |
| TC-HOME-015 | Flutter istemcisinde puan/sıra görüntüsü veya yerel veri değiştirilir | Sunucu tarafındaki lig puanı ve sıra değişmez. |

## 7. Ana sayfa veri durumları — onaylanan kurallar

| Kimlik | Durum / iş kuralı | Beklenen arayüz |
|---|---|---|
| FR-HOME-006 | Loading | İlk veriler hazırlanırken iskelet (skeleton) arayüzü gösterilir; gerçek veri gelmeden temsili skorlar gösterilmez. |
| FR-HOME-007 | Error | Veri yüklemesi başarısız olduğunda hata mesajı ve “Tekrar dene” aksiyonu gösterilir. |
| FR-HOME-008 | Empty | Veri bulunmadığında ilgili boş durum açıklaması gösterilir. |
| FR-HOME-009 | Success | Gerçek ve güncel kullanıcı verileri gösterilir. |
| FR-HOME-010 | Offline | Bağlantı yokken çevrimdışı uyarısı ve varsa son kaydedilmiş veriler gösterilir. Önbellekteki verilerin güncel olmadığı anlaşılır olmalıdır. |
| BR-HOME-015 | Offline yeni oturum | Yeni bireysel test ve yeni düello çevrimdışı başlatılamaz. |
| BR-HOME-016 | Offline oturuma devam | Aktif bireysel test ve devam etmek için gerekli soru verileri önceden cihazda kaydedilmişse devam edilebilir. Gerekli veri eksikse devam edilemez. |

Çevrimdışı oturumun cevap kaydı, senkronizasyon, tutarlılık, çıkışta önbellek temizleme ve yetki değişikliği davranışları Soru Çözümü, Authentication ve teknik mimari dokümanlarında kesinleştirilir. Bu kural çevrimdışı yeni düello başlatma hakkı vermez.

| Test kimliği | Önkoşul / eylem | Beklenen sonuç |
|---|---|---|
| TC-HOME-016 | Ana sayfanın ilk veri yüklemesi sürüyor | Skeleton gösterilir. |
| TC-HOME-017 | Veri yüklemesi hata ile sonuçlandı | Hata ve tekrar dene aksiyonu gösterilir. |
| TC-HOME-018 | Tekrar dene sonrası veri yüklemesi başarılı | Güncel veriler gösterilir. |
| TC-HOME-019 | İlgili veri kümesi boş | İlgili empty state gösterilir; sahte değer üretilmez. |
| TC-HOME-020 | Ağ yok, izinli kullanıcıya ait önceki veri bulunuyor | Çevrimdışı uyarısı ve kaydedilmiş veri gösterilir. |
| TC-HOME-021 | Ağ yok, yeni bireysel test veya düello başlatma isteği | Yeni oturum başlatılmaz. |
| TC-HOME-022 | Ağ yok; aktif bireysel test ve gerekli soru verileri cihazda | Kullanıcı mevcut teste devam edebilir. |
| TC-HOME-023 | Ağ yok; aktif test olsa bile gerekli soru verileri cihazda değil | Devam başlatılmaz; uygun açıklama gösterilir. |

## 8. Sonraki açık kararlar

- Lig/davet verilerinin kesin sözleşmesi ve güncellenme zamanı.
- Bireysel oturumdaki kesin kayıt noktaları, iptal/sonlandırma sonucu ve senkronizasyon sözleşmesi.
- Ders ilerlemesinin kalan teknik kuralları, ders listesi filtreleme ve sıralama.
- Loading/error/empty/offline kesin UI metinleri, kısmi veri hataları ve önbellek yaşam döngüsü.
- Kullanıcının verilerinin ne zaman yenileneceği.
- Ekran rota kimliği, kesin veri erişim sözleşmesi, ek entegrasyon testleri ve kesin UI metinleri.

Bu doküman uygulama başlatma izni vermez.
