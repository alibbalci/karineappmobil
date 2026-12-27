# 05 — Karine Mobile UI/UX Tasarım Sözleşmesi

| Alan | Değer |
|---|---|
| Doküman kimliği | PDD-05 |
| Sürüm | 1.2 |
| Durum | APPROVED — 27 Aralık 2026; görsel tasarım, 26 ekranın UI sözleşmesi ve ortak durumlar onaylı. Proje sahibi kaynak prototip/marka dosyalarının public repoda paylaşılmasını ayrıca onayladı; teknik açık kararlar, uygulama ve testler bu onayın dışında. |
| Başlangıç commit'i | 82ac157 (PR #5 sonrası main) |
| Referans | PDD-01, PDD-02, PDD-03, PDD-04, PDD-06, PDD-07, PDD-11, MOD-* |
| Görsel kaynak | [Karine.html](design-reference/Karine.html), [asset manifest](design-reference/asset-manifest.json), [ek marka kaynakları](design-reference/supplied-brand-manifest.json) |

## 1. Amaç ve tasarım otoritesi

Karine Mobile'ın mevcut, proje sahibinin sağladığı özgün hukuk temalı prototipini Flutter Android/iOS tasarımına dönüştürmek; aynı promptu alan farklı uygulama ajanlarının aynı marka, renk, bileşen, rota, durum ve kabul davranışlarını uygulamasını sağlamak.

Kaynak dosya SHA-256: `c00bb970927c8f780272b3325b29391b6f67b7f198e7b06b05c721e50e31abcc`. Başka bir logo/tasarım uydurulmaz. Kaynağın byte-for-byte arşivi ve özgün marka/görsel dosyaları [design-reference/README.md](design-reference/README.md) dizininde kayıtlıdır. Prototip 390×844 CSS px masaüstü telefon önizlemesi içerir; gerçek mobil viewport bir sabit 390×844 kutu değildir. Web demo masthead, üç telefon yan yana, ekran seçici, prototip tekrar/simülasyon butonları ve kütüphane dialogu mobil UI'ın parçası değildir.

**Öncelik:** onaylanan gereksinim/API/erişim kuralı > bu UI sözleşmesindeki onaylı karar > prototipin görsel düzeni. Demo verisi, sahte bekleme, bot rakip, örnek yanıt ve kaynak içerik Flutter'a iş verisi olarak kopyalanmaz. Yeni bir ekran/route/state veya görsel tema ajan tarafından sessizce seçilmez.

Bu sürüm proje sahibinin onayladığı tasarım temeli, ekran envanteri ve ayrıntılı UI sözleşmesidir. Onaylı görsel ve işlevsel UI davranışı Bölüm 9–16'da kayıtlıdır. Teknik açık kararlar, Firebase güvenlik/entegrasyon, kesin uygulama promptları ve çalışan testler ayrı aşamalardır.

## 2. Marka ve özgün varlıklar

### 2.1. Karine logosu — mevcut varlıklardan

Prototipteki “Kitap K” işareti, mahkeme sütunu ve açık kitap/sayfa öğelerini K siluetinde birleştirir; işaret üzerindeki bakır yıldız elmas biçimindedir. Wordmark ayrı serif yazı olarak `KARINE` ile çizilir; I harfinin üzerindeki bakır elmas aynı marka ayrıntısıdır. Logo yeniden hayal edilmez, yeni hukuk simgesi ikame edilmez.

| Kullanım | Prototip anahtarı | Özgün dosya | Boyut/viewBox |
|---|---|---|---|
| Açık ekran büyük marka işareti | full | [mark-full-light.svg](design-reference/assets/brand/mark-full-light.svg) | 120×120 |
| Koyu ekran büyük marka işareti | fullDark | [mark-full-dark.svg](design-reference/assets/brand/mark-full-dark.svg) | 120×120 |
| Açık sayfa appbar sembolü | small | [mark-small-light.svg](design-reference/assets/brand/mark-small-light.svg) | 120×120 |
| Koyu sayfa appbar sembolü | smallDark | [mark-small-dark.svg](design-reference/assets/brand/mark-small-dark.svg) | 120×120 |
| Onaylanan ana uygulama ikon kaynağı | app | [app-icon-dark.svg](design-reference/assets/brand/app-icon-dark.svg) | 1024×1024 |
| Alternatif açık uygulama ikon kaynağı | alt | [app-icon-light.svg](design-reference/assets/brand/app-icon-light.svg) | 1024×1024 |

Proje sahibi uygulama içi mevcut marka işaretinin ve ana mağaza/launcher ikonunun koyu yeşil varyantının kullanılmasını onayladı. Android adaptif ikon katmanları ve iOS raster üretimi sonraki platform/asset promptunda güvenli alanı korunarak hazırlanır. Bu doküman henüz build asset paketi veya mağaza ikon çıktısı üretmez.

27 Aralık 2026'da proje sahibinin ayrıca ilettiği `karine-ikon-acik.svg` ve `karine-ikon-koyu.svg` dosyalarının yukarıdaki açık ve koyu app-icon SVG'leriyle bayt düzeyinde aynı olduğu doğrulandı. [Açık WebP](design-reference/assets/brand/karine-ikon-acik-1024.webp) ve [koyu WebP](design-reference/assets/brand/karine-ikon-koyu-1024.webp) 1024×1024 özgün raster önizlemelerdir. Vektörler platform ikon üretiminin kaynaklarıdır; WebP doğrudan mağazaya yüklenmez. [Ek marka manifesti](design-reference/supplied-brand-manifest.json) kaynak dosya adlarını ve doğrulama özetlerini kaydeder.

Önerilen brand bileşeni: yan yana küçük SVG + Playfair Display wordmark. Prototip `.signature img` 37×37, gap 9; wordmark 1.29rem (~20.6 CSS px), weight 500, letter-spacing .14em. Flutter normal genişlikte 37 dp işaret, 9 dp ara, 21 sp wordmark, ~2.9 sp karakter aralığı. Dar appbar veya geri başlığı ekranında küçük tek işaret 30 dp. İşaret erişilebilir dekoratif, ekran okuyucu birleşik marka için tek "Karine" semantik etiketini okur. Ölçeklemeyi oranı koruyarak yap; stretch, yeni gölge, outline ve renk değiştirme yok. Açılışta büyük işaret 185 dp ve wordmark 45 sp referansı; açılış animasyonu zorunlu bekletme veya Auth kontrolünün yerine geçmez.

### 2.2. Dekoratif görseller ve kullanım

| Görsel | Dosya / gerçek çözünürlük | Referans |
|---|---|---|
| Tokmak | [gavel.png](design-reference/assets/art/gavel.png), 600×337 | Ana sayfa düello kartı, lobi, düello arena görseli |
| İki karakter sprite | [players-sprite.png](design-reference/assets/art/players-sprite.png), 560×280 | Sol/sağ karakter prototip görselleştirmesi; gerçek kullanıcı profil fotoğrafının yerine demo rakip kimliği üretmez |
| Dört nesne sprite | [items-sprite.png](design-reference/assets/art/items-sprite.png), 768×768 | Kitap, mahkeme binası, adalet terazili kalkan, kupa |

Nesne sprite alanları (piksel koordinatı üst-sol orijin): kitap sol üst (0,0,384,384), mahkeme sağ üst (384,0,384,384), kalkan sol alt (0,384,384,384), kupa sağ alt (384,384,384,384). Karakter sprite sol ve sağ 280×280 hücreler. Çalışma zamanı için gerekirse aynı görselin ayrı transparan PNG crop'ları hazırlanabilir; kaynak sprite korunur, yeni görsel üretilmez. Dekoratif görseller iş verisi değildir; profil resminde gerçek izinli avatar veya tutarlı varsayılan avatar kullanılır. Prototipin ikon sembol kütüphanesi (`<symbol>`) referans alınır; Flutter ikon seti ve lisansı uygulama promptunda sabitlenir.

## 3. Tasarım sistemi — prototipin son stil katmanı

Prototip CSS birden fazla `:root` ve sayfaya özgü override içerir. Aşağıdaki renkler **son** kök deklarasyonundan alınmıştır. Başlangıç CSS'inde görülen açık yeşil/lime #d9ef94 ve farklı background artık ana tasarım rengi değildir. `--lime` isim olarak kalmış olsa da son değeri kremdir; Flutter doğru semantik isim kullanacaktır.

### 3.1. Renk tokenları

| Token önerisi | HEX | Kaynak ve semantik kullanım |
|---|---|---|
| primary | #1F3D2E | --green, ana CTA/marka/aktif seçili |
| background | #FAF7EF | --paper, açık ekran arka planı |
| surface | #FFFDF7 | --white, kartlar/formlar/seçenekler |
| onSurface | #1C3429 | --ink, temel metin |
| muted | #565F56 | --muted, ikincil metin |
| outline | #E2DED2 | --line, dekoratif kart kenarı/ayırıcı |
| softSurface | #E9EFE5 | --mint, chip ve ikincil kart |
| linen | #F3E9DA | --linen ve son --lime, koyu ekran CTA/marka |
| darkBase | #142A1F | --night, koyu ekran alt rengi |
| darkSurface | #203B30 | son .phone.dark --white |
| darkOutline | #3C5649 | son .phone.dark --line |
| darkMuted | #C5D2C7 | son .phone.dark --muted |
| darkSoftSurface | #304F40 | son .phone.dark --mint |
| copper | #C46A4A | --copper, bakır dekor/aktif düello halkası |
| bronze | #93482E | --bronze, vurgulu okunabilir metin/ikon |
| peach | #FFC2A1 | --peach, koyu ekran vurgu |
| error | #A12A1F | --red, hata |
| successSurface | #E2EFDF | .option.good |
| successText | #20563B | .option.good |
| successOutline | #65967B | .option.good |
| errorSurface | #F9E6E1 | .option.bad |
| errorText | #8E2319 | .option.bad |
| errorOutline | #BC6154 | .option.bad |
| selectedSurface | #E8EFE4 | .phone[data-page=question] .option.selected |
| letterSurface | #F0EEE5 | .phone[data-page=question] .letter |
| letterText | #455C4A | aynı |

Dekoratif açık kart çizgisi ile primary CTA kenarı farklı anlam taşır. Bakır düşük kontrastlı küçük metin için tek başına kullanılmaz; bronze veya onSurface ve etiketi kullanılır. Doğru/yanlış/boş/seçili ayrımı yalnız renk ile yapılmaz: ikon + metin + kenar/işaret birlikte. Hesaplanan düz renk kontrast örnekleri: onSurface/background 12.47:1, muted/background 6.19:1, surface/primary 11.70:1, linen/darkSurface 10.11:1, bronze/background 6.12:1, copper/background 3.56:1. Bu nedenle copper açık zeminde küçük metin tokenı değildir. Bunlar matematiksel temel renk kontrolüdür; tüm gradient, overlay, metin boyutu ve gerçek UI erişilebilirliği henüz test edilmemiştir. Hata ve boş durumları semantik renk ve anlamlı Türkçe metinle ayrılır.

Koyu ekran kaynağı `.phone.dark`: radial gradient #2B5341 → #1F3D2E (%36) → #142A1F (%93); ana sayfa hero/davet/karar kartı #3D654A → #224734 (%52) → #183324. Dekoratif gradient öncelikli işlevleri gizlemez; basit kartlar düz surface. Dark onSurface #FFFDF7; koyu CTA linen / primary. Alt bardaki koyu base #152F24.

**Onaylanan tema yönelimi:** ana sayfa, soru çözümü ve profil açık krem; düello ve lig koyu yeşil; mevcut koyu yeşil Karine launcher işareti. Koyu açılış animasyonu 27 Aralık 2026 tarihinde ayrıca onaylandı. Prototipin giriş/kayıt ve yeni auth detayları için açık krem zemin + koyu logo banner görsel devamlılık önerisidir. İlk sürümde tüm uygulamayı sistem temasına göre değiştiren ayrı global açık/koyu ayar ekranı önerilmez; bu ek tercih ayrı onay gerektirir. Bu, tema erişilebilirliğinin göz ardı edilmesi değildir; sistem yazı ölçeği ve kontrast gözetilir.

### 3.2. Tipografi

Kaynakta Inter variable (100–900) temel yazı ailesi; Playfair Display weight 500 yalnız wordmark için. Prototipte fontlar gömülüdür; Flutter üretim paketinde doğrulanmış lisans ve offline asset kurulumu gereklidir. Android/iOS sistem fontlarına rastgele geçmek veya uzak web fontu isteği yapmak yoktur. Ölçüler son CSS değerlerinin 390 dp referansına yuvarlanmış önerisidir.

| Stil | Font/weight | sp | Line height | Kullanım |
|---|---|---:|---:|---|
| brand | Playfair Display 500 | 21 | 1.0 | appbar KARINE |
| display | Inter 800 | 29 | 1.15 | ana başlık |
| sectionTitle | Inter 800 | 19 | 1.25 | bölüm başlığı |
| cardTitle | Inter 700/800 | 16 | 1.3 | kart |
| body | Inter 500 | 16 | 1.45 | ana metin |
| question | Inter 800 | 22 | 1.33 | soru kökü, satır kaydırma açık |
| option | Inter 550 | 15 | 1.35 | A-E şıkları |
| helper | Inter 450 | 14 | 1.45 | yardımcı açıklama |
| micro | Inter 600/800 | 12 | 1.4 | sayaç/etiket, temel bilgi bununla sınırlanmaz |
| button | Inter 800 | 15 | 1.25 | birincil ve ikincil CTA |
| timer | Inter 800 tabular | 26 (öneri) | 1.0 | süre sayacı, rakam genişliği tutarlı |

### 3.3. Geometri ve bileşen standardı

390 dp genişlik referansı. `ScreenUtil` gibi tüm ölçüleri ölçekleyen sabit cihaz oranı zorlanmaz. SafeArea, MediaQuery ve uygun scroll/flex/constraints ile platform çentikleri, klavye ve yazı ölçeği korunur. Prototipteki final CSS dar ekran kırılımları referanstır; önerilen doğrulama genişlikleri 320, 360, 390, 430 dp, yazı ölçeği 1.0 ve 1.3/2.0. Web telefon mockup border radius 34 cihaz dekorudur, gerçek ekran köşesi zorla boyanmaz.

| Bileşen/token | Ölçü önerisi | Görsel davranış |
|---|---|---|
| Ekran yatay margin | 18 dp; dar ekranda 15–16 dp | Scroll alanı |
| spacing | 4, 8, 12, 16, 20, 24, 32 dp | Tutarlı yerleşim |
| Appbar | min 72 dp, dar 62–64 dp + safe area | Brand veya sol geri/orta başlık/sağ küçük logo |
| Birincil CTA | min 49 dp, radius 15 dp | primary dolu, onPrimary açık; koyuda linen/primary |
| Secondary CTA | min 49 dp, radius 15 dp | surface + outline |
| Icon button | min 44 görsel kutu, öneri 48×48 semantik hit area | Radius 14–15 |
| Form alanı | min 48 dp, radius 12 dp | Kalıcı label, yardım/hata alanı |
| Kart | radius 19–20 dp, padding 14–16 dp | Surface/outline |
| Hero | radius 23 dp, padding 16–18 dp | Koyu görsel/CTA |
| Option card | min 57 dp, radius 16, padding 9/11, gap 12 | İçerik uzun ise dinamik büyür |
| Şık harfi | 34×34, radius 11 | A–E; seçili primary fill |
| Step bar | 4 dp, gap 5 | Sorular kadar segment; metinsel indeks ayrıca |
| Progress bar | 5–6 dp | Gerçek backend ilerlemesi; payda 0 güvenli boş durum |
| Navigation bar | min 74 dp + safe area | Beş eşit sekme; ortadaki düello rozeti 64 dp |

Sabit alt CTA yalnız aktif soru/test kurulum gibi ihtiyaç duyulan ekranlarda: içeriği kapatmayacak scroll padding'i ve safe area. Büyük metin modunda ekran uzarsa scroll, clipped text veya erişilemez "Cevabı kilitle" yok. Button loading durumunda çift tıklama engellenir; retry aynı mantıksal mutation kimliğiyle yürür (PDD-11). Renk/shape gibi tokenlar `lib/core/theme/` ve ortak widget sözleşmesinde sabitlenecek; ekran içine keyfi hex ve ölçü dağıtılmaz. Kesin dosya ağacı coding promptunda PDD-03'e uygun tanımlanacak.

## 4. Beş sekme ve merkezi navigasyon

PDD-03 merkezi GoRouter onaylıdır. Prototype `dock` sırası: Ana sayfa (ev), Soru çöz (kitap), Düello (tokmak), Lig (kupa), Profil (kullanıcı). Ortadaki Düello, yuvarlak 64 dp yükseltilmiş CTA görünümünde; aktif durumda bakır halo, diğerinde açık/koyu gradient. Erişilebilirlik için her sekmenin adı ve seçili durumu bulunur. İlk sürüm kullanıcı sekmeleri dışında ayrı admin mobil tabı yok.

Önerilen shell: beş kök rotada alt menü; soru kurulum alt CTA ve tab çatışmaz, aktif pratik/düello, inceleme, auth ve modal akışlarda alt menü yok (gerektiğinde geri aksiyon). Tab değişimi otomatik yeni oturum oluşturmaz, geçerli backend oturum kimliğini korur. Geri gitmek oturumu abandon/forfeit saymaz. Auth guard, doğrulama, askıya alma ve build/maintenance kontrolü PDD-11 ile uyumlu olmalı; Flutter tek başına yetki kaynağı değildir. Uygulama başlangıcı geçerli session resolve etmeden açık korumalı örnek içerik göstermez.

## 5. Ekran envanteri — onaylı rota kimlikleri

**25 önizleme** kaynak sayısıdır (kaynak `screens` nesnesi); gerçek ayrı ekran sayısı değildir. Aşağıdaki 26 onaylı bağımsız fonksiyonel ekran, farklı amaç ve merkezi rota ile tanımlanır. Durumlar ve dialoglar ekran sayımına dahil edilmez. Android/iOS'ta gerçek çalışma ve ilgili FR'ların testleri ayrı teslim kanıtı gerektirir. Route path/name, parametre, koruma, geri dönüş ve state CTA'ları Bölüm 9–16'da tanımlanmıştır. Tablodaki route name = UI kimliğinin küçük harfli tireli hali, path'teki :id server kaynak kimliğidir. Public Auth rotaları dışında ACTIVE/doğrulanmış USER guard ve kaynak sahipliği zorunlu (gerektiğinde sınırlandırılmış hesap güvenliği istisnası).

| UI kimliği | Ekran | Path | Kaynak/tema | Gereksinim |
|---|---|---|---|---|
| UI-AUTH-002 | Giriş | /login | login · açık | FR-AUTH-001–002, 006–007 |
| UI-AUTH-003 | Kayıt | /register | signup · açık | FR-AUTH-001, 005 |
| UI-AUTH-004 | E-posta doğrulama | /verify-email | yeni, auth görsel dili · açık | FR-AUTH-004, 009 |
| UI-AUTH-005 | Şifre sıfırlama | /forgot-password | yeni, auth görsel dili · açık | FR-AUTH-006 |
| UI-HOME-001 | Ana sayfa | /home | home · açık | FR-HOME-001–010 |
| UI-PRACTICE-001 | Ders/konu/soru seçimi | /practice | setup · açık | FR-PRACTICE-001–002 |
| UI-PRACTICE-002 | Bireysel soru çözümü | /practice/session/:id | question/selected/locked · açık | FR-PRACTICE-003–005, FR-AI-001–002, FR-SYSTEM-008–010 |
| UI-PRACTICE-003 | Bireysel sonuç özeti | /practice/session/:id/result | practiceResult · açık | FR-PRACTICE-007–009 |
| UI-PRACTICE-004 | Soru açıklaması ve inceleme | /practice/session/:id/review/:questionIndex | yeni rota, question/locked · açık | FR-PRACTICE-006, 008, FR-AI-001–002 |
| UI-DUEL-001 | Düello lobisi | /duel | lobby · koyu | FR-DUEL-001, 004–006, 010 |
| UI-DUEL-002 | Davet/düello detayı | /duel/:id | yeni, lobby kartları · koyu | FR-DUEL-001, 005 |
| UI-DUEL-003 | Lig eşleşme kuyruğu | /duel/queue | yeni, pending · koyu | FR-DUEL-008–009, 012 |
| UI-DUEL-004 | Aktif düello sorusu | /duel/:id/play | game/urgent · koyu | FR-DUEL-002, 007 |
| UI-DUEL-005 | Karşı tarafı bekleme | /duel/:id/wait | pending · koyu | FR-DUEL-003 |
| UI-DUEL-006 | Düello sonucu | /duel/:id/result | decision/draw/loss · koyu | FR-DUEL-003, 007 |
| UI-DUEL-007 | Düello inceleme | /duel/:id/review/:questionIndex | yeni, decision/locked · koyu | FR-DUEL-011, FR-AI-001–002, FR-SYSTEM-008–010 |
| UI-LEAGUE-001 | Haftalık lig | /league | league · koyu | FR-LEAGUE-001–003 |
| UI-LEAGUE-002 | Geçmiş lig dönemleri | /league/history | yeni, league · koyu | FR-LEAGUE-004 |
| UI-PROFILE-001 | Profil, unvan ve rozet vitrini | /profile | profile · açık | FR-PROFILE-001, 007, FR-ACH-001–002 |
| UI-PROFILE-002 | Ayrıntılı istatistikler | /profile/statistics | yeni, profile · açık | FR-PROFILE-002–004 |
| UI-PROFILE-003 | Bireysel oturum geçmişi | /profile/practice-history | yeni, profile/list · açık | FR-PROFILE-005 |
| UI-PROFILE-004 | Düello geçmişi | /profile/duel-history | yeni, profile/list · açık | FR-PROFILE-006 |
| UI-PROFILE-005 | Hesap ayarları | /profile/settings | yeni, profile · açık | FR-PROFILE-008, FR-AUTH-003, 008 |
| UI-PROFILE-006 | Profil düzenle (ad/soyad, avatar) | /profile/edit | yeni, profile/form · açık | FR-PROFILE-009–010 |
| UI-NOTIF-001 | Bildirimler | /notifications | yeni, tebligat otoritesi · açık | FR-NOTIF-001, 003–005 |
| UI-NOTIF-002 | Duyuru/bildirim detayı | /notifications/:id | yeni, bildirim detayı · açık | FR-NOTIF-003, 006 |

Ekran sayımına **dahil olmayan** bileşen/durumlar: açılış/oturum yönlendirme (UI-AUTH-001, intro/introLight; MOD-AUTH sabit kimliği korunur), loading, error, empty, offline, update, maintenance, suspended/deleting, terfi animasyonu/promotion, seçim/lock, süre uyarısı, farklı düello sonuçları, bildirim snackbar, AI açıklama kartı (3 seçenek), rapor formu ve hesap silme reauth modalı. Doğrulama ekranı giriş guard'ının bağımsız amacı nedeniyle gerçek ekran önerisidir. Kaynak prototipte olmayan detay ekranları onaylı gereksinimlerden türetilmiştir, yeni işlev kapsamı icat edilmemiştir.

## 6. Gerçek tasarım ile prototip simülasyonunun ayrıldığı yerler

| Prototipteki davranış | Uygulamada geçerli sözleşme |
|---|---|
| Katalogda seçili konuda eksikse kalan diğer konudan | Seçili kapsamdan mevcut kadar, 0 ise oturum yok; başka konu/dersten doldurma yok; PDD-11 Bölüm 6 |
| AI 20 hak, serbest metin, iki hazır chip | Üç sabit seçenek, 5 başarılı yeni açıklama, izinli cache ücretsiz; serbest kutu/gönder yok; Bölüm 10 |
| Giriş/kayıtta yalnız ad soyad/e-posta ve 6 karakter şifre, “Prototipe göz at” | Ad ve soyad ayrı; benzersiz username; doğrulama; şifre tekrar; onaylı 8+ parola validasyonu, şifre sıfırlama; prototipe göz at ile korumalı erişim yok, Bölüm 3 |
| Tebligat düğmesi doğrudan lobiye gider | Açık bildirim ikonundan kendi bildirim listesi ve unreadCount; ilgili hedef güvenilir kontrolle |
| Sabit kullanıcı adları, profil skoru, sıralama, 24/40 gibi ders ilerlemeleri | Gerçek backend DTO; loading/empty/error/offline güvenli state |
| Devam et butonu sabit gösterilir | Yalnız gerçek ACTIVE pratik varsa |
| Bot rakip, çalıştırılabilir demo zamanlayıcısı, aktif düelloda skor farkı gösteren tokmak hareketi | Gerçek kullanıcı, server timer; rakibin doğruluk/skoru aktifken ifşa yok. Tokmak hareketi yalnız dekoratif ve kişisel kabul/ilerleme temelli nötr olmalı, skor farkıyla bağlanmaz |
| "Düelloyu yeniden oyna", "Karşı tarafın bitirmesini örnekle", "Güncellemeyi örnekle" | Simülasyon butonları kaldırılır, gerçek izinli server CTA |
| Temyiz et butonu demo rematch | Yeniden davet/yeni lig eşleşmesi yalnız ilgili iş kurallarına uyarsa; yeni temyiz mekanizması yok |
| Profil vitrini iki rozet ve sabit unvan | Onaylı altı rozet, gerçek unvan/seri, gerçek kazanım durumu |
| Haftalık lig sıralaması sabit örnek sekiz kişi | Gerçek grup/üyelik/LP; küçük grup ve terfi/düşme kuralları |
| Geri çekilmiş soru için normal sonuç | Değerlendirme dışı veya düello iptali; Bölüm 12.7 |

Örnek Türkçe ve hukuk temalı terminoloji (Düello, tebligat, karar) görsel kimliği destekler; kafa karıştırıcı ise eylem adı işlevi doğrudan açıklar. Kaynak dışı dekoratif metin ve sahte badge eklenmez.

## 7. Ekran detay sözleşmesi şablonu

Her sonraki ekran onayı aşağıdaki bilgileri içerecek:

- UI kimliği, route name/path/parametre/guard; ekranın bağımsız amacı.
- Kaynak prototip view/template ve gerçek API DTO/FR/BR referansları.
- Safe area / üst bar / scroll / sabit CTA / navigation davranışı, sırayla bileşenler, token/ölçü.
- Loading / empty / error / offline / restricted / success / mutation pending state matrix.
- Validasyon; tıklama, geri gitme, yeniden dönme, session restore, bildirim yönlendirmesi.
- Görsel erişilebilirlik, Türkçe metin, genişlik/yazı ölçeği, test fixture.
- Açık karar ve kabul senaryosu; onay verilmeden UI kodlama görevi oluşturulmaz.

## 8. Temel aday tasarım senaryoları

| Test | Senaryo | Beklenen |
|---|---|---|
| UI-BASE-TC-001 | Referans dosya veya logo değişirse hash kontrolü | Manifest uyumsuz, sessiz logo ikamesi yok |
| UI-BASE-TC-002 | Açık/koyu sayfa marka işareti | İlgili doğru özgün SVG, wordmark/renk korunur |
| UI-BASE-TC-003 | Dar genişlik/uzun Türkçe seçenek | Satırlar okunur, CTA scroll/safe area ile erişilebilir |
| UI-BASE-TC-004 | Büyük yazı ölçeği | Kritik başlık/metin/CTA kesilmez; yatay taşma yok |
| UI-BASE-TC-005 | Prototip örnek isim/skor gerçek uygulama ilk açılışı | Mock veri üretim UI'ına sızmaz |
| UI-BASE-TC-006 | Aktif düello devam ederken çıkış/geri | Normal çıkış/geri tek başına kayıp veya yeni çözüm oluşturmaz |
| UI-BASE-TC-007 | Görsel testte seçili, doğru, yanlış ve boş | Yalnız renge bağımlı olmayan ayrım |
| UI-BASE-TC-008 | Uygulama açılışı kimlik/doğrulama çözülmemiş | Korumalı içerik ekrana gelmez |
| UI-BASE-TC-009 | UI'da 15 ekran gereksinimi | Bağımsız gerçek rota, işlev ve kabul testi ile say; 25 demo view veya durum sayısıyla şişirme |
| UI-BASE-TC-010 | Repo prototip ve gerçek uygulama ayrımı | HTML simülasyon CTA, demo sorular ve yerel mock state runtime'a eklenmez |

Henüz Flutter UI, screenshot golden, çalıştırılmış erişilebilirlik testi veya uygulama ekran kanıtı yoktur. Sayfa bazlı temel tema, koyu launcher, ekran envanteri ve Auth yerleşimi dahil bu sürümün UI tasarımı onaylıdır; teknik ve platform doğrulamaları henüz yapılmadı.

## 9. Authentication ekran sözleşmeleri — ONAYLANDI

Bu bölüm MOD-AUTH v0.7 ve PDD-11 v0.13 Bölüm 3 referansıyla oluşturulmuştur. UI-AUTH-001–005 kimlikleri MOD-AUTH Bölüm 9'da daha önce verilmiştir. Açılış bir durum/rota olup farklı fonksiyonel ekran sayımına dahil değildir; diğer dört ekran envanterde yer alır. Hesap silme ve çıkış ayrıntıları profil/hesap ayarları sözleşmesinde hazırlanır.

### 9.1. Ortak auth yerleşimi ve gezinme

Prototip `account()`, `.login-banner`, `.account .stack`, `signature()` referansı. Open auth ekranlarında zemin background (#FAF7EF); üst bar sol marka imzası, sağda bildirim/avatar yok. Açık ekran imzası `mark-small-light.svg` + Karine wordmark. Banner, source `.login-banner` final stili: 22 dp radius, 18 dp iç boşluk, 128×128 dp `mark-full-dark.svg` ortada, radial #385E44 → #1F3D2E (%65). Banner toplam yükseklik 164 dp önerisi; tam genişlik ekran iç marjları dahilinde. Üst bar sonrası 9 dp (dar ekranda 6), banner sonrası 24 dp, başlık sonrası 20 dp, alan grupları arası 16 dp. Giriş ve kayıt aynı bileşenleri kullanır; kayıt daha uzun olduğu için scroll olur. Banner dikey alanı dar/klavye açıkken scroll ile erişilebilir; logo/esas form oranları bozulmaz. Giriş ve kayıt ekranına gereksiz pazarlama yazısı, slogan, demo butonu, sosyal giriş veya ödeme alanı eklenmez.

- Layout: platform SafeArea içinde üst bar, kalan alanda tek dikey scroll. Klavye açıldığında form ve CTA erişilebilir; margin 18 (dar 15–16) dp. Scroll sonunda 24 dp güvenli padding. CTA içerik akışında; auth ekranında zorla alt sabit buton yok. Alt navigasyon yok.
- Her field kalıcı label, 48 dp min yükseklik, 12 dp köşe, yüzey ve 12 dp iç yatay boşluk; hatalı durumda error border + ilgili tek satır veya gerektiğinde çok satır hata metni. Label placeholder'a indirgenmez. Birincil button 49 dp min, 15 dp radius ve tam genişlik; loading halinde spinner/label, bütün formu ikinci submit'e kapatır.
- E-posta klavyesi e-mail, password obscure ve password autofill; password reveal 48 dp hit target, erişilebilir "Şifreyi göster" / "Şifreyi gizle". Kayıt password confirmation bağımsız reveal state; girişte kayıt parola composition koşulları zorlanmaz. Klavyedeki next/done sırası form sırasıyla aynı. E-posta için açık boşluklar trim (öneri); kullanıcı adı otomatik lowercase/trim ile geçerliymiş gibi dönüştürülmez; password ve tekrar trim/normalize edilmez.
- İlk açılışta alan hataları gösterilmez. Öneri: dokunulmuş alan odaktan çıktığında veya submit basıldığında validate; ilk invalid alana odak ve scroll. Invalid formda SDK çağrısı yok. Düzeltildiğinde alan hatası kaldırılır; server hatası alanla ilişkili ise ilgili alanın sonraki değişikliğinde kaldırılır. Tam veri gerekmeyen auth ekranlarında skeleton yerine formun anlaşılır progress/feedback durumu.
- Auth formunda kullanıcı girdisi loglanmaz; özellikle password/passwordConfirm hiçbir local persistence, analytics, URL/route param veya Firestore DTO'ya aktarılmaz. Geçici form state ekran oturumuna aittir. Profil tamamlama kurtarma tekrarında parola alanı tekrar gönderilmez. Geçerli form alanları işlem başarısızlığında ekran içinde korunur; parola yalnız geçerli güvenli process/form state, sayfa kapatıldığında/başarıda temizlenir.
- CTA yalnız gerçekten istek beklerken veya yeni online istek için bağlantı yokken disabled; ilk submit validasyon geri bildirimi için normalde etkindir. Offline banner "İnternet bağlantısı yok." ve güvenli yeniden deneme; hiçbir offline Auth başarı sayılmaz. Yetki/hata mesajlarında sağlayıcı stack trace veya raw hata gösterilmez. Önceki isteğin geç gelen sonucunda widget disposed/route değişmişse yeni ekranı zorla açma; güvenilir auth/route guard ile yeniden çözümle.

### 9.2. UI-AUTH-001 — Açılış ve oturum kontrolü (ekran sayımına dahil değil)

**Rota önerisi:** /launch, name ui-auth-001; başlangıç yönlendirme, bağımsız fonksiyonel ekran değil. Referans intro (koyu), introLight alternatif görsel önizlemesi. Koyu radial arka plan #2B5341 → #1F3D2E (%55) → #142A1F; ortalanmış 185×185 dp büyük koyu zemin işareti, 18 dp gap, 45 sp wordmark linen, bakır I ayrıntısı. Gerekirse küçük anlaşılır progress indicator ve "Oturum kontrol ediliyor…" yalnız kontrol uzarken gösterilir. Prototipteki tıklayarak geçme/tekrar oynatma veya sahte bekleme üretime alınmaz. Animasyon kullanıcıyı gereksiz bekletmez; sistem azaltılmış hareket tercihinde statik marka görüntüsü. Auth kontrolü bitmeden gesture ile Home'a geçiş yok.

**Ek özgün animasyon kaynağı (27 Aralık 2026):** [Koyu açılış](design-reference/launch/karine-acilis-koyu.html) ve [açık açılış](design-reference/launch/karine-acilis-acik.html) aynı hareket dizisini farklı marka renkleriyle gösterir. Proje sahibi 27 Aralık 2026 tarihinde ana açılışta koyu varyantın özgün kitap sayfası animasyonunu onayladı. Açık varyant yalnız alternatif referans olarak saklanır. İlk açılış onayı görsel seçime ilişkindi; sonraki genel UI onayında form yerleşimi de kabul edildi. Animasyon zorunlu bekleme süresi değildir.

| Kaynak zaman aralığı | Hareket |
|---|---|
| 0–0.15 sn | Sütun görünür, kitap gizli |
| 0.15–0.50 sn | Kitap sütunun arkasından kayarak görünür |
| 0.50–1.30 sn | Kitap kapakları açılır |
| 1.15–2.14 sn | Yedi sayfa, 0.09 sn arayla, her biri 0.45 sn hareketle üst bloğa geçer |
| 1.72–2.48 sn | İki son yaprak kısmen açılmış halde kalır (1.72 + 0.55 sn ve 1.88 + 0.60 sn) |
| 2.40–2.95 sn | Bakır yıldız ölçek/dönüş animasyonu |
| 2.55–3.15 sn | KARINE kelimesi 8 birim yukarı kayıp görünür |

Kaynak animasyon en geç 3.15 saniyede tamamlanır (sayfa çizimi ~2.5 sn; wordmark sonu 3.15 sn). Flutter tasarımında bu süre **zorunlu splash süresi değildir**: Auth/config çözülür çözülmez uygun rota açılır; animasyon iptal edilebilir ve route çıkışında controller dispose edilir. Kontrol 3.15 sn'den uzun sürerse son marka durumu kalır, tekrar animasyon başlatılmaz. Azaltılmış hareket tercihi ile ilk frame'de tamamlanmış statik koyu işaret ve wordmark görünür; gerçek oturum kontrolü değişmez. HTML'deki `Tekrar oynat` ve uzaktan Google Fonts bağlantısı üretime aktarılmaz; görsel hareket offline Flutter varlıklarıyla yeniden kurulur. Statik kaynak SVG + animasyon kaynağındaki geometri, aynı marka işaretini koruyacak şekilde kullanılır. Kesin Flutter çizim/animasyon çözümü uygulama promptunda testlerle tanımlanacaktır.

| Durum | UI/rota |
|---|---|
| Auth henüz çözülmedi | Marka + gerçek yükleme; örnek profil/home yok |
| Geçerli Auth yok veya SESSION_INVALID | Auth state temizliği → /login |
| PROFILE_REQUIRED | /register, yalnız profil tamamlama modu (UI-AUTH-003) |
| EMAIL_VERIFICATION_REQUIRED | /verify-email |
| READY | güncel config/izin kontrolü → /home; yalnız izinli offline pratik istisnası PDD-11 |
| SUSPENDED/DELETING/ROLE_NOT_ALLOWED | güvenli erişim durumu; modül içerik yok, izinli çıkış aksiyonu |
| Auth/config/network hata | sade hata + "Tekrar dene"; yetki doğrulanmadıysa protected yeni işlem yok |

Auth başlatma, `getSessionState`, gerekli token yenileme ve config kontrolü PDD-11 Bölüm 3/11; rota guard UI'dan bağımsız yetkinin yerini almaz. Başlangıç rota değişimleri replace; kullanıcı geri tuşuyla launch spinner veya Home'un yetkisiz eski instance'ına dönemez. Zorunlu güncellemede mevcut oturum devamının açık API kararı burada sessizce kesinleştirilmez.

### 9.3. UI-AUTH-002 — Giriş

**Rota:** /login, name ui-auth-002, guest/public; geçerli mevcut oturum varsa launch guard ile doğru auth/protected state'e yönlendirilir. Prototip `account(false)`. UI ekleme: şifre görünürlüğü ve şifre sıfırlama linki onaylı gereksinimlerden gelir. FR-AUTH-001–004, 006–007; PDD-11 3.4/3.6; TC-AUTH-001–004, 009, 016–017.

Sıra, auth ortak yerleşiminden sonra:

| Sıra | Bileşen | Görsel/içerik |
|---|---|---|
| 1 | Appbar marka | Karine işareti + wordmark |
| 2 | Koyu logo banner | 128 dp mevcut fullDark, 164 dp toplam |
| 3 | Başlık | "Tekrar hoş geldin" 29 sp, sol hizalı |
| 4 | E-posta | label "E-posta", placeholder "ornek@eposta.com" |
| 5 | Şifre | label "Şifre", maske; trailing show/hide |
| 6 | Şifre sıfırlama | sağ hizalı metin aksiyonu "Şifremi unuttum" |
| 7 | Birincil CTA | "Giriş yap" + sağ ok ikonu |
| 8 | İkincil CTA | "Hesap oluştur" |

Validasyon: e-posta boşsa "E-posta adresini gir.", biçim geçersizse "Geçerli bir e-posta adresi gir."; şifre boşsa "Şifreni gir." Şifre minimum/composition denetimi kayıt içindir; girişte mevcut hesabın Auth doğrulaması otoritedir. E-posta biçim validator'ının kesin yardımcı kod/test vektörleri PDD-06/uygulama promptunda sabitlenir.

| İşlem/durum | Davranış |
|---|---|
| Giriş CTA | local validation → Firebase Auth.signInWithEmailAndPassword; pending "Giriş yapılıyor…" |
| SDK giriş başarılı | güncel getSessionState; READY/home değilse 9.2 guard hedefi |
| Geçersiz kimlik bilgileri/hesap varlığına ilişkin sağlayıcı hatası | form üstü "E-posta veya şifre hatalı." genel mesaj; hesabın varlığı ayrıştırılmaz |
| Geçici ağ hatası | "Bağlantı hatası. Tekrar dene." mevcut form, tekrar normal kullanıcı aksiyonu |
| RATE_LIMITED | "Çok fazla deneme yapıldı. Bir süre sonra tekrar dene."; sunucu güvenilir süre verirse zaman sınırı |
| Giriş başarısızken ikinci submit | pending bitince güvenli tekrar; paralel Auth çağrısı yok |
| Şifremi unuttum | /forgot-password; istenirse mevcut e-posta yalnız in-memory form başlangıcı, URL/persistence yok |
| Hesap oluştur | /register, guest kayıt modu |
| Sistem geri | guest kök ekran; korumalı eski route stack'te bırakılmaz |

### 9.4. UI-AUTH-003 — Kayıt ve eksik profil kurtarma

**Rota:** /register, name ui-auth-003. Guest kaydı veya mevcut geçerli Auth hesabına bağlı PROFILE_REQUIRED profil tamamlama; bağımsız ikinci Auth hesabı yok. Kaynak `account(true)`; prototipte tek "Ad soyad" ve 6 karakter şifre vardır, onaylı MOD-AUTH alanları ve PDD-11 davranışı bunların yerine geçer. FR-AUTH-001, 004–005, 009; BR-AUTH-005/006/008; PDD-11 3.2–3.5; TC-AUTH-007–008, 010–015, 020.

Guest ekranında ortak logo banner, "Hesap oluştur" başlığı, aşağıdaki altı zorunlu alan tek sütun ve **sabit sırada**:

| Sıra | Alan / label | Normal yardımcı durum | Hatalı mesaj önerisi |
|---|---|---|---|
| 1 | Ad | Kişisel ad | "Ad 2–50 karakter olmalı." |
| 2 | Soyad | Kişisel soyad | "Soyad 2–50 karakter olmalı." |
| 3 | Kullanıcı adı | "3–20 karakter; küçük harf, rakam veya _" | "Kullanıcı adı yalnız küçük harf, rakam ve alt çizgi içermeli; 3–20 karakter olmalı." |
| 4 | E-posta | örnek: ornek@eposta.com | "Geçerli bir e-posta adresi gir." |
| 5 | Şifre | "En az 8 karakter, büyük harf, küçük harf ve rakam." | "Şifre en az 8 karakter olmalı ve büyük harf, küçük harf, rakam içermeli." |
| 6 | Şifre tekrarı | maskeli | "Şifreler eşleşmiyor." |

Ad ve soyad baş/son boşluklarının temizlenmesi, 2–50 Unicode code point ve kontrol karakteri kuralı PDD-11 3.3 önerisi; kesin yardımcı testler ortak validation sözleşmesinde. Username regex `^[a-z0-9_]{3,20}$` tam eşleşme; giriş otomatik küçük harfe çevrilmez; görünür hata verilir. Backend benzersizlik otoritesidir; anlık username araması yapan onaysız endpoint eklenmez. Şifre koşulu en az 8, en az bir uppercase, lowercase, digit; özel karakter zorunlu değil. Tam karakter sınıfları Firebase parola politikası uyum testiyle PDD-06'da kesinleşir. Password confirmation birebir eşit. Türkçe ad/soyad desteklenir. Normal girdilerde maxLength ile sessiz truncation yerine aşım validasyonu; password güvenli servis sınırları ayrıca doğrulanır.

Alanlardan sonra kullanıcı adı değiştirilemeyeceği konusunda kısa, işlevsel metin ("Kullanıcı adını daha sonra değiştiremezsin."). Birincil CTA "Kayıt ol"; ikincil "Giriş ekranına dön". Google/Apple, premium, örnek kullanım, gereksiz onboarding carousel yok. Giriş ve kayıt rolleri sabit USER/FREE; formda rol/plan seçimi yok.

**Kayıt işlem aşamaları**:

1. Tüm alanlar yerel geçerli → Auth createUserWithEmailAndPassword. Pending "Hesap oluşturuluyor…", çift tıklama engelli.
2. Auth UID oluştu → createUserProfile mutation, payload yalnız {firstName,lastName,username}; işlem UUID ve güvenilir profil transaction referansı PDD-11. E-posta/parola/tekrar bu payload'da yok.
3. Profil kabul edildi → doğrulama e-postasının ilk gönderim süreci ve /verify-email; yalnız Auth hesap oluşturulması Home açmaz.
4. username_taken veya profil/network kesintisi Auth oluşturulduktan sonra → **aynı** /register profil tamamlama modu. Başlık "Profilini tamamla"; üst aynı marka/banner, sadece Ad, Soyad, Kullanıcı adı alanları; mevcut Auth e-posta bilgisi sadece okunabilir gösterilir. Password ve tekrar alanı kaldırılır. CTA "Profili tamamla", ikincil "Oturumu kapat". Aynı UID'de yeni Auth hesabı oluşturulmaz.
5. Profil createUserProfile sonucu PROFILE_ALREADY_CREATED/alreadyCreated veya ağda kaybolan sonuç → getSessionState ile mevcut güvenilir durum; eski profil üzerine keyfi yeniden yazma yok. READY ise config guard, doğrulama eksik ise verify.
6. Yeniden açıldığında PROFILE_REQUIRED guard → kurtarma modu; işlem payload'ı değişecekse yeni UUID yalnız yeni mantıksal işlem için; taşıma hatası aynı payload/UUID ile güvenli tekrar.

| Hata/durum | UI davranışı |
|---|---|
| USERNAME_TAKEN | kullanıcı adı altında "Bu kullanıcı adı kullanılıyor. Başka bir kullanıcı adı seç."; mevcut UID/profil tamamlama devam |
| Kayıt başlatılamadı: e-posta/kimlik sağlayıcı genel hata | "Bu bilgilerle kayıt tamamlanamadı. Hesabın varsa giriş yapabilirsin."; ayrı hesap-varlığı ifşası yok |
| Auth oluşturuldu, profil tamamlanmadı | "Profilin henüz tamamlanmadı. Bilgilerini tamamla."; parola yok, yeni hesap yok |
| Bağlantı/provider hatası | Güvenli hata; form veya profile recovery tutulur, başarı varsayılmaz |
| All valid + backend kabul + doğrulama mail hata | hesap yeniden oluşturulmaz; verify ekranında gönderim hatası ve güvenli tekrar |

### 9.5. UI-AUTH-004 — E-posta doğrulama

**Rota:** /verify-email, name ui-auth-004; mevcut geçerli Auth UID ve profil var; EMAIL_VERIFICATION_REQUIRED. Yeni ekran, mevcut auth renk/brand ve form bileşenlerinden türetilir; FR-AUTH-004, 009; BR-AUTH-004, 007; PDD-11 3.4/3.5; TC-AUTH-001–003, 018–019.

Yerleşim: marka appbar; scroll içinde koyu auth banner (diğer auth ekranları ile aynı özgün marka); başlık "E-posta adresini doğrula"; açıklama "E-postana gönderilen doğrulama bağlantısını aç. Ardından buraya dönüp doğrulamayı kontrol et."; yalnız o anki Auth hesabına ait e-posta adresi güvenli kullanıcı metni olarak gösterilir. E-posta route argümanı/URL değildir. Birincil CTA "Doğruladım, kontrol et"; ikincil CTA "Doğrulama e-postasını yeniden gönder"; üçüncü metin aksiyonu "Oturumu kapat". İlk e-posta gönderilemediyse durum satırı gerçek hatayı gösterir; "gönderildi" sahte işaretlenmez.

| Durum | Doğrulama/yeniden gönder eylemi |
|---|---|
| İlk başarılı gönderim | "Doğrulama e-postası gönderildi." gereksiz sahte teslim garantisi yok |
| 60 saniye içi | Yeniden gönder disabled, "Yeniden gönder (kalanSn sn)"; kalan saniye güvenilir yerel önceki başarılı zaman ile hesaplanır |
| Başarılı gönderimden tam 60 sn sonra | Gönder butonu enabled (provider kısıtları hariç) |
| Gönderim başarısız | "E-posta gönderilemedi. Tekrar dene."; yeni 60 sn başarılı zaman kaydı yok |
| Uygulama yeniden açıldı | Aynı UID + kurulumun yerel başarılı gönderim cooldown'u korunur; otomatik tekrar e-posta yok |
| Kontrol CTA | Firebase Auth reload + ID token refresh → getSessionState. "Kontrol ediliyor…" spinner |
| Hâlâ doğrulanmadı | "E-posta adresin henüz doğrulanmadı." verify ekranı kalır |
| READY | Sistem erişim/route guard → home; başarısız SDK veya stale claim ile Home yok |
| ACCOUNT_SUSPENDED/DELETING/ROLE_NOT_ALLOWED | güvenli durum; normal korumalı akış yok |
| Offline | banner; kontrol/yeniden gönder online olana kadar işlem yok; çıkış yapılabilir |

İlk gönderim, başarılı profil oluşturma sonrası bir kez tetiklenir; e-posta tekrar yollama sadece UI aksiyonu ve geçerli normal yerel cooldown. E-posta doğrulama bağlantısını açma Firebase'in kendi akışındadır. Uygulamanın foreground'a dönmesi güncel doğrulamayı otomatik yeniden değerlendirebilir (gönderimi tekrarlamaz); ayrı kontrol CTA her durumda görünür. Kesin foreground tetikleme/deep-link ve Firebase action URL ayarları PDD-06'da belirlenir. 60 sn global arka uç garantisi değildir, aynı UID+kurulum normal istemci kuralıdır.

### 9.6. UI-AUTH-005 — Şifre sıfırlama

**Rota:** /forgot-password, name ui-auth-005; guest/public; UI-AUTH-002 giriş rotasından erişilir. FR-AUTH-006, TC-AUTH-009, PDD-11 3.6. Mevcut auth appbar üzerinde sol geri, orta "Şifremi unuttum", sağ küçük marka. Aynı auth form/body sisteminde başlık "Şifreni sıfırla"; yardımcı metin "E-posta adresini gir. Uygunsa şifre sıfırlama bağlantısı gönderilecek."; tek E-posta form alanı, "Bağlantı gönder" birincil CTA, "Giriş ekranına dön" ikincil metin aksiyonu. Başlangıç email formu mevcut girişten in-memory aktarılabilir, ayrı route parametre/persistence yok. Bu ekran yeni parola alanı veya hesap varlığı sorgusu içermez.

- Boş/geçersiz email: 9.3 alan hataları, sağlayıcı çağrısı yok.
- Geçerli biçim: Firebase Auth sendPasswordResetEmail; pending "Gönderiliyor…", paralel tıklama yok.
- Güvenli başarı/hesap varlığı ayrımı gerektiren sağlayıcı sonucu: tek ortak metin "Bu e-posta adresiyle bir hesap varsa şifre sıfırlama bağlantısı gönderilecektir." Gerçek teslimat garantisi iddiası yok. Başarı geri bildirimi aynı ekranda; "Giriş ekranına dön" aksiyonu. Hesabın bulunup bulunmadığını farklı ekran, renk veya metin ile açıklama.
- Geçici ağ ve güvenli hız sınırı hataları genel teknik hata; email değeri korunur. Şifre sıfırlama için e-posta doğrulamadaki 60 saniye kuralı otomatik uygulanmaz; provider kısıtları ve güvenli abuse policy PDD-06'da.
- Firebase e-posta linki kullanıcıyı sağlayıcı sıfırlama akışına götürür. İlk sürümde yeni şifre belirlemek için ayrı özel server endpoint, otp kodu veya uygulama içi sahte reset ekranı oluşturulmaz. Sonrasında kullanıcı login ile yeni parolayı kullanır.

### 9.7. Authentication aday UI kabul senaryoları

Test fixture kullanıcıları sentetiktir; gerçek hesaplara e-posta gönderilmez. Aşağıdaki tablo UI aday testleri; MOD-AUTH ve API-AUTH testlerini tamamlar, gerçek çalıştırılmış test değildir.

| UI test kimliği | FR/BR / API referansı | Senaryo | Beklenen |
|---|---|---|---|
| UI-AUTH-TC-001 | FR-AUTH-002/007 · PDD-11 3.4 | Başlangıç Auth çözülüyor | Logo görünür, korumalı ekran yok |
| UI-AUTH-TC-002 | FR-AUTH-004 · TC-AUTH-001–003 | Geçerli ama doğrulanmamış veya eksik profil | İlgili guard rotası, Home açılmaz |
| UI-AUTH-TC-003 | FR-AUTH-001 · PDD-11 3.6 | Giriş e-posta/şifre boş | Inline hata, SDK çağrısı yok |
| UI-AUTH-TC-004 | FR-AUTH-001/002 · PDD-11 3.6 | Yanlış şifre ya da bilinmeyen e-posta | Aynı güvenli hata metni |
| UI-AUTH-TC-005 | FR-AUTH-001/005 · TC-AUTH-010–015 | Kayıt ekranı | Ad, soyad, username, email, şifre, tekrar sırası |
| UI-AUTH-TC-006 | BR-AUTH-006 · TC-AUTH-007–008 | Şifre tekrarı farklı | Alan hatası, Auth çağrısı yok |
| UI-AUTH-TC-007 | FR-AUTH-005 · TC-AUTH-014 | Username "Ali" veya "ali ç" | Otomatik normalize edilmez; geçersiz |
| UI-AUTH-TC-008 | FR-AUTH-005 · API-AUTH-TC-002 | Username benzersizlik çakışması | Profil kurtarma aynı UID; yeni Auth hesabı yok |
| UI-AUTH-TC-009 | FR-AUTH-007 · API-AUTH-TC-004 | Auth oluştu, profil sırasında ağ koptu ve yeniden açıldı | Kayıt tamamlama 3 alan; parola yok |
| UI-AUTH-TC-010 | FR-AUTH-009 · TC-AUTH-018–019, API-AUTH-TC-014–015 | Mail sonrası 59/60. saniye | 59 disabled, 60 enabled; provider koşulları geçerli |
| UI-AUTH-TC-011 | FR-AUTH-009 · PDD-11 3.5 | Başarısız mail gönderiminde | Başarı zamanı güncellenmez |
| UI-AUTH-TC-012 | FR-AUTH-004 · API-AUTH-TC-007 | Kullanıcı "Doğruladım" basar, token stale | Koruma devam eder, refresh/guard gerekir |
| UI-AUTH-TC-013 | FR-AUTH-006 · TC-AUTH-009, API-AUTH-TC-012 | Bilinen ve bilinmeyen e-posta reset | Aynı gizlilik koruyan sonuç metni |
| UI-AUTH-TC-014 | FR-AUTH-003 · TC-AUTH-017 | Verify/recovery ekranından çıkış | Giriş ekranı; eski korumalı route yok |
| UI-AUTH-TC-015 | UI-BASE-TC-003/004 | 320 dp, büyük metin, klavye açık kayıt | Scroll ile bütün alanlar ve CTA erişilebilir |
| UI-AUTH-TC-016 | UI-BASE-TC-002 · PDD-05 2.1 | Giriş/kayıt marka/banner | Özgün light small ve dark full asset; yanlış logo yok |
| UI-AUTH-TC-017 | FR-AUTH-001 · PDD-11 3.2 | Kayıt CTA hızlı iki kez | Tek aktif Auth isteği; double submit yok |
| UI-AUTH-TC-018 | FR-AUTH-004/006 | Kullanıcı offline login/register/verify/reset ister | Yeni online Auth başarısı gösterilmez; doğru offline state |
| UI-AUTH-TC-019 | FR-AUTH-001 · PDD-11 3.1 | Form/rota/log/persistence incelemesi | Password yalnız Auth SDK; profil callable'a, URI ve cache'e yok |
| UI-AUTH-TC-020 | FR-AUTH-001 · PDD-05 6 | Auth ekranında Google/Apple, demo bypass ve rol/plan seçimi aranır | İlk sürümde hiçbiri yok |
| UI-AUTH-TC-021 | UI-AUTH-001 · özgün açılış kaynağı | Auth/config 3.15 sn öncesinde tamamlanır | Güvenilir rota derhal açılır; animasyon ek bekleme yaratmaz |
| UI-AUTH-TC-022 | UI-AUTH-001 · özgün açılış kaynağı | Auth/config 3.15 sn'den uzun sürer veya azaltılmış hareket açık | Statik son marka görünümü ve gerçek durum; tekrar/uzak font isteği yok |

Auth layout ölçüleri, banner, CTA metinleri ve form/guard ayrıntıları 27 Aralık 2026 tarihinde proje sahibi tarafından onaylandı. PDD-06 fiziksel güvenlik, mail aksiyon linki, provider ayarları ve doğrulama testlerinden önce herhangi bir uygulama geliştirme izni oluşturmaz.


## 10. UI-HOME-001 — Ana sayfa ekran sözleşmesi (ONAYLANDI)

Referans: MOD-HOME v0.7, PDD-11 Bölüm 4.2, FR-HOME-001–010, TC-HOME-001–023 ve özgün prototip `home(s)`. Rota `/home`, name `ui-home-001`; beş sekmeli shell'in ana sayfa sekmesi seçili. Yalnız ACTIVE, e-postası doğrulanmış USER erişebilir. Açık krem tema, aşağıdaki yerleşim ve metinler, 27 Aralık 2026 tarihinde proje sahibi tarafından onaylandı.

### 10.1. Yerleşim ve veri bağlama

SafeArea içinde üst appbar, dikey scroll ve altta beş sekmeli navigasyon. Yatay 18 dp (320 dp'de 15–16), gruplar arası 16 dp; tek sütun. Üst bar ve alt navigasyon sabit, içerik bunların arasında kayar. Küçük ekran veya büyük metin modunda düzen taşmaz.

| Sıra | Bileşen | İçerik, görünüm ve aksiyon |
|---|---|---|
| 1 | Üst bar | Sol Karine marka imzası, sağ bildirim butonu; `unreadNotificationCount > 0` ise sayısal badge, 0 ise badge yok. Badge ekran okuyucuya sayı ile açıklanır. Buton /notifications rotasını açar. |
| 2 | Karşılama | “Merhaba, {firstName}.”, display 29 sp; alt satır “Bugün hangi dosyayı açıyoruz?” (prototip). Kendi gerçek kullanıcısının adı, satır kaydırma mümkün. |
| 3 | Düello hero | Radius 23 dp, padding 16–18 dp, onaylı koyu hero renkleri ve özgün tokmak görseli; lig adı chip, “Düello” başlığı, “5 soru · Her soru 30 sn”; backend lig durumu, LP/sıra ve davet CTA. Dekoratif tokmak metnin arkasında okunurluğu bozmaz. |
| 4 | Soru çöz | Kitap görseli, “Soru çöz”, “Ders ve konu seç”, sağ ok; tam kart tıklanır, /practice. |
| 5 | Devam et | Yalnız `activePractice != null` ise Soru çöz kartından sonra; oynat ikonu, “Devam et”, “{ders adı} · {currentIndex + 1}. soru” (ders adı courses içindeki eşleşmeden; bulunamazsa “Kaldığın soruya dön”). Tıklama sessionId ile aktif oturumu açar. |
| 6 | Derslerim | “Derslerim” bölümü ve “Tüm konular” metin aksiyonu /practice'e gider. courses sırasını değiştirme. Ders satırında ders ikonu, ad, progress bar, distinctAnsweredCount/eligibleQuestionCount. Satır /practice'i bu courseId ön seçimli açar; konu seçimi yoksa dersin tamamı, kullanıcı değiştirebilir. |
| 7 | Alt navigasyon | Ana sayfa, Soru çöz, Düello, Lig, Profil; ortak Bölüm 4. |

Derslerim prototipte ders/konuyu karışık gösterse de onaylı DTO yalnız ders bazlı ilerleme sağlar; konuları ders gibi listeleme. `displayOrder ASC`, eşitlikte courseId ASC. `progressPercent` doğrudan sunucudan; bar 0–100, erişilebilir etiket “{ders adı}: {cevaplanan} / {uygun}, yüzde {progressPercent}”. Havuz 0 ise 0/0 ve %0; “Bu derste henüz soru yok.”. Doğruluk oranı ile ilerleme karıştırılmaz; düello/boş/tekrar ilerlemeyi artırmaz. courses boşsa “Henüz aktif ders yok.”; diğer geçerli kartlar çalışır.

### 10.2. Düello hero ve terfi gösterimi

`leagueCard` alanlarının tek kaynağı getHomeOverview. Sıra/LP için yerel hesap ve sahte eşik yok.

| Durum | Gösterim |
|---|---|
| READY | Geçerli tier için lig adı, “{rank}. sıra · {lp} LP”. |
| IN_ZONE | “Terfi hattındasın” — anlık durum, kesin terfi vaadi değil. |
| OUT_OF_ZONE | “Terfi hattının dışındasın”. |
| NOT_APPLICABLE | “Bu dönem terfi hattı yok” (en üst lig veya küçük grup). |
| PENDING_MEMBERSHIP | “Lig eşleşmen hazırlanıyor.”, varsa geçerli lig adı; null sıra/LP için 0 veya sahte değer gösterilmez. |
| incomingInviteCount = 0 | “Düello lobisine git”. |
| incomingInviteCount > 0 | “{N} tebligat · Düelloya git”. |

CTA her iki davet durumunda /duel lobisine gider, doğrudan belirli bir daveti kabul etmez. Terfi ilerlemesi, prototipteki 21 LP dolum barı yerine **sunucunun gönderdiği promotionZone durum etiketi** olarak gösterilir. Sayısal bir terfi yüzdesini uydurmak yok. Sonuç haftalık kapanışa bağlıdır. Bu görsel değişiklik önceki lig kurallarına uyum için proje sahibi tarafından onaylandı.

### 10.3. Ekran durumu, yenileme ve koruma

- İlk girişte skeleton: karşılama, hero, Soru çöz ve ders satırı alanları; gerçek sayı, isim, badge ve Devam et varmış gibi gösterilmez. Başarılı response tek DTO olarak yerleşir.
- Başarı: ekran girişinde, kullanıcının aşağı çekerek yenilemesinde, pratik/düello gibi sonuç değiştiren akıştan geri gelince `getHomeOverview`. Yenileme sırasında aynı UID'nin son geçerli özeti gösterilebilir; spinner ve eski güncellik bilgisiyle. UID değişiminde önceki veri temizlenir.
- İlk çağrı hata: “Ana sayfa yüklenemedi.”, “Tekrar dene”. Backend hatası 0 LP, 0 davet veya boş courses ile maskelenmez. Geç gelen farklı kullanıcı/önceki istek sonuçları yeni durumu ezmez.
- Offline: “İnternet bağlantısı yok. Gösterilen bilgiler güncel olmayabilir.”; yalnız yetkili aynı UID cache'i, cache yoksa “Çevrimdışıyken gösterilecek kayıtlı bilgi yok.”. Yeni pratik/düello başlatılmaz; CTA devre dışı ve gerekçe anlaşılır. Mevcut aktif bireysel oturuma yalnız geçerli offline devam paketi/izin mevcutsa dönülebilir; eksikse “Bu oturuma devam etmek için internet bağlantısı gerekiyor.”. Cache yaşam döngüsü ve yetki PDD-06/07.
- Soru çöz veya ders satırı mevcut aktif oturumda ikinci oturumu oluşturmaz. /practice kurulumundan yeni oturum isteğinde önce devam et/sonlandır seçimi, onaylı pratik API akışı; ana sayfa yalnız yönlendirir.
- Kart metinleri, titreşim/animasyon ve ikonlar kullanıcı işlemi olmadan davet kabul etmez, skor değiştirmez; ana sayfada mutating API çağrısı yok.

### 10.4. Ana sayfa aday UI kabul senaryoları

| Test | Senaryo | Beklenen |
|---|---|---|
| UI-HOME-TC-001 | READY kullanıcı, 2 okunmamış bildirim | Gerçek ilk ad, 2 badge, bildirim listesine rota |
| UI-HOME-TC-002 | unreadNotificationCount=0 | Badge gösterilmez; bildirim butonu erişilebilir |
| UI-HOME-TC-003 | 50/200 farklı cevap, %25 | Aynı sayaç ve %25 progress; doğruluk ile karışmaz |
| UI-HOME-TC-004 | Çalışılmamış aktif dersler ve havuzu boş ders | Sunucu sırası korunur; %0, boş havuz açıklaması |
| UI-HOME-TC-005 | courses boş | Gerçek empty state; diğer kartlar görünür |
| UI-HOME-TC-006 | activePractice=null / geçerli aktif oturum | Devam et sırasıyla gizli / görünür, doğru sessionId ve currentIndex |
| UI-HOME-TC-007 | Ders satırı tıklanır | courseId ön seçimli kurulum; otomatik yeni oturum yok |
| UI-HOME-TC-008 | 0 veya 2 davet | Tam olarak onaylı CTA metni, iki durumda da /duel |
| UI-HOME-TC-009 | promotionZone: IN_ZONE, OUT_OF_ZONE, NOT_APPLICABLE | Doğru metin, 21 LP eşiği/barı yok |
| UI-HOME-TC-010 | Lig üyeliği PENDING_MEMBERSHIP | Sıra/LP uydurulmaz; geçerli davet CTA korunur |
| UI-HOME-TC-011 | İlk loading ve backend hata | Skeleton ardından gerçek hata/tekrar dene; örnek veri yok |
| UI-HOME-TC-012 | Offline ve izinli cache / cache yok | Uyarı ve doğru boş durum; yeni işlem başlatılmaz |
| UI-HOME-TC-013 | Offline aktif oturum, geçerli paket var/yok | Yalnız paket ve güvenli izin varsa devam |
| UI-HOME-TC-014 | 320 dp, 2.0 metin ölçeği, uzun ders adı | Okunur kart, scroll, kesilmemiş eylemler |
| UI-HOME-TC-015 | Pratik sonucu sonrası geri dönüş | Özet tekrar yüklenir; sahte lokal puan/ilerleme artışı yok |

Bu senaryolar henüz çalıştırılmış testler değildir. Ana sayfanın prototip kaynaklı yerleşimi ve terfi gösterimi proje sahibi tarafından onaylandı.


## 11. Bireysel soru çözümü — ONAYLANDI

Referans: MOD-PRACTICE v0.11, PDD-11 Bölüm 6, 10 ve 12.7, MOD-AI ve Bölüm 3 tasarım tokenları. Mevcut kullanıcının soru çözümü ACTIVE/doğrulanmış USER sahiplik kurallarıyla sınırlıdır. Bu bölüm dört fonksiyonel ekran için proje sahibinin 27 Aralık 2026 tarihinde onayladığı görsel/etkileşim sözleşmesidir; ayrı uygulama promptu olmadan kod üretilmez. Önerilen yerleşim kaynak prototipteki setup, question, selected, locked, practiceResult ve kullanıcı tarafından paylaşılan seçili soru ekranını izler.

### 11.1. UI-PRACTICE-001 — Ders, konu ve soru sayısı seçimi

Rota /practice, name ui-practice-001; ortak alt navigasyonun Soru çöz sekmesi. Açık krem zemin. Üstte sol geri/orta “Soru çöz”/sağ küçük açık zemin marka işareti; kaydırılan alanda 23 dp radius açık çalışma hero kartı, özgün kitap görseli, “Soru çöz” ve seçilen ders adı; ardından 20 dp radius surface kurulum kartı (padding 16, aralık 16 dp). Form alanları sabit sırada:

| Alan | Denetim | Başlangıç / veri |
|---|---|---|
| Ders | Seçim listesi, tek seçim | Home'dan geçerli courseId gelirse ön seçim; diğer girişte “Ders seç”. Aktif dersler getPracticeCatalog(null) ile displayOrder ve ID sırası. |
| Konu | Seçim listesi, tek seçim | Ders seçilmeden pasif; seçilince getPracticeCatalog(courseId). İlk seçenek “Tüm konular” = topicId null, sonra aktif konular sırayla. Ders değiştirilirse konu tekrar Tüm konular. |
| Soru sayısı | İki eşit segment, 5 soru / 10 soru | Varsayılan 5 (onaylı), yalnız 5 veya 10. Seçili segment primary, metin/semantik selected. |
| Uygun soru sayısı | Yardımcı metin, backend scope count | N güncel katalog sayısı; alt hedefte “Bu kapsamda {N} soru var. Oturum {N} soruyla başlatılacak.”; “başka konulardan tamamlanır” yok. |
| Başlat | “Soru çözmeye başla” | min 49 dp, tam genişlik; geçerli ders/konu, güncel sayım ve N>0 iken online etkin. |

İlk form yüklemesi skeleton, seçimler veri gelene kadar pasif; ders değişiminde önceki dersin geç gelen sonucu yeni seçimi değiştirmez. N=0 ise “Bu kapsamda henüz çözülebilecek soru yok.” ve başlat pasif; aktif ders yoksa ayrı açıklama ve tekrar deneme. Başlangıçta sonuç yalnız katalog tahminidir; sunucu gerçek N'yi yeniden hesaplar. NO_ELIGIBLE_QUESTIONS veya yanlış/geri çekilmiş ders/konu hatasında güvenli mesaj ve katalog yenileme. Sunucu actualCount hedefin altında ise dönen gerçek sayı ile soru ekranı açılır; “{actualCount} soruluk oturum başladı.” geçici bilgilendirme gösterilebilir; yeniden onay/ikinci session oluşturulmaz. Kullanıcıdan soru kimlik listesi alınmaz. Soru seçimi önce hiç cevaplanmamış, her grupta son oturum dışı, eski cevaplama zamanı/düşük tekrar sayısı önceliklerine göre PDD-11 6.3 backend'de uygulanır.

Başlat CTA online çağrıda pending “Oturum hazırlanıyor…”, paralel istek yok. ACTIVE_PRACTICE_EXISTS güvenilir sessionId ile dialog: “Devam eden bir oturumun var.” / “Devam et” / “Oturumu sonlandır” / “Vazgeç”. Sonlandırma ikincil açık onay: “Kayıtlı cevapların korunacak. Kalan sorular cevaplanmamış olarak kalacak.”; sonlandırma API kabulünden sonra kullanıcı formda kalır, yeni oturumu kendisi başlatır. Tüm geçerli sorular zaten kilitliyse sonlandırma yerine sonuç akışına devam. Timeout aynı operationId/payload ile retry ve güncel session kontrolü; yeni UUID ile aynı isteği tekrarlama. Offline yeni oturum başlatılamaz; mevcut uygun cache varsa Home'dan Devam et kullanılabilir. Üst geri veya alt sekme, kurulum formundan ayrılır; gerçek oturumu kendiliğinden sonlandırmaz.

### 11.2. UI-PRACTICE-002 — Soru ekranı ve cevap kilidi

Rota /practice/session/:id, name ui-practice-002; :id sessionId. Alt navigasyon yok; üst bar sabit, gövde dikey scroll; CTA alanı SafeArea içinde altta sabit, scroll altında yeterli padding. Açık krem #FAF7EF arka plan; kullanıcı referans görselinin hiyerarşisi aşağıdaki sırada korunur. Referans ölçüler 390 dp; büyük metin ve uzun içerik scroll ile erişilebilir.

| Sıra | Bileşen | Görsel / davranış |
|---|---|---|
| 1 | Appbar | Sol geri 48×48 hit target, ortada “Soru çöz”, sağda 30 dp özgün küçük açık marka. |
| 2 | Ders + indeks | Sol ders adı uppercase 13 sp, sağ softSurface chip “{currentIndex + 1} / {actualCount}”. Ders adı izinli katalogdan courseId ile çözülür; henüz bulunamazsa “Soru çöz”. |
| 3 | Bölümlü ilerleme | actualCount kadar 4 dp yüksekliğinde eşit segment, gap 5 dp; mevcut ve önceki pozisyonlar primary, sonraki outline; excluded indeksler ayırt edilebilir çizgi/desen ve semantik etiket. Gerçek sayı sabit, dışlanan soru yerine yenisi yok. |
| 4 | Soru kökü | 22 sp Inter 800; genişliğe göre sarılır, kesilmez. |
| 5 | Şıklar | A–E, server tarafından verilen sabit sırada. Tam genişlik kart min 57 dp, radius 16, padding 9/11, gap 12; kartlar arası 8 dp; solda 34×34 harf rozeti, 15 sp metin; sağ seçim/durum işareti. Kart seçimi tek şık, scroll ile büyüyebilir. |
| 6 | Onaylı açıklama | Yalnız güvenilir LOCKED ve geçerli içerik; başlık ikon + “Doğru cevap” / “Yanlış cevap” / “Boş bırakıldı”, açıklama ve mevcut onaylı kaynak bilgisi. |
| 7 | Yapay zekâya sor | Radius 19 dp, 14–16 dp padding; kilit kapalı, açık veya bekleyen durum Bölüm 11.4. |
| 8 | Alt aksiyon | OPEN: “Cevabı kilitle” birincil CTA ve altında “Boş bırak”. LOCKED: yalnız “İleri” veya “Sonucu gör”. |

Şık görsel durumları:

| State | Gösterim |
|---|---|
| OPEN / seçilmemiş | surface, outline, letterSurface/letterText; doğru/yanlış etiketi yok. |
| OPEN / yerel seçili | selectedSurface, primary iç kenar 2 dp ve referanstaki seçili dış halka, primary harf kutusu/surface harf; sağ tik yalnız “Seçildi” anlamındadır. Doğruluk rengi/etiketi/anahtar yok. |
| SUBMIT_PENDING | Son seçili şık korunur; bütün şıklar, kilitle ve boş bırak pasif. Pending metin “Cevap kaydediliyor…”. |
| LOCKED / CORRECT | Doğru şık successSurface/Outline/Text + tik ve “Doğru cevap”. |
| LOCKED / WRONG | Seçilen yanlış şık errorSurface/Outline/Text + çarpı ve “Cevabın”; doğru şık success renk ve “Doğru cevap”; diğerleri nötr. |
| LOCKED / BLANK | Hiç yanlış seçili kart oluşturulmaz; doğru şık success renk/etiket, açıklama başlığı “Boş bırakıldı”. |
| OFFLINE_PENDING | Yerel kilit seçim ve nötr gösterge; doğru/yanlış/başarı yüzdesi yok, “Bağlantı geldiğinde açıklama ve sonuç güncellenecek.” |
| WITHDRAWN | Geri çekilmiş soru kökü/şık/çözüm ve AI kaldırılır; “Bu soru değerlendirme dışı bırakıldı.”; güvenilir DTO'ya yenilenir. |

İlk soru OPEN, seçim yok ve kilitle pasif. Seçenek tıklaması yalnız yerel taslak; başka şık seçilebilir, aynı şık ikinci kez basılırsa seçili kalır; seçim sunucuya ayrı gönderilmez. Boş bırak düğmesi seçim olsa da açık; onay dialogu “Bu soruyu boş bırakmak istiyor musun?” / “Boş bırak” / “Vazgeç”; kabulde selectedOptionKey=null. Cevabı kilitle doğrudan onay aksiyonudur. submitPracticeAnswer yalnız tanımlı payload + operationId; istemci doğru cevabı hesaplamaz. Başarı dönünce LOCKED ve doğru/yanlış/boş sonuç; otomatik sonraki soru yok. Açıklama yalnız backend cevabı, kaynak linki yalnız DTO'daki doğrulanmış kullanılabilir bilgi; örnek Anayasa bağlantısı, uydurma madde veya sürüm yok. Geçici hata durumunda aynı işlem ile retry; belirsiz server sonuçta yeni seçimle yeniden submit yok, getPracticeSession ile güvenilir güncel durum. İlk kilit sonrası şıkların tümü etkileşimsiz.

İleri yalnız kilitli cevap veya izinli offline bekleyen kayıt sonrası. Online advancePracticeQuestion(sessionId, fromQuestionIndex), yeni güvenilir currentIndex ile seçim temizlenir ve scroll başa döner. Son geçerli pozisyon için “Sonucu gör”, advance sonrası COMPLETED ise result rotasına replace. Excluded indeksler atlanır; sonraki geçerli pozisyon hesabı DTO ve API sözleşmesine göre. Ekran üst geri ve sistem geri, oturumu silmeden /home'a döner; önceki soruya cevap değiştirmek için gitmez. Bireysel oturumda sayaç/süre sınırı yok, düello zamanlayıcısı buraya taşınmaz. Onaylanmamış yerel seçim bir kayıtlı cevap değildir; yeni route açıldığında sunucu OPEN ise seçim yoktan başlar.

**Offline, çakışma ve geri çekme:** yalnız aynı UID/installation ve aynı süreçte 24 saatten az geçerli PDD-06 bundle yetkisi; cold-start offline veya süre dolmuşsa “Devam etmek için internete bağlan.”, pending korunur; yerel submit/advance sabit operationId ile sıraya yazılır, kullanıcı kayıtlı sıradaki sorulara devam edebilir. Online kabul olmadan doğru/yanlış/açıklama/AI açılmaz; son pozisyondan sonra “Cevaplar bağlantı geldiğinde eşitlenecek.”, nihai sonuç gösterilmez. Online dönüşte sıra korunarak sync + refetch; ilk server kabulünden farklı kayıt zorlanmaz, “Oturum başka bir cihazda güncellendi. Güncel oturum gösteriliyor.”. CONTENT_WITHDRAWN geldiğinde eski içerik, cache ve gösterim geçersiz; gerçek güncel oturuma dön, yeni soru ekleme. Tümü çekildiyse CANCELLED/CONTENT_WITHDRAWN sonucu, başarı yok.

### 11.3. UI-PRACTICE-003 — Sonuç özeti ve UI-PRACTICE-004 — Soru inceleme

**Sonuç:** /practice/session/:id/result, name ui-practice-003, terminal owner kayıt için getPracticeReview. Ekran açık tema, alt navigasyon yok; geri /home. Açık kart ortasında ~112 dp dairesel progress ring, içte correctCount/evaluatedCount; altında “Oturum tamamlandı”, ders adı ve “%{accuracyPercent} başarı”. 3 ayrı ikon/metinli sayaç: doğru, yanlış, boş. Sunucu floor(100 × correctCount / evaluatedCount); net puan/LP göstermez. excludedCount>0 ise “{excludedCount} soru değerlendirme dışı”; actualCount ve değerlendirilen adet açık, geri çekilen yanlış/boş sayılmaz. ABANDONED ise “Oturum tamamlanmadı”, cevaplanan/gerçek soru sayısı ve geçerli doğru/yanlış/boş; başarı yüzdesi ve başarı ring'i yok, cevaplanmayan sorular otomatik boş değil. CANCELLED ise “Oturum iptal edildi”, CONTENT_WITHDRAWN gerçek açıklama; %0 ya da tamamlanmış görünümü yok. Offline pending nihai sonuç ekranındaki başarı, sayaç ve çözümü açmaz.

“Soru dökümü” başlığı altında kayıtlı soru indeksleri artan sıra, her satır “{questionIndex+1}. soru”, doğru/yanlış/boş ikon+etiket; geri çekilmiş için “İçerik geri çekildi” erişim kapalı, cevaplanmamış için “Cevaplanmadı”, çözüm açılmaz. API yalnız answers listesindeki izinli detayları verir; eksik pozisyon için uydurma şık/cevap yaratılmaz. İnceleme satırı yalnız izinli kilitli kayıt için /practice/session/:id/review/:questionIndex. Birincil CTA “Yeni oturum” /practice, ikincil “Ana sayfaya dön” /home; yeni oturum otomatik yaratılmaz, güncel aktif oturum kontrolü sürer.

**İnceleme:** /practice/session/:id/review/:questionIndex, name ui-practice-004, terminal owner, sıfır tabanlı geçerli indeks. Başlık “Soru incelemesi”; mevcut cevap ekranının açık LOCKED tokenları, doğru/yanlış/boş sonuç, onaylı açıklama/kaynak, yetkili AI kartı. Şıklar read-only; kilitle, boş bırak ve oturum ilerletme yok. Geri aynı sonuç özetine döner. İçeriği geri çekilmiş veya cevaplanmamış indeks derin bağlantısında ilgili güvenli açıklama ve sonuç ekranına dönüş; eski içerik veya AI gösterilmez. Sonuç ve inceleme ilk fetch loading, güvenli hata/tekrar dene; sahiplik veya güncel içerik doğrulanmazsa korumalı detay açılmaz.

### 11.4. Ortak AI açıklama kartı — bireysel ekranlarda

Onaylı mevcut soru ekranındaki kilitli panel; OPEN/yerel bekleyen offline cevap: kilit ikonu, “Yapay zekâya sor” ve “Cevabını kilitleyince açılır.” (offline pending'de “Bağlantı geldiğinde açılır.”), seçenek ve tıklama yok. Gerçek LOCKED ve aiAvailable=true, geçerli içerik/online olduğunda aynı panel genişler. Üç sabit buton, tam bu sırada ve metinle; tek sütun, 48 dp min tap, uzun metin sarılır:

1. Maddeyi sade anlat — SIMPLIFY_ARTICLE
2. Bu cevap neden doğru? — EXPLAIN_CORRECT_ANSWER
3. Örnek olayla açıkla — EXPLAIN_WITH_CASE

Serbest metin alanı, “gönder” butonu veya özel prompt yok. getAiUsage'dan “Bugün kalan: {remainingCount}/{limit}” (limit 5), veri bilinmiyorsa sahte 5 gösterme. remainingCount=0 iken “Günlük yeni açıklama hakkın doldu. Kayıtlı açıklamalar kullanılabilir.”; cache olup olmadığını istemci bilmediğinden üç seçenek online yetkili request yapabilir, sunucu cache veya quota hatası verir, yeni üretimi başlatma yetkisi yok. Seçili buton pending sırasında 3 seçenek yeni paralel isteğe kapanır; “Açıklama hazırlanıyor…”. requestAiExplanation yalnız contextType=PRACTICE/contextId=sessionId/questionIndex/optionCode, UUID; PENDING ise pollAfterSeconds ile getAiRequestStatus, ekranda sadece ilgili context'e ait sonuç; route çıkışında poll iptali, sunucu üretimi hakkında başarısız/iptal iddiası yok. Sonra güvenilir requestId ile uygun recovery. SUCCEEDED açıklama ve izinli kaynak referanslarını “Yapay zekâ açıklaması” başlığıyla ayrı göster; onaylı açıklamanın yerini almaz. Cache ve başarısız istek kota tüketmez; displayed remainingCount her dönüşte usage DTO'dan, yerel sayaç azaltma yok. AI_QUOTA_EXHAUSTED, AI_NOT_AVAILABLE, geçici hata ve offline açıklamaları anlaşılır, retry aynı belirsiz request kimliğiyle; geri çekilmiş soru veya offline durumda kayıtlı AI sonucu tekrar talep edilmez. Aktif düelloda bu kart hiçbir şekilde açılmaz.

### 11.5. Bireysel ekran aday UI kabul senaryoları

| Test | Senaryo | Beklenen |
|---|---|---|
| UI-PRACTICE-TC-001 | Ders/konu seçimi, ders değişimi | Tüm konular yalnız ilgili ders; eski response yok, topic reset |
| UI-PRACTICE-TC-002 | 7 uygun soru, hedef 10 | Bilgilendirme; 7 gerçek soru, başka konu yok |
| UI-PRACTICE-TC-003 | 0 uygun soru | Başlat kapalı, açıklama |
| UI-PRACTICE-TC-004 | Aktif oturum varken yeni başlat | Devam et/sonlandır/vazgeç; ikinci session yok |
| UI-PRACTICE-TC-005 | OPEN, henüz seçim yok | A–E, kilitle pasif, AI kapalı |
| UI-PRACTICE-TC-006 | A ardından B seçilir | B tek seçili, doğru cevap/AI yok |
| UI-PRACTICE-TC-007 | Seçili kart, sunucu gecikiyor | Kesin doğruluk rengi yok; çift submit engelli |
| UI-PRACTICE-TC-008 | CORRECT/WRONG/BLANK güvenilir kabul | Doğru şık/sonuç/onaylı açıklama ve yetkili AI; şıklar kilitli |
| UI-PRACTICE-TC-009 | Boş bırak onayı reddedilir | Mevcut seçim ve OPEN korunur |
| UI-PRACTICE-TC-010 | Üst geri, sonra Devam et | Aynı oturum/sunucu konumu; terk/yeniden seçim yok |
| UI-PRACTICE-TC-011 | Son kilitli soru, Sonucu gör iki kez | Tek terminal sonuç |
| UI-PRACTICE-TC-012 | 7 gerçek soru, 4 doğru | Server %57; hedef 10 kullanılmaz |
| UI-PRACTICE-TC-013 | 5 sorudan 1 geri çekildi, 3 doğru 1 yanlış | %75, 1 değerlendirme dışı, sahte boş yok |
| UI-PRACTICE-TC-014 | Tüm sorular geri çekildi | Sistem CANCELLED, başarı yok |
| UI-PRACTICE-TC-015 | Manuel sonlandırılmış oturum | Geçerli cevaplar kalır; yüzde/otomatik boş yok |
| UI-PRACTICE-TC-016 | Geçerli sonuç soru inceleme | Salt okunur cevap; değiştirme/advance yok |
| UI-PRACTICE-TC-017 | Geri çekilmiş veya cevaplanmamış inceleme | Çözüm/AI yok, güvenli metin |
| UI-PRACTICE-TC-018 | Offline yeni test | Başlatılamaz |
| UI-PRACTICE-TC-019 | Offline uygun bundle ile cevap/son pozisyon | Nötr bekleyen; açıklama/AI/yüzde yok; yeniden online kabul |
| UI-PRACTICE-TC-020 | Başka cihaz ilk cevabı kabul etti | Güvenilir seçim korunur, çakışma mesajı |
| UI-PRACTICE-TC-021 | Soru ekranı 320 dp, 2.0 yazı, uzun seçenek | Scroll, CTA erişilebilir; beş etiket görünür |
| UI-PRACTICE-TC-022 | Uygun AI kartı açılır | Üç sabit seçenek, talep alanı yok |
| UI-PRACTICE-TC-023 | AI hakkı 0, uygun cache / cache yok | İlkinde ücretsiz sonuç, ikincide güvenli kota mesajı, yeni üretim yok |
| UI-PRACTICE-TC-024 | AI başarısızlığı ve pending sonrası başarı | Sayaç yalnız güvenilir usage; kota çift tüketmez |
| UI-PRACTICE-TC-025 | Soru kaynağı geri çekildi veya yabancı session erişimi | Gizli/geri çekilmiş içerik, çözüm/AI açılmaz |

Bu 25 senaryo aday testlerdir; henüz çalıştırılmadı. Proje sahibi varsayılan 5 soru, boş bırak onay dialogu, sonuç ekranı CTA'ları ve üç seçenekli AI panelinin yerleşimini onayladı.


## 12. Hukuk düellosu ekran sözleşmeleri — ONAYLANDI

Referans: MOD-DUEL v0.11, PDD-11 Bölüm 7, 8, 10, 12.7, MOD-LEAGUE ve MOD-NOTIFICATION. Yedi ayrı fonksiyonel rota; son 10 saniye, sonuç türleri, bekleme nedenleri ayrı ekran sayılmaz. Bütün düello rotaları doğrulanmış ACTIVE USER, kendi katılımcı kaydı ve ilgili action flag/server guard ile korunur. Koyu yeşil marka teması onaylıdır. Rota ayrıntıları, metinler ve görsel değişiklikler 27 Aralık 2026 tarihinde proje sahibi tarafından onaylandı. Kaynak görseller: prototip lobby / game / urgent / pending / decision / draw / loss, tokmak PNG ve özgün küçük koyu logo. Koyu zemin #142A1F ve radial gradient Bölüm 3; darkSurface kartları, krem onSurface ve CTA, copper yalnız vurgu. Hiçbir sabit isim, bot, skor, örnek bekleme/başlat düğmesi veya demo tekrar oyunu gerçek düelloya kopyalanmaz.

### 12.1. UI-DUEL-001 — Düello lobisi

Rota /duel, name ui-duel-001; ortak beş sekmeli shell'de Düello seçili. 18 dp yatay marj, 16 dp dikey bölüm aralığı, tek dikey scroll. Üst bar “Düello lobisi” ve Karine marka işareti; başlık “Duruşma sırası”, alt bilgi “Aynı 5 soruyu farklı zamanlarda çözün.”. Açılış, foreground, yenileme, ilgili bildirim ve davet/oyun akışından dönüşte getDuelLobby(incomingCursor=null); ders seçenekleri getPracticeCatalog(null) üzerinden aynı katalog kuralları.

| Sıra | Bileşen | İçerik / eylem |
|---|---|---|
| 1 | Gelen tebligatlar | incomingInvites DTO sırası; en yeni geçerli davet için 23 dp radius tokmak dekorlu ana kart, kalan davetler 19 dp radius satır. Gerçek rakip kullanıcı adı, varsa avatar, ders (katalogdan), 5 soru ve kabul son tarihi. “Daveti incele” → /duel/:id. incomingNextCursor varsa “Daha fazla göster”; 20/sayfa ve duelId ile tekilleştirme. İlk sayfa boş fakat sonraki cursor varsa yalnız boş state gösterilmez. Gelen davet gerçekten yoksa “Henüz gelen tebligat yok.” |
| 2 | Yeni düello | “Arkadaşını davet et” / “Ligden rakip” iki segment; varsayılan arkadaş. Seçili segment krem, koyu yazı. Ders tek seçim, ilk girişte “Ders seç”, yalnız aktif dersler; 5'ten az uygun soru varsa açıklama “Bu derste düello için en az 5 uygun soru gerekli.” ve gönder/rakip bul kapalı. Son sayı sunucuda doğrulanır. |
| 3 | Arkadaş modu | “Arkadaşının kullanıcı adı” alanı (tam username eşleşmesi; 3–20 küçük harf/rakam/_), “Rakibi bul” CTA; geçerli sonuçta public avatar, username ve varsa lig/unvan. Kullanıcı adı değişince eski arama sonucu temizlenir. “Tebligat gönder” yalnız geçerli seçili ders + güncel eşleşen rakip için etkin. |
| 4 | Arkadaş kapasitesi | “Aktif arkadaş düelloları: {friendlyUsedCount}/3”; gönderenin bekleyen daveti dahil, gelen davet kabul edilene kadar alıcının slotu değil. Limit doluysa yeni oluşturma engelli, mevcut düellolar kullanılabilir. |
| 5 | Lig modu | Kullanıcı adı alanı yok, “Rakip bul” yalnız uygun ders seçildiyse. Mevcut geçerli rankedQueue WAITING ise “Eşleşmeyi görüntüle” → /duel/queue; mevcut activeRanked varsa “Lig düellona dön” → ilgili detay. İkinci lig düellosu yok. |
| 6 | Süren düellolar | outgoingInvites, activeFriendly ve activeRanked; aynı duelId iki listede bulunursa tek satır. DTO sırası korunur (giden davetler, arkadaş, lig; ranked tek kayıt). Tür, rakip username, ders, yalnız kendi ilerleme durumu ve geçerli süre bilgisi. Başlat/Devam/Daveti incele durumları sunucu flag'lerine göre. “Aktif düellon yok.” yalnız gerçekten boşsa. |

Arkadaş araması findDuelOpponent, özel isim/e-posta sorgusu yok. OPPONENT_UNAVAILABLE genel “Bu kullanıcıyla şu anda düello başlatılamıyor.”; kendi hesabı ve uygun olmayan hedef için özel hesap statüsü açıklanmaz. createDuelInvitation payload yalnız opponentUserId, opponentUsername, courseId, operationId; gönderim “Tebligat gönderiliyor…”, başarı getDuelLobby yenile + davet detayına geç. Gönderen kabulü beklemeden kendi sorularına başlayabilir; CTA otomatik soru açmaz. FRIENDLY_LIMIT_REACHED, DUPLICATE_DUEL ve NO_DUEL_QUESTIONS durumlarında ilgili açık mesaj ve yenileme. joinRankedQueue yalnız courseId, seçilen gerçek kullanıcı yok; WAITING → queue, MATCHED → ilgili detay. LEAGUE_MEMBERSHIP_PENDING, ACTIVE_RANKED_EXISTS, QUEUE_ALREADY_WAITING durumlarında gerçek mevcut duruma yönlendir, yeniden istek yağmuru yok.

Lobi skeleton, loading/error/empty ayrımı; hata “Düello lobisi yüklenemedi.” + “Tekrar dene”. Offline sadece güvenli son durum varsa güncel olmadığını göster; arama, gönderme, eşleşme, kabul/reddetme, soru çözme ve durum değişiklikleri kapalı. Aktif bireysel oturum lobiye erişimi engellemez.

### 12.2. UI-DUEL-002 — Davet ve düello detayı

Rota /duel/:id, name ui-duel-002; :id duelId. Alt navigasyon yok. Başlık “Düello detayı”, üst geri /duel. İlk durum izinli getDuelState(duelId).lobbyItem ve güncel state ile doğrulanır; gelen davet ilk lobi sayfasında olmasa da yetkili bildirimden açılır; yetkili terminal kayıt getDuelResult; yeni detay endpointi icat edilmez. Lobi DTO yoksa güvenilir durumun sağlayabildiği alanlarla yetin, eski bildirimden skor/kimlik/aksiyon varsayma. Kart: arkadaş/lig türü, gerçek rakip adı (yoksa “Karşı taraf”), 5 soru · 30 sn, ders adı katalog eşleşirse, geçerli timestamps'ten Türkiye saatinde “Kabul için son tarih: …” veya “Çözüm için son tarih: …”. Sayaç cihazın değiştirdiği deadline üretmez. Aksiyonlar yalnız server action flag'leri/izinli duruma göre.

| Durum | Birincil / ikincil aksiyon |
|---|---|
| PENDING_ACCEPTANCE, INCOMING | “Daveti kabul et” / “Reddet”; canAccept/canReject; kabulün ortak 24 saatlik çözüm süresini başlatacağı ve 5×30 sn bilgisi. Kabulde ACTIVE DTO alınır, detay kalır ve “Düelloya başla” açılır; otomatik zamanlayıcı başlamaz. Reddetmede onay dialogu, başarılı CANCELLED sonucu. |
| PENDING_ACCEPTANCE, OUTGOING | “Düelloya başla” / “Düelloya devam et” (canStartOrResume), “Daveti geri çek” (canCancelInvitation); ikincil ayrı onay dialogu. Gönderen COMPLETED ise “Karşı tarafı bekle”; geri çekme hakkı yalnız halen bekleyen davette. |
| ACTIVE, NOT_STARTED / IN_PROGRESS | “Düelloya başla” / “Düelloya devam et”; aktif sorunun süresi uygulama dışında da akacağı konusunda tek satır uyarı. Başlat isteği play rotasında openDuelQuestion ile. Kabul sonrası daveti geri çek/terk ederek anında mağlubiyet butonu yok. |
| ownProgress=COMPLETED | “Karşı tarafı bekle” → wait; iki taraf tamamladıysa da yalnız RESOLVED server sonucu açılır. |
| RESOLVED / CANCELLED | Güvenilir sonuç rotası; yeni cevap/iptal/tekrar kabul yok. |

Davet kararları respondToDuelInvitation ACCEPT/REJECT, geri çekme cancelDuelInvitation. Aynı mutation/payload için sabit operationId, paralel eylemler disabled. INVITATION_EXPIRED ve işlem yarışı sonucu geçerli güncel durumu refetch; eski flag'le yanlış başarı yok. Slot dolu kabul girişiminde “3 aktif arkadaş düellon var. Yer açıldığında süre dolmadan kabul edebilirsin.”; bekleyen davet silinmez. Bildirim yönlendirmesi yetkili detay resolve eder, bildirime tıklamak kabul etmek/oyunu başlatmak değildir.

### 12.3. UI-DUEL-003 — Lig eşleşmesi kuyruğu

Rota /duel/queue, name ui-duel-003, koyu tema, üst geri /duel. Merkezi koyu kart, bekleme ikonu, “Rakip aranıyor”, “Aynı ligde ve aynı derste uygun bir oyuncu aranıyor.”, seçili ders, güvenilir lig kademesi, kuyruk son tarihi. Sahte yüzde, tahmini kesin süre, rastgele oyuncu veya bot yok. getRankedQueueStatus girişte ve foreground/yenilemede; foreground açık WAITING iken önerilen tek uçuşlu 15 sn periyodik durum yenileme (backend rate limit doğrulanacak), bildirimde de güncel durum alınır. Ekran ayrılınca poll durur, sunucu kuyruğu devam eder. Kullanıcı lobiden “Eşleşmeyi görüntüle”yle geri dönebilir.

| Durum | UI |
|---|---|
| WAITING | “Aramayı iptal et” CTA, onay dialogu; cancelRankedQueue doğru requestId. Alt metin “Beklerken lobiden ayrılabilirsin.” |
| MATCHED | “Rakip bulundu”, “Düelloya git” → matchedDuelId detay; seçim gerçekleşti diye soru açılmaz. İptal yarışı QUEUE_ALREADY_MATCHED ise aynı yönlendirme. |
| CANCELLED | “Arama iptal edildi.”, “Lobiye dön”. |
| EXPIRED | “24 saat içinde eşleşme bulunamadı.”, “Lobiye dön”; kendiliğinden yeni kuyruk oluşturulmaz. |
| NONE | “Aktif eşleşme talebin yok.”, “Lobiye dön”. |
| Offline / error | Gerçek durum güncellenemiyor uyarısı, “Tekrar dene”; iptal başarı varsayılmaz, bekleme göstergesi sahte eşleşme yaratmaz. |

### 12.4. UI-DUEL-004 — Aktif düello

Rota /duel/:id/play, name ui-duel-004; alt navigasyon yok. Güvenilir getDuelState öncesi yalnız yükleme, soru ve sayaç yok. İlk açılışta kullanıcı detay aksiyonuyla başladıysa NOT_STARTED / BETWEEN_QUESTIONS hâlinde openDuelQuestion(expectedQuestionIndex); devamda aynı açık soru/süre, QUESTION_EXPIRED ise syncDuelState; terminal durum her şeyin üstünde. Kaynak koyu arena düzeni:

| Sıra | Bileşen | Görsel / davranış |
|---|---|---|
| 1 | Appbar | Geri 48 dp hit area, ortada “Hukuk Düellosu”, alt satır “Her soru 30 sn”; sağ chip “{currentIndex+1} / 5”. |
| 2 | Arena | Üstte sen / merkez sayaç / rakip. İsim ve avatar sadece güvenilir açık profil bilgisi, eksik avatar nötr varsayılan; gerçek rakip bilinmiyorsa “Karşı taraf”. 56 dp avatar önerisi, ortada 88 dp dairesel timer, krem rakam 26 sp tabular, “sn”; ince zaman rayı. |
| 3 | Tokmak | Özgün gavel.png, merkezde sabit nötr konum; yalnız kendi güvenilir cevap kilidi sonrasında kısa merkezde vurma vurgusu önerisi (azaltılmış harekette statik), rakip doğruluğu/skor farkı/cevap hızıyla hiçbir ilişki yok. |
| 4 | Soru | Radius 20 dp darkSurface kart, ders adı ve 22 sp soru kökü, uzun metin sarılır. |
| 5 | A–E seçenekleri | 57 dp min, radius 16, kartlar koyu surface/outline; 34 dp harf rozeti; seçili bekleme anında krem/nötr kenar. Tıklama doğrudan submit; ikinci kilit veya boş bırak butonu yok. |
| 6 | Durum | “Seçtiğin şık anında kilitlenir.” → “Cevap gönderiliyor…” → yalnız sunucu kabulüyle “Cevap kilitlendi”; timeout “Süre doldu.”, server doğrulamasından sonra “Süre doldu · Boş bırakıldı”. |

**Sayaç:** yalnız START/DEADLINE ve güvenilir serverTime ile senkronize; yanıt alındığında güvenilir saat tahmini monoton geçen süreyle ilerletilir (PDD-11), cihaz wall-clock değişimi yeni süre yaratmaz. Gösterilen saniye max(0, ceil(remainingMs/1000)), progress oranı 0–1 olarak saklanan soru süresiyle hesaplanır; normal 30 sn, son ortak/davet sınırı nedeniyle daha kısa olabilir. 10 sn ve altında bakır/peach vurgu ve “Süre azalıyor” semantik etiketi, renk tek bildirim değildir; 0'da tüm seçenekler pasif, syncDuelState ve getDuelState. Saniye başına ekran okuyucuyu sürekli kesme; eşik ve süre bitişi anlamlı bildirilir. Server süresi ağ gecikmesini içerir; client tahmini sunucu kararına üstün değil. Önceki soru kilitlenince sonraki online openDuelQuestion isteği hemen gönderilir, sonraki 30 sn ancak güvenilir açma anında başlar. Başarılı son kayıt ownStatus COMPLETED ise wait veya güvenilir terminal. Tam 5 cevap/timeout sonrası kendiliğinden skor hesaplama yok.

**Cevap, ağ ve geri:** tek şık tıklaması doğru questionIndex, questionId, versionId ile submitDuelAnswer. Beklerken tüm şıklar disabled; sadece aynı belirsiz işlem/operationId ile retry, süre dolmuşsa yeni seçim yok ve sync. QUESTION_TIME_EXPIRED, ANSWER_ALREADY_LOCKED veya INVALID_STATE sonrası refetch. Yeşil/kırmızı doğruluk, onaylı açıklama, AI kartı (kilitli olsa dahi), rakip skoru ve soru listesi gösterilmez. Kaydedilmiş cevapların sayısı sadece kendi ilerlemesidir. Bağlantı kaybı: “Bağlantı kesildi. Açık sorunun süresi işlemeye devam ediyor.”, seçimler disabled, yerel cevap kuyruğu yok. Tekrar online sync ve gerçek state, açılmadık sonraki sorulara timeout/boş uydurulmaz. Kullanıcı geri tuşuyla /duel'e dönmek istediğinde “Lobiye dönersen açık sorunun süresi durmaz. Süre dolmadan yeniden bağlanabilirsin.” / “Lobiye dön” / “Devam et”; çıkış tek başına LP veya mağlubiyet işlemi değildir. Sistem kapanışında sayaç sunucuda devam eder. Ortak son tarihte backend kararını bekle. CONTENT_WITHDRAWN terminal olursa soru/şıklar kaldırılır, sonuç rotasına güvenilir iptal hali.

### 12.5. UI-DUEL-005 — Karşı tarafı bekleme

Rota /duel/:id/wait, name ui-duel-005; alt navigasyon yok, üst geri /duel. Tokmak dekorlu merkezi kart; “Düellonu tamamladın” yalnız ownStatus=COMPLETED. PENDING_ACCEPTANCE gönderen için “Davetin kabul edilmesi bekleniyor.”, ortak ACTIVE ve opponentCompleted=false için “Karşı tarafın tamamlaması bekleniyor.”; iki katılımcı tamamlandı, terminal henüz değilse “Karar hazırlanıyor.”. Geçerli kabul/ortak son tarih; “Lobiye dön”, “Durumu yenile”. Girişte, foreground'da, bildirimde, manuel yenilemede getDuelState; ekranda 15 sn tek uçuşlu polling önerisi, arka planda durur. RESOLVED veya CANCELLED → result replace; aksi halde skor, tahmin, başarı, rakip doğru/yanlış, simülasyon “karşı tarafı bitir” butonu yok. Ağ hatasında “Karar şu anda kontrol edilemiyor.”; beklenen sonucu tahmin etmez. Bildirimde güvenilir hedef yönlendirmesi.

### 12.6. UI-DUEL-006 — Karar ekranı

Rota /duel/:id/result, name ui-duel-006; getDuelResult güvenilir terminal participant DTO. RESULT_NOT_READY ise aktif duruma göre play/wait/detail (otomatik soru açma yok); loading skeleton/hata ve retry. Koyu verdict kartı, üst “Karar”, gerçek ders/tür bilgisi (katalog/lobi/geçmişten izinli mevcut metadata). Başlık ve sonuç:

| Sonuç | Görsel / metin |
|---|---|
| RESOLVED WIN/NORMAL | “Lehine karar!”; krem başlık, bakır yıldız/kupa vurgu, kısa dekoratif kutlama (azaltılmış harekette statik). |
| RESOLVED DRAW/NORMAL | “Uzlaşma”; nötr krem vurgu. |
| RESOLVED LOSS/NORMAL | “Aleyhine karar”; nötr koyu/kremsi görsel, aşağılayıcı metin yok. |
| RESOLVED FORFEIT | Outcome'a göre “Hükmen kazandın” / “Hükmen kaybettin”; “Çözüm süresi sonunda yalnız bir taraf düelloyu tamamladı.” Skor kısmi olabilir, soru sayısı etiketi ile. |
| CANCELLED | “Düello iptal edildi”; neden güvenilir cancellationReason üzerinden Türkçe: davet reddedildi/süresi doldu/geri çekildi, iki taraf tamamlamadı, içerik geri çekildi veya güvenli genel iptal. Skor/win/loss ve soru inceleme kapalı. |

RESOLVED kartında ortada own.correctCount : opponent.correctCount, iki yanda gerçek avatar veya varsayılan ve “Sen” / rakip username (güvenilir metadata yoksa “Karşı taraf”), altında iki tarafın answeredCount/5, doğru, yanlış, boş toplamları. Hükmen tamamlanmamış sorular yanlış/boş sayılmaz. RANKED'de yalnız dto lpDelta “+{lpDelta} LP” (0 dahil); FRIENDLY “Arkadaş düellosu · Lig puanı değişmez”. CANCELLED'da LP kazanımı olarak +0 kutlaması yok, “Lig puanı değişmedi”. Sonuç yalnız server outcome, süre tiebreak yok. Birincil “Açıklamalarla incele” yalnız canReview=true; getDuelReview ile **yalnız kendi kilitli** soru satırları (“1. soru”, doğru/yanlış/boş etiket), eksik cevap için çözüm yok; satır tıklaması review/:questionIndex. Prototipteki rakibin soru başına doğruluk/cevap dökümü kaldırılır; onun yalnız terminal toplamları izinlidir. Geri/“Düello lobisine dön” → /duel; ranked “Lige git” → /league. Prototipteki “Temyiz et” inşa edilmez, rematch otomatik işlem değil. Yeni düello istenirse lobi formu ile yeni kurallı davet/eşleşme.

### 12.7. UI-DUEL-007 — Düello soru incelemesi

Rota /duel/:id/review/:questionIndex, name ui-duel-007, terminal RESOLVED participant, geçerli kendi kilitli pozisyon. Koyu tema incelemede korunur; soru/şık kartları koyu surface, okunaklı açık yazı, doğru/yanlış kontrastı ikon+metinle (açık ekrandaki semantik success/error kutuları gerekirse kendi koyu zemin üstünde). Appbar “Soru incelemesi”/geri karar ekranı, soru kökü, beş kilitli seçenek, kullanıcının kendi sonucu, doğru şık ve onaylı açıklama/kaynak. Bireysel incelemedeki üç sabit AI seçeneği Bölüm 11.4 aynen, contextType=DUEL, contextId=duelId, questionIndex; yalnız aiAvailable/online/güncel erişim. Rakip şık seçimi, başka katılımcı açıklaması, aktif soru, iptal veya cevaplanmamış indeks açılmaz. Geri çekilmiş içerik için güvenli açıklama, eski stem/cevap/cache AI yok. CTA “Karara dön”; hiçbir kilit/advance/LP mutation yok.

### 12.8. Düello aday UI kabul senaryoları

| Test | Senaryo | Beklenen |
|---|---|---|
| UI-DUEL-TC-001 | Lobi gelen/giden/aktif DTO | Gerçek kayıtlar, kopya duelId yok, boş durum gerçek |
| UI-DUEL-TC-002 | Arkadaş/lig segmenti değişimi | Arkadaş username araması; ranked rakip seçimi yok |
| UI-DUEL-TC-003 | 4 uygun soru | Davet/eşleşme oluşturulmaz, başka ders yok |
| UI-DUEL-TC-004 | Rakip arama sonrası username değişir | Eski kimliğe davet gönderilemez |
| UI-DUEL-TC-005 | Üç giden/aktif arkadaş, yeni davet | Kapasite bilgisi, yeni davet reddi; gelen kabul öncesi slot kullanmaz |
| UI-DUEL-TC-006 | Geçerli giden davet | Gönderen başlamayı seçebilir; alıcı kabul öncesi açamaz |
| UI-DUEL-TC-007 | Gelen davet kabul/reddet | Güncel güvenilir durum, tekrar kabul yok; bildirim doğrudan oyun başlatmaz |
| UI-DUEL-TC-008 | Sadece giden pending daveti geri çek | İptal; ACTIVE için geri çek butonu yok |
| UI-DUEL-TC-009 | Uygun ranked rakip yok | WAITING, sahte rakip/süre tahmini yok |
| UI-DUEL-TC-010 | Kuyrukta çıkış, geri geliş | Mevcut request korunur; poll ekran dışı durur |
| UI-DUEL-TC-011 | İptal/eşleşme yarışı | MATCHED güvenilir detay; oluşmuş düello silinmez |
| UI-DUEL-TC-012 | Kuyruk 24 saat doldu | EXPIRED, yeni kuyruk otomatik yok |
| UI-DUEL-TC-013 | Açık soru app kapanıp açılır | Aynı deadline, sayaç reset yok |
| UI-DUEL-TC-014 | Son 10 sn ve 0 sn | Uyarı, sıfırda şıklar pasif; güvenilir sync |
| UI-DUEL-TC-015 | İki şık hızlı tıklanır | Tek geçerli submit, ikinci kilit yok |
| UI-DUEL-TC-016 | Cevap pending veya yanlış/doğru | Nötr durum, çözüm/AI/erken skor yok |
| UI-DUEL-TC-017 | Önceki kayıt kabul edildi, yeni soru açılmadı | Kendi açık olmayan sonraki sayaç başlamaz |
| UI-DUEL-TC-018 | Bağlantı kaybında cevap | Offline kayıt yok; süre durmaz |
| UI-DUEL-TC-019 | Geri çıkış ve dönme | Uyarı; anlık mağlubiyet/LP yok |
| UI-DUEL-TC-020 | Rakip doğru sayısından arena farkı | Tokmak ve timer rakibin performansını ifşa etmez |
| UI-DUEL-TC-021 | Sadece kullanıcı tamamladı | Wait; skor yok |
| UI-DUEL-TC-022 | NORMAL ranked WIN/DRAW/LOSS | Gerçek sonuç, +3/+1/+0; süre eşitlik bozucu değil |
| UI-DUEL-TC-023 | FRIENDLY sonuç | LP değişmedi; ranked kazanç kutusu yok |
| UI-DUEL-TC-024 | FORFEIT kısmi cevap | Doğru hükmen etiket, eksik sorular yanlış/boş değil |
| UI-DUEL-TC-025 | CANCELLED reddedildi/iki taraf eksik/geri çekilmiş soru | Neden, sonuç istatistiği ve inceleme yok |
| UI-DUEL-TC-026 | RESOLVED inceleme | Yalnız kendi kilitli pozisyonları; rakip soru dökümü yok; uygun AI |
| UI-DUEL-TC-027 | ACTIVE/CANCELLED/yabancı veya geri çekilmiş soru inceleme | Koruma, içerik/AI yok |
| UI-DUEL-TC-028 | 320 dp ve uzun Türkçe şık, 2.0 metin ölçeği | Scroll, tüm şıklar erişilebilir, sayaç başlık taşması yok |

Bu 28 aday UI senaryosu çalıştırılmamıştır. Nötr tokmak/arena, rakip bazlı soru dökümünün kaldırılması, davet kabulünden sonra ayrı başlama aksiyonu, kuyruk/bekleme ekranındaki 15 sn yenileme tasarımı ve koyu inceleme ekranı proje sahibi tarafından onaylandı. Backend rate limit ve polling yaşam döngüsünün teknik doğrulaması uygulama aşamasındadır.


## 13. Lig ekran sözleşmeleri — ONAYLANDI

Referans MOD-LEAGUE v0.3, PDD-11 Bölüm 4.2, 7.5 ve 9.1–9.4; prototip `league(s)`, `rank-hero`, `tiers`, `rankrow`, `rankline`. Koyu tema onaylı. Lig UI, güvenilir puan ve sıralamayı görüntüler; lig ataması, sıralama hesabı, LP yazımı, dönem kapanışı ve terfi güvenilir backend sorumluluğundadır. PDD-11 Bölüm 9'daki henüz doğrulanmamış altyapı önerileri bu UI onayıyla otomatik kesinleşmez. Renk ve bileşenler Bölüm 3. Eklenen geçmiş ekranı FR-LEAGUE-004 gereğidir.

### 13.1. UI-LEAGUE-001 — Haftalık sıralama

Rota /league, name ui-league-001; ACTIVE, doğrulanmış USER, yalnız kendi haftalık lig grubu. Beş sekmeli shell'de Lig seçili. Koyu radial arka plan; sabit appbar “Haftalık sıralama”, sağ küçük koyu marka; scroll alanında 18 dp yatay padding (dar 15–16 dp), 16 dp grup boşluğu. Son CTA'lar scroll alanında, alt menü örtmez.

| Sıra | Bileşen | Görsel / veri |
|---|---|---|
| 1 | Lig hero | 23 dp radius koyu gradient kart, özgün mahkeme binası sprite hücresi (384×384, sağ üst), krem lig badge “{kademe}. kademe”, büyük “{lig adı} Ligi”, “Dönem sonu · {kalan süre}”. Kendi ownRank/groupSize ve lp alt özet satırı “{ownRank}. sıra · {lp} LP”; değerler null ise sahte 0 gösterilmez. |
| 2 | Lig kademeleri | Sulh, Asliye, İstinaf, Yargıtay, Genel Kurul sabit bu sırada; mevcut leagueTier için krem/bakır seçili vurgu ve erişilebilir “Mevcut lig”; diğerleri nötr. Genişlik dar ise eşit 5 öğe taşmadan iki satıra sarılabilir ya da yatay scroll; öneri tüm genişliklerde tek yatay scroll, her öğe min 64 dp, seçili öğe görünür. Bilgilendirici, başka ligin sırasına geçirme/lig seçme butonu değil. |
| 3 | Sıralama başlığı | “Sıralama”, yanında “Lig puanı”, “{groupSize}/8 oyuncu”; yalnız güncel kendi grubundaki gerçek üyeler. |
| 4 | Sıralama listesi | DarkSurface kart, her satır min 56 dp, padding 12 dp, ince darkOutline ayırıcı. Sol rank, 36 dp avatar (izinli avatar veya kullanıcı adı baş harfi), username, sağ hizalı lp. Kendi isSelf satırı krem/yeşil vurgu ve “Sen” etiketi; rakam, ad ve görünür etiket renk dışında da anlamlı. Uzun username satır kaydırır, LP kırpılmaz. rows sunucunun rank ASC sırası ile gösterilir; Flutter LP'ye yeniden sıralamaz. Gerekli wins bilgisi varsa aynı satırda ikincil “{wins} galibiyet”; rakibin özel verisi yok. |
| 5 | Lig durumu | promotionZone IN_ZONE “Terfi hattındasın”; OUT_OF_ZONE “Terfi hattının dışındasın”; NOT_APPLICABLE küçük grup / en üst kademe açıklaması. Bu anlık gösterim, kesin terfi değil. |
| 6 | Kurallar ve geçmiş | “Hafta sonunda ilk 3, en az 6 kişilik uygun grupta pozitif LP ile yükselir; son 2 uygun alt kademeye düşer.” kısa anlaşılır açıklama, lig sınırı ve küçük grup istisnası ilgili durumda. “Geçmiş dönemler” → /league/history. “Rakip bul” → /duel (Ligden rakip modu ön seçimli, henüz ders/queue seçimi ve mutation yok). |

Kademe-sembol eşlemesi sabit: SULH=1, ASLIYE=2, ISTINAF=3, YARGITAY=4, GENEL_KURUL=5; Türkçe isimler Sulh, Asliye, İstinaf, Yargıtay, Genel Kurul. Ekran kullanıcıya başka grupların ID'siyle sıralama veya lig seçme yetkisi vermez. Düz lig listesi kullanıcı adı, lig puanı, kazanılan lig düellosu sayısı ve varsa açık unvan/avatardan fazlasını açmaz. Ham UID görüntülenmez; sıralama eşitliği server rank ile gelir. Askıya/silinmeye ilişkin DTO projeksiyonu kesinleşene kadar özel kimlik/hesap durumu ifşa edilmez.

### 13.2. Terfi/düşme sınırları ve dönem saati

Prototipteki ilk 3 ve son 2 ayırıcıları, yalnız gerçek grup büyüklüğü ve kademe sınırları uygunken çizilir. Kaynak rows gerçek üyeler; 6 kişilik grupta 3. sıradan sonra terfi çizgisi ve 4. sıradan sonra düşme çizgisi; 7 veya 8 üyede düşme hattı son 2 üyenin önünde. Başka kullanıcı ekleme veya boş hayali satır yok.

| Koşul | Ayırıcı / bilgilendirme |
|---|---|
| groupSize 6–8, mevcut kademe Genel Kurul değil | 3. sıranın altına “Terfi hattı · İlk 3 (LP > 0)” çizgisi. Her ilgili kullanıcı pozitif LP şartını sağlamalı; sıfır LP'li ilk 3 üye otomatik terfi sayılmaz. |
| groupSize 6–8, mevcut kademe Sulh değil | Son 2 sıranın üstüne “Düşme hattı · Son 2” çizgisi. |
| groupSize <6 | İki hat da gösterilmez; “Bu grupta en az 6 oyuncu olana kadar terfi veya düşme hattı uygulanmaz.” Anlık grup büyüyebilir; kesin sonuç kapanışta. |
| Sulh Ligi | Düşme hattı yok; “Sulh en alt ligdir.” |
| Genel Kurul Ligi | Terfi hattı yok; “Genel Kurul en üst ligdir.” Alt kademeye düşme koşulları geçerli. |

Sabit 21 LP dolum barı veya anında terfi yok. İlk 3 / son 2 yalnız konumsal görsel kural; bireysel terfi/düşme hakkı backend kapanış sonucudur. Zaman sırası: UTC startsAt/endsAt değerlerinden Europe/Istanbul takviminde formatla; dönem “{dd.MM.yyyy} – {son gün dd.MM.yyyy}” (endsAt hariç; son güne dönüştürme zaman diliminden), tam bitiş “Pazartesi 00.00 (Türkiye saati)”. Kalan zaman serverTime + monoton geçen süre ile tahmini, max(0, endsAt - trustedNow). Gün varsa “{gün}g {saat}sa”, gün yoksa “{saat}sa {dakika}dk”; son dakika “{saniye}sn” (ceil kalan saniye; sıfırdan küçük yok). Tarih/timer device clock değiştirilerek yeni hafta veya LP üretmez. 0 anında “Dönem kapanıyor.” ve tek güvenilir getLeagueOverview yenilemesi; hâlâ eski/eksik dönemse kesin yeni üyelik varsayılmaz. Ekranda foreground ve bekleyen dönem geçişinde 15 sn tek uçuşlu yenileme önerisi; backend rate limit doğrulanacak. App arka planda timer/poll dispose, geri dönüşte fresh server read. Dönem ancak backend READY ve yeni seasonId ile yeni LP/lig gösterimine geçer.

### 13.3. Veri durumları ve yenileme

getLeagueOverview giriş, manuel aşağı çekerek yenileme, foreground, lig düellosu/sonuç akışından dönüş ve ilgili bildirim açılışı. İlk loading skeleton: hero, kademe şeridi ve sıralama alanı; temsili sekiz oyuncu veya puan yok. PDD-11 9.1/9.2 ensureLeagueMembership yalnız uygun doğrulanmış USER için idempotent güvenilir iş akışı; istemci payload ile grup/kademe seçmez, tekrar çağrı ile yeni grup/LP oluşturmaz. Onboarding/üyelik kurtarma çağrısının kesin yeri altyapı promptunda sabitlenir; lig UI kendi kendine yeni membership uydurmaz.

| Durum | UI |
|---|---|
| READY | Gerçek dönem, grup, lig, sıra, LP, üyeler ve durum. Tek kullanıcı varsa 1 satır; 8'e tamamlanmaz. |
| PENDING_MEMBERSHIP | “Lig grubun hazırlanıyor.” Dönem bilgisi varsa gerçek tarih; sıra/LP/grup/terfi null, satır yok. “Durumu yenile”; ranked queue başlatma engeli backend LEAGUE_MEMBERSHIP_PENDING. |
| Dönem bitmiş, kapanış sonucu henüz yok | “Dönem kapanıyor. Yeni haftanın sıralaması hazırlanıyor.” Eski özet yeni dönemin skoruymuş gibi gösterilmez. |
| Hata | “Lig bilgileri yüklenemedi.” + “Tekrar dene”; hata 0 LP veya 0 üye olarak maskelenmez. |
| Offline | “İnternet bağlantısı yok. Lig bilgileri güncel olmayabilir.” Yalnız aynı UID için izinli cache varsa son bilgi; güncel terfi garantisi yok. Cache yoksa açıklama, güncel sıralama yok. Yeni ranked kuyruk/puan yazımı yok. |

Mevcut kullanıcıya 0 LP ilk hafta yalnız güvenilir oluşturulmuş üyelikten sonra gösterilir. Yeni hafta ve kapanan dönem arasında ayrı lig kimliği ve LP state; eski haftayı yeni dönem gibi göstermeme. Başka UID/stale yanıt route state'i ezmez. Hesap değişiminde cache temizleme PDD-06/07.

### 13.4. UI-LEAGUE-002 — Geçmiş lig dönemleri

Rota /league/history, name ui-league-002, yalnız kullanıcının kapanmış lig üyelikleri. Koyu tema, alt navigasyon yok; üst geri /league, başlık “Geçmiş lig dönemleri”, sağ küçük marka. getLeagueHistory(cursor=null) ilk sayfa, gerçek nextCursor ile “Daha fazla göster” (max 20/sayfa, sunucu sırası, öneri). Tek paralel sayfalama; aynı seasonId yinelenmez, refresh baştan. Kartlar koyu surface, 19 dp radius, 14 dp padding; her kart tek tarih aralığı (Türkiye saati, endsAt hariç), eski lig adı, “{finalRank}. sıra”, “{lp} LP”, geçiş etiketi ve nextTier.

| transition | Etiket ve görsel |
|---|---|
| PROMOTED | “Terfi ettin” + yukarı ok, krem/bakır vurgu, “{eski lig} → {nextTier adı}”. |
| DEMOTED | “Bir alt lige düştün” + aşağı ok, peach veya nötr vurgu; eski ve yeni kademe. |
| STAYED | “Liginde kaldın” + nötr yatay işaret, aynı nextTier. |

Kapanış tamamlanmamış dönem için kesin kart oluşturulmaz. İlk boş durum “Henüz tamamlanmış lig dönemin yok.”; hata “Geçmiş dönemler yüklenemedi.” ve tekrar dene; sonraki sayfa hatasında mevcut kartları silme, footer tekrar dene. Offline izinli eski cache ile güncellik uyarısı; cache yoksa açıklama. Geçmiş kayıtlar değişmez read-only, başka grubun eski sıralamasını/özel kullanıcı verisini göstermez.

**Dönem sonucu ve marka animasyonu (öneri):** terfi/düşme bildirimi terminal transition ve nextTier yalnız güvenilir kapanış kaydından doğrulanınca geçmiş ekranında ilgili kart vurgulanır; terfi için orijinal prototip mahkeme/kupa dekoruyla kısa tek seferlik (açık ekran oturumu başına ilgili seasonId bir kez, en fazla 600 ms) görünür vurgu, düşme/stayed için statik sonuç etiketi. Azaltılmış hareket açıkken statik. Her hafta açılışı animasyon oynatmaz; global zorunlu bekleme, anlık LP terfisi, demo “Terfi örnekle” ve kullanıcı kontrollü tier mutation yok. Bildirime basmak otomatik lig seviye değişikliğine neden olmaz. Geçmiş ekranı ilgili sezon kartını yalnız yetkili DTO'da mevcutsa vurgular; bildirim payload tek başına sonuç otoritesi değildir.

### 13.5. Lig aday UI kabul senaryoları

| Test | Senaryo | Beklenen |
|---|---|---|
| UI-LEAGUE-TC-001 | Yeni üyelik READY, SULH 0 LP | Koyu lig hero, 1. kademe, gerçek LP ve sıra |
| UI-LEAGUE-TC-002 | PENDING_MEMBERSHIP | Sahte LP/sıra/grup yok, hazırlık mesajı |
| UI-LEAGUE-TC-003 | 8 gerçek üye | Tam 8 satır, sunucu rank ASC ve kendi satırı işareti |
| UI-LEAGUE-TC-004 | Eşit LP, farklı rank | Sunucu sırası korunur; istemci yeniden sıralamaz |
| UI-LEAGUE-TC-005 | Asliye grubu 6 üye | Terfi hattı 3. sıra sonrası, düşme hattı son 2 öncesi |
| UI-LEAGUE-TC-006 | 5 üyeli grup | Ayırıcı yok, küçük grup açıklaması |
| UI-LEAGUE-TC-007 | Sulh / Genel Kurul | Sırasıyla düşme / terfi hattı yok |
| UI-LEAGUE-TC-008 | İlk 3'te 0 LP | Terfi kesinmiş gibi gösterilmez, LP>0 açıklaması |
| UI-LEAGUE-TC-009 | 21 LP kazanıldı, dönem açık | Otomatik tier değişimi veya kutlama yok |
| UI-LEAGUE-TC-010 | Pazartesi 00.00, eski dönem kapanıyor | Yeni hafta sahte 0 LP yok; güncel güvenilir durum beklenir |
| UI-LEAGUE-TC-011 | Kapanış tamamlandı, yeni READY | Yeni seasonId ve gerçek tier/LP; geçmiş ayrı |
| UI-LEAGUE-TC-012 | Backend hata / offline | Hata/retry veya izinli cache uyarısı; uydurma sıralama yok |
| UI-LEAGUE-TC-013 | Geçmiş boş / sayfalı kayıt | Doğru boş durum, cursor ile bir sonraki sayfa |
| UI-LEAGUE-TC-014 | PROMOTED/DEMOTED/STAYED | Gerçek kapanmış geçiş, eski/yeni kademe |
| UI-LEAGUE-TC-015 | Terfi bildirimi, azaltılmış hareket | Doğrulanan kart vurgusu statik; tekrar tier değişimi yok |
| UI-LEAGUE-TC-016 | Bildirime sahte veya eski sezon ID'si | Yetkisiz/yanlış kayıt gösterilmez, güncel izinli geçmiş |
| UI-LEAGUE-TC-017 | Rakip bul CTA | Lobby ranked ön seçim; otomatik queue başlatılmaz |
| UI-LEAGUE-TC-018 | 320 dp, 2.0 yazı, uzun kullanıcı adı | Kademeler kaydırılabilir, LP ve etiketler okunur |
| UI-LEAGUE-TC-019 | Uygulama arka plan / cihaz saat değişimi | Sunucu dönem sınırı korunur; yeni LP veya dönem üretilmez |

Bu 19 senaryo aday kabul testleridir; çalıştırılmamıştır. Görsel terfi/düşme çizgileri, geçmiş dönemdeki kesin transition gösterimi ve doğrulanmış sonuçta kısa terfi vurgusu 27 Aralık 2026 tarihinde proje sahibi tarafından onaylandı.


## 14. Profil, istatistik ve hesap ekranları — ONAYLANDI

Referans MOD-PROFILE v0.5, MOD-ACHIEVEMENTS v0.3, MOD-AUTH, PDD-11 Bölüm 3.6/3.7, 4.3–4.5, 6.7, 8.7, 9.5–9.7, 12.7. Kaynak `profile(s)` prototipi, özgün marka ve sprite görselleri. Altı fonksiyonel ekran; rozet ayrıntı paneli, fotoğraf seçici, çıkış/silme onay ve reauth dialogları ayrı ekran sayılmaz. Açık krem tema onaylıdır. Normal ekranlar kendi ACTIVE/doğrulanmış USER erişimi; hesap güvenlik durumları ortak guard. Altı ekranın ortak veri otoritesi `getMyProfileOverview`, rozetler için `getAchievementOverview`, geçmiş için sayfalı owner API'leri. Yeni hesap/rozet/LP kuralı eklenmez.

### 14.1. UI-PROFILE-001 — Profil özeti, unvan ve rozet vitrini

Rota /profile, name ui-profile-001, beş sekmeli shell'de Profil seçili. Appbar “Profil”, sağda ayarlar ikonu 48 dp hit area → /profile/settings. Açık background, 18 dp yatay margin (dar 15–16), 16 dp bölüm boşluğu, tek dikey scroll. Alt bar sabit. Prototipteki kimlik, üç sayı, unvan yolculuğu ve rozet vitrini sırası korunur; gerçek hesap bilgileri (fixture değil).

| Sıra | Bileşen | Veri / görünüm |
|---|---|---|
| 1 | Kimlik kartı | 64 dp yuvarlak profil avatarı, firstName + lastName erişilebilir başlık, @{username}, currentTitle Türkçe etiketi; sağda özgün kalkan/terazi görseli ve leagueTier etiketi, /league bağlantısı. “Profili düzenle” → /profile/edit. |
| 2 | Performans şeridi | Üç eşit kart: “Soru” practice.totalCount, “Başarı” practice.accuracyPercent/null için “—”, “Düello” friendly.totalCount + ranked.totalCount (yalnız gösterim toplamı; sunucudaki iki türü birleştirmez). İkon/label/değer; büyük metinde kartlar alt alta sarılır. “Tüm istatistikler” → /profile/statistics. |
| 3 | Çalışma serisi | “Çalışma serisi”, {streak.currentDays} gün; lastActivityDayKey varsa son uygun çalışma tarihi Türkiye takvimi; veriler sunucudan. 0 ise “Serine başlamak için bir soru cevapla.” Boş veya bekleyen offline kayıt başarı varsayılmaz. |
| 4 | Unvan yolculuğu | Dört kademe, aşağıdaki sabit sıra; tamamlanmışlara tik, mevcut unvana seçili vurgu, henüz kazanılmayanlara kilit. Gerçek distinctCorrectCount ve remainingDistinctCorrect/nextTitle; eşik ve bar kuralı aşağıda. |
| 5 | Rozet vitrini | Altı rozet, API'nin displayOrder+badgeId sırası; iki sütun (dar/büyük metinde tek), 19 dp radius, 14 dp padding, özgün kupa/kalkan/kitap/mahkeme görsellerini kullan; earned durumu/ilerleme ve açıklama. |
| 6 | Geçmiş ve hesap | “Soru çözüm geçmişi” → /profile/practice-history; “Düello geçmişi” → /profile/duel-history; “Hesap ayarları” → /profile/settings; “Oturumu kapat” ikincil metin aksiyonu ortak onay akışı Bölüm 14.5. |

Varsayılan avatar (onaylı): avatarPath=null veya izinli görsel yüklemesi başarısızsa username'in ilk Unicode karakteri uppercase; geçerli username yoksa nötr kullanıcı ikonu. Varsayılan kullanıcı adı baş harfi zemin softSurface, onSurface, koyuda darkSoftSurface/linen; kişisel ad/soyadı başka ekranların public avatarına sızdırmaz. Gerçek avatar yalnız yetkili getProfileAvatar DTO ile; doğrudan Storage get veya açık URL yok. PDD-06 7.4 bellek cache 5 dk, yetki kaybında temizlenir. Yükleme hatası kaydı null'a çevirmeden görsel fallback. Kendi e-posta adresi Profil ana kartında gösterilmez, hesap ayarlarında okunabilir.

**Unvan yolculuğu**: Stajyer (STAJYER, 0), Avukat (AVUKAT, 100), Kıdemli Avukat (KIDEMLI_AVUKAT, 500), Hâkim (HAKIM, 1000) yazımları ve sıraları sabit. currentTitle kazanılmış yetkili en yüksek unvandır; UI distinctCorrectCount düşse dahi unvanı düşürmez. Bütün aşamaların kazanılma/lock durumu currentTitle sırası üzerinden; bir sonraki eşik varsa “{distinctCorrectCount}/{nextThreshold} farklı doğru · {remainingDistinctCorrect} kaldı” ve % bar (display clamp 0..100, payda nextThreshold), HAKIM ise “En yüksek uygulama içi unvana ulaştın” ve sonraki eşik/bar yok. Bu unvan mesleki yeterlilik veya erişim rolü değildir; alt bilgi “Uygulama içi öğrenme unvanı”. Lig haftası kapanışı, LP, üyelik planı unvanı sıfırlamaz. Aktif düello doğruluğu/rozet ilerlemesi erken ifşa edilmez.

**Rozet vitrini**: Katalog metni backend name/description, kodların görsel ilişkilendirmesi aşağıda sabit. earned=false gri/nötr görsel ve kilit, progressValue/targetValue ve progressPercent (server), earned=true belirgin doğal renk / tik / “Kazanıldı”, yüzde 100; geri çekme/lig düşüşü kazanılmış rozeti kilitlemez. Kartta hedef açıklaması; tıklama aynı ekranda salt okunur detay paneli (ad, açıklama, ilerleme, varsa awardedAt Türkiye tarih/saat). İlk FR-ACH-002 altı gerçek onaylı rozet; iki demo rozetle sınırlı olmaz.

| Kod | Rozet | Görsel ilişkilendirme | Sunucu hedefi |
|---|---|---|---|
| FIRST_FILE | İlk Dosya | Kitap sprite | 1 tamamlanmış bireysel oturum |
| PRECEDENT | Emsal Karar | Kupa sprite | Sonuçlanan uygun düelloda 5/5 doğru |
| CASE_LAW_STREAK | İçtihat Serisi | Kalkan sprite | 5 art arda uygun lig galibiyeti |
| CONSISTENT_LAWYER | İstikrarlı Hukukçu | Kitap sprite | 7 günlük çalışma serisi |
| LAW_SCHOLAR | Hukuk Kurdu | Kalkan sprite | 100 farklı doğru |
| APPEAL_PATH | Temyiz Yolunda | Mahkeme sprite | Yargıtay'a terfi |

Backend progressValue/targetValue kullanılır (ör. APPEAL_PATH için server kademe metriği); Flutter rozet award veya bildirim oluşturmaz. Yeni kazanım bildirimi ilgili güvenilir rozet panelini açabilir; kart ID DTO'da doğrulanır, bildirime basmak rozeti kazanma işlemi değildir. Başka modun puanları doğru sayısına karışmaz.

### 14.2. UI-PROFILE-002 — Ayrıntılı istatistikler

Rota /profile/statistics, name ui-profile-002, üst geri /profile, başlık “İstatistikler”, sağ küçük marka, alt nav yok. 19 dp radius kartlar, normal display 29 sp sayısal vurgu; güvenilir getMyProfileOverview. Öneri üç segment “Bireysel”, “Arkadaş düellosu”, “Lig düellosu”; ilk Bireysel. Segment değişimi mevcut aynı UID DTO içindeki bölümü gösterir, veri değiştirme/API mutation yok. 320 dp dar genişlikte segment label sarılır veya yatay scroll, hit area min 48 dp.

| Bölüm | İçerik |
|---|---|
| Bireysel | Toplam soru, doğru, yanlış, boş, “Başarı oranı” (accuracyPercent), tamamlanan ve yarım sonlandırılan oturum sayıları. Server tam sayı aşağı yuvarlama, yanlış doğruları götürmez. totalCount=0 ise gerçek sayaçlar 0 ve yüzde “—”, “Henüz cevaplanmış sorun yok.”; 0% başarıyla karıştırılmaz. |
| Ders performansı (Bireysel altında) | coursePerformance sırası aynen, ders adı, correct/wrong/blank/total ve yüzde; isActive=false “Arşivlenen ders” etiketi; geçmiş veri korunur. total=0 yüzde “—”. Bu tarihsel doğruluk oranıdır, Home'daki benzersiz ders ilerlemesi değil. |
| Arkadaş düellosu | friendly.totalCount, wins/draws/losses, winRatePercent, hükmen wins/losses ikincil satır (“Galibiyetlerin {forfeitWins} tanesi hükmen” vb.). Hükmen sonuç tekrar toplamda sayılmaz. |
| Lig düellosu | ranked için tamamen aynı layout ve bağımsız metrikler; “Haftalık ligine git” isteğe bağlı route /league. LP'yi bu stats'tan yeniden hesaplamaz. |
| Düello boş | totalCount=0 ise null winRatePercent “—”; “Henüz sonuçlanmış düellon yok.”; iptal edilmiş düellolar galibiyet veya mağlubiyet değil. |

Grafik gerekirse önerilen tek yatay üç renkli oran çubuğu, doğru/yanlış/boş (düello için galibiyet/beraberlik/mağlubiyet) etiket ve gerçek sayıları yanında; payda sıfırsa çubuk yok, sadece empty state. Bilgi renk dışında yazıyla ayırt edilir. Onaylı yüzdeler backend'den aynen, compositional bar yalnız görsel gerçek sayı oranı, yeni skor hesabı değil.

### 14.3. UI-PROFILE-003 — Bireysel oturum geçmişi

Rota /profile/practice-history, name ui-profile-003, başlık “Soru çözüm geçmişi”, üst geri profil, alt nav yok. getPracticeHistory(cursor=null) ilk sayfa, gelen sırayı (createdAt DESC, id DESC) koru; max 20 sonuç/sayfa. “Daha fazla göster” nextCursor doluysa, tek aktif istek; sonraki sayfa append ve sessionId duplicate yok. Tarih/saati Türkiye saati dd.MM.yyyy HH:mm; her kart ders adı (izinli katalog/metadata varsa, yoksa “Bireysel oturum”), gerçek adet, durum, tarih, geçerli doğru/yanlış/boş, COMPLETED için accuracyPercent. Kartın duruma göre içeriği:

| Status | Etiket / CTA |
|---|---|
| COMPLETED | “Tamamlandı”, başarı %, geçerli değerlendirme sayısı; “Sonucu incele” → ilgili result |
| ABANDONED | “Yarım kaldı”, answeredCount/actualCount, geçerli cevaplar; başarı yüzdesi yok; “Kayıtlı cevapları incele” → ilgili result |
| CANCELLED | “İptal edildi”, güvenilir neden, başarı yok; yalnız güvenli özet |
| ACTIVE | Bu listede yok, Home'dan Devam et |

excludedCount>0 ise “{N} soru değerlendirme dışı”; geri çekilmiş detay açılmaz. Bir geçmiş öğesine tıklamak oturumu yeniden başlatmaz. Sonuç ve inceleme Bölüm 11.3, yetki server. Boş liste “Henüz geçmiş oturumun yok.” + “Soru çöz” /practice. Açılış skeleton, hata retry, sonraki sayfa hatasında eski kartlar korunup footer retry. Offline güvenli özet cache mevcutsa güncellik uyarısı; yeni izin doğrulaması olmadan içerik/çözüm incelemeye gitme.

### 14.4. UI-PROFILE-004 — Düello geçmişi

Rota /profile/duel-history, name ui-profile-004, üst geri Profil, başlık “Düello geçmişi”. getDuelHistory(cursor=null), aynı 20/sayfa, sıralama ve hata davranışı. İlk sürümde filtre API'si yok; tüm tarihçe gerçek kronolojik sıra, her kartta FRIENDLY “Arkadaş”, RANKED “Lig” tür etiketi, public opponent username/avatar veya erişilebilir “Silinmiş kullanıcı”/“Karşı taraf” (DTO belirlediğinde), tarih. Kart outcome ve resolutionType:

| Durum | Metin |
|---|---|
| NORMAL WIN/DRAW/LOSS | “Lehine karar”, “Uzlaşma”, “Aleyhine karar” |
| FORFEIT | “Hükmen galibiyet” / “Hükmen mağlubiyet” |
| CANCELLED | “İptal edildi”; ayrı nötr, galibiyet/mağlubiyet ve başarı yüzdesi yok |

RANKED RESOLVED lpDelta gerçek +3/+1/+0; FRIENDLY “LP değişmedi”; iptal “LP değişmedi”, kazanım kutlaması yok. Kart “Kararı görüntüle” → /duel/:id/result; canReview yalnız uygun geçmiş kısıtı, açıklamalar Bölüm 12.7. Aktif düellolar geçmişte değil, lobi üzerinden. Kullanıcı başına ayrı private liste; rakibin özel cevapları veya e-posta görünmez. Boş “Henüz düello geçmişin yok.” + “Düello lobisine git” /duel. Offline cache yalnız güvenli özet; yeni detay ve AI için güncel yetki gerekli.

### 14.5. UI-PROFILE-005 — Hesap ayarları

Rota /profile/settings, name ui-profile-005, sol geri, başlık “Hesap ayarları”, sağ küçük marka. Açık tema, normal owner. Scroll içinde hesabın gerçek username/e-posta readonly ve e-posta doğrulanmış durumu; username değiştirilemez, e-posta düzenleme için onaysız özellik yok. Satırlar “Profili düzenle” (/profile/edit), “Oturumu kapat”, riskli işaretli “Hesabımı sil” (aktif üretim yalnız güvenlik ve silme sözleşmesi tamamlandıktan sonra). Üyelik türü ilk sürüm standart; premium satın alma, Google/Apple bağlantısı, admin veya rol değiştirme, global tema, yeni onaysız bildirim gizleme tercihi yok. Telefonun sistem bildirim/önizleme tercihleri korunur. E-posta ve parola hiçbir zaman loglanmaz. Çevrimdışıyken hesap güncelleme/silme yeni istek yok; çıkış mümkündür.

**Oturumu kapat**: profil ana ekranı veya ayarlardan aynı modal, “Oturumu kapatmak istiyor musun?” / “Oturumu kapat” / “Vazgeç”. İzinli oturumların güvenilir kayıtları korunur; yerel senkronize edilmemiş pratik kayıtları mevcutsa kesin sunucu kabulü olmadığı ve onaylı çıkışta bekleyen yerel verilerin silineceğine ilişkin açık uyarı: “Henüz eşitlenmemiş cevapların var. Çıkarsan bu kayıtlar kaybolabilir.”. Kullanıcı vazgeçebilir; yerel veri kaybını gizleme. Onay sonrası mevcut kurulumun izinli push bağını kapat, online unregister veya kesintide güvenilir telafi, Auth.signOut ve özel cache/provider/route temizliği; yalnız mevcut cihaz oturumu. Offline çıkışta FCM sunucu temizliği yapılamasa bile yerel çıkış engellenmez. Önceki hesabın verisi veya bildirim hedefi sonraki hesaba gösterilmez; fiziksel olarak önceden yollanan bildirim geri çağrılamayabilir. Giriş rotasına replace; sistem geri eski korumalı sayfa açmaz. Aktif düello sayaç/ortak süre çıkışla durmaz; çıkış anlık LP/mağlubiyet yaratmaz.

**Hesap silme**: kalıcı işlem için ayrı modal, “Hesabını silmek istediğinden emin misin? Bu işlem kalıcıdır.” ve “Vazgeç” / “Hesabımı silmeye devam et”; kullanıcı devam ederse mevcut hesabın şifresiyle yeniden Auth doğrulama (secure field, görünür “Şifreni gir”, reveal kontrolü) ve token refresh. Yanlış parola, ağ hatası, iptal veya REAUTH_REQUIRED ise silme kesinleşmez; parola ekran kapatılınca temizlenir, saklanmaz. Başarılı güncel reauth ve açık onayla requestAccountDeletion({confirmed:true}) UUID; pending iki defa gönderim yok. DELETING yanıtı “Hesap silme talebin alındı. Hesabının silinmesi sürüyor.”; korumalı erişim kapanır, güvenli oturum/istemci temizliği ve sistem durumu. “Hesabın silindi” başarı mesajı nihai iş tamamlanmadan gösterilmez. Hesap silme veri/anonimleştirme/saklama iş akışı PDD-06 tamamlanmadan üretime açılmaz; UI taslağı bunu tamamlanmış saymaz. Mutasyon sonucu belirsizse mevcut state/aynı operationId doğrulaması; yeni silme işi oluşturma yok.

### 14.6. UI-PROFILE-006 — Profil düzenleme

Rota /profile/edit, name ui-profile-006, sol geri /profile/settings veya girişteki /profile, başlık “Profili düzenle”. Alt nav yok. Açık krem scroll form; üstte 88 dp avatar, “Fotoğraf seç” ve avatar varsa “Fotoğrafı kaldır”. Sistem fotoğraf seçici, yalnız kullanıcının seçtiği JPEG/PNG, giriş dosyası en fazla 5 MiB. Cihaz kamera/galeri izinleri gereksiz geniş tutulmaz; seçim iptalinde değişiklik yok. Fotoğraf önizleme (geçici, yayınlanmış görüntü değil), “Fotoğrafı kaydet” ayrı onay CTA; backend staging + commitMyAvatar ile güvenilir başarıdan önce mevcut profil fotoğrafı değişmiş varsayılmaz. Hatalı tip/boyut, decode/izin/storage hatasında önceki avatar korunur, güvenli metin. “Fotoğrafı kaldır” onay dialogu ve removeMyAvatar; başarılı avatarPath=null ise varsayılan. Sunucu çıktı max 512×512 JPEG, oran korunur, metadata/EXIF kaldırılır. Staging operationId ve commit aynı UUID; başka path/UID gönderme yok. Avatar ve ad/soyad işlemleri ayrı (biri başarı biri hata olabilir), buton/metin gerçek işlemi açıklar.

Form alanları sabit sırada “Ad”, “Soyad” (mevcut gerçek değerlerle doldurulur), readonly “Kullanıcı adı”, readonly e-posta (gerekirse hesap ayarlarına yönlendirme; burada yeni e-posta API yok). Ad ve soyad 2–50 Unicode karakter, uygun trim/validasyon PDD-11 3.3 / UI-AUTH-003 ile aynı. CTA “Değişiklikleri kaydet” yalnız ad/soyad değişmiş ve yerel geçerli, online, pending değil. updateMyProfile payload yalnız firstName/lastName; avatar için ayrı işlemler, username/email/role/LP/title/membership gibi başka alan yok. Başarılı update → “Profilin güncellendi.” ve getMyProfileOverview yenile; ekranda kal ya da kullanıcı geri dönsün, otomatik başka rota yok. Kullanıcı geri basarsa kaydedilmemiş değişiklik varsa “Kaydedilmemiş değişiklikler var.” / “Vazgeç ve çık” / “Düzenlemeye devam et”. Aynı operationId taşıma hatası retry; gerçek güncel sonuç refetch, eski yanıt yeni düzenlemeyi ezmez. Offline yalnız güvenli readonly cache; düzenleme/kaydet/commit kapalı.

### 14.7. Ortak veri durumu ve yenileme

Profil/istatistik ilk açılış ve foreground/manuel yenileme, geçerli pratik/düello sonucu, profil düzenleme veya ilgili badge/title bildirimi dönüşünde güncel kendi API DTO'su. Profile overview geçerli, achievement overview başarısız ise kimlik/metrikler gösterilir; yalnız rozet bölümünde “Rozetler yüklenemedi.” + ilgili tekrar deneme (rozetler sıfır/kitli varsayılmaz). Diğer gerekli overview verisi başarısızsa ortak hata; yanlış 0 veya prototip fixture yok. Skeleton kimlik, metrik, unvan, rozet yer tutucuları; hesap UID/route değişiminde geç gelen cevap iptal/ignore. Offline yalnız güvenli aynı UID cache, güncel olmadığına dair uyarı; özel detaylar, mutasyonlar, çözüm ve AI PDD-06/07 izinlerine göre kapalı. Çıkış erişilebilir. Bu UI kararı hesap silme, cache yetkisi ve Storage teknik sözleşmelerinin kapanmış olduğu iddiası değildir.

### 14.8. Profil ve kazanımlar aday UI kabul senaryoları

| Test | Senaryo | Beklenen |
|---|---|---|
| UI-PROFILE-TC-001 | Gerçek kendi profil DTO'su | Ad/soyad, username, unvan, lig, gerçek sayılar |
| UI-PROFILE-TC-002 | Başka hesap public projeksiyonu / yabancı cache | Özel e-posta/ad/istatistik sızmaz |
| UI-PROFILE-TC-003 | Sıfır bireysel/düello metriği | Sayaçlar 0, oran — ve boş durum; sahte %0 yok |
| UI-PROFILE-TC-004 | 6 doğru 3 yanlış 1 boş | 10 soru ve %60 |
| UI-PROFILE-TC-005 | Arkadaş/lig metrikleri farklı | Türler ayrı; hükmen toplam içinde, iptaller dışarıda |
| UI-PROFILE-TC-006 | Ders tekrar cevapları / arşivlenen ders | Tarihsel performans doğru; benzersiz ilerlemeyle karışmaz; eski ders korunur |
| UI-PROFILE-TC-007 | Günlük çalışma serisi DTO | Gerçek gün, boş ve pending offline ile sahte artış yok |
| UI-PROFILE-TC-008 | 99/100/500/1000 farklı doğru | Yetkili unvan/ilerleme, HAKIM en son, yeni eşik yok |
| UI-PROFILE-TC-009 | Lig düşüşü / geri çekilmiş soru | Kazanılmış unvan/rozet korunur |
| UI-PROFILE-TC-010 | Altı rozet ve earned/progress | Altı gerçek kart, uygun durum ve açıklama |
| UI-PROFILE-TC-011 | Aktif düello profil kontrolü | Erken doğruluk/kazanım ifşası yok |
| UI-PROFILE-TC-012 | Achievement API hata, profil başarı | Kimlik/metrik korunur; rozet bölümüne hata/retry |
| UI-PROFILE-TC-013 | Bireysel geçmiş üç terminal durum | Doğru etiket, izinli sonuç; aktif gösterilmez |
| UI-PROFILE-TC-014 | Düello geçmişi NORMAL/FORFEIT/CANCELLED | Tür/sonuç doğru, iptale sahte skor yok |
| UI-PROFILE-TC-015 | Sayfalama ve sonraki sayfa hata | Tek istek, duplicate yok, önceki kayıtlar korunur |
| UI-PROFILE-TC-016 | Yabancı/geri çekilmiş sonuç inceleme | İzin yok, içerik/çözüm sızmaz |
| UI-PROFILE-TC-017 | Avatar yok veya görsel yükleme hata | Varsayılan avatar; kayıt keyfi null yapılmaz |
| UI-PROFILE-TC-018 | Fotoğraf 5 MiB üstü veya yanlış tip | Güvenli hata, önceki fotoğraf korunur |
| UI-PROFILE-TC-019 | Geçerli fotoğraf sonrası backend commit | Yalnız kabul sonrası yeni avatar, tekrar commit tek sonuç |
| UI-PROFILE-TC-020 | Fotoğraf kaldırma geri/başarı | İptalde değişmez, kabulde avatarPath=null |
| UI-PROFILE-TC-021 | Ad/soyad geçersiz / geçerli | Alan hatası veya doğru iki alan update; username/LP değişmez |
| UI-PROFILE-TC-022 | Ad değişikliği + avatar hatası | Başarı/hata bağımsız ve doğru geri bildirim |
| UI-PROFILE-TC-023 | Kaydedilmemiş formdan çıkış | Kullanıcı onayı, saklanmamış değişiklik kaydı yok |
| UI-PROFILE-TC-024 | Offline çıkış, bekleyen pratik kayıt | Uyarı, vazgeçme mümkün, çıkış engellenmez; başka UID cache yok |
| UI-PROFILE-TC-025 | Hesap silme iptal / reauth başarısız | Silme mutation yok |
| UI-PROFILE-TC-026 | Silme DELETING kabul | Talep alındı, erişim kapalı; tamamen silindi iddiası yok |
| UI-PROFILE-TC-027 | 320 dp / 2.0 yazı / uzun Türkçe etiket | Scroll, kart/metin ve CTA erişilebilir |
| UI-PROFILE-TC-028 | Kullanıcı UID değişti, eski response döndü | Yeni hesapta eski özel veriler görünmez |

28 aday UI test senaryosu henüz çalıştırılmadı. Profil yerleşimi, üç ayrı istatistik segmenti, altı rozet vitrini, kullanıcı adı baş harfi avatarı, ayarlar ve güvenli fotoğraf düzenleme tasarımı 27 Aralık 2026 tarihinde proje sahibi tarafından onaylandı. Hesap silme güvenlik sözleşmesi tamamlanmadan üretime alınmaz.


## 15. Bildirimler — ONAYLANDI

Referans MOD-NOTIFICATION v0.4, PDD-11 Bölüm 11.1–11.4, 12 (duyuru), PDD-04 Bölüm 10. Açık tema, prototipin tebligat ikonografisi ve onaylı home badge. İki fonksiyonel rota. Cihaz bildiriminde gerçek olay başlığı/metninin gösterilmesi önceden onaylandı; ayrı uygulama içi gizlilik/önizleme gizleme ayarı yok, işletim sistemi tercihleri korunur. Toast, FCM banner ve okunmamış durum ayrı ekran sayılmaz.

### 15.1. UI-NOTIF-001 — Bildirimler

Rota /notifications, name ui-notif-001; kendi doğrulanmış ACTIVE USER; Home bildirim ikonundan veya güvenli push fallback'ten erişilir. Üst bar sol geri → girişteki güvenilir rota, ortada “Bildirimler”, sağda 30 dp özgün küçük marka; alt navigasyon yok. Açık krem zemin, 18 dp yatay marj; başlık satırı sağda “Tümünü okundu işaretle” metin aksiyonu, unreadCount>0 ve online olması halinde etkin; sayı sıfır veya güvenilir veri henüz yokken işlemi başlatmaz. İlk loading'de skeleton, 20 öğe/sayfa ve “Daha fazla göster” nextCursor varsa, en yeni önce server sırası (expiresAt DESC, ID DESC), notificationId ile duplicate gider. Filtre/arama/silme API'si olmadığından ilk sürüm eklenmez; geçmiş 90 gün, süre aşımı güvenilir server visibility ile yönetilir.

Her bildirim satırı radius 19 dp, padding 12–14 dp, solda 36×36 ilgili ikon kutusu, ortada gerçek title (16 sp 700), body (14 sp, en fazla iki satır önizleme), tarih (12 sp, dd.MM.yyyy HH:mm Türkiye saati), sağda okunmamış nokta + semantik “Okunmadı” ve yönlendirme chevron. Okunmamış kart softSurface ve kalın başlık; okunmuş normal surface, nokta yok. Metin 2.0 ölçek ve 320 dp'de sarılır; gerçek body detayda kırpılmadan okunur. Uygulama içi badge server unreadCount; 1..99 gerçek sayı, 100+ “99+” (öneri; erişilebilir etiket gerçek sayı), 0 badge yok. Push tekrarlarından yerel sayaç artırılmaz.

**Aksiyon:** Liste satırına dokununca veya FCM tıklaması ile sahipliği doğrulanmış notificationId elde edilince önce markNotificationRead (aynı notificationId idempotent), ardından getNotificationTarget. Server readAt/unreadCount ile UI güncellenir. Hedef kapanmış olsa bile kabul edilen okuma korunur. Pending tek satır/işlem spinner, çoklu tıklama tek çağrı; geçici hata “Bildirim açılamadı. Tekrar dene.”, okunma varsayılmaz; daha önce okuma kabul edildiyse geri alınmaz. Hedef için client URL/route/UID payload güvenilir sayılmaz.

| Olay grubu | İkon | Güvenilir yönlendirme |
|---|---|---|
| DUEL_INVITE / ACCEPTED / REJECTED | Zarf | /duel/:id detay, yalnız geçerli hedef; ret/kapalı hedefte backend disposition |
| RANKED_MATCH_FOUND | Tokmak | /duel/:id; sayaç/düello kendiliğinden başlamaz |
| DUEL_RESULT | Terazi/karar | Yetkili terminal /duel/:id/result |
| DUEL_DEADLINE_REMINDER | Saat | /duel/:id; güncel devam durumu ve deadline, otomatik cevap açışı yok |
| LEAGUE_PROMOTED / DEMOTED | Yukarı/aşağı ok | /league/history, targetId seasonId ise gerçek kapanmış kayıt vurgulama; uygun kayıt bulunmazsa /league |
| TITLE_EARNED | Mezuniyet | /profile unvan bölümü |
| BADGE_EARNED | Kupa | /profile rozet vitrini; targetId null olduğundan bir rozet ID'si uydurulmaz |
| APP_ANNOUNCEMENT | Megafon | /notifications/:id duyuru detayı, :id notificationId |

Bu eşleme type + getNotificationTarget'ın izinli targetType/disposition ile uygulanır; targetType DUEL olup durumu değişmişse güncel getDuelState/getDuelResult ile uygun rota belirlenir. LOBBY_FALLBACK/DUEL_INVITE_EXPIRED → /duel, “Bu davetin süresi doldu.”. UNAVAILABLE/NOTIFICATION_TARGET_UNAVAILABLE → bildirim listesinde “Bu bildirimle ilgili içerik artık kullanılamıyor.”; başka hesap/hedef özel ayrıntısı yok. Tanınmayan type/targetType güvenli genel ikon, detay yok ve güvenli mesaj. Bildirim, erişim/oyun başlatma yetkisi değil.

**Tümünü okundu:** yalnız own notifications ve aynı operationId, server PENDING → “Bildirimler işaretleniyor…”, yeni toplu işlem kapalı. COMPLETED bile cutoff sonrası gelen/unread yeni olaylar varsa gerçek unreadCount korunur; UI tüm kayıtları keyfi sıfırlamaz. İlk sayfayı refetch; tekil okuma/toplu okuma yarışında güvenilir son readAt. Liste hata halinde tekrar dene; gerçek boş ise “Henüz bildirimin yok.”. Offline güvenli aynı UID cache varsa “Bildirimlerin güncel olmayabilir.”, yeni read/markAll başarı varsayma, dinamik hedef açma/rapor online yetki ister. Saklama süresi dolmuş cache satırı gösterilmez.

### 15.2. UI-NOTIF-002 — Duyuru/bildirim detayı

Rota /notifications/:id, name ui-notif-002 (:id notificationId; announcementId değil), own ACTIVE USER. Açık tema, üst geri bildirim listesi, başlık “Duyuru”, marka. Tam başlık + tarih ve body plain text, satır sarma, scroll; 16 sp okunabilir body, aktif link/HTML/script veya onaysız harici eylem yok. “Bildirimlere dön”. Mobil kullanıcı duyuru oluşturamaz/düzenleyemez. Yetkili PUBLISHED ANNOUNCEMENT hedefi getNotificationTarget ile doğrulanmalı; getNotifications üzerinden yetkili notification snapshot'ındaki başlık/metin kullanılır. Soğuk açılış veya listede bulunmayan notificationId için tekil güncel detay erişimi sözleşmede eksikse yeni API uydurma: mevcut izinli getNotifications sayfaları veya güvenli listede açma; kesin doğrudan detail payload desteği PDD-06/uygulama promptunda netleşmeli. DRAFT/CANCELLED, süresi dolmuş, silinmiş veya yabancı target için tam metni yeniden açma, “Duyuru artık kullanılamıyor.”; 90 günlük eski bildirim satırının saklanması tek başına duyuru erişimi değildir. Duyuru olmayan ID deep link'te uygun type yönlendirmesine dönülür; yanlış duyuru açılmaz.

### 15.3. Cihaz bildirimleri ve uygulama yaşam döngüsü

FCM actual title/body, type/notificationId ve güvenli minimum hedef meta; aktif düello çözümü, özel e-posta, token/log ve hassas hesap verisi yok. İlk izin çağrısı kullanıcı giriş ve doğrulamasından sonra platform uygunken, önerilen Home'da kısa açıklama “Düello, lig ve çalışma bildirimlerini almak ister misin?”; “Bildirimleri aç” sistem izin dialogu, “Şimdi değil” normal kullanım. Reddedilirse tekrar tekrar izin dialogu zorlanmaz, in-app bildirim listesi devam eder; sistem ayarına yönlendirme kullanıcı aksiyonu ile mümkün, yeni özel gizlilik ayarı yok. Android/iOS native izin uygulaması ve APNs/FCM kurulum PDD-06.

- Foreground: aynı UID geçerliyse kısa in-app banner gerçek title/body (öneri max 2 satır) ve dokunma; aktif düello sırasında soru seçimi/sayaç erişimini kapatacak modal yok, banner mümkünse güvenli üst alanda veya sadece unread badge; doğruluk ifşası yok. Ekran açılırken/foreground/push sonrası server unreadCount yenile. FCM fiziksel alım, okundu anlamına gelmez.
- Background/cold start: notificationId güvenilir rota değil; önce Auth/config çözümü, ardından kendi notificationId için markRead ve target resolve. Geçersiz veya yabancı ID geldiğinde güvenli listede/normal giriş akışında kal; eski hesaba ait push içeriğini yeni UID görsel state'ine taşımadan yok say.
- İzin/token yenileme: mevcut installationId; register/unregister ve token binding, sistem izinleri kapalıysa cihaz bildirimi gönderim bağını kapat. Yeni hesap login/çıkış eski UID cache/provider ve token bağını temizler. Dış sistemde gönderilmiş fiziksel push geri alınamayabilir; yeni UID normal yetkiyi aşamaz.
- 90 günlük retention ve hatırlatma bir saat kala backend sorumluluğu; mobil sahte hatırlatma veya tekrar push üretmez. Duyuru PUBLISHED dağıtımı admin web üzerinden, UI sadece okur. Yeni koşul/target türü kendiliğinden eklenmez.

### 15.4. Bildirim aday UI kabul senaryoları

| Test | Senaryo | Beklenen |
|---|---|---|
| UI-NOTIF-TC-001 | 3 unread | Badge 3, 0 ise yok |
| UI-NOTIF-TC-002 | 100 unread | 99+, semantik 100 |
| UI-NOTIF-TC-003 | Yeni/eski bildirim listesi | Server sırası ve okunmamış görsel/etiket |
| UI-NOTIF-TC-004 | Satır seçimi + güvenilir markRead | readAt/unreadCount, ardından hedef |
| UI-NOTIF-TC-005 | Hedef kapanmış | Okundu korunur, güvenli unavailable |
| UI-NOTIF-TC-006 | Davet süresi dolmuş | Lobi fallback açıklaması, oyun açılmaz |
| UI-NOTIF-TC-007 | Tümünü okundu PENDING / COMPLETED, yeni olay geldi | Pending sıfırlanmaz, yeni unread korunur |
| UI-NOTIF-TC-008 | Sayfalama ve tekrar id | 20/sayfa, duplicate yok |
| UI-NOTIF-TC-009 | Retention 90 gün geçmiş | Liste/badge dışı |
| UI-NOTIF-TC-010 | Sistem push izni reddedilmiş | In-app liste çalışır; tekrar zorlanmaz |
| UI-NOTIF-TC-011 | Geçerli foreground push | Gerçek başlık/metin ve güvenilir badge; otomatik read yok |
| UI-NOTIF-TC-012 | Bildirim cold start, farklı UID | Giriş/guard önce, yabancı içerik/rota yok |
| UI-NOTIF-TC-013 | Geçerli ranked/arkadaş push | Yetkili detay; otomatik kabul/başlatma yok |
| UI-NOTIF-TC-014 | Terfi/rozet bildirimi | Güvenilir lig geçmişi/profil vitrini, award mutation yok |
| UI-NOTIF-TC-015 | Yayınlanmış duyuru | Tam plain-text içerik |
| UI-NOTIF-TC-016 | İptal/taslak/yabancı duyuru | Tam özel metin/erişim yok |
| UI-NOTIF-TC-017 | İlk loading/error/empty/offline | Doğru durum, sahte okuma/sayaç yok |
| UI-NOTIF-TC-018 | 320 dp/2.0 yazı ve uzun duyuru | Scroll, bütün detay okunur |

18 aday UI kabul testi, henüz çalıştırılmamıştır. Liste CTA'ları, duyuru detayı, gerçek içerikli push ve izin isteme metni 27 Aralık 2026 tarihinde proje sahibi tarafından onaylandı.

## 16. Ortak sistem durumları ve hata bildirme — ONAYLANDI

Referans MOD-SYSTEM v0.3, PDD-11 Bölüm 2, 6.8, 8, 10, 11.5–11.6 ve 12.7. Bu durumlar bağımsız fonksiyonel ekran sayılmaz, ekran durumları veya modal panellerdir. Modül sayfası için onaylı açık/koyu token kullanılır; marka korunur. Sistem hata mesajı Türkçe, backend stack trace ve ham token/UID görünmez. Ortak guard yönlendirme ve sunucu yetkisi ayrı korunur.

### 16.1. Ortak durum/erişim ve ekran davranışı

| Durum | Görünüm / eylem |
|---|---|
| INITIAL_LOADING | Veri içeren sayfalarda skeleton; tek işlemde buton spinner + anlamlı bekleme metni, diğer mutasyonlar disabled; sahte sayısal veri yok. |
| EMPTY | Modüle özgü metin ve geçerli yönlendirme; boş durum bağlantı/hata yerine kullanılmaz. |
| RETRYABLE_ERROR | “Bir sorun oluştu. Tekrar dene.”/modül metni; güvenli read retry veya aynı UUID/payload ile mutation retry. Önceki başarı durumu belirsizken ikinci yeni işlem yok. |
| OFFLINE | “İnternet bağlantısı yok.”, güvenli cache varsa “Gösterilen bilgiler güncel olmayabilir.”; izinli mevcut pratik dışında yeni offline oturum/AI/mutation yok, düello süresi durmaz. |
| AUTH_REQUIRED / SESSION_INVALID | Login guard, eski özel ekranlar/UID cache görünmez. |
| EMAIL_VERIFICATION_REQUIRED / PROFILE_REQUIRED | Doğru Auth guard; normal Home göstermek yok. |
| ACCOUNT_SUSPENDED | “Hesabına erişim şu anda kısıtlandı.”; korumalı veriler ve işlemler kapalı; izinli “Oturumu kapat” ve yakın reauth ile “Hesabımı sil” (PDD-06 5.1). |
| ACCOUNT_DELETING | “Hesabının silinmesi sürüyor.”; korumalı erişim kapalı, tamamlandı iddiası yok. |
| ROLE_NOT_ALLOWED / ACCESS_DENIED | “Bu içeriğe erişim iznin yok.”; güvenli geri/çıkış, özel hedef ayrıntısı yok. |
| UPDATE_REQUIRED / uyumsuz contractVersion | Marka ile “Uygulamayı güncellemen gerekiyor.”, güvenilir mağaza bağlantısından “Güncelle”, “Tekrar kontrol et”. Yeni oturum/davet kabul/eşleştirme yok. Güvenli mevcut devam protokolü için güncel backend izin kuralı, zorunlu güncellemede mevcut oturum politikası açık teknik karar. UI kendi kendine izin/mağlubiyet/LP üretmez. |
| MAINTENANCE | “Bakım çalışması var.” ve doğrulanmış maintenanceMessage (plain text), “Tekrar kontrol et”. Yeni oturum, davet kabulü, eşleştirme engelli; güvenli mevcut bireysel/kabul edilmiş düello devamı için yalnız izin varsa “Oturuma dön”. Sayaç/deadline durmaz. |
| CONFIG_UNAVAILABLE | “Uygulama ayarları kontrol edilemedi.” + güvenli “Tekrar dene”; eksik/bozuk config ile yeni çalışma başlatma yok. |
| CONTENT_WITHDRAWN | “Bu içerik değerlendirme dışı bırakıldı.”; eski soru/cevap/AI kaldırılır, güncel pratik DTO veya güvenilir iptal sonucu, LP/yanlış/boş uydurulmaz. |

Öncelik PDD-11 Bölüm 11.6: Auth → hesap kısıtı/doğrulama/profil → contractVersion → UPDATE_REQUIRED → MAINTENANCE → modül iş durumu. Offline güvenilir güncel durum yoktur; UI önceki izinli cache ile yeni işlemi başarı göstermez. Askıya alınmış/silinen hesap bütün normal korumalı izinlerin üstünde. Bakım ve güncelleme birlikte ise güncelleme öncelikli; backend'in izin verdiği mevcut güvenli oturum tamamlaması/hesap güvenliği akışları ayrı kuraldır. Teknik öneriler kesinleşmeden bu UI tasarımı onayı backend istisnasını otomatik onaylamaz. Yeni OpenAI üretiminin bakımda engellenmesi, mevcut READY cache ve recovery ayrıntıları Bölüm 11.6 teknik kararına bağlı. Üretim mağaza URL'leri güvenilir yapılandırmadan; henüz bağlantı belirlenmediyse keyfi ID/URL ile “Güncelle” yaratılmaz, yalnız güvenilir açıklama ve kontrol. Ekran yeniden açılışı ve foreground config kontrolü; salt config hatası kullanıcıyı yanlış doğrulanmış saymaz. İçerik/hesap erişim reddinde raw payload ve yerel private cache korunmasız gösterilmez.

### 16.2. Hatalı içerik bildirme formu (ortak panel)

İlk sürüm rapor girişleri soru ekranında ve izinli incelemede “Soruyu bildir” ikincil metin aksiyonu (flag ikonu), AI açıklaması SUCCEEDED ve online geçerli erişimde “AI açıklamasını bildir”; düello aktifken hiçbiri yok. OPEN bireyselde soru metni için izinli, ANSWER_KEY ve EXPLANATION seçenekleri yalnız sunucu LOCKED sonrası. Geri çekilmiş içerik raporlama istisnası henüz onaylı değil. Her rapor bağlamı mevcut oturum/soru indeksinden türetilir; kullanıcı manuel questionVersionId/targetId/uid seçemez.

Ekranın temasıyla uyumlu modal alt panel, scroll/SafeArea, başlık “İçerik bildir”, alt satır “Bildirimin incelemeye gönderilecek.”. Tek seçimli kategori, opsiyonel “Ek açıklama” çok satırlı giriş (0–500 Unicode code point, sayaç; trim, boşsa null); karakter sınırı aşımında açık alan hatası, kesip sessiz kabul etme yok. Frame içinde hedefin türü ve soru numarası gösterilir, başka kullanıcı kimliği/cevabı yok.

| Hedef/durum | Seçilebilir hata türleri (UI metni → reasonCode) |
|---|---|
| QUESTION_VERSION, bireysel OPEN | Hatalı soru metni → QUESTION_TEXT; Diğer → OTHER |
| QUESTION_VERSION, güvenilir LOCKED bireysel veya izinli RESOLVED düello incelemesi | Hatalı soru metni → QUESTION_TEXT; Hatalı cevap anahtarı → ANSWER_KEY; Yetersiz/hatalı açıklama → EXPLANATION; Diğer → OTHER |
| AI_EXPLANATION, kendi geçerli SUCCEEDED aiRequestId | Hatalı AI yanıtı → AI_RESPONSE; Diğer → OTHER |

Başlangıçta tür seçili değil; “Bildir” pasif, “Vazgeç” paneli kapatır. Bu formun ek açıklaması moderasyon içindir, AI serbest metin prompt kutusu değildir. submitContentReport yalnız contextType, contextId, questionIndex, targetKind, aiRequestId (QUESTION_VERSION için null), reasonCode, detail; aynı mantıksal mutation UUID, pending “Bildirimin gönderiliyor…”, diğer tıklama kapalı. Kabul OPEN: “Bildirimin incelemeye alındı.”, panel kapatılır; içerik otomatik değişmez. DUPLICATE_REPORT: “Bu içeriği daha önce bildirdin.”, yeni kayıt/tekrar deneme yok. Geçici hata form değerlerini korur, güvenli retry; belirsiz sonuç aynı UUID. Yetki/geri çekilmiş içerik hatası paneli güvenli açıklamayla kapatır. Offline rapor yeni server kabulü veya yerel başarılı kayıt yok. Web admin inceleme ve içerik stüdyosu düzeltmesi ayrı proje, mobilde admin rolü/rapor yönetimi yok.

### 16.3. Ortak sistem aday UI kabul senaryoları

| Test | Senaryo | Beklenen |
|---|---|---|
| UI-SYSTEM-TC-001 | İlk veri loading / boş / hata | Ayrı gerçek durumlar, skeleton/empty/retry |
| UI-SYSTEM-TC-002 | Aynı pending mutation ikinci tıklama | Tek isteğin UI durumu, UUID ile tekrar |
| UI-SYSTEM-TC-003 | Offline yeni oturum/AI | Kapalı, mevcut izinli pratik istisnası |
| UI-SYSTEM-TC-004 | Offline aktif düello | Şıklar kapalı, server timer sürer |
| UI-SYSTEM-TC-005 | Askıya alınmış ve maintenance birlikte | Hesap kısıtı öncelikli, özel içerik yok |
| UI-SYSTEM-TC-006 | Minimum build altında yeni oturum | Güncelleme durumu, yeni işlem yok |
| UI-SYSTEM-TC-007 | Bakım ve güncelleme birlikte | Güvenilir update önceliği, yeni işlem yok |
| UI-SYSTEM-TC-008 | Bakımda güvenli mevcut oturuma izin var/yok | Yalnız desteklenen izinli devam; sahte sonuç yok |
| UI-SYSTEM-TC-009 | Eksik/bozuk app_config | Güvenli retry, varsayılan açık sistem değil |
| UI-SYSTEM-TC-010 | Geçersiz contractVersion | Güvenli güncelleme, eski protokol zorlanmaz |
| UI-SYSTEM-TC-011 | OPEN bireysel soru raporu | Sadece metin/diğer türleri, anahtar ve açıklama yok |
| UI-SYSTEM-TC-012 | LOCKED veya izinli RESOLVED rapor | Soru için dört izinli kategori |
| UI-SYSTEM-TC-013 | Aktif düello rapor/AI denemesi | Rapor ve AI kapalı |
| UI-SYSTEM-TC-014 | Başarılı AI çıktı raporu | Kendi aiRequestId, sadece iki kategori |
| UI-SYSTEM-TC-015 | Boş ek açıklama / 501 karakter | null kabul edilebilir / validasyon hatası |
| UI-SYSTEM-TC-016 | Rapor başarı, duplicate, geçici hata | Gerçek kabul / tekrar mesajı / aynı UUID retry; içerik değişmez |
| UI-SYSTEM-TC-017 | Yabancı hesap/geri çekilmiş içerik | İçerik, yetki ve hata ayrıntısı güvenli |
| UI-SYSTEM-TC-018 | Dar ekran, klavye, 2.0 yazı | Türler, açıklama ve CTA scroll ile erişilebilir |

18 aday UI senaryosu çalıştırılmadı. Proje sahibi 27 Aralık 2026 tarihinde görsel/etkileşim sözleşmesini onayladı; ortak hata, güvenlik, minBuild, bakım ve rapor backend uygulaması ilgili PDD-06/teknik sözleşmelerden sonra yapılır.


## 17. UI onay ve teslim sınırı — v1.0

| UI alanı | Onay durumu | Bölüm |
|---|---|---|
| Özgün marka, açık/koyu tema ve koyu launcher/açılış | Onaylı | 1–4, 9.2 |
| Giriş, kayıt, doğrulama, şifre sıfırlama | Onaylı | 9 |
| Ana sayfa | Onaylı | 10 |
| Bireysel çalışma, sonuç, inceleme ve AI kartı | Onaylı | 11 |
| Düello ve inceleme | Onaylı | 12 |
| Lig ve geçmiş dönem | Onaylı | 13 |
| Profil, istatistik, ayarlar ve kazanımlar | Onaylı | 14 |
| Bildirimler, duyuru detayı ve cihaz bildirimi | Onaylı | 15 |
| Ortak sistem durumları ve içerik raporu | Onaylı | 16 |

27 Aralık 2026 tarihli son proje sahibi onayı ile **PDD-05 v1.0 UI/UX tasarım sözleşmesi APPROVED**. 26 ayrı ekran kimliği/path ve 183 benzersiz aday UI kabul testi tanımlanmıştır; açılış ve durum/dialoglar ekran adedine eklenmemiştir. [PDD-09](09-requirements-traceability.md) modül düzeyinde ekran ve aday UI test eşleştirmesini içerir. Gerçek UI test kodu, test komutu, Flutter build, ekran görüntüsü, Firebase online test ve kabul sonuçları henüz yoktur. Onay, çalışan 26 ekranı veya ders teslim koşullarının tamamen karşılandığını iddia etmez.

**Açık teknik kapılar:** PDD-06 onaylı güvenlik sözleşmelerinin uygulama/test kapıları (Rules, callable, reauth/deletion worker, gerçek cihaz ve cache), PDD-07 onaylı NFR hedeflerinin gerçek ölçüm ve cihaz testleri, PDD-08 ve PDD-10 v1.0 onaylı test/kodlama standartlarının gerçek altyapı ve kalite doğrulaması, kesin görev promptları, gerekli PDD-11 API açık kararları ve platform doğrulamaları. Özellikle duyuru için soğuk açılışta yetkili tekil detay, zorunlu güncellemede mevcut oturum devam koşulu, hesap silme yaşam döngüsü ve timer/poll rate limit konuları UI onayıyla kapatılmaz. Sistem ayarları, build, Firebase ve mağaza dağıtımına onay verilmiş sayılmaz.

Özgün kaynak/marka dosyaları yerel olarak doğrulanmıştır. GitHub reposunun public olduğu proje sahibine açıklandı; 27 Aralık 2026 tarihinde kaynak HTML, marka dosyaları, görseller ve açılış animasyonlarının GitHub'a eklenmesi ayrıca onaylandı. Varlıkların teknik lisans/dağıtım uyumluluğu üretim öncesi doğrulanacaktır. Bu kapılar tamamlanmadan ilgili geliştirme görevi veya yayın başlatılmaz.

## 19. PDD-06 güvenlik uyum eki (v1.1)

Bu sürüm onaylı görsel tasarımı, 26 ekranı ve mevcut UI test kimliklerini değiştirmez; güvenlik kaynaklı API ve durum ayrıntılarını kesinleştirir. PDD-06 Bölüm 2–10 kanoniktir.

- Eksik mobil profil ekranında “Kaydı iptal et ve hesabı sil”; doğrulanmamış/askı durumunda “Hesabımı sil” yalnız açık onay ve yakın reauth (0–300 sn) ile kendi hesabına yönelik. Uygun olmayan rol veya geçersiz Auth'a korumalı işlem yok. Silme talebi kabulü tamamlanmış fiziksel silme değildir.
- Cold-start offline ve 24 saatlik lease dolduğunda yeni yerel cevap yok; pending korunur. İzinli özet maksimum 15 dk bellek; avatar 5 dk. Güvenilir hesap reddinde özel state kapatılır; aynı UID geçici ağ hatasında pending korunur.
- Fotoğraf seç → beginMyAvatarUpload (ayrı işlem ID) → izinli Storage staging create → commitMyAvatar (upload UUID). İptal/reject eski avatarı değiştirmez. Görsel durumları AVAILABLE, UNAVAILABLE, STALE; diğer profil okumaları callable.
- Silinmiş rakipli tarihçede “Silinmiş kullanıcı”, nötr ikon, profil bağlantısı yok. RESOLVED sonuçta kendi skor ve retainedResult sonucu korunur; rakip skor alanı gösterilmez; null rakip veya winnerId beraberlik olarak yorumlanmaz. ACCOUNT_SUSPENDED/ACCOUNT_DELETED kaynaklı iptal güvenli genel iptal durumu, LP/kazanım/inceleme yok.
- Normal çıkışta bekleyen kayıt sayısıyla uyarı; mümkünse online eşitleme veya vazgeç. Onaylı çıkışta yalnız mevcut kurulumun özel state/şifreli pending temizliği. Bildirim içeriği görünür kalır, tıklanan içerik güncel yetki kontrolünden geçer.

## 20. PDD-07 kalite uyumu (v1.2)

Mevcut 26 fonksiyonel ekran ve PDD-05 görsel kararları değişmez. 320/390/430 dp × 1.0/2.0 yazı ölçeği, ≥48×48 dp etkileşim alanı, TalkBack/VoiceOver, kontrast (normal metin ≥4,5:1/büyük ≥3:1), azaltılmış hareket ve Türkçe locale hedefleri PDD-07 Bölüm 5. Normal çağrı 10 sn/düello cevap ve sync 5 sn bekleme, avatar yükleme 60 sn/commit 30 sn; belirsiz işlem güvenli pending/retry, erken başarı veya deadline uzatma yok. Gösterilen kuyruk/bekleme ve AI durum poll tek in-flight ve arka planda durur. Lobi sayfalama UI-DUEL-001; NFR-CAP-TC-003 ile doğrulanır.
