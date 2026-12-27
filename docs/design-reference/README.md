# Karine prototip referansı

Bu dizin proje sahibinin 7 Aralık 2026 tarihli kendi Karine HTML prototipinden alınmıştır. Orijinal `Karine.html` değiştirilmeden saklanır. Kaynağın SHA-256 özeti ve ayrıştırılan dosyaların birebir doğrulama özetleri [asset-manifest.json](asset-manifest.json) dosyasındadır.

- [Karine.html](Karine.html): görsel etkileşim prototipi, 25 önizleme seçeneği. Uygulama kodu değildir.
- `assets/brand/`: prototipteki `logos` nesnesinden değişiklik yapılmadan çıkarılan altı özgün SVG.
- `assets/art/`: CSS `--gavel`, `--players`, `--items` alanlarından değişiklik yapılmadan çıkarılan üç özgün PNG.
- [supplied-brand-manifest.json](supplied-brand-manifest.json): 27 Aralık 2026 tarihinde ayrıca paylaşılan iki SVG, iki 1024×1024 WebP ve iki açılış HTML dosyasının özgün bayt ve SHA-256 kayıtları. İki SVG önceki kaynakla birebir eşleştiğinden aynı baytları iki kez saklamıyoruz; özgün dosya adları manifestte kayıtlıdır.
- `assets/brand/karine-ikon-*-1024.webp`: kullanıcının doğrudan verdiği iki raster ikon önizlemesi, değiştirilmemiş.
- `launch/`: kullanıcı tarafından verilen açık ve koyu kitap-sayfası açılış animasyonu HTML'leri. İnceleme kaynağıdır; uzaktaki Google Fonts istekleri ve "Tekrar oynat" butonu Flutter çalışma zamanına taşınmaz.
- [PDD-05](../05-ui-ux-guidelines.md): bu referansın Flutter tasarımına dönüştürülme sözleşmesi.

## Kullanım sınırı

Proje sahibi 27 Aralık 2026 tarihinde bu özgün HTML, SVG, PNG, WebP ve açılış animasyonu dosyalarının public GitHub reposuna eklenmesini ayrıca onaylamıştır. Bu izin uygulama dağıtımındaki üçüncü taraf varlık lisansı doğrulamasının yerine geçmez.

HTML'deki temsili isimler, sorular, skorlar, etkileşim simülasyonları, web önizleme araçları ve localStorage verileri çalışma zamanı uygulamasına veya Firebase'e taşınmaz. Görsel referans PDD-02/04/11'deki onaylı iş kurallarını geçersiz kılamaz. Kaynak düzeltilmez; değişen tasarım kararı PDD-05'te açıklanır.

SVG logo ve PNG görseller kullanıcı tarafından verilen tasarımın özgün dosyalarıdır; yeniden çizilmemiş ve sıkıştırılmamıştır. HTML'de gömülü Inter ve Playfair Display fontları yalnız referans kapsamında arşivlenmiştir; gerçek Flutter font paketlemesi, lisans metinleri ve kullanım izni uygulama öncesinde doğrulanacaktır. Prototipin tüm görsel ve font varlıklarının gerçek dağıtımda kullanılabilirliği proje sahibi tarafından doğrulanmalıdır.

Bu dizin tasarım/inceleme içindir; Flutter build, Firebase Hosting veya mağaza yayınına otomatik dahil edilmez.
