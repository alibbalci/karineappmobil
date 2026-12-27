# Sistem Durumları ve İçerik Bildirimi — Modül Gereksinimleri

| Alan | Değer |
|---|---|
| Doküman kimliği | MOD-SYSTEM |
| Sürüm | 0.4 |
| Durum | DRAFT — temel sistem ve rapor iş kuralları belirlendi; teknik sözleşmeler açık |
| Referanslar | PDD-01, MOD-AUTH, MOD-HOME, MOD-PRACTICE, MOD-DUEL, MOD-AI, MOD-NOTIFICATION |

## 1. Amaç

Uygulamanın normal çalışma dışında karşılaşabileceği ağ, veri, sürüm, erişim ve bakım durumlarında tutarlı kullanıcı davranışları sağlamak; kullanıcıların hatalı soru veya AI açıklamasını güvenli şekilde bildirebilmesine olanak tanımak.

## 2. Sistem durumları — onaylanan kapsam

| Kimlik | Gereksinim / iş kuralı |
|---|---|
| FR-SYSTEM-001 | Loading durumunda skeleton veya uygun yükleniyor göstergesi gösterilir. |
| FR-SYSTEM-002 | Veri/işlem hatalarında anlaşılır Türkçe hata mesajı ve güvenli olduğu durumlarda “Tekrar dene” aksiyonu gösterilir. |
| FR-SYSTEM-003 | Empty durumda ilgili bölüm için uygun açıklama ve varsa yönlendirme sağlanır. |
| FR-SYSTEM-004 | Çevrimdışı bağlantı durumu kullanıcıya görünür biçimde bildirilir; izinli önbellek davranışı modül kurallarına bağlıdır. |
| FR-SYSTEM-005 | Minimum desteklenen sürümün altında çalışan uygulamada zorunlu güncelleme bilgisi ve engellenen yeni oturum işlemleri bulunur. |
| FR-SYSTEM-006 | Bakım modu aktifken kullanıcıya bakım durumu bildirilir. |
| FR-SYSTEM-007 | Hesabı askıya alınmış kullanıcı korumalı yeni işlem ve verilere yetkisiz erişemez. |
| BR-SYSTEM-001 | Minimum uygulama sürümü ve bakım modu, yetkili Karine Admin Web yönetimiyle güvenilir backend yapılandırmasından kontrol edilebilmelidir. |
| BR-SYSTEM-002 | Zorunlu güncelleme ve hesap askıya alma kontrolleri yalnızca UI düzeyinde uygulanmaz; ilgili backend güvenlik/işlem katmanında da korunur. |
| BR-SYSTEM-003 | Çevrimdışı yeni bireysel test/düello başlatılamaz; mevcut bireysel testin izinli çevrimdışı devamı MOD-HOME ve MOD-PRACTICE'a, aktif düello süreleri MOD-DUEL'e tabidir. |

Onaylanan bakım modu kuralı: yeni oturum, davet kabulü ve yeni eşleştirme engellenir; başlamış bireysel oturum ve kabul edilmiş/matched düello mevcut protokol güvenli olduğu sürece tamamlanabilir. Düello süresi durmaz; normal güvenilir deadline/sonuç işlemi devam eder (PDD-11 Bölüm 11.6). Zorunlu güncellemede mevcut oturuma devam ile bakımın diğer işlem sınıflarındaki ayrıntıları ayrıca kararlaştırılacaktır.

## 3. Hatalı içerik bildirimleri — onaylanan kapsam

| Kimlik | Gereksinim / iş kuralı |
|---|---|
| FR-SYSTEM-008 | Kullanıcı hatalı olduğunu düşündüğü bir soruyu bildirebilmelidir. |
| FR-SYSTEM-009 | Kullanıcı hatalı olduğunu düşündüğü AI açıklamasını bildirebilmelidir. |
| BR-SYSTEM-004 | Bildirim ilgili soru veya AI açıklamasıyla ilişkilendirilmeli ve güvenilir backend üzerinde saklanmalıdır. |
| BR-SYSTEM-005 | Kullanıcının bildirdiği içerik kendiliğinden değiştirilmez, yayınlanmaz veya onaylanmaz; ilgili yetkili yönetim incelemesine yönlendirilir. |

Mobil uygulamada rapor gönderme akışı bulunur; inceleme arayüzü ayrı web yönetim bileşenine aittir. Soru kaynağı içeriğine ilişkin raporun İçerik Stüdyosu ile APP_ADMIN arasında aktarım mekanizması ayrıca kararlaştırılacaktır.

## 4. İlk test senaryoları

| Test kimliği | Senaryo | Beklenen sonuç |
|---|---|---|
| TC-SYSTEM-001 | Veri henüz yükleniyor | Loading göstergesi görünür. |
| TC-SYSTEM-002 | Güvenli biçimde tekrar denenebilir işlem hatası | Türkçe hata mesajı/tekrar dene aksiyonu. |
| TC-SYSTEM-003 | İlgili veri kümesi boş | Empty state gösterimi. |
| TC-SYSTEM-004 | Ağ bağlantısı yok; yeni oturum istenir | Yeni oturum başlatılmaz ve çevrimdışı durumu gösterilir. |
| TC-SYSTEM-005 | Uygulama sürümü alt sınırın altında | Yeni oturum engellenir; güncelleme bilgisi görünür. |
| TC-SYSTEM-006 | Bakım modu aktif | Bakım bildirimi görünür. |
| TC-SYSTEM-007 | Askıya alınmış hesap korumalı işlem ister | Backend erişimi reddeder. |
| TC-SYSTEM-008 | Kullanıcı uygun bir soruyu hatalı olarak bildirir | İlişkili rapor kaydı oluşur; soru içeriği değişmez. |
| TC-SYSTEM-009 | Kullanıcı kendisine gösterilen AI açıklamasını bildirir | AI açıklamasıyla ilişkili rapor kaydı oluşur. |

## 5. Rapor türleri ve sistem kısıtlamaları

Proje sahibinin devam yönlendirmesi aşağıdaki önerilerin kabulü olarak yorumlanmıştır.

| Kimlik | Gereksinim / iş kuralı |
|---|---|
| FR-SYSTEM-010 | Rapor formu kullanıcıya belirlenmiş bir hata türü seçme ve isteğe bağlı ek açıklama yazma olanağı vermelidir. |
| BR-SYSTEM-006 | Hata türleri: hatalı soru metni, hatalı cevap anahtarı, yetersiz/hatalı açıklama, hatalı AI yanıtı ve diğer. |
| BR-SYSTEM-007 | Aynı kullanıcı aynı içeriği tekrar tekrar raporlayamamalıdır. Tekilleştirme anahtarı, sonraki sürümdeki içerik ve yeni kanıt politikası teknik tasarımda belirlenir. |
| BR-SYSTEM-008 | Askıya alınmış hesabın korumalı işlemleri engellenir. |
| BR-SYSTEM-009 | Zorunlu güncellemede yeni bireysel test ve yeni düello başlatılamaz. |
| BR-SYSTEM-010 | Bakım modunda yeni soru çözme veya düello oturumu oluşturulamaz. |
| BR-SYSTEM-011 | Var olan oturumun güvenli şekilde devam ettirilip ettirilemeyeceği güvenilir backend tarafından kontrol edilir; istemcinin UI tercihi bu kısıtlamayı geçersiz kılamaz. |

Rapor açıklaması boş olabilir. Maksimum uzunluk, içerik doğrulaması, rapor durumları ve yetkili inceleme yönlendirmesi daha sonra tanımlanacaktır.

| Test kimliği | Senaryo | Beklenen sonuç |
|---|---|---|
| TC-SYSTEM-010 | Kullanıcı hata türünü seçip ek açıklama yazmadan gönderir | Diğer validasyon şartları sağlanıyorsa rapor kabul edilebilir. |
| TC-SYSTEM-011 | Kullanıcı aynı içeriğe tekrar eşdeğer rapor gönderir | Tekrarlı rapor engellenir. |
| TC-SYSTEM-012 | Zorunlu güncelleme sırasında yeni bireysel test veya düello istenir | Yeni oturum oluşturulmaz. |
| TC-SYSTEM-013 | Bakım modu sırasında yeni bireysel test veya düello istenir | Yeni oturum oluşturulmaz. |
| TC-SYSTEM-014 | Kullanıcı mevcut oturuma dönüyor fakat backend devamı yasaklıyor | Devam engellenir; uygun durum açıklaması gösterilir. |

## 6. Açık kararlar

- Güncelleme, bakım, çevrimdışı devam, askıya alma ve oturumlar arası öncelik.
- Hata kodları, Türkçe mesaj eşlemesi, tekrar deneme ve güvenli logging.
- Rapor türlerinin kalıcı kodları, opsiyonel açıklamanın validasyonu, tekilleştirme anahtarı, durum takibi ve inceleme yetkisi.
- Admin yapılandırma sözleşmesi, sürüm karşılaştırması ve geri alma mekanizması.
- Durumların gerçek bağımsız ekran mı yoksa mevcut ekran durumu mu sayılacağı.

Bu doküman uygulama başlatma izni vermez.

### PDD-06 güvenlik uyumu

Güncel session/config ve kaynak yetkisi olmadan korumalı online erişim yok. Askıya alma ve silme sonrası yeni iş verisi yetkisi kapalı; eski cache anında uzaktan silinmiş sayılmaz, ağ dönüşünde önce guard. Askı/eksik profil/doğrulanmamış kendi hesabı için yakın reauth ile silme istisnası (PDD-06 5); yalnız mevcut izinli pratik offline PDD-06 8 sınırlarında.
