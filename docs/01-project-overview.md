# 01 — Karine Mobile Proje Tanımı

| Alan | Değer |
|---|---|
| Doküman kimliği | PDD-01 |
| Sürüm | 0.10 |
| Durum | DRAFT — proje sahibi incelemesi gerekli |
| Repo | https://github.com/alibbalci/karineappmobil |

## 1. Problem ve amaç

Karine Mobile, Hukuk Mesleklerine Giriş Sınavı'na (HMGS) hazırlanan kullanıcıların hukuk soruları çözmesine, ilerlemesini takip etmesine ve rekabetçi öğrenme yoluyla düzenli çalışma alışkanlığı kazanmasına yönelik bir Flutter uygulamasıdır.

Proje aynı zamanda mobil uygulama geliştirme dersi için PDD yaklaşımının somut bir uygulamasıdır. Çalışan ürün kadar, gereksinimlerden promptlara ve kabul testlerine uzanan geliştirme geçmişi de teslimin parçasıdır.

## 2. İhtiyaç duyulan sistem sınırları

| Bileşen | Sorumluluk | Bu repo |
|---|---|---|
| Karine Mobile | Kullanıcının çalışma, düello, lig ve profil deneyimi | Evet |
| Karine İçerik Stüdyosu | Mevcut soru üretme ve içerik inceleme/onaylama akışı | Hayır |
| Karine Admin Web | Kullanıcı, lig, düello, şikâyet ve sistem yönetimi | Hayır; ayrı proje |
| Firebase | Kimlik doğrulama, veri, iş kuralları ve erişim kontrolü | Mobil için gereken yapılandırma ve ortak sözleşmeler |

İçerik Stüdyosu yeniden geliştirilmeyecek. Onaylanan davranış: İçerik Stüdyosu'nda gerçekten yayınlanmış soru otomatik olarak güvenilir yayın servisiyle mobil soru havuzuna aktarılır; ikinci App Admin onayı yoktur. Mevcut motorun gerçek API/şema uyumluluğu ve hata telafisi entegrasyon öncesinde doğrulanacaktır. APP_ADMIN kullanıcı yönetiminde ad, soyad ve e-posta görebilir; e-posta Firebase Auth kaynağından yetkili backend DTO ile döner. Mobil istemci, taslak veya reddedilmiş soru içeriğini alamamalıdır. Admin Web soru üretme ve inceleme işlerini tekrar etmez.

## 3. Kararlaştırılmış yönelim

- Mobil teknoloji: Flutter/Dart.
- Backend altyapısı: Firebase (Authentication, Cloud Firestore, Cloud Functions ve Security Rules dahil; Storage ve Cloud Messaging ihtiyaca göre).
- Veri modeli: Cloud Firestore'da koleksiyon ve dokümanlar.
- İlk sürümde kimlik doğrulama e-posta ve şifre ile gerçekleştirilir. Google ve Apple ile giriş sonraki sürümlere bırakılmıştır.
- İlk sürümde standart ücretsiz kullanım bulunur; premium üyelik ve ödeme işlemleri ilk sürüm kapsamı dışındadır. Kullanıcı rolü ile üyelik planı ayrı kavramlardır.
- Firebase ile haberleşen gerçek online uygulama; sadece yerel mock veriler teslim sayılmaz.
- Görsel ve işlevsel başlangıç referansı: mevcut `Karine.html` prototipi.
- Uygulama yöneticisi paneli ayrı web uygulamasıdır; mobilin içine kapsamlı admin paneli eklenmez.
- Geliştirme yöntemi: gereksinim önce, ayrıntılı uygulama promptu sonra, kod ve test en son.

Sunucu tarafı güvenlik kuralları, kritik hesaplama ve yetki kontrolleri Flutter istemcisinin doğruluğuna güvenmemelidir.

## 4. İlk ürün kapsamı

Prototipteki kullanıcı akışları aşağıdaki modüller için referanstır. Ekran durumları ve örnek sabitler, ayrı inceleme yapılmadan kalıcı iş kuralı kabul edilmez.

| Modül | Prototipte gösterilen işlev |
|---|---|
| Authentication | Açılış, giriş, kayıt, oturumdan çıkma |
| Ana sayfa | Ders ilerlemesi, düello özeti, yarım kalan çalışmaya dönüş |
| Soru çözümü | Ders/konu seçimi, 5 veya 10 soru, cevap kilitleme, boş bırakma, açıklama, sonuç ve inceleme |
| Düello | Davet, ligden rakip, aynı soruları farklı zamanlarda çözme, soru başına 30 saniye, bekleme ve karar |
| Lig | Haftalık sıralama, puan, terfi |
| Profil | Özet istatistikler, unvan yolculuğu ve çıkış |
| Başarılar | Rozet vitrini, kazanım ilerlemesi |
| AI açıklama | Cevap kilitlendikten sonra soru hakkında ek açıklama |
| Sistem durumları | Yükleniyor, boş, hata, çevrimdışı, güncelleme gerekli |

Önceki kapsamın ayrı Vaka modülü, 20 soruluk oturum ve prototip dışı özellikleri şu an bu sürüme eklenmez. Yeni kapsam kararıyla tekrar değerlendirilebilir.

## 5. UI referansının kullanımı

`Karine.html` bir HTML/CSS/JavaScript prototipidir, Flutter uygulaması veya çalışan Firebase entegrasyonu değildir. İçinde temsili profil, skor, rakip, soru ve yapay zekâ yanıtları mevcuttur.

Prototipte 25 önizleme seçeneği vardır. Aynı ekranın farklı durumları (ör. cevap seçili, kilitli; düello sonucu galibiyet/beraberlik/mağlubiyet) farklı ekran sayılmayabilir. Ayrı ekran envanteri, gerçekten farklı ekranların kullanım amacını, rotasını, erişim rolünü ve kabul kriterini tanımlayacaktır.

Tasarım; hukuk temalı koyu yeşil, krem ve bakır tonlarını, mevcut navigasyonu ve görsel hiyerarşiyi referans alır. Tasarım tokenları, bileşen ölçüleri ve ekran akışları [PDD-05 v1.0](05-ui-ux-guidelines.md) ile proje sahibi tarafından 27 Aralık 2026 tarihinde onaylandı. 26 bağımsız ekran ve 183 aday UI kabul testi tanımlandı; bunlar çalışan uygulama/test kanıtı değildir. Başlangıç PR'ında HTML yüklenmemişti. PDD-05 hazırlığında proje sahibinin sağladığı özgün HTML, altı logo varyantı ve üç PNG görsel yerel [tasarım referansı](design-reference/README.md) dizinine birebir aktarılmıştır. 27 Aralık'ta iletilen ek SVG, WebP ve açılış animasyonları da [ek marka manifestinde](design-reference/supplied-brand-manifest.json) kayıtlıdır. [PDD-05](05-ui-ux-guidelines.md) bunları görsel referans olarak kullanır; demo içerik çalışma zamanı verisine taşınmaz. Proje sahibi 27 Aralık 2026 tarihinde özgün HTML ve marka/görsel varlıkların herkese açık GitHub reposunda paylaşılmasını ayrıca onayladı. Üretimde font/görsel lisansı ve dağıtım uyumluluğu ayrıca doğrulanacaktır.

## 6. Ders gereksinimleri ve doğrulama

| Gereksinim | Kabul için kanıt |
|---|---|
| Flutter/Dart | Hedef cihaz/emülatörde çalışan uygulama |
| En az 15 anlamlı tablo/koleksiyon | Onaylı Firestore veri modeli, alanlar, ilişkiler, test verisi ve kullanımlar |
| En az 15 farklı ekran | Ekran envanteri, navigasyon ve çalışan ekran gösterimi |
| Online backend | Firebase ile gerçek online işlemler ve entegre test |
| Authentication | Kayıt, giriş, çıkış, korumalı akış, oturum doğrulama |
| Authorization | Varsayılan kapalı erişim kuralları ve pozitif/negatif yetki testleri |
| Çoklu rol | Rol bazlı ekran/menü ve işlem izinleri; merkezi güvenlik kontrolleri |
| Android veya iOS | En az bir platformda temel kullanıcı senaryoları |
| PDD | Sürümlenmiş gereksinimler, görev promptları, testler ve PR kayıtları |

## 7. Açık kararlar (uygulama öncesi netleştirilecek)

| Kimlik | Konu | Açıklama |
|---|---|---|
| Q-001 | Mobil rolleri | İlk sürümde standart mobil kullanıcı (USER) ve ayrı web yöneticisi (APP_ADMIN) yönelimi kabul edilmiştir. İçerik stüdyosu rolleri ayrı sistem sorumluluğudur. Mobilde çoklu rol ders şartını bu ayrımın karşılayıp karşılamadığı öğretim elemanı tarafından doğrulanmalıdır; FREE ve gelecekteki PREMIUM üyelik planları admin rolü değildir. |
| Q-002 | Flutter mimarisi | Katmanlar, state management, navigasyon, DI ve dosya isimleri |
| Q-003 | Firebase ortamı | Geliştirme/test/prod, Blaze gereksinimi, faturalama, emülatör |
| Q-004 | Veri modeli | [PDD-04](04-database-design.md): 31 kök + 5 alt koleksiyon türü tasarlandı, mantıksal kapsam ve politikalar onaylandı. Fiziksel Firestore, kesin API/Rules/indeks ve test sözleşmeleri açık. |
| Q-005 | Soru akışı | Soru seçimi, açıklama anı, boş cevap, kaldığı yerden devam ve yetersiz havuz davranışı |
| Q-006 | Düello | Davetin geçerliliği, zamanlama ve sona erme, adalet, terk ve sonuç hesaplama |
| Q-007 | Lig/başarı | LP, terfi/düşme, haftalık kapanış, unvan ve rozet ölçütleri |
| Q-008 | AI açıklama | Sağlayıcı, güvenlik, kota, doğruluk sınırları, kaynak ve hata davranışı |
| Q-009 | Ekran envanteri | PDD-05 v1.0: 26 bağımsız ekran tasarımı onaylandı. Çalışan ekranların test ve ders teslim kanıtı açık. |
| Q-010 | Platform | Android ve iOS hedefi onaylandı; ilk geliştirme ve testler Android üzerinde yürütülecek. iOS platform doğrulaması ayrıca yapılacaktır. |
| Q-011 | İçerik entegrasyonu | Mevcut motorun veri biçimi, onay durumu ve güvenli yayın mekanizması |
| Q-012 | Uygulama yönetimi | Web panelinin yeri, veri sınırı, yetkileri ve ayrı teslim kapsamı |
| Q-013 | Authentication | PDD-06: rol, kayıt, doğrulama, silme, Rules, avatar, offline ve operasyonel güvenlik kararları onaylandı; test/uygulama kapıları açık |

Bu dosya detaylı iş kuralları, API sözleşmeleri veya veri şeması yerine geçmez. Açık kararlar tamamlandıkça ilgili PDD dokümanları ayrı PR'larda geliştirilir.
