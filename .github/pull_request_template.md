## Amaç ve kapsam

- PDD görev kimliği / prompt dosyası ve sürümü:
- İlgili gereksinimler / onaylı doküman sürümleri:
- Başlangıç SHA / test edilen SHA:
- Kapsam dışı:

## Değişiklikler

-

## Gereksinim ve test eşleştirmesi (PDD-08 / PDD-09)

| Gereksinim / TC ID | Fixture / beklenen | Test dosyası / adı | Gözlenen sonuç / durum | Kanıt |
|---|---|---|---|---|
| | | | | |

## Doğrulama

- Ortam (SDK/lockfile, OS/cihaz, local/dev, Firebase project ID, fixture sürümü; uygulanıyorsa):
- Çalıştırılan komutlar (çalışma dizini, exit code):
- Gerçek test sayıları/sonuçları (PASS/FAIL/SKIP):
- Coverage (Flutter domain ve backend iş kuralları ayrı, satır/oran ve varsa hariç tutma gerekçesi):
- CI run / artifact veya güvenli sonuç kanıtı:
- Çalıştırılamayan kontroller / engeller / gerekçeli N/A:
- Durum: READY FOR REVIEW / NOT READY / DOCS ONLY

Doküman-only PR'da kod testleri/coverage için N/A ve gerekçe yazılır; aday test koşumu NOT RUN. PASS yalnız gerçek çalıştırma kanıtıyla belirtilir; zorunlu FAIL/NOT RUN/BLOCKED testi olan kod PR'ı hazır sayılmaz.

## İnceleme (PDD-10 v1.0 Bölüm 6.5)

- [ ] Kapsam, mimari ve veri sözleşmelerine uyuyor.
- [ ] Pin/lock, ortam guard, format/lint/analyze/typecheck/build ve mimari kontrolleri geçti veya gerekçeli N/A.
- [ ] İlgili PDD dokümanları ve izlenebilirlik kaydı güncel.
- [ ] Yetki, hata ve sınır durumları görevin kapsamına göre kontrol edildi.
- [ ] Gizli bilgi veya üretim kimlik bilgisi eklenmedi.
- [ ] Açık kararlar ve kalan riskler belirtildi.
