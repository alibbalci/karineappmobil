# PDD Uygulama Promptu Şablonu

> Durum: DRAFT. Uygulama talimatı değil, gelecekteki görevler için şablon. Köşeli parantez içindeki alanlar onaylı dokümanlardan doldurulmadan bir ajana kodlama görevi olarak verilmez.

## 1. Kimlik ve bağlam

- Görev kimliği: PDD-[MOD]-[NNN]
- Başlık: [tek hedef]
- Prompt sürümü: [sürüm]
- Başlangıç commit'i: [tam SHA]
- Test/araç sürümleri ve lockfile: [onaylı sürümler, yollar]
- Fixture sürümü ve gerektiğinde clock/UUID/RNG: [PDD-08 fixture, kesin varyant]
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

PDD-08 v1.0 Bölüm 3–5 ortak test sözleşmesi ve PDD-10 v1.0 Bölüm 2–6 kodlama/kalite standardı uygulanır.

| Test ID | Gereksinim / kaynak sürümü | Önkoşul/fixture | Eylem (payload/etkileşim) | Beklenen (çıktı, hata, veri, değişmemesi gerekenler) | Test seviyesi | Dosya / test adı |
|---|---|---|---|---|---|---|
| [mevcut TC ID] | [FR/BR/NFR/UI/API/SEC] | [...] | [...] | [...] | Unit/Widget/Golden/Integration/Rules/E2E/Platform | [kesin yol/ad] |

Göreve uygun başarılı senaryolar, hatalı girdi, yetkisiz işlem, sınır durumları ve tekrar işlemler tanımlanmalıdır.

- Çalıştırılacak komutlar: [tam komut ve çalışma dizini]
- Tamamlanma şartı: [zorunlu job/TC, kesin eşik ve PDD-08 pdd-gate kapsamı; varsa gerekçeli N/A]
- Coverage: [Flutter domain ve backend iş kuralı kapsamı ayrı ayrı, ≥%80 satır; ölçüm globs/izinli istisnalar veya gerekçeli N/A]
- Test kanıtı: [fixture sürümü, commit, sonuç/exit code, log/CI run ve artifact; PASS/FAIL/NOT RUN/BLOCKED/N/A]
- Manuel kontrol: [cihaz, ekran, adım, beklenen çıktı]

## 10. Ajan çalışma talimatı

1. Başlangıç SHA ve çalışma ağacını doğrula; referansları okuyup çelişki veya eksik karar olup olmadığını kontrol et.
2. Uygulama planını mevcut dosya yapısı ve sözleşmelerle karşılaştır.
3. Yalnızca tanımlanan kapsamı uygula; yeni iş kuralı üretme.
4. Kabul testlerini sözleşmedeki fixture ve beklenen sonuçla ekle; testleri implementasyona uydurmak için gevşetme, bypass/skip kullanma. Belirtilen kontrolleri çalıştır.
5. Yetkisiz erişim veya veri sızıntısı gibi negatif senaryoları doğrula.
6. PDD-08 5.3 ve PDD-09 matrisine göre test edilen SHA, ortam, gerçek komut çıktıları, coverage, değişen dosyalar, gereksinim-test eşleşmesi ve kalan engelleri raporla; CI/PR için kanıt bağlantılarını doldur.

Referanslarda belirsizlik varsa bu belirsizliği raporla. Uydurulmuş veya tahmini bir iş kuralını onaylanmış gereksinim gibi uygulama.

## 11. Definition of Done

PDD-10 v1.0 Bölüm 6.5 zorunlu kontrol listesinin tamamı göreve uyarlanır; uygulanmayan maddeler gerekçeli N/A.

- [ ] İstenen dosyalar ve sözleşmeler uygulandı.
- [ ] Pin/lock ve ortam guard, format/lint/analyze/typecheck/build ve mimari/import kontrolleri (uygulanabilir kapsam) doğrulandı.
- [ ] Gereksinimler ve test kimlikleri izlenebilir.
- [ ] Kabul kriterleri karşılandı.
- [ ] İlgili zorunlu testler gerçek koşumda geçti; komut/exit code, fixture, SHA, coverage ve kanıt kaydedildi.
- [ ] FAIL/NOT RUN/BLOCKED zorunlu test yok; uygulanmayan kontroller gerekçeli N/A. PDD-09 güncel.
- [ ] Yetkilendirme ve hata senaryoları doğrulandı.
- [ ] Doküman ile uygulama tutarlı.
- [ ] PR hazır, ancak onaylanmadan main'e alınmadı.
