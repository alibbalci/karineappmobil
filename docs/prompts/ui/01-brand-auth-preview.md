# PDD-UI-001 — Karine marka ve auth arayüzü

| Alan | Değer |
|---|---|
| Görev | PDD-UI-001 |
| Sürüm | 1.0 |
| Durum | DRAFT — proje sahibinin bu görevi yürütme talimatıyla APPROVED yapılır |
| Tasarım başlangıç SHA | 8ffa565ae8bc183da7f7fc88117137dfad7c0f01 (PR #12 sonrası main) |
| Branch | feature/auth-ui-foundation |
| Repo | alibbalci/karineappmobil |

## 1. Görev ve çalışma protokolü

Hedef: çalışan Flutter iskeletinde, orijinal Karine marka varlıklarıyla **gerçek, gezilebilir giriş, kayıt ve şifre sıfırlama arayüzleri** oluştur; koyu açılış görünümünü de göster. Kullanıcı simülatörde görünür ilerleme görmeli. Bu PR auth UI preview'dur, gerçek Auth değildir. Formlar ve ekranlar görüntülenir; gerçek hesap işlemleri etkin değildir.

Önce AGENTS.md, CLAUDE.md ve şu kaynakları oku: [PDD-03 v0.11](../../03-technical-architecture.md), [PDD-05 v1.2](../../05-ui-ux-guidelines.md) §2–3, 9.1–9.4, 9.6, [PDD-06](../../06-authentication-authorization.md), [PDD-08 v1.0](../../08-testing-strategy.md), [PDD-10 v1.0](../../10-coding-standards.md) §2/3/5/6, [MOD-AUTH v0.8](../../modules/authentication.md). Tasarım anlaşmazlığında onaylı PDD-05 ve gerçek [prototip](../../design-reference/Karine.html) kullanılır; kullanıcı verisi, kuralları ve demo davranışı kopyalanmaz.

Prompt, ayrı bir doküman commit'i olarak feature branch'inde koddan önce sürümlenir. Handoff'ta proje sahibi exact prompt commit SHA'sı verir. `git fetch origin main feature/auth-ui-foundation`, temiz worktree, origin/main = yukarıdaki tasarım SHA, origin/feature/auth-ui-foundation = handoff SHA ve handoff commit'te bu dosyanın varlığını doğrula. Bu branch'i checkout et; yeni branch, force push veya main'e push yok. Kullanıcının açık yürütme onayı varsa yalnız Durum alanını APPROVED yaparak ayrı doküman commit'i oluştur, sonra uygulama. Uyuşmazlık, maliyet, paket çözümü, security veya gerçek build engelinde dur; kozmetik ayrıntılar için PDD-05 kararları uygula.

Kapsam dışı: Firebase SDK/CLI, auth işlemleri/oturum, kullanıcı profili, verify-email, korumalı sayfalar, demo login, sahte başarı, yeni iş kuralı, launcher icon/native splash üretimi, 3.15 sn gerçek animasyon (sonraki brand/Auth açılış görevi), gerçek yayın, toolchain yükseltmesi veya global kurulum. `lib/main.dart` debug-only gate korunur. İlk görünen ekran login'dir; launch görselinin statik son hali debug preview'la ayrıca açılabilir. Auth bağlandıktan sonra gerçek session check launch'ı yönetecek. Bu aşamada login/kayıt işlem yapmaz.

## 2. Onaylı varlıklar ve bağımlılıklar

Sadece PDD-10 §5.2 adayı `flutter_svg: 2.6.0` ekle. Mevcut `flutter_riverpod: 3.5.0`, `go_router: 18.2.1`, SDK, Gradle 9.9.4 ve diğer direct pinler değişmez. İlk bağımlılık değişikliği için `flutter pub get`, sonra tracked lock + `--enforce-lockfile`; çözümleme hatasında alternatif sürüm/paket seçme.

Logo SVG'leri [asset manifest](../../design-reference/asset-manifest.json) ile hash doğruladıktan sonra `docs/design-reference/assets/brand/` → `assets/brand/` birebir kopyala:

| Dosya | SHA-256 |
|---|---|
| mark-full-dark.svg | ba103fe22225230d4c99fc34cc2506fbd95b074899e3bd227cae453f9335f1b7 |
| mark-small-light.svg | c8ff7312f3f9305f8435ec3431b29a273c2c25c57bdfa16b8912ff41d397f08f |
| mark-small-dark.svg | 9334eb8926236e0af555d650d5add8a54c9f5dd84751e630e80d0dc94ed89615 |

Orijinal görseli yeniden çizme, renk/vektör değiştirme, emoji veya yeni logo kullanma. SvgPicture.asset, BoxFit.contain. Fontlar offline; Google Fonts runtime API veya google_fonts paketi yok. Kaynak [Google Fonts commit d50d12f162efc7bde4ce60f64b03949c56c9f317](https://github.com/google/fonts/tree/d50d12f162efc7bde4ce60f64b03949c56c9f317), SIL OFL lisans metinleriyle birlikte. Kaynak path'ten aynen indir; SHA uyuşmazsa dur. URL'lerde köşeli parantez kodla; font byte içeriği değişmez.

| Kaynak path (pinli repo) | Hedef | SHA-256 |
|---|---|---|
| ofl/inter/Inter[opsz,wght].ttf | assets/fonts/Inter.ttf | 29160a80ff49ddcab2c97711247e08b1fab27a484a329ce8b813d820dc559031 |
| ofl/inter/OFL.txt | assets/fonts/Inter-OFL.txt | 5b9321a4298cfeb6b34354164a1c3afc3db114569984c502b9b35d988fd58c57 |
| ofl/playfairdisplay/PlayfairDisplay[wght].ttf | assets/fonts/PlayfairDisplay.ttf | c40f2293766a503bc70cce9e512ef844a4ccb7cbcde792fe2ea31d191917d8d6 |
| ofl/playfairdisplay/OFL.txt | assets/fonts/PlayfairDisplay-OFL.txt | 566be814f8e96e93dfa16101331557eb6b5467e9e03f627c0910fe93ca12300e |

`pubspec.yaml` mevcut flutter bölümüne, uses-material-design altında:

```yaml
  assets:
    - assets/brand/mark-full-dark.svg
    - assets/brand/mark-small-light.svg
    - assets/brand/mark-small-dark.svg
    - assets/fonts/Inter-OFL.txt
    - assets/fonts/PlayfairDisplay-OFL.txt
  fonts:
    - family: Inter
      fonts:
        - asset: assets/fonts/Inter.ttf
    - family: PlayfairDisplay
      fonts:
        - asset: assets/fonts/PlayfairDisplay.ttf
```

## 3. Exact dosya ve sorumluluk

Yalnız şu kaynaklar değişebilir/eklenebilir. PDD-10 import formatı ve feature-first sınırları geçerli; SDK/auth/network veya data/domain stub'ı yok.

| Yol | Sorumluluk / public imza |
|---|---|
| `lib/app/app.dart` | Mevcut KarineApp; KarineTheme.light kullan |
| `lib/app/routing/app_router.dart` | Mevcut appRouterProvider; yalnız §4 rotaları ve guard |
| `lib/app/foundation/foundation_status_page.dart` | Kaldır; geçici setup ekranı ürün UI ile değişir |
| `lib/shared/theme/karine_colors.dart` | abstract final class KarineColors; §3.1 renk const'ları |
| `lib/shared/theme/karine_theme.dart` | abstract final class KarineTheme; static ThemeData light |
| `lib/shared/widgets/karine_brand.dart` | final class KarineBrand extends StatelessWidget; const KarineBrand({super.key, this.dark = false, this.large = false}) |
| `lib/features/auth/presentation/widgets/auth_layout.dart` | final class AuthLayout extends StatelessWidget; const AuthLayout({super.key, required this.title, required this.child, this.showBanner = true, this.showBackHeader = false}) |
| `lib/features/auth/presentation/widgets/auth_field.dart` | final class AuthField extends StatefulWidget; label zorunlu, hint/helper nullable, controller zorunlu, isPassword=false, keyboardType=TextInputType.text; password reveal yerel state |
| `lib/features/auth/presentation/pages/launch_page.dart` | final class LaunchPage extends StatelessWidget; const constructor |
| `lib/features/auth/presentation/pages/login_page.dart` | final class LoginPage extends StatefulWidget; const constructor |
| `lib/features/auth/presentation/pages/register_page.dart` | final class RegisterPage extends StatefulWidget; const constructor |
| `lib/features/auth/presentation/pages/forgot_password_page.dart` | final class ForgotPasswordPage extends StatefulWidget; const constructor |

Ek scope: belirtilen 7 asset dosyası, pubspec.yaml/lock, `scripts/check_architecture.dart`, `scripts/check_toolchain.dart`, `scripts/check_docs.py`, `scripts/test_check_docs.py`, `test/app/foundation_status_test.dart` kaldır (historical TC-SETUP-001/002 UI artık superseded), `test/app/app_router_test.dart` yeni guard/route sözleşmesine uyarlanır, `test/architecture/check_architecture_test.dart` yeni graph fixture, `test/features/auth/auth_preview_test.dart`, `README.md`, `docs/09-requirements-traceability.md`, bu promptun yalnız Durum alanı. `lib/main.dart`, native source, CI job adları, user backend, diğer tüm dosyalar aynen korunur. Eski PDD-SETUP-001 test kanıtı tarihsel kayıttır; eski ekranın testlerini başka testle değiştirerek aynı başarı gibi raporlama.

### 3.1. Marka ve ortak tema

PDD-05 3.1'deki bütün renk tokenlarını birebir const olarak tanımla. Bu görevde ekran zemin #FAF7EF, kart #FFFDF7, onSurface #1C3429, primary #1F3D2E, muted #565F56, outline #E2DED2, linen #F3E9DA, copper #C46A4A, darkBase #142A1F. Material3 light, scaffoldBackgroundColor background, ColorScheme primary/surface/onSurface değerleri exact, default text fontFamily Inter. PDD-05 3.2 stil ölçülerini uygula (başlık 29sp Inter 800, normal 16sp/500, yardımcı 14sp/450, CTA 15sp/800); variable font weight gerektiğinde FontVariation('wght', value) ile sabitle. Native theme/global dark toggle yok.

KarineBrand küçük: 37×37 SVG + 9 dp + KARINE (PlayfairDisplay 500, 21sp, letterSpacing 2.9, koyu yeşil). Koyu varyant dark küçük SVG + linen. Büyük dark: dikey 185×185 mark-full-dark + 18 dp + KARINE 45sp linen. I üzerindeki bakır küçük elması prototipteki gibi ortala. SVG dekoratif, birleşik semantics label Karine; logo/wordmark stretch yok.

## 4. Ekranlar ve etkileşim

App yalnız debug; mevcut main.dart release/profile guard aynen. GoRouter provider tek instance, dispose aynen. Tam rotalar:
- /launch — ui-auth-001 → LaunchPage
- /login — ui-auth-002 → LoginPage
- /register — ui-auth-003 → RegisterPage
- /forgot-password — ui-auth-005 → ForgotPasswordPage

Default initialLocation /login; `const bool.fromEnvironment('KARINE_PREVIEW_LAUNCH')` true ise /launch. overridePlatformDefaultLocation true. Genel redirect: URI tam metni yukarıdaki dört **sorgusuz/fragmansız** path'ten biri değilse /login. Guest Login → Register/Forgot `pushNamed`; explicit login link `goNamed`; korunmuş eski Home veya başka ekran yok. Unknown, /home, /verify-email, /profile, query, fragment, deep link gibi tüm kapsam dışı uri'lar /login'e düşer. Bu güvenilir Auth değildir; tüm uygulama debug-only ve backend yok. Launch static (preview flag ile görünür), fake timer, fake "Oturum kontrol ediliyor", navigation skip veya yeni ürün rotası yok. Normal boot'ta auth çözümü yokmuş gibi bekletme yapılmaz.

### 4.1. Açılış görseli (statik son hal)

PDD-05 9.2: radial gradient #2B5341 (0) → #1F3D2E (.55) → #142A1F (1), SafeArea ortalanmış KarineBrand(dark:true,large:true), responsive max width, scroll/fit dar alanda. Hareket veya gerçek session resolver kapsam dışında. Simülatörde `flutter run --dart-define=KARINE_PREVIEW_LAUNCH=true` ile ayrıca görülür.

### 4.2. Ortak auth yerleşimi

PDD-05 9.1: SafeArea, appbar sol KarineBrand, min72 dp (dar 64), tek dikey scroll, yatay 18 dp (320–359 dp:16), üst bar sonrası 9/6 dp, logo banner min164 dp, radius22, iç 18, radial #385E44→#1F3D2E, ortada 128×128 full-dark SVG. Banner sonrası 24, başlık sonrası 20, alanlar ara16, en alt24. Min48 dp alan, radius12, visible label, surface + outline; klavye e-mail, password obscure; reveal hit area48, semantics Şifreyi göster/Şifreyi gizle. CTA min49 dp radius15, tam genişlik. SafeArea ve scroll ile klavye, 320×568, 390×844 ve textScale 1.3 uyumlu; alt uygulama nav yok.

Login (PDD-05 9.3): “Tekrar hoş geldin”, E-posta (hint ornek@eposta.com), Şifre (masked), sağ “Şifremi unuttum”, “Giriş yap” + ok, “Hesap oluştur”. Login sayfa state'inde iki controller, dispose; route linkler aktif.

Register (PDD-05 9.4, guest modu): “Hesap oluştur”, Ad, Soyad, Kullanıcı adı (3–20 karakter; küçük harf, rakam veya _), E-posta, Şifre (En az 8 karakter, büyük harf, küçük harf ve rakam.), Şifre tekrarı. Alt “Kullanıcı adını daha sonra değiştiremezsin.”, “Kayıt ol”, “Giriş ekranına dön”. Altı bağımsız controller, iki şifre reveal bağımsız. Profil recovery ve gerçek local/backend doğrulama bunlara eklenmez.

Forgot (PDD-05 9.6): geri appbar “Şifremi unuttum”, sağ küçük mark; banner yok; “Şifreni sıfırla”, “E-posta adresini gir. Uygunsa şifre sıfırlama bağlantısı gönderilecek.”, E-posta, “Bağlantı gönder”, “Giriş ekranına dön”. Tek controller. Girişten e-posta veri kopyalama gerekmez.

Her üç sayfada gerçek auth **submit butonu disabled** (onPressed:null), CTA yanında okunabilir tek durum metni “Yerel önizleme — hesap işlemleri henüz etkin değil.”. Alan girişleri ve görünürlük toggle'ı, linkler çalışır; gerçekten credentials gönderme, validate ederek başarılı account iddiası, spinner, sahte hata, e-posta gönderim bildirimi, parola loglama/persistence yok. Ürün yayın gate'i açık kalır. Form sadece geçici presentation UI; gerçek entity/validation/Auth istekleri sonraki Firebase görevi. Demo giriş bilgisi önceden doldurulmaz.

## 5. Kalite scriptlerini kapsam kadar genişlet

- `check_architecture.dart`: exact allowed lib paths ve import checker'ı yeni graph için güncelle; no extra files, symlinks, relative import, SDK/data import, cycle. Main→app; app→router+theme; router→dört page; pages→auth layouts/fields, theme/brand; widgets→shared; shared→Flutter/flutter_svg/diğer shared, feature/app import yok; no feature→feature, backend. Exact import setleri PDD-10 ve gerçek sınıf bağımlılıklarına göre belirle, fixture testleri yeni graph'a uyarlansın. Kontrolü kaldırma veya broad allowlist ile bypass yapma.
- `check_toolchain.dart`: exact pubspec snapshot, _lockedDirectPackages, belirtilen 7 asset hash kontrolü. Mevcut toolchain JSON/native/wrapper check ve forbidden cloud credentials aynen kalır. No version bypass. `check_docs.py`: yalnız §3 path kapsamına yeni exact paths ekle (assets/** tüm klasöre izin verme); backend/integration_test hâlâ forbidden; mevcut fixtures + yeni asset izin/başka asset red testleri. `check_flutter.sh` genişletmek gerekmez (lib ve test recursive). CI job adları ve skip politikası aynen.
- Tasarım token/brand geometry dışında PDD-05 doğrulama şartlarını hafifletme. Flutter/UI görsel kanıtı için en az Android veya iOS simulator'da gerçekten açıp login, register ve launch screenshot'larını al; 390 dp referans, 320 dp taşma widget test. PR ekran görüntüleri sadece boş form, kişisel veri/secret yok. Açılış preview flag ayrı run. Gerçek cihaz/sim erişimi yoksa açık NOT RUN/engel; screenshot uydurma. Simülatör build çalıştır, ayrıca iki debug build `flutter build apk --debug --no-pub`, `flutter build ios --simulator --debug --no-pub`; önceki Gradle uyumluluk uyarısı tekrar oluşursa kaydet, yeni hata varsa blocker.

## 6. Kabul testleri ve rapor

| ID | Test dosyası / exact test adı | Beklenen |
|---|---|---|
| TC-UI-FOUNDATION-001 | test/features/auth/auth_preview_test.dart — `shows original Karine brand and login form` | login default; Karine semantics, source SVG, Tekrar hoş geldin, iki alan, iki route link, disabled submit, preview text; sahte auth yok |
| TC-UI-FOUNDATION-002 | aynı — `opens registration and returns to login` | Login→register; altı label sırası, username helper, disabled Kayıt ol; login link geri döner |
| TC-UI-FOUNDATION-003 | aynı — `opens reset form without sending email` | Forgot link; tek email ve disabled Bağlantı gönder; geri/login linki |
| TC-UI-FOUNDATION-004 | aynı — `password visibility is independent` | register şifre/tekrar iki ayrı mask, bir reveal diğerini etkilemez, tekrar gizle |
| TC-UI-FOUNDATION-005 | aynı — `auth pages fit narrow large-text viewport` | 320×568, textScale 1.3, login/register/forgot scroll ile son CTA erişilebilir, exception/overflow yok |
| TC-UI-FOUNDATION-006 | aynı — `renders dark launch brand from local assets` | LaunchPage widget dark gradient, 185 dp mark, KARINE; spinner/sahte timer yok |
| TC-UI-FOUNDATION-007 | test/app/app_router_test.dart — `only guest preview routes are available` | default /login, dört ad/path, diğer protected + invalid/query+fragment /login; main release guard değişmez |
| TC-UI-FOUNDATION-008 | test/architecture/check_architecture_test.dart | yeni graph accept ve yasak import, cycle, extra file, symlink reject (fixture); mevcut fail-closed davranış korunur |
| TC-UI-FOUNDATION-009 | Komut / PR | toolchain/pin/asset hash, format/analyze/unit/widget, iki debug build, docs scope, CI pdd-gate; simulator görseli kanıtı |

Her test fresh ProviderScope/route, controller lifecycle temizliği, view reset; gerçek hesap yok. Domain/backend coverage N/A; auth business TC'leri tam PASS ilan etme, yalnız UI kısmi tasarım kanıtı. UI-AUTH-001 statik kısmi, 002/003/005 UI preview kısmi, gerçek Auth ve UI-AUTH-004 NOT RUN.

Komut: yeni dependency ilk `flutter pub get`; Dart format; `./scripts/check_flutter.sh`; `python3 -m unittest discover -s scripts -p test_check_docs.py`; `git diff --check`; iki debug build ve sim screenshot; commit sonrası `python3 scripts/check_docs.py --base 8ffa565ae8bc183da7f7fc88117137dfad7c0f01 --head <code commit SHA>` (tam SHA kullan) ve final `check_flutter.sh`. README/PDD-09'a bu görevin komut, test ID/ad, actual sonuç, SHA/PR/ci ve görüntü kanıtı. Prompt approval commit dışında tek feat commit `feat(ui): implement Karine auth preview`; push feature branch ve PR main'e, CI PASS sonrasında review. Kullanıcı yürütme mesajıyla push/PR onaylarsa yap; merge yok. Gerçek olmayan auth/build/test sonucunu PASS yazma. Next: Firebase local backend/Auth entegrasyonu, gerçek açılış animasyonu/launcher icon ve ana sayfa.
