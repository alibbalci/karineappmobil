# Bildirimler — Modül Gereksinimleri

| Alan | Değer |
|---|---|
| Doküman kimliği | MOD-NOTIFICATION |
| Sürüm | 0.5 |
| Durum | DRAFT — temel bildirim kararları onaylandı; teknik sözleşmeler açık |
| Referanslar | PDD-01, MOD-HOME, MOD-DUEL, MOD-LEAGUE, MOD-PROFILE, MOD-ACHIEVEMENTS |

## 1. Amaç

Kullanıcıya kendi düello ve ilerleme olaylarını zamanında bildirmek, uygulama içi bildirim geçmişini göstermek ve ilgili korumalı kullanıcı akışına erişmesini sağlamak.

## 2. Kanal ve kullanıcı akışı — onaylanan kurallar

| Kimlik | Gereksinim / iş kuralı |
|---|---|
| FR-NOTIF-001 | Kullanıcı kendisine ait uygulama içi bildirim geçmişini görebilmelidir. |
| FR-NOTIF-002 | Kullanıcı uygun platform ve izin koşullarında Firebase Cloud Messaging (FCM) üzerinden cihaz bildirimi alabilmelidir. |
| FR-NOTIF-003 | Kullanıcı bildirime dokunduğunda ilgili uygulama ekranına yönlendirilebilmelidir. |
| BR-NOTIF-001 | Uygulama içi bildirim kaydı Firestore'da tutulur; FCM cihaz bildirimi ayrı kanaldır. |
| BR-NOTIF-002 | Telefon bildirimi izni kapatıldığında uygulama içi bildirim geçmişi ve ilgili olaylar korunur. |
| BR-NOTIF-003 | Bildirim hedefi açılırken geçerli kimlik, e-posta doğrulaması, rol ve veri sahipliği yeniden kontrol edilir. Bildirim erişim izni değildir. |

Onaylanan cihaz bildirimi içeriği: gerçek olay başlığı ve açıklaması FCM bildirimiyle telefona iletilir; yalnız genel bir "Yeni bildiriminiz var." mesajı gösterilmesi zorunlu değildir. Telefonun bildirim ve önizleme tercihleri korunur. Bildirim içeriği izinli olay bilgisiyle sınırlıdır; aktif düello cevapları veya özel hesap verileri gönderilmez. Onaylanan global push_token_bindings koleksiyonu (PDD-04 Bölüm 10.9) aynı FCM tokenının tek etkin UID/kuruluma bağlı kalmasını sağlar. Hesap değişiminde eski token bağını kaldırma ve hedef erişim kontrolü devam eder; gecikmiş, önceden gönderilmiş bildirimin metni geri alınamayabilir (PDD-11 Bölüm 11.4).

## 3. Onaylanan olaylar

Olay kodları veri sözleşmesi için önerilen teknik isimlerdir; olay kapsamı onaylanmıştır.

| Olay kodu | Tetik | Alıcı/hedef |
|---|---|---|
| DUEL_INVITE | Geçerli arkadaş düellosu daveti oluşturulur | Davet edilen; düello lobisi/davet |
| DUEL_INVITE_ACCEPTED | Davet kabul edilir | Davet gönderen; düello detayı |
| DUEL_INVITE_REJECTED | Davet reddedilir | Davet gönderen; düello detayı/lobi |
| RANKED_MATCH_FOUND | Geçerli lig eşleşmesi oluşturulur | İki katılımcı; düello detayı |
| DUEL_RESULT | Nihai düello kararı oluşur | İzinli katılımcılar; karar ekranı |
| DUEL_DEADLINE_REMINDER | Geçerli düello çözüm bitişinden 1 saat öncesi | İlgili kullanıcı; devam edilebilir düello |
| LEAGUE_PROMOTED | Kullanıcı dönem sonunda üst lige yükselir | Kullanıcı; lig ekranı |
| LEAGUE_DEMOTED | Kullanıcı dönem sonunda bir alt lige düşer | Kullanıcı; lig ekranı |
| TITLE_EARNED | Kullanıcı yeni unvan kazanır | Kullanıcı; profil/unvan |
| BADGE_EARNED | Kullanıcı yeni rozet kazanır | Kullanıcı; rozet vitrini |
| APP_ANNOUNCEMENT | Yetkili uygulama yöneticisi bir genel duyuru oluşturur | İzinli hedef kullanıcılar; duyuru/bildirim detayı |

Bildirimler güvenilir backend olaylarından türetilmelidir; mobil istemci diğer kullanıcılara keyfi bildirim oluşturamaz. Son tarih hatırlatma olayı, okunma durumu, hedef artık geçerli değilse yönlendirme, gönderim tekrarı ve cihaz token yaşam döngüsü ayrıntılı olarak belirlenecektir.

## 4. İlk test senaryoları

| Test kimliği | Senaryo | Beklenen sonuç |
|---|---|---|
| TC-NOTIF-001 | Geçerli arkadaş daveti oluşturulur | Davet edilene uygulama içi bildirim oluşur. |
| TC-NOTIF-002 | Davet kabul edilir | Gönderene doğru olay bildirimi ulaşır. |
| TC-NOTIF-003 | Davet reddedilir | Gönderene ret bildirimi oluşur. |
| TC-NOTIF-004 | Lig eşleşmesi kurulur | İki katılımcı için bildirim kaydı oluşur. |
| TC-NOTIF-005 | Nihai düello kararı oluşur | Yetkili kullanıcıların sonuç bildirimi oluşur. |
| TC-NOTIF-006 | Telefon bildirimi izni kapalı | Uygulama içi bildirim kaydı gözükür; cihaz bildirimi zorla gönderilmez. |
| TC-NOTIF-007 | Kullanıcı bildirime dokunur | Yetkisi varsa uygun hedefe yönlendirilir. |
| TC-NOTIF-008 | Bildirim hedefi başka kullanıcıya ait veya oturum yetkisiz | Hedef veri erişimi reddedilir. |
| TC-NOTIF-009 | Kullanıcı yeni rozet veya unvan kazandı | İlgili kazanım bildirimi oluşur. |
| TC-NOTIF-010 | Lig dönemi sonunda terfi/düşme gerçekleşti | Uygun lig bildirimi oluşur. |

## 5. Bildirim yaşam döngüsü — onaylanan kurallar

| Kimlik | Gereksinim / iş kuralı |
|---|---|
| FR-NOTIF-004 | Bildirim ikonunda okunmamış bildirim sayısı gösterilmelidir. |
| FR-NOTIF-005 | Kullanıcı tek bildirimi veya bütün kendi okunmamış bildirimlerini okundu olarak işaretleyebilmelidir. |
| FR-NOTIF-006 | Mobil uygulama, yetkili uygulama yöneticisi tarafından oluşturulan genel duyuruları alıp gösterebilmelidir. Duyuru oluşturma arayüzü ayrı admin web projesinin sorumluluğudur. |
| BR-NOTIF-004 | Bildirim seçildiğinde okundu olarak işaretlenir. |
| BR-NOTIF-005 | Bildirim geçmişi en yeni olaydan en eskiye sıralanır. |
| BR-NOTIF-006 | Uygulama içi bildirim geçmişinin saklama süresi 90 gündür. Sürenin kesin başlangıcı ve veri temizleme mekanizması teknik tasarımda belirlenir. |
| BR-NOTIF-007 | Düello bitişine bir saat kala yalnız geçerli düellosunu henüz tamamlamamış katılımcıya hatırlatma gönderilir. |
| BR-NOTIF-008 | Süresi dolmuş davet bildirimi açıldığında lobiye yönlendirilir ve davetin süresinin dolduğu açıklanır. |
| BR-NOTIF-009 | Aynı olay/alıcı için ikinci bildirim kaydı oluşturulmaz. Tekrarlanan backend olayları güvenli biçimde tekilleştirilir. |

Genel duyuru desteği proje sahibinin toplu onayına dahil olarak yorumlanmıştır. Standart kullanıcı duyuru oluşturamaz; duyuru yetkisi ayrı web panelinin sunucu tarafında tanımlanacaktır.

| Test kimliği | Senaryo | Beklenen sonuç |
|---|---|---|
| TC-NOTIF-011 | Kullanıcıya üç okunmamış bildirim var | Sayaç 3 gösterir. |
| TC-NOTIF-012 | Kullanıcı okunmamış bildirime dokunur | Bildirim okundu; sayaç 1 azalır. |
| TC-NOTIF-013 | Kullanıcı tümünü okundu işaretler | Kendi okunmamış bildirim sayısı 0 olur. |
| TC-NOTIF-014 | Birden çok geçmiş kaydı vardır | Yeni bildirim ilk sıradadır. |
| TC-NOTIF-015 | Bildirim saklama süresi dolmuştur | 90 günlük saklama politikasına göre geçmişten çıkarılır. |
| TC-NOTIF-016 | Geçerli düellonun son tarihine 1 saat kaldı; katılımcı A bitirmiş, B bitirmemiş | Yalnız B hatırlatma alır. |
| TC-NOTIF-017 | Kullanıcı süresi bitmiş davet bildirimini açar | Geçersiz düello açılmaz; lobi ve uygun açıklama gösterilir. |
| TC-NOTIF-018 | Aynı olay tekrar işlenir | Aynı alıcı için ikinci bildirim kaydı oluşmaz. |
| TC-NOTIF-019 | Yetkili yönetici genel duyuru yayınlar | İzinli mobil kullanıcılar duyuruyu alır; normal kullanıcı duyuru oluşturamaz. |

## 6. Açık kararlar

- Okunma zamanı, eşzamanlı sayaç güncellemesi ve toplu okundu işleminin kesin veri sözleşmesi.
- Tarih eşitliği, sayfalama, 90 günlük saklama temizliği ve kullanıcı tarafından silme politikası.
- Süresi bitmiş davet dışındaki silinmiş/kapanmış hedefler için kesin fallback.
- Bir saat kala hatırlatmada tamamlayan taraf ve tarih yarışı.
- FCM token yaşam döngüsü, tekrar gönderim, idempotency, push izinlerinin teknik uygulanması.
- Admin duyuru hedefleme, erişim sözleşmesi ve kullanıcı tercihleri.

Bu doküman uygulama başlatma izni vermez.

### PDD-06 güvenlik uyumu

PDD-06 Bölüm 8.5 ve 10.3: push gerçek başlığı/içeriği korunur; kayıt ve gönderimde güncel UID/installation/token bağı kontrol edilir. Offline logout anında eski sunucu bağını kaldırma/önceki OS push'ını geri çekme garantisi yok; sonraki oturumda eski özel hedef yeni hesaba açılmaz.
