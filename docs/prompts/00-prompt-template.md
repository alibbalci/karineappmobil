# PDD Uygulama Promptu Şablonu

> Durum: DRAFT. Uygulama talimatı değil, gelecekteki görevler için şablon. Köşeli parantez içindeki alanlar onaylı dokümanlardan doldurulmadan bir ajana kodlama görevi olarak verilmez.

## 1. Kimlik ve bağlam

- Görev kimliği: PDD-[MOD]-[NNN]
- Başlık: [tek hedef]
- Prompt sürümü: [sürüm]
- Başlangıç commit'i: [SHA]
- Branch: [feature/fix/test/...]
- Önkoşullar: [tamamlanmış görevler ve kontrol komutları]
- Referanslar: [dosya yolu, bölüm, sürüm, gereksinim kimlikleri]
- İlgili ADR: [kimlikler]

## 2. Ajanın görevi

[İstenen somut çıktı ve kullanıcı açısından beklenen davranış.]

## 3. Kesin kapsam

- Yapılacaklar: [numaralı, doğrulanabilir liste]
- Yapılmayacaklar: [özellikle ilişkili ancak bu göreve dahil olmayan işler]
- Değiştirilebilir dosyalar: [tam yollar ve her dosyanın sorumluluğu]
- Korunacak sözleşmeler: [mevcut arayüzler, veri formatları, katman sınırları]
- İzin verilen bağımlılıklar: [ad ve sürüm veya onaylı sürüm politikası]
- Yasaklar: [kapsam dışı refactor, yeni paket, gizli bilgileri yazma, yayınlama vb.]

## 4. Mimari sözleşme

| Katman/dosya | Sorumluluk | Girdi | Çıktı | İzin verilen bağımlılık |
|---|---|---|---|---|
| [yol] | [tek sorumluluk] | [tip] | [tip] | [liste] |

[Class/function isimleri, imzalar, dönüş türleri, hata tipleri ve bağımlılıkların yönü.]

## 5. Veri ve backend sözleşmesi

- Koleksiyon/doküman yolu: [tam yol]
- Alanlar: [ad, veri tipi, zorunluluk, varsayılan, validasyon, değiştirilebilirlik]
- Kimlikler ve ilişkiler: [anahtarlar, referanslar]
- İstemciye açık/verilmeyen alanlar: [liste]
- Backend işlemi: [giriş, başarılı çıkış, hata, yetki, idempotency gerekiyorsa anahtar]
- Veri tutarlılığı: [transaction/atomicity kuralları]
- Gerçek zamanlı ve çevrimdışı davranış: [tanım]

## 6. İş kuralları

Her kural BR kimliğiyle yazılır.

| Kimlik | Önkoşul | Tetik | Beklenen durum değişikliği | Red/istisna |
|---|---|---|---|---|
| BR-[MOD]-[NNN] | [...] | [...] | [...] | [...] |

Süre, saat dilimi, skor, eşitlik, sınır değer, tekrar işlem, eşzamanlılık ve kayıp bağlantı durumları görevin kapsamındaysa somut kurallarla tanımlanır.

## 7. UI ve navigasyon

- Ekran/rota kimliği: [UI kimliği, rota]
- Ekrana erişebilen roller: [liste]
- Giriş ve dönüş akışı: [rotalar]
- Bileşen sırası ve etkileşimleri: [detaylı tanım]
- Metinler: [kesin metinler]
- Tasarım tokenları: [referans]
- Ekran durumları: [initial/loading/success/empty/error/offline; uygulanıyorsa]
- Form validasyonu: [alan, kural, hata mesajı]
- Erişilebilirlik: [gereken kontroller]

## 8. Güvenlik

- Kimliği doğrulanmamış kullanıcı davranışı: [...]
- Rol ve sahiplik matrisi: [...]
- Güvenilir sunucu tarafı işlemler: [...]
- Security Rules ve Function kontrolleri: [...]
- Sırların yönetimi: [...]
- Yasaklanan girişler ve yetkisiz erişim: [...]

## 9. Test ve kabul sözleşmesi

| Test ID | Gereksinim | Önkoşul/fixture | Eylem | Beklenen sonuç | Test seviyesi |
|---|---|---|---|---|---|
| TC-[MOD]-[NNN] | FR/BR-[...] | [...] | [...] | [...] | Unit/Widget/Integration/Rules |

Göreve uygun başarılı senaryolar, hatalı girdi, yetkisiz işlem, sınır durumları ve tekrar işlemler tanımlanmalıdır.

- Çalıştırılacak komutlar: [tam komut ve çalışma dizini]
- Tamamlanma şartı: [testlerin ve analiz kontrollerinin başarı kriterleri]
- Manuel kontrol: [cihaz, ekran, adım, beklenen çıktı]

## 10. Ajan çalışma talimatı

1. Referansları okuyup çelişki veya eksik karar olup olmadığını kontrol et.
2. Uygulama planını mevcut dosya yapısı ve sözleşmelerle karşılaştır.
3. Yalnızca tanımlanan kapsamı uygula; yeni iş kuralı üretme.
4. Testleri ekle ve belirtilen kontrolleri çalıştır.
5. Yetkisiz erişim veya veri sızıntısı gibi negatif senaryoları doğrula.
6. Sonucu değişen dosyalar, gereksinim-test eşleşmesi, gerçek test çıktısı ve kalan engellerle raporla.

Referanslarda belirsizlik varsa bu belirsizliği raporla. Uydurulmuş veya tahmini bir iş kuralını onaylanmış gereksinim gibi uygulama.

## 11. Definition of Done

- [ ] İstenen dosyalar ve sözleşmeler uygulandı.
- [ ] Gereksinimler ve test kimlikleri izlenebilir.
- [ ] Kabul kriterleri karşılandı.
- [ ] Test sonuçları gerçek komut çıktısıyla kaydedildi.
- [ ] Yetkilendirme ve hata senaryoları doğrulandı.
- [ ] Doküman ile uygulama tutarlı.
- [ ] PR hazır, ancak onaylanmadan main'e alınmadı.
