# 02 — Fonksiyonel Gereksinimler

| Alan | Değer |
|---|---|
| Doküman kimliği | PDD-02 |
| Sürüm | 0.4 |
| Durum | DRAFT — fonksiyonel kararlar derlendi, inceleme ve teknik sözleşmeler bekleniyor |
| Referans | PDD-01, PDD-00, modül dokümanları |

## 1. Amaç ve kullanma kuralı

Bu belge Karine Mobile'ın ilk ürün kapsamı için fonksiyonel gereksinim kataloğudur. Modül dosyaları, ilgili gereksinimlerin kesin bağlamı, iş kuralları, test senaryoları, kullanıcı onayı ve açık kararların asıl kaynağıdır. Bu indeks modülün ayrıntılarını tekrar tanımlamaz. Gereksinim değiştiğinde hem modül kaynağı hem bu indeks ve ilgili test/prompt sözleşmeleri güncellenmelidir.

Proje sahibiyle doğrudan onaylanan kararlar ilgili modüllerde belirtilmiştir. Bazı “devam” yönlendirmeleri, son sunulan önerinin kabulü olarak yorumlanmış ve ilgili dokümanlarda açıkça etiketlenmiştir. Bu yorumlar ikinci PR incelemesinde doğrulanmalıdır. Henüz tamamlanmamış teknik kararlar veya kesinleşmemiş davranışlar, bir ajanın kendi takdirine bırakılmış uygulama talimatı değildir.

## 2. Modül envanteri

| Modül | Doküman | FR | BR | TC (taslak senaryo) |
|---|---|---:|---:|---:|

| Authentication | [authentication.md](modules/authentication.md) | 9 | 9 | 23 |
| Ana Sayfa | [home.md](modules/home.md) | 10 | 16 | 23 |
| Soru Çözümü | [practice.md](modules/practice.md) | 9 | 26 | 34 |
| Hukuk Düellosu | [duel.md](modules/duel.md) | 12 | 46 | 46 |
| Lig Sistemi | [league.md](modules/league.md) | 4 | 18 | 21 |
| Profil ve İstatistikler | [profile.md](modules/profile.md) | 10 | 16 | 16 |
| Unvan ve Rozetler | [achievements.md](modules/achievements.md) | 3 | 10 | 17 |
| AI Destekli Açıklama | [ai-explanation.md](modules/ai-explanation.md) | 2 | 19 | 15 |
| Bildirimler | [notifications.md](modules/notifications.md) | 6 | 9 | 19 |
| Sistem Durumları ve İçerik Bildirimi | [system-states.md](modules/system-states.md) | 10 | 11 | 14 |
| **Toplam** | **10 modül** | **75** | **180** | **228** |

Bu TC sayıları dokümante edilen senaryo kimlikleridir; kodlanmış veya başarıyla çalıştırılmış test sayısı değildir.

## 3. Gereksinim kataloğu

Aşağıdaki FR tanımları ilgili modül dosyasındaki gereksinim satırlarından derlenmiştir. BR ve TC ayrıntıları modül dosyalarında yer alır.

### 3.1. Authentication

Kaynak: [authentication.md](modules/authentication.md)

| Kimlik | Gereksinim |
|---|---|
| FR-AUTH-001 | İlk sürüm e-posta ve şifre ile kayıt/giriş yöntemini desteklemelidir. |
| FR-AUTH-002 | Kullanıcı başarılı giriş sonrasında kendi kimliğiyle korumalı uygulama işlevlerine erişebilmelidir. Kimliği doğrulanmayan istekler bu erişimi elde etmemelidir. |
| FR-AUTH-003 | Kullanıcı hesabından çıkış yapabilmelidir. |
| FR-AUTH-004 | Kullanıcı e-posta adresini doğrulamadan korumalı Karine Mobile işlevlerini kullanamamalıdır. |
| FR-AUTH-005 | Kullanıcı kayıt sırasında kendi benzersiz kullanıcı adını belirlemelidir. Sistem otomatik kullanıcı adı üretmemelidir. |
| FR-AUTH-006 | Kullanıcı şifresini unuttuğunda e-posta ile şifre sıfırlama işlemi başlatabilmelidir. |
| FR-AUTH-007 | Uygulama kapatılıp yeniden açıldığında geçerli oturum korunmalıdır. |
| FR-AUTH-008 | Kullanıcı hesap silme işlemini açıkça onaylamalı ve işlem öncesinde yeniden kimliğini doğrulamalıdır. |
| FR-AUTH-009 | Kullanıcı doğrulama bağlantısını yeniden göndermeyi talep edebilmelidir. |

### 3.2. Ana Sayfa

Kaynak: [home.md](modules/home.md)

| Kimlik | Gereksinim |
|---|---|
| FR-HOME-001 | Ana sayfa ders bazlı çalışma ilerlemesini göstermelidir. |
| FR-HOME-002 | Kullanıcı yeni bireysel soru oturumu başlatmak için ana sayfadan soru seçim ekranına ulaşabilmelidir. |
| FR-HOME-003 | Yarım kalan bireysel soru oturumu mevcutsa ana sayfada “Devam et” aksiyonu gösterilmeli ve kullanıcı kaldığı soruya yönlendirilebilmelidir. |
| FR-HOME-004 | Ana sayfada kullanıcının ligi, lig puanı (LP), sırası, terfi ilerlemesi ve gelen davet sayısı gösterilir. |
| FR-HOME-005 | Düello kartının birincil aksiyonu kullanıcıyı düello lobisine yönlendirir. |
| FR-HOME-006 | Loading | İlk veriler hazırlanırken iskelet (skeleton) arayüzü gösterilir; gerçek veri gelmeden temsili skorlar gösterilmez. |
| FR-HOME-007 | Error | Veri yüklemesi başarısız olduğunda hata mesajı ve “Tekrar dene” aksiyonu gösterilir. |
| FR-HOME-008 | Empty | Veri bulunmadığında ilgili boş durum açıklaması gösterilir. |
| FR-HOME-009 | Success | Gerçek ve güncel kullanıcı verileri gösterilir. |
| FR-HOME-010 | Offline | Bağlantı yokken çevrimdışı uyarısı ve varsa son kaydedilmiş veriler gösterilir. Önbellekteki verilerin güncel olmadığı anlaşılır olmalıdır. |

### 3.3. Soru Çözümü

Kaynak: [practice.md](modules/practice.md)

| Kimlik | Gereksinim |
|---|---|
| FR-PRACTICE-001 | Kullanıcı ders, konu (veya seçili dersin tüm konuları) ve hedef soru sayısı seçebilmelidir. |
| FR-PRACTICE-002 | İlk sürümde prototipteki 5 ve 10 soru seçimi referans alınır. |
| FR-PRACTICE-003 | Kullanıcı ekrandaki seçeneklerden birini seçebilmeli, seçimini onaylayabilmeli veya soruyu boş bırakabilmelidir. |
| FR-PRACTICE-004 | Kullanıcı cevap kilitlendikten sonra doğru cevabı ve onaylanmış açıklamayı görebilmelidir. |
| FR-PRACTICE-005 | Kullanıcı test sırasında üstteki geri aksiyonu ile ilerlemesini kaybederek değil, oturumu kaydederek ana sayfaya dönebilmelidir. |
| FR-PRACTICE-006 | Oturum tamamlandığında kullanıcı soruları ve açıklamalarını inceleyebilmelidir. |
| FR-PRACTICE-007 | Tamamlanmış oturumun sonuç ekranında doğru, yanlış, boş, toplam soru ve başarı oranı gösterilir. |
| FR-PRACTICE-008 | Sonuç ekranında soruların dökümü ve her sorunun değiştirilemeyen cevap/açıklama incelemesi bulunur. |
| FR-PRACTICE-009 | Tamamlanmış oturum sonuçları ilgili kullanıcının geçmişine ve istatistiklerine kaydedilir. |

### 3.4. Hukuk Düellosu

Kaynak: [duel.md](modules/duel.md)

| Kimlik | Gereksinim |
|---|---|
| FR-DUEL-001 | Kullanıcı düello lobisinden bir düello başlatabilmeli veya kendisine gelen davete erişebilmelidir. |
| FR-DUEL-002 | Katılımcılar farklı zamanlarda aynı düello oturumuna ait soruları çözebilmelidir. |
| FR-DUEL-003 | Katılımcı kendi çözümünü tamamladıktan sonra diğer tarafı bekleyebilmeli ve iki taraf tamamladığında kararı görebilmelidir. |
| FR-DUEL-004 | Kullanıcı arkadaşına kullanıcı adı üzerinden düello daveti gönderebilmelidir. |
| FR-DUEL-005 | Davet edilen rakip bir düello bildirimi almalı ve daveti kabul veya reddedebilmelidir. |
| FR-DUEL-006 | Kullanıcı lobiden arkadaş düellosu veya lig düellosu başlatabilmelidir. |
| FR-DUEL-007 | İki tarafın tamamladığı olağan düelloda sistem doğru cevap sayılarını karşılaştırarak sonucu hesaplamalıdır. |
| FR-DUEL-008 | Kullanıcı “Rakip bul” aksiyonu ile lig eşleşme kuyruğuna katılabilmelidir. |
| FR-DUEL-009 | Eşleşme oluşturulduğunda her iki kullanıcıya bildirim gönderilmelidir. |
| FR-DUEL-010 | Davet veya lig eşleşmesi talebi oluşturulurken bir ders seçilmelidir. |
| FR-DUEL-011 | Nihai düello sonucu üzerinden soru dökümü ve onaylı açıklamalar incelenebilmelidir. |
| FR-DUEL-012 | Kullanıcı eşleşme gerçekleşmeden önce lig eşleşme talebini iptal edebilmelidir. |

### 3.5. Lig Sistemi

Kaynak: [league.md](modules/league.md)

| Kimlik | Gereksinim |
|---|---|
| FR-LEAGUE-001 | Kullanıcı mevcut ligini, haftalık LP'sini, sıralamasını ve dönem bilgisini görebilmelidir. |
| FR-LEAGUE-002 | Kullanıcı terfi, düşme veya mevcut ligde kalma sonucunu dönem sonunda görebilmelidir. |
| FR-LEAGUE-003 | Kullanıcı dönem sonunda terfi veya düşme bildirimi alabilmelidir. |
| FR-LEAGUE-004 | Geçmiş haftaların lig sonuçları kayıt altında tutulmalıdır. |

### 3.6. Profil ve İstatistikler

Kaynak: [profile.md](modules/profile.md)

| Kimlik | Gereksinim |
|---|---|
| FR-PROFILE-001 | Kullanıcı profil ekranında kendi görünen adı, kullanıcı adı, lig, unvan ve performans özeti bilgilerini görebilmelidir. |
| FR-PROFILE-002 | Kullanıcı ayrıntılı bireysel çalışma istatistiklerini (toplam soru, doğru, yanlış, boş, başarı oranı, ders bazlı performans) görebilmelidir. |
| FR-PROFILE-003 | Kullanıcı düello istatistiklerini ve galibiyet, beraberlik, mağlubiyet sayılarını görebilmelidir. |
| FR-PROFILE-004 | Arkadaş ve lig düello istatistikleri ayrı türler olarak gösterilmelidir. |
| FR-PROFILE-005 | Kullanıcı önceki bireysel oturumların geçmişine ve izinli sonuç incelemesine ulaşabilmelidir. |
| FR-PROFILE-006 | Kullanıcı önceki düelloların geçmişine ve izinli sonuç incelemesine ulaşabilmelidir. |
| FR-PROFILE-007 | Kullanıcı unvan, rozet ve çalışma serisi (streak) ilerlemesini görebilmelidir. |
| FR-PROFILE-008 | Kullanıcı kendi profil/hesap ayarlarına ulaşabilmelidir. |
| FR-PROFILE-009 | Kullanıcı kendi ad ve soyadını düzenleyebilir. |
| FR-PROFILE-010 | Kullanıcı profil fotoğrafı ekleyebilir veya varsayılan avatar kullanabilir. |

### 3.7. Unvan ve Rozetler

Kaynak: [achievements.md](modules/achievements.md)

| Kimlik | Gereksinim |
|---|---|
| FR-ACH-001 | Kullanıcı mevcut unvanını ve sıradaki unvana ilerlemesini profilinde görebilmelidir. |
| FR-ACH-002 | Kullanıcı ilk sürümün altı rozetini, kazanım durumlarını ve ilerlemesini profil vitrininde görebilmelidir. |
| FR-ACH-003 | Rozet kazanıldığında kullanıcıya bildirim gönderilmelidir. |

### 3.8. AI Destekli Açıklama

Kaynak: [ai-explanation.md](modules/ai-explanation.md)

| Kimlik | Gereksinim |
|---|---|
| FR-AI-001 | Kullanıcı, önceden tanımlanmış açıklama seçeneklerinden birini seçerek AI açıklaması isteyebilmelidir. |
| FR-AI-002 | Kullanıcı kalan günlük AI açıklama hakkını görebilmelidir. |

### 3.9. Bildirimler

Kaynak: [notifications.md](modules/notifications.md)

| Kimlik | Gereksinim |
|---|---|
| FR-NOTIF-001 | Kullanıcı kendisine ait uygulama içi bildirim geçmişini görebilmelidir. |
| FR-NOTIF-002 | Kullanıcı uygun platform ve izin koşullarında Firebase Cloud Messaging (FCM) üzerinden cihaz bildirimi alabilmelidir. |
| FR-NOTIF-003 | Kullanıcı bildirime dokunduğunda ilgili uygulama ekranına yönlendirilebilmelidir. |
| FR-NOTIF-004 | Bildirim ikonunda okunmamış bildirim sayısı gösterilmelidir. |
| FR-NOTIF-005 | Kullanıcı tek bildirimi veya bütün kendi okunmamış bildirimlerini okundu olarak işaretleyebilmelidir. |
| FR-NOTIF-006 | Mobil uygulama, yetkili uygulama yöneticisi tarafından oluşturulan genel duyuruları alıp gösterebilmelidir. Duyuru oluşturma arayüzü ayrı admin web projesinin sorumluluğudur. |

### 3.10. Sistem Durumları ve İçerik Bildirimi

Kaynak: [system-states.md](modules/system-states.md)

| Kimlik | Gereksinim |
|---|---|
| FR-SYSTEM-001 | Loading durumunda skeleton veya uygun yükleniyor göstergesi gösterilir. |
| FR-SYSTEM-002 | Veri/işlem hatalarında anlaşılır Türkçe hata mesajı ve güvenli olduğu durumlarda “Tekrar dene” aksiyonu gösterilir. |
| FR-SYSTEM-003 | Empty durumda ilgili bölüm için uygun açıklama ve varsa yönlendirme sağlanır. |
| FR-SYSTEM-004 | Çevrimdışı bağlantı durumu kullanıcıya görünür biçimde bildirilir; izinli önbellek davranışı modül kurallarına bağlıdır. |
| FR-SYSTEM-005 | Minimum desteklenen sürümün altında çalışan uygulamada zorunlu güncelleme bilgisi ve engellenen yeni oturum işlemleri bulunur. |
| FR-SYSTEM-006 | Bakım modu aktifken kullanıcıya bakım durumu bildirilir. |
| FR-SYSTEM-007 | Hesabı askıya alınmış kullanıcı korumalı yeni işlem ve verilere yetkisiz erişemez. |
| FR-SYSTEM-008 | Kullanıcı hatalı olduğunu düşündüğü bir soruyu bildirebilmelidir. |
| FR-SYSTEM-009 | Kullanıcı hatalı olduğunu düşündüğü AI açıklamasını bildirebilmelidir. |
| FR-SYSTEM-010 | Rapor formu kullanıcıya belirlenmiş bir hata türü seçme ve isteğe bağlı ek açıklama yazma olanağı vermelidir. |

## 4. Modüller arası değişmez kurallar

- Yetki: doğrulanmış e-posta, hesap durumu ve veri sahipliği korumalı işlemlerde backend ile kontrol edilir.
- İçerik: mobil yalnız onaylanmış/yayınlanmış ve seçilmiş kapsamda uygun soruları kullanır. Bireysel testte eksik havuz başka konudan tamamlanmaz; düelloda beş soru şartı vardır.
- Oturum: en fazla bir aktif bireysel oturum; arkadaş/lig düello limitleri ayrıdır.
- Güvenilir sonuç: uygulama istemcisi LP, lig, unvan, sonuç, rol ve kota alanlarına keyfi yazamaz. Tekrar işlenen olay ikinci puan veya istatistik üretmez.
- Metrikler: benzersiz ders ilerlemesi, bireysel başarı, düello sonuçları, haftalık LP ve kalıcı unvan birbirinden farklı metriklerdir.
- Çevrimdışı: yeni test/düello başlatılmaz. Sadece önceden kaydedilmiş uygun bireysel çalışma, ilgili kararlar çerçevesinde devam edebilir.
- AI: sadece sabit seçenekler; aktifte doğru cevap/AI erken erişimi yok; OpenAI anahtarı ve kişisel veriler istemci/sağlayıcı sınırına uygun tutulur.
- Üyelik: ilk sürüm standart ve ücretsiz; sosyal giriş ve premium ödeme kapsam dışı.
- Yönetim: uygulama yönetimi ayrı web panelinde, soru üretimi ve onayı mevcut İçerik Stüdyosu'nda. Bu bileşenlere ait tüm kullanıcı arayüzleri bu mobil repo kapsamında geliştirilmiş sayılmaz.

## 5. Dersin proje gereksinimlerine karşı durum

| Kriter | Planlanan kanıt | Mevcut durum |
|---|---|---|
| En az 15 anlamlı tablo/koleksiyon | [PDD-04](04-database-design.md) veri sözlüğü, ilişkiler, CRUD ve kullanım eşlemesi | 30 kök + 5 alt koleksiyon türü mantıksal tasarımı onaylandı; uygulama ve test kanıtı yok |
| En az 15 farklı ekran | PDD-05 ekran envanteri, rota ve modül bağlantıları | Açık; prototip durumları ayrı ekran sayılmayacak |
| Online backend | Firebase entegrasyonu, Rules ve Functions testleri | Teknoloji seçildi; uygulama yok |
| Authentication ve Authorization | Auth modülü ve sunucu erişim matrisi | Fonksiyonel kapsam taslak; teknik sözleşme/test yok |
| Çoklu rol ve farklı erişim | Merkezi rol tanımı, mobil/web erişim matrisi, negatif test | **Açık uygunluk riski:** web admin ayrımı öğretim elemanı ile doğrulanmalı |
| Mobil platform | Android/iOS hedef cihaz senaryoları | İlk teslim platformu kesinleşmedi |
| PDD | Onaylı doküman sürümleri, ayrıntılı modül promptları, testler, commit ve PR geçmişi | Analiz taslakları derlendi; uygulama promptları henüz yok |

## 6. Mimari ve teknik tasarımdan önce açık konu incelemesi

1. Çoklu rol ödev şartının ayrı web admin mimarisi ile nasıl karşılanacağının doğrulanması.
2. Flutter katmanları, durum yönetimi, navigasyon, bağımlılık enjeksiyonu ve dosya sözleşmeleri.
3. Firebase ortam ayrımı, erişim/Rules, güvenilir Functions, emülatör, faturalama ve deployment politikası.
4. PDD-04 mantıksal veri modeli hazır; açık fiziksel indeks, güvenlik, CRUD/API, saklama ve silme uygulama sözleşmeleri tamamlanacak.
5. 15+ gerçek ekranın rota envanteri, UI tokenları, bileşenler, metinler ve durum geçişleri.
6. İçerik Stüdyosu ve Admin Web veri/API sınırları, onaylı soru aktarım protokolü.
7. Modül açık kararlarının tek tek kapatılması; özellikle zaman sınırları, yarış koşulları, hata/rollback, içerik versiyonu, önbellek, saklama ve kota.
8. Gereksinim-test izlenebilirliği, kesin test fixture'ları, test komutları, CI ve kabul kapıları.

Bu doküman ve bağlı modüller inceleme taslağıdır. Kod üretimi için ilgili teknik sözleşmeler, kabul kriterleri ve uygulama promptları onaylanmadan geliştirmeye başlanmaz.
