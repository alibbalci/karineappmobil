# AI Destekli Soru Açıklaması — Modül Gereksinimleri

| Alan | Değer |
|---|---|
| Doküman kimliği | MOD-AI |
| Sürüm | 0.6 |
| Durum | DRAFT — temel kapsam ve entegrasyon onaylandı; teknik sözleşmeler açık |
| Referanslar | PDD-01, MOD-PRACTICE, MOD-DUEL, Karine.html |

## 1. Amaç

Kullanıcının çözdüğü hukuk sorusunun onaylı açıklamasını anlamasına yardımcı olan, kapsamı sabit seçeneklerle sınırlandırılmış AI destekli öğrenme özelliği. AI çıktısı, içerik stüdyosunun onayladığı soru açıklaması yerine geçmez.

## 2. Etkileşim kapsamı — onaylanan karar

| Kimlik | Gereksinim / iş kuralı |
|---|---|
| FR-AI-001 | Kullanıcı, önceden tanımlanmış açıklama seçeneklerinden birini seçerek AI açıklaması isteyebilmelidir. |
| BR-AI-001 | İlk sürümde serbest metinle AI soru sorma, özel prompt gönderme veya sohbet alanı bulunmaz. |
| BR-AI-002 | Kullanıcıdan gelen açıklama talebi yalnız izin verilen seçenek kodlarından biri olmalıdır; rastgele metin veya yeni seçenek backend tarafından kabul edilmez. |

Bu karar prototipteki özel soru/metin girişi davranışının yerine geçer. UI, serbest metin girişini ve gönder butonunu göstermemelidir.

## 3. Onaylanan seçenekler ve günlük hak

| Seçenek | Amaç |
|---|---|
| Maddeyi sade anlat | Onaylı dayanak/açıklamayı basitleştirme |
| Bu cevap neden doğru? | Doğru seçeneğin gerekçesini öğretme |
| Örnek olayla açıkla | Konunun anlaşılması için özgün varsayımsal örnek |

| Kimlik | Gereksinim / iş kuralı |
|---|---|
| BR-AI-003 | İlk sürümde izinli üç seçenek: “Maddeyi sade anlat”, “Bu cevap neden doğru?” ve “Örnek olayla açıkla”. |
| BR-AI-004 | Her seçenek için güvenilir backend tarafında sabit ve sürümlenmiş prompt şablonu kullanılır. |
| BR-AI-005 | Standart kullanıcının günlük AI açıklama hakkı 5'tir. |

İzinli seçenek kodları, prompt girdileri, kullanıcıya dönen yanıt formatı, günlük hak sıfırlama saati, tekrar açıklama ve başarısız isteklerin kota davranışı ayrıca kesinleştirilecektir.

## 4. Kota, yeniden kullanım ve erişim — onaylanan kurallar

| Kimlik | Gereksinim / iş kuralı |
|---|---|
| FR-AI-002 | Kullanıcı kalan günlük AI açıklama hakkını görebilmelidir. |
| BR-AI-006 | Yeni ve başarılı AI açıklaması oluşturulduğunda günlük haktan 1 düşülür. |
| BR-AI-007 | Aynı soru ve aynı açıklama seçeneği için kullanılabilir kayıtlı açıklama varsa bu yanıt yeniden kullanılır ve haktan düşülmez. |
| BR-AI-008 | Başarısız AI/API işlemi kullanım hakkını tüketmez. |
| BR-AI-009 | Günlük hak sıfır olduğunda yeni açıklama oluşturulamaz; mevcut uygun kayıtlı açıklama yeniden gösterilebilir (BR-AI-007). |
| BR-AI-010 | Günlük 5 açıklama hakkı yeni takvim günü 00.00'da yenilenir. Karine'nin diğer günlük metrikleriyle uyumlu zaman dilimi Europe/Istanbul'dır. |
| BR-AI-011 | Bireysel soruda geçerli cevap kilitlendikten veya soru boş olarak kilitlendikten sonra AI açıklaması kullanılabilir. |
| BR-AI-012 | Tamamlanmış/sonuçlanmış düellonun izinli soru incelemesinde AI açıklaması kullanılabilir; aktif düelloda yasaktır. |
| BR-AI-013 | AI açıklaması onaylı soru içeriği ve kaynak açıklamasına dayanmalıdır; doğrulanmamış kanun veya kaynak uydurması kabul edilebilir çıktı değildir. |

Onaylanan ortak üretim (PDD-11 Bölüm 10): farklı yetkili kullanıcılar aynı soru sürümü/seçenek/prompt sürümündeki tek geçerli açıklamayı paylaşabilir. Eşzamanlı cache miss tek üretim başlatır; yalnız başarılı üretimin sahibi 1 hak tüketir. Diğer bekleyen kullanıcılar hak kaybetmez. Gece yarısını aşan üretim, sunucunun ilk rezervasyonu aldığı Türkiye gününe yazılır.

Kota eşzamanlı isteklerle aşılamamalıdır ve aynı isteğin tekrar gönderilmesi ikinci tüketim oluşturmamalıdır. Önbellek geçerliliği (soru versiyonu, prompt versiyonu ve seçenek), güvenilir gün sınırı, başarısız istek rezervasyonunun iadesi ve sonuçların doğrulanması teknik tasarımda kesinleştirilir. AI modelinin doğruluğu garanti edilemez; kaynak-temelli prompt, çıktı inceleme ve yetersiz bilgi durumunda güvenli fallback tanımlanmalıdır.

## 5. Sağlayıcı, veri sınırı ve çıktı politikası — onaylanan kurallar

| Kimlik | Gereksinim / iş kuralı |
|---|---|
| BR-AI-014 | AI açıklama sağlayıcısı OpenAI API'dir; talepler Firebase Cloud Functions üzerinden yürütülür. |
| BR-AI-015 | OpenAI API anahtarı mobil uygulamada, public repoda veya istemciye dönen veride bulunamaz; yalnız güvenilir backend sır yönetimiyle tutulur. |
| BR-AI-016 | Kullanıcının e-posta, kimlik bilgileri veya kişisel profil verileri AI sağlayıcısına gönderilmez. |
| BR-AI-017 | Sağlayıcıya gönderilen görev bağlamı ilgili soru, seçenekler, onaylı açıklama/kaynak ve izinli açıklama türü ile sınırlıdır. |
| BR-AI-018 | Çıktı Türkçe, anlaşılır ve eğitim amaçlı olmalıdır. |
| BR-AI-019 | Kaynak yetersizse yanıt bunu belirtmeli; doğrulanmamış bilgiyi kesin bir kanun hükmü veya onaylı açıklama gibi sunmamalıdır. |

Model, token sınırı, sağlayıcı maliyeti, prompt şablonlarının kesin metni, hata/fallback formatı ve doğrulama stratejisi teknik tasarım aşamasında belirlenecektir.

## 6. Önceki modül kısıtları ve açık teknik kararlar

- Aktif düelloda doğru cevap, açıklama ve AI yardımı kapalıdır (MOD-DUEL).
- Bireysel soru çözümünde cevap kilitlenmeden AI kapalıdır (MOD-PRACTICE).
- Cloud Functions üzerinden kesin entegrasyon sözleşmesi, kesin hata durumları ve iptal edilmiş düello incelemesi açık teknik kararlardır. Boş cevap ve tamamlanmış düello inceleme erişimi Bölüm 4 ile onaylandı.
- Bir yapay zekâ sağlayıcısının gizli anahtarı istemciye gönderilemez.
- Onaylı kaynak bilgisi, güvenli çıktı sözleşmesi, hata/kota davranışı, tekrar talep, maliyet sınırı ve testler açık kararlardır.

| Test kimliği | Senaryo | Beklenen sonuç |
|---|---|---|
| TC-AI-001 | Kullanıcı AI kartını açar | Yalnız sistemin önceden belirlediği seçenekler etkileşimlidir. |
| TC-AI-002 | Kullanıcı serbest metin içeren istek gönderir | Talep kabul edilmez; sağlayıcı isteği başlatılmaz. |
| TC-AI-003 | Kullanıcı kilitlenmemiş bireysel soruda AI erişimi dener | Erişim yoktur. |
| TC-AI-004 | Aktif düelloda AI erişimi denenir | Erişim yoktur. |
| TC-AI-005 | Kilidi açılmış uygun soru için seçenekler çağrılır | Tam üç onaylı seçenek gösterilir. |
| TC-AI-006 | Günlük 5 AI açıklama hakkı tüketilmiş | Yeni kota tüketen açıklama talebi engellenir. |
| TC-AI-007 | İlk kez başarılı açıklama üretilir | Kalan hak 1 azalır. |
| TC-AI-008 | Aynı soru ve seçenek için geçerli kayıtlı açıklama var | Kayıtlı yanıt gösterilir; kota aynı kalır. |
| TC-AI-009 | Sağlayıcı isteği hata ile sonuçlanır | Kullanım hakkı tüketilmez. |
| TC-AI-010 | Türkiye saatiyle 00.00 geçildi | Yeni gün için 5 hak kullanılabilir. |
| TC-AI-011 | Bireysel soru boş olarak kilitlenir | AI seçenekleri açılabilir. |
| TC-AI-012 | Sonuçlanmış düellonun izinli soru incelemesi açılır | AI açıklama seçenekleri kullanılabilir. |
| TC-AI-013 | AI isteği için oluşturulan sağlayıcı payload incelenir | Kullanıcının e-posta, kimlik bilgisi ve kişisel profil verisi yoktur. |
| TC-AI-014 | Mobil kaynak ve derleme yapılandırması incelenir | OpenAI gizli anahtarı bulunmaz. |
| TC-AI-015 | Soru dayanağı yeterli değil | Yanıt bilgi sınırını belirtir veya güvenli fallback gösterilir; hayali kaynak kesin bilgi gibi kabul edilmez. |

Bu doküman uygulama başlatma izni vermez.

### PDD-07 kalite uyumu

İstek kabulü normal 10 sn istemci bekleme; AI PENDING yalnız görünür ekranda ≥2 sn poll, tek in-flight. 45 sn üretim lease, 60 sn request expiry, dış sağlayıcı I/O en fazla 30 sn ve kalan lease/expiry'den kısa. Kullanıcı kotası iadesi ayrı; dış sağlayıcı ücretini geri alma garantisi yok. Aynı işlem yeniden fiyat/kota tüketmez, yeni çağrı bilinçli kullanıcı aksiyonuna bağlı (PDD-07 3–4).
