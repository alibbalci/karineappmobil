# PDD-SETUP-001 — Flutter Project Foundation

| Alan | Değer |
|---|---|
| Görev ID | PDD-SETUP-001 |
| Prompt sürümü | 1.1 — yalnız Gradle 9.3.1 → 9.9.4 güvenlik güncellemesi (proje sahibi, 27 Aralık 2026) |
| Durum | APPROVED — 27 Aralık 2026; doküman ve görevin kapsamı onaylandı. PR merge ve ayrı yürütme talimatı gelmeden kodlama yok |
| Tasarım başlangıç SHA | 01e4456254603d4b98e48f57999ca02217f2c200 (PR #10 sonrası main) |
| Uygulama branch'i | chore/flutter-foundation |
| Uygulama repo | alibbalci/karineappmobil |
| Hedef platform | Android ve iOS; Flutter SDK 3.47.5 |
| Uygulama kimliği | tr.com.karineapp.mobile — proje sahibi 27 Aralık 2026 tarihinde açıkça onayladı |
| Veri / ortam | Ağsız, yalnız teknik başlangıç; gerçek Firebase, kullanıcı veya soru verisi yok |

## 1. Başlangıç ve referanslar

Bu dosya Karine Mobile'ın ilk kodlama görevinin **tek uygulama sözleşmesidir**. Claude Code veya başka bir ajan aynı başlangıç commit'i, izinli kapsam, dosya/imza sözleşmeleri ve testlerle değerlendirilecektir. Ajan başarı örneği uyduramaz, iş kuralı icat edemez, başka bir teknoloji veya paket seçemez.

**Başlangıç SHA protokolü:** Bu promptun kendi merge commit'inin SHA'sını kendisi içinde sabitlemek mümkün değildir. Yukarıdaki SHA tasarım referansıdır. Proje sahibi bu promptun v1.0 kapsamını onayladı; önce doküman PR'ı `main`'e birleştirilecek. Handoff mesajında gerçek tam uygulama başlangıç SHA'sını verecektir. Ajan `git fetch origin main`, `git status --porcelain`, `git rev-parse origin/main`, `git rev-parse HEAD` ile SHA/temizliği doğrular. Handoff SHA'sı current origin/main ile aynı, tasarım SHA'sı onun ancestor'u ve bu promptun onaylı sürümü o commit'te bulunmalıdır. Fark varsa DUR; başka branch veya SHA seçme. Temiz main'den yalnız `git switch -c chore/flutter-foundation <handoff SHA>` ile ilerle; branch önceden varsa dur, silme. Handoff olmadan yalnız inceleme yapılır.

| Zorunlu kaynak | Sürüm / bölüm |
|---|---|
| [PDD-00](../../00-pdd-workflow.md) | v0.4, 2/4/5/6/7 |
| [PDD-01](../../01-project-overview.md), [PDD-02](../../02-functional-requirements.md) | v0.10 / v0.5, kapsam |
| [PDD-03](../../03-technical-architecture.md) | v0.11, 2–7, 10 |
| [PDD-04](../../04-database-design.md), [PDD-11](../../11-api-contracts.md) | v0.22 / v0.15; bu görevde veri/API implementasyonu yok |
| [PDD-05](../../05-ui-ux-guidelines.md) | v1.2, 2/3.1/9.2 |
| [PDD-06](../../06-authentication-authorization.md) | v0.12, 10 (ortam/güvenlik) |
| [PDD-07](../../07-non-functional-requirements.md) | v1.0, NFR-027–036 |
| [PDD-08](../../08-testing-strategy.md) | v1.0, 4–5 ve PR kanıtı |
| [PDD-09](../../09-requirements-traceability.md) | v0.8, izlenebilirlik |
| [PDD-10](../../10-coding-standards.md) | v1.0, 2–6 (kodlama/araç/DoD) |
| [Prompt şablonu](../00-prompt-template.md) | gereksinim, kapsam, test ve sonuç biçimi |

Çelişki, eksik açık karar, bağdaşmayan kaynak, sürüm farklılığı, izin ya da maliyet engeli → `BLOCKED` ve proje sahibine somut çözüm seçeneği. Onaysız sürüm değişikliği, force reset, dependency override, test atlama, kısmi implementasyonu başarı diye sunma yok. `AGENTS.md` ve `CLAUDE.md` genel çalışma protokolüdür; bu görevin yerine geçmez.

## 2. Tek hedef ve kapsam sınırı

Çalışabilen, bağımlılıkları sabitlenmiş **yerel Flutter temel projesi** oluştur; Android/iOS debug derlemesini, merkezi router/DI başlangıcını, kapalı teknik boot durumunu, statik kalite kontrolünü ve ilk PR CI kapısını doğrula. Sonraki görevler için güvenilir temel sağla.

- Android Kotlin / iOS Swift, Flutter root package `karine_app`, uygulama adı Karine, Android namespace/applicationId ve iOS Runner Bundle ID `tr.com.karineapp.mobile`.
- Android minSdk 29, compileSdk 36, targetSdk 36; iOS deployment target 15.0. Bunlar ilk doğrulama hedefleridir; gerçek mağaza politikası, platform plugin uyumu ve yayın ayrı görev.
- Flutter manual Riverpod `ProviderScope`, tek GoRouter, yalnız `/launch` rotası, fail-closed teknik başlangıç. Sadece bu görev için teknik, etkileşimsiz durumu göster; yeni ürün ekranı değil, UI-AUTH-001'in gerçek tasarımı veya auth akışı değil.
- Exact pubspec, lock, analyzer, native wrapper, toolchain kaydı, teknik test ve yerel/CI ortak kalite komutu. İlk CI yalnız docs/Flutter foundation'ı çalıştırır; kapsam dışı backend/E2E değişikliğini reddeder.
- **Yapılmayacak:** Firebase SDK/CLI ya da Node/JDK değiştirme/kurma; firebase.json, Functions, Rules, indeks, FlutterFire configure, Firebase projesi/planı, Auth, Firestore bağlantısı, gerçek giriş, kullanıcı/puan/soru, premium, Admin Web, tema/brand asset üretimi, uygulama ikonu değiştirme, splash UI-AUTH-001 implementasyonu, feature klasörleri, Result/AppFailure (tam enum/map ayrı core görevi), gerçek E2E, FCM/OpenAI, CI deploy/branch protection, release signing/mağaza.
- Gerçek uygulama ürün ekranı/servis sayılmaz; boş/dummy feature, sahte login, örnek soru, test hesabı, demo puan veya geçici auth bypass yok. Bu teknik boot bir ürün rotası eklemez, onaylı launch path'inde hiçbir veriye erişim vermeyen geçiş öncesi kabuktur. Ürün olarak dağıtılamaz.

## 3. Exact araçlar, paketler ve üretim

### 3.1. Doğrulama öncesi

Repo kökünde salt okunur inceleme: `command -v flutter dart java`, `flutter --version --machine`, `dart --version`, `flutter doctor -v`, `java -version`, `xcodebuild -version`, `flutter devices`. stdout'ta gereksiz kişisel path/ID veya secret PR'a aktarılmaz. Flutter 3.47.5 stable, framework revision `6a19cca56475dbfba1478ee68d7bd0c2ef891da1`, Dart 3.13.4 zorunlu. SDK binary'lerini değiştirme; `flutter upgrade`, genel `brew`, global npm/dart install veya Hatora SDK ayarı değişikliği yasak. SDK cache yazma, ağ veya Android/Xcode izin engeli varsa proje sahibinden gereken sınırlı izni iste; hata varsa gerçek cihaz/build sonucunu uydurma.

| Araç | Foundation referansı |
|---|---|
| Flutter / Dart | 3.47.5 / 3.13.4, yukarıdaki revision |
| Android SDK / Gradle | compile 36, target 36, min 29, NDK 28.2.13676358, Gradle 9.9.4, AGP 9.1.0, Kotlin 2.4.0 (pinli Flutter template değerleri; minSdk 29 ve Gradle 9.9.4 proje kararı) |
| Android JVM | Mevcut Temurin 17.0.20.1 arm64 yerel referans; JVM target 17. Gerçek `./gradlew --version` ve Flutter doctor ile doğrula. |
| iOS | Swift template, Xcode 27.3 (27C47) yerel referans, min 15.0, simulator debug no signing. |
| CI | GitHub-hosted ubuntu-24.04, checkout action tam SHA `08c6903cd8c0fde910a37f88322edcfb5dd907a8` (v5.0.0), pinli Flutter checkout. Runner imajı değişebilir; OS Python/Bash sürümü loglanır. Kullanılabilir ücretsiz/izinli Actions doğrulanmadan başlatma, ücretli veya özel runner yok. |

`toolchain.json` kök dosyası exact anahtar ve değerlerle oluşturulur, ekstra machine path/sır yok:

```json
{
  "flutter": {"version": "3.47.5", "revision": "6a19cca56475dbfba1478ee68d7bd0c2ef891da1", "dart": "3.13.4"},
  "android": {"applicationId": "tr.com.karineapp.mobile", "minSdk": 29, "compileSdk": 36, "targetSdk": 36, "ndk": "28.2.13676358", "gradle": "9.9.4", "agp": "9.1.0", "kotlin": "2.4.0", "jvmTarget": 17},
  "ios": {"bundleId": "tr.com.karineapp.mobile", "deploymentTarget": "15.0"}
}
```

Native template değerleri 27 Aralık'ta pinli Flutter checkout'taki `packages/flutter_tools/lib/src/android/gradle_utils.dart` ve iOS template'ten okundu; gerçek uyumluluk henüz doğrulanmadı. Xcode/JDK yerel çıktısı kanıta kaydedilir; cihaz ve CI ortamı bit-for-bit aynı varsayılmaz. Template'in Gradle 9.3.1 değeri güvenlik duyuruları nedeniyle 9.9.4 ile değiştirildi; [Gradle release notes](https://docs.gradle.org/9.9.4/release-notes.html) ve [security advisories](https://github.com/gradle/gradle/security/advisories) ile bu ortamın etkilenimini değerlendir. Riskli/savunmasız kullanım veya pin uyumsuzluğu varsa dur, ayrı güvenlik/sürüm kararı iste; prod derleme/yayın ve güvensiz repo build'i yasak.

### 3.2. Native scaffold sırası (var olan repo'yu koru)

3.1 geçtiyse, yalnız yeni geçici çalışma dizininde pinli CLI ile üret; `flutter create .` veya `--overwrite` kullanma:

```sh
scratch="$(mktemp -d)"
flutter create --template=app --empty --no-pub --platforms=android,ios --android-language=kotlin --org=tr.com.karineapp --project-name=mobile "$scratch/mobile"
```

Native template adı `mobile` sadece her iki platformun kimliğini doğru üretmek içindir. Scratch'tan yalnız `.metadata`, `android/`, `ios/` template kaynakları seçilerek repo köküne aktarılır; gerçek `pubspec.yaml` aşağıda elle tanımlanır; README/docs/test/lib template veya local/cache dosyası kopyalanmaz. Scratch sadece bu görev için üretilmiş dizindir; proje sahibinin mevcut dosyalarına dokunma. Platform dizinleri mevcutsa DUR, overwrite yok. `git status --short --ignored` ile machine-specific dosyaları ayır.

- Android: `android/app/build.gradle.kts` namespace/applicationId her ikisi de `tr.com.karineapp.mobile`; `minSdk = 29`, `compileSdk = 36`, `targetSdk = 36`, `ndkVersion = "28.2.13676358"`; JVM target 17. `android/settings.gradle.kts` AGP/Kotlin pinleri yukarıdaki değerler. `MainActivity.kt` yolu `android/app/src/main/kotlin/tr/com/karineapp/mobile/MainActivity.kt`, package aynı ve FlutterActivity empty subclass. Android manifest `android:label="Karine"`; mevcut debug/profile Flutter tooling INTERNET permission dışında yeni izin ekleme, main manifest'te INTERNET dahil yeni permission yok. Template release block'taki debug signing assignment'ı kaldır; release yapılandırması/anahtarı yok.
- iOS: `ios/Runner.xcodeproj/project.pbxproj` Runner'ın Debug/Profile/Release `PRODUCT_BUNDLE_IDENTIFIER = tr.com.karineapp.mobile;`; RunnerTests için `tr.com.karineapp.mobile.RunnerTests`. Runner ve proje deployment target ayarları `IPHONEOS_DEPLOYMENT_TARGET = 15.0;` (RunnerTests inherited target varsa koru); `Runner/Info.plist`: `CFBundleDisplayName` ve `CFBundleName` Karine, BundleIdentifier template değişkeni korunur. Mevcut Swift lifecycle ve template orientation korunur; entitlement, özel permission veya signing team yok.
- Gradle Wrapper: distribution URL `https\://services.gradle.org/distributions/gradle-9.9.4-all.zip`. `distributionSha256Sum=69da9326e9172e435e986b750a438985ebd0b5ba2b908150f4e04b3be18f15d1`. Resmî [checksum listesi](https://gradle.org/release-checksums/), [wrapper JAR kaynağı](https://raw.githubusercontent.com/gradle/gradle/v9.9.4/gradle/wrapper/gradle-wrapper.jar) ile `gradle-wrapper.jar` SHA-256 `621008afc4f5d59357fcf06ffa644dd5aade5e091bdc363742710445f73cdaf8` doğrulanır. Yerel Flutter cache'teki wrapper JAR farklı hash'e sahip (bu tek başına bozulma kanıtı değildir): **cache JAR'ı kullanma**. 9.9.4 etiketindeki resmî JAR'ı indir, hash eşleşmeden çalıştırma; wrapper scriptlerini aynı resmî tag'den al, POSIX `gradlew` executable. `gradlew`, `gradlew.bat`, JAR ve wrapper properties sürümlenir; android template .gitignore'dan bu üç wrapper ignore satırını kaldır. Uyuşmazlık veya download engelinde dur.
- Native icon/launch storyboard şimdilik SDK'nın teknik scaffold'ı; gerçek Karine logo/ikonları yalnız PDD-05 asset göreviyle entegre edilecek. Bu geçici SDK ikonu ve teknik boot store görseli/ürün sayılmaz; hiçbir release veya dağıtım yok. Orijinal tasarım dosyalarını değiştirme.

### 3.3. Root pubspec (tam içerik)

```yaml
name: karine_app
description: Karine Mobile HMGS hazırlık uygulaması.
publish_to: 'none'
version: 0.1.0+1
environment:
  sdk: '>=3.13.4 <3.13.5'
  flutter: '>=3.47.5 <3.47.6'
dependencies:
  flutter:
    sdk: flutter
  flutter_riverpod: 3.5.0
  go_router: 18.2.1
dev_dependencies:
  flutter_test:
    sdk: flutter
  flutter_lints: 6.0.0
flutter:
  uses-material-design: true
```

Yalnız bu üç dış paket ve SDK paketleri. İlk `flutter pub get` ile çöz, `pubspec.lock` sürüm kontrolünde; ardından `flutter pub get --enforce-lockfile` aynı çözümü korumalı. SDK constraint ek koruma; framework revision ayrıca doğrulanır. Pinler PDD-10 5.2 adaylarından alınmıştır. Çözülmezse bağımlılık değişikliği yapma (candidate compatibility engeli). `flutter_svg`, font/logo, Firebase, Drift, integration_test SDK, Riverpod codegen veya başka paket bu görevde yok. İki ajanın lock dosyası ilk çözüm zamanına göre transitive sürümleri farklılaşırsa başarı/eşdeğerlik iddia edilmez: ilk review'da çözülmüş lock kanonikleşir; ikinci ajan karşılaştırması aynı lock ile yapılır.

### 3.4. Ignore ve analiz standardı

Kök `.gitignore` mevcut kurallarını koru, gerekiyorsa şu girdileri ekle: `*.iml`, `.metadata`'yı **ignore etme**, `functions/lib/`, `**/google-services.json`, `**/GoogleService-Info.plist`, `lib/firebase_options.dart`, `**/local.properties`, `*.env.local`, `*.pem`, `*.key`, `*.xcuserstate`. `pubspec.lock` ve native wrapper ignore olmayacak. İzinli ileriki Firebase config/version control politikası ayrı görevde revize edilir. `analysis_options.yaml` PDD-10 bölüm 6.1'deki YAML **aynen**. Yeni analyzer exclusion/lint suppression yok. Template native generated kaynak ve Flutter tool output'ları karıştırılmaz. Geçici host dosyası veya makine secret'ı force-add yasak.

## 4. Kesin değiştirilebilir dosyalar ve mimari

| Yol | İşlev |
|---|---|
| `.metadata`, `pubspec.yaml`, `pubspec.lock`, `analysis_options.yaml`, `toolchain.json`, `.gitignore` | Flutter temel manifest, pin ve lint |
| `android/**`, `ios/**` | Yalnız 3.2 pinli Flutter native template ve belirtilen dönüşümler, lock/wrapper; generated caches/secret hariç |
| `lib/main.dart` | Tek entrypoint, ProviderScope; debug dışı çalışma fail-closed |
| `lib/app/app.dart` | KarineApp MaterialApp.router |
| `lib/app/routing/app_router.dart` | Tek manuel appRouterProvider, tek launch route |
| `lib/app/foundation/foundation_status_page.dart` | Etkileşimsiz teknik boot widget |
| `scripts/check_architecture.dart` | İlk kapsamın fail-closed import kontrolü |
| `scripts/check_toolchain.dart` | Exact SDK/manifest/native kimlik ve wrapper hash doğrulaması (bkz. 7.2) |
| `scripts/check_docs.py`, `scripts/test_check_docs.py` | Docs/PR scope kontrolü ve fixture'ları (stdlib) |
| `scripts/check_flutter.sh` | Aynı yerel ve CI Flutter kalite komutu |
| `test/app/foundation_status_test.dart`, `test/app/app_router_test.dart`, `test/architecture/check_architecture_test.dart` | Exact test senaryoları |
| `.github/workflows/ci.yml` | İlk PR-only kalite kapısı |
| `README.md`, `docs/09-requirements-traceability.md` | Gerçek setup komutları/kanıt ve görev → test eşlemi |

`android/**` ve `ios/**` yalnız onaylı pinned template seti ile 3.2'nin ek/düzenlemelerini kapsar, ajan native plugin veya yeni izin ekleyemez. Diğer path, backend, design-reference, PDD kaynak belgeler, bu prompt, AGENTS/CLAUDE, çalışma kuralları ve PR şablonu değişmez. `test/` dışında dummy feature klasörü, empty `core`, assets veya integration_test placeholder yok.

## 5. Dart sözleşmesi ve güvenlik

Aşağıdaki davranışlar ve public imzalar zorunlu. Kodu bitirmek için başka framework/route oluşturma.

1. `lib/main.dart`:
   - `void main()`; `WidgetsFlutterBinding.ensureInitialized()` öncesinde `if (!kDebugMode) { throw StateError('Foundation build is not distributable.'); }` (release/profile kullanımını fail-closed engelleyen **geçici** gate; ayrı ortam/auth görevinde onayla değiştirilebilir). `runApp(const ProviderScope(child: KarineApp()))`.
   - UTF-8, hiçbir SDK auth/network init, env config veya fake giriş yok. Dart package URI standardı.
2. `lib/app/app.dart`: `final class KarineApp extends ConsumerWidget`, `const KarineApp({super.key});`, `Widget build(BuildContext context, WidgetRef ref)`. `ref.watch(appRouterProvider)` ile `MaterialApp.router(title: 'Karine', routerConfig: router, debugShowCheckedModeBanner: false)`. Ürün tema/lokalizasyon mimarisi burada belirlenmez; teknik boot yalnız PDD-05'teki üç rengi kullanır. MaterialApp'in standart varsayılanı teknik scaffold içindir ve nihai UI kabulü değildir. `Navigator.push`, ikinci router, imperative redirect, global singleton yok.
3. `lib/app/routing/app_router.dart`: `final appRouterProvider = Provider<GoRouter>((ref) { ... });`. GoRouter tek route: `path: '/launch', name: 'ui-auth-001'`; builder `const FoundationStatusPage()`. `initialLocation: '/launch'`, `overridePlatformDefaultLocation: true`. Tek üst düzey redirect: `state.uri.toString() == '/launch' ? null : '/launch'`; bilinmeyen rota, /home, /profile veya query/fragment dahil launch dışı tüm URI'larda güvenli launch. `ref.onDispose(router.dispose)`. `UI-AUTH-001` path/name reuse ama gerçek Auth route, redirect state machine, açılış/oturum kontrolü henüz NOT RUN. Failure'da Home/Login/korumalı sayfa açılmaz, fake session veya test bypass yok.
4. `lib/app/foundation/foundation_status_page.dart`: `final class FoundationStatusPage extends StatelessWidget`, `const FoundationStatusPage({super.key});`. `Scaffold(backgroundColor: Color(0xFFFAF7EF))`, body `SafeArea` → `Center` → `Padding(EdgeInsets.all(18))` → `Column(mainAxisSize: MainAxisSize.min)`. İki `Text` (center): `Karine` (24 sp, w600, #1F3D2E), 8 dp boşluk, `Kurulum aşaması\nYerel geliştirme` (16 sp, #1C3429). Satır sonu tek newline, ekran 320 dp'de taşma olmamalı; scroll/erişim gerekirse en dış center içinde SingleChildScrollView ile aynı merkezleme. Button, text input, spinner/boş bekletme, login, içerik, tema seçimi, logo uydurma yok. Bu iki teknik metin final ürün kopyası değildir; gerçek launch/splash asset+auth promptunda değiştirilir. İlk açılış ekranı sayımına katılmaz.

Bağımlılık grafiği: main → app; app → app_router; app_router → foundation_status_page. `package:flutter`, Riverpod ve GoRouter sadece izinli app boundary'de. No feature/domain/data ve Firebase. İthalat listesi:
- main.dart: `package:flutter/foundation.dart`, `package:flutter/widgets.dart`, `package:flutter_riverpod/flutter_riverpod.dart`, `package:karine_app/app/app.dart`.
- app.dart: `package:flutter/material.dart`, `package:flutter_riverpod/flutter_riverpod.dart`, `package:karine_app/app/routing/app_router.dart`.
- app_router.dart: `package:flutter_riverpod/flutter_riverpod.dart`, `package:go_router/go_router.dart`, `package:karine_app/app/foundation/foundation_status_page.dart`.
- foundation_status_page.dart: `package:flutter/material.dart`.
Tam bu sıralar, third-party ve kendi package grubu arasına blank line. Dart format/analyzer kuralları üstün.

## 6. Veri/backend ve iş kuralları

N/A — Firestore, Storage, API, auth state, role ve payload yok. `app_router` hiçbir güvenlik yetkilendirmesi uyguladığı veya app session doğruladığı iddiasında değildir. Yalnız kapalı foundation; Firebase SDK bağımlılığı ve config dosyası dahi yok.

| Teknik kural ID | Önkoşul / tetik | Kesin beklenen |
|---|---|---|
| SETUP-001-R01 | Desteklenen SDK ile debug başlat | Tek scope/router, teknik durum; ağ çağrısı yok |
| SETUP-001-R02 | /launch dışı URI / query / deep link | Sadece /launch; korumalı işlev veya veri yok |
| SETUP-001-R03 | Debug dışı başlatma | StateError, uygulama içeriği render edilmez; yayın yok |
| SETUP-001-R04 | Farklı SDK/pin/native kimlik veya lock/diff/kalite hatası | Test/CI fail; sürüm veya kontrol değiştirme yok |
| SETUP-001-R05 | Backend/E2E veya kapsam dışı source path ilk CI'da | docs-check/pdd-gate FAIL; yalnız açık yeni görevde kapsam genişler |

Bu kimlikler teknik görev yerel kurallarıdır, ürün FR/BR sayısını değiştirmez.

## 7. Test edilebilir kalite scriptleri

### 7.1. Architecture checker

`dart run scripts/check_architecture.dart` repo root'ta, opsiyonel `--root <fixture-dir>` ile test fixture. `dart:io`/core dışında paket yok. Kapsam **yalnız Foundation lib/**; dört exact Dart path setini recursively karşılaştır, başka Dart kaynak veya symlink varsa fail. Dosya başında yukarıdaki exact import header'ı doğrula; tek tırnak, semicolon, alfabetik sıra, grup arası blank line. Header'dan sonraki kaynakta başka `import`, `export`, `part`, `library` directive; conditional/multiline, relative path, extra package import, Firebase SDK, barrel, cycle girişine izin verme. Açık sözleşme: bu dört küçük dosyada directive benzeri satır başı string/comment yazılmaz; checker geniş regex parsing ile genel Dart AST doğrulaması iddia etmez. Normal satır başı directive tespiti, full header eşleşmesi ve dört dosya kısıtı birlikte. Sabit acyclic dependency grafiği nedeniyle izinli graph'ta cycle yok; diğer tüm kenarlar reddedilir. Pass exit 0, `ARCHITECTURE OK`; hata exit 1, güvenli relative path ve ihlal adı; yanlış CLI exit 2. Gelecek feature/taskta PDD-10 6.3'ün tam katman kontrolünü genişleten testli ayrı script eklenecek; bu dar allowlist sessizce kaldırılmaz.

### 7.2. Toolchain checker

`dart run scripts/check_toolchain.dart`: root `toolchain.json` exact değerleri doğrula; `flutter --version --machine` JSON frameworkVersion, frameworkRevision ve dartSdkVersion ve stable; gerçekte çağrılan `dart --version` 3.13.4. `pubspec.yaml` exact izinli direct dependency ve sürüm/SDK constraint; `pubspec.lock` mevcut, app lock Git'e alınır. Native config'de namespace/applicationId, Kotlin package, Gradle wrapper URL+distributionSha256Sum, AGP/Kotlin/SDK/NDK, iOS üç Runner identifier ve target, display name. Wrapper JAR checksum için OS `shasum -a 256` (yoksa `sha256sum`); izinli host Mac/Linux; checksum uyuşmazsa fail, wrapper çalıştırma. Native platform kaynaklarının gerekliliği ve dev config/credential yokluğu. Yalnız izinli SDK+stdlib ve sistem komutları; JSON parse, exact string/value assertion; root tanımlı dosya yoksa fail. Başarı 0 `TOOLCHAIN OK`, hata 1 (beklenen/görülen güvenli versiyon/relative path, secret yazma). Flutter version çıktısında salt metadata değil gerçek subprocess başarılı olmalı. flutter doctor çıktısında hedef dışı platform uyarıları ilgili iki mobil build'i tek başına bloklamaz; Android ve iOS için gerçek engeller giderilmeden build PASS yok. `NFR-031` için yeniden lock çözüm geçmişi değil, lock aynı kaldı kanıtı gerekir.

### 7.3. Docs checker ve mevcut PR scope

`python3 scripts/check_docs.py --base <full SHA> --head <full SHA>`: Git subprocess'leri argument list, shell=False; stdlib only, Python 3.12+ (gerçek sürüm loglanır). Commit SHA doğrula, karşılaştırılan iki mevcut commit dışına gitme. `git diff --check BASE HEAD` başarısızsa fail. `git diff --name-only --no-renames -z BASE HEAD` ile changed paths; 0 dosya fail. Doküman scope: `docs/**` (design-reference arşivi dahil), kök `README.md`, `AGENTS.md`, `CLAUDE.md`, `.github/pull_request_template.md`. Flutter scope: bölüm 4 izinli platform/manifest/lib/test/scripts/ci yolları. Başka path (ör. functions, firebase.json, firestore.rules, storage.rules, integration_test, assets) FAIL — bu ilk CI'da kapsam genişlemesi onaylanmadı. Sonuç yalnız `scope=docs` veya `scope=flutter`. Değişen Markdown relatif dosya linkleri repo içinde mevcut; URL/fragment/code fence/literal örnekleri hariç, silinen/referansı olmayan yol fail. Değişen metin satırlarında bilinen credential pattern'leri (private key header, GitHub token, Google API key, OpenAI key, AWS access key örüntüsü) kontrolü; secret içeriğini yazmadan yalnız dosya/ihlal bildir, gerçek exhaustive secret taraması değildir. Bu prompt ve PDD kaynak referansları yerinde. Python test `scripts/test_check_docs.py`: unittest ile geçici fixture repo veya saf classification/link/pattern fonksiyonu, docs-only, Flutter, backend/unknown, kırık link, secret ve geçersiz SHA; gerçek secret yerine tamamen sentetik aynı form (değeri kaynakta tam bir credential benzeri literal olarak saklama; parçaları testte birleştir), hiçbir logda pattern değeri yok. Çalıştır `python3 -m unittest discover -s scripts -p test_check_docs.py`. Fail exit 1; invalid args exit 2. CI `GITHUB_OUTPUT` üzerinden yalnız script stdout'taki doğrulanmış `scope=...` satırını aktarır; diğer bildirimler stderr. `GITHUB_OUTPUT` yoksa sadece doğru scope stdout; başka sonuçla pdd-gate PASS olamaz. Gerçek değişiklikler PR review'da prompt/traceability/secret kontrolleriyle ayrıca incelenir.

### 7.4. İlk PR CI; sonraki servisler fail-closed

`.github/workflows/ci.yml` workflow `name: Karine PDD CI`; trigger `pull_request` base `main` tüm yollar (path filter yok). `permissions: contents: read`, no secrets, no deploy, no `pull_request_target`, no environment/cloud. checkout pinned §3.1, fetch-depth 0, persist-credentials false. Checkout GitHub PR merge ref; base SHA event PR base, head gerçek checked out SHA, evidence logla; PR branch değişirse güncel run zorunlu. Scope `docs-check` output. `ubuntu-24.04` kullan, repo Actions availability/planını doğrula; ek ücretli iş/runner yok.

| Job ID/name | Koşul / exact işlem |
|---|---|
| docs-check | Her zaman; checkout, Python unit fixture, `check_docs.py` merge diff ve output; docs-only de bunu geçer. |
| flutter-check | needs docs-check; scope=flutter ve docs-check success; checkout, runner-temp'e pinli Flutter revision fetch/checkout (resmî repo `https://github.com/flutter/flutter.git`), PATH yalnız bu job, `flutter --version --machine`, `./scripts/check_flutter.sh`. |
| backend-check | needs docs-check; bu foundation sürümünde koşul `if: ${{ false }}` (reason: no backend; scope script backend değişikliğini reddeder). Job gövdesi yanlışlıkla enable edilirse exit 1; gerçek test varmış gibi yeşil olmasın. |
| firebase-emulator-check | aynı explicit N/A; backend/rules yok. |
| android-e2e | aynı explicit N/A; gerçek E2E altyapısı yok, debug build yerelde zorunlu. |
| pdd-gate | needs yukarıdaki beş job; `if: always()`; docs-check success, scope=docs veya flutter. scope=flutter → flutter-check success; scope=docs → flutter-check skipped; diğer 3 job sadece skipped kabul edilir. Eksik/invalid scope, fail/cancel/uygunsuz skip veya unexpected success → exit 1. Tüm beklenenler karşılanırsa exit 0. |

Checkout action pin doğrulama kaynağı: [actions/checkout v5.0.0](https://github.com/actions/checkout/tree/08c6903cd8c0fde910a37f88322edcfb5dd907a8). Flutter SDK clone shallow fetch tam revision, `git rev-parse HEAD` eşleşmeden komut yok; dış installer latest yok. Shell script `set -eu` / Bash `set -euo pipefail`. Maksimum job timeout 15 dk docs/gate, 30 dk flutter. Runner'a bağlı SDK/network kesintisi FAIL/BLOCKED. CI'da native build ve E2E yok; yerel iki debug build kanıtı zorunlu. Gelecek backend/emulator/E2E görevi kapsam classifier ve job'ları birlikte genişletir; job adları korunur. Branch protection kurulduğu iddia edilmez, doğrudan main push/merge/deploy yok.

## 8. Yerel kalite, kurulum ve komut sırası

1. Handoff ve §3.1 preflight; tüm belgeleri oku, exact scope/planı raporla.
2. §3.2 native üretim, §3.3–3.4 ve §4–7; yalnız izinli dosyalar.
3. İlk lock: `flutter pub get` (izinli ilk çözüm); format `dart format lib test scripts/check_architecture.dart scripts/check_toolchain.dart`. Flutter/SDK cache kurulumu yalnız gerekli mevcut araç izni; sürüm değişikliği yok.
4. `scripts/check_flutter.sh` executable: repo köküne güvenli cd, `flutter --version --machine` ile exact SDK kontrolü, başlangıç lock SHA-256, `flutter pub get --enforce-lockfile`, `dart run scripts/check_toolchain.dart`, lock SHA-256 before/after aynı ve staged/committed lock diff yok; `dart format --output=none --set-exit-if-changed lib test scripts/check_architecture.dart scripts/check_toolchain.dart`; `flutter analyze --fatal-infos --fatal-warnings`; `dart run scripts/check_architecture.dart`; `flutter test --coverage`; lock tekrar aynı. Yeni/ilk lock untracked iken hash karşılaştırması yap ve stage'den sonra `git diff --exit-code -- pubspec.lock` + `git ls-files --error-unmatch pubspec.lock`; CI'da gerçek tracked commit. Komutlardan biri fail olursa script fail. `flutter analyze` warning/info dahil 0; kontrol suppression yok.
5. Local native: `flutter build apk --debug --no-pub`, `flutter build ios --simulator --debug --no-pub` (Mac/Xcode; simulator build signing gerektirmez). Build sonrası lock/manifest/config değişmedi doğrula; `flutter doctor -v`, Android Gradle `(cd android && ./gradlew --version)`, Xcode build sürümü ve APK/simulator app yolu + varlık kanıtı (private path redacted). Gerçek cihaz desteği olmadığı için APK/iOS build PASS cihaz launch, auth veya yayın PASS değildir.
6. `python3 -m unittest discover -s scripts -p test_check_docs.py`; `git diff --check`; önce named scope stage, `git diff --cached --check`, commit sonrası `python3 scripts/check_docs.py --base <handoff SHA> --head <commit SHA>` ve yeniden `./scripts/check_flutter.sh` gerçek test SHA'sında. `git status --short` temiz. Native build SHA commit ile aynı içerik olmalıdır; değişiklik olduysa yeniden native build zorunlu. `git ls-files` ile ignore/lock/native wrapper kontrol.
7. PR: scope-only commit `chore(setup): establish Flutter foundation`; `git push -u origin chore/flutter-foundation`; PR main'e, doküman referansı/test tablosu. Yalnız proje sahibi bu promptla kod PR'ı açılmasına izin vermişse push/PR yap. Yerel zorunlu test başarısız ise READY değil, blocker raporu;
   gerekiyorsa yalnız durumu açıklayan draft PR (onay verilmeden push yok). GitHub Actions run gerçekten PASS olunca review'a hazır, merge/branch protection/deploy proje sahibine ait.

## 9. Kabul testleri — isimler ve fixture'lar

Flutter testte production Firebase veya hesap yok; `ProviderScope`, fresh provider/router, `tester.pumpAndSettle()` bounded timeout; testler bağımsız, hiçbir fake auth/hardcoded başarı yok. Widget test fixture viewport normal 390×844 dp; dar 320×568 dp; DPR=1; test sonunda view reset. Exact test descriptions aşağıda; test name farkı veya eksik assertion varsa görev tamamlanmamış.

| TC ID | Kaynak / test dosyası / exact test adı | Tetik ve beklenen |
|---|---|---|
| TC-SETUP-001 | SETUP-001-R01, PDD-03 3–5; `test/app/foundation_status_test.dart`: `renders the closed local foundation` | Fresh ProviderScope + KarineApp, tester.pumpAndSettle; iki belirtilen metin exactly one, MaterialApp exactly one, FoundationStatusPage exactly one; TextField, ElevatedButton, CircularProgressIndicator bulunmaz; route launch. |
| TC-SETUP-002 | NFR-027, SETUP-001-R01; aynı dosya: `foundation fits a narrow viewport` | 320×568; her iki metin görünür, `tester.takeException()` null; text exact TR newline, reset size. |
| TC-SETUP-003 | SETUP-001-R02; `test/app/app_router_test.dart`: `starts at the launch route` | Fresh scope ve router; routeInformationProvider.value.uri.toString() /launch; route path/name /launch ve ui-auth-001, yalnız bir GoRoute. |
| TC-SETUP-004 | SETUP-001-R02; aynı dosya: `redirects every non-launch location to launch` | Fresh app/container ile router.go('/home'), '/profile', '/unknown', '/launch?next=/home', '/launch#x', '/' her biri ayrı tetik; pumpAndSettle, uri /launch, teknik widget exactly one, başka destination yok. |
| TC-SETUP-005 | NFR-030, SETUP-001-R04; `test/architecture/check_architecture_test.dart`: `accepts the four-file foundation graph` | Temp root, dört fixture Dart file exact allowed imports + minimal valid declarations; process `dart run scripts/check_architecture.dart --root <fixture>` exit 0. |
| TC-SETUP-006 | NFR-030; aynı dosya: `rejects extra or forbidden directives and files` | Ayrı temp fixture mutasyonları: relative import, added firebase import, extra export, part, import order değişimi, extra lib/features/evil.dart, extra cycle edge main'e; her biri exit 1. Fixture geçici temizlenir. |
| TC-SETUP-007 | NFR-031/032, SETUP-001-R04 | Pin checker, wrapper checksum, format, analyzer, lock enforce, architecture ve Flutter tests §8; tüm komut exit 0, lock hash değişmedi. Negatif: check_toolchain script test fixture/manuel geçici kopyada toolchain.version veya allowed native kimliği değişince exit 1; çalışma ağacını bozma, testten sonra orijinal hash aynı. |
| TC-SETUP-008 | NFR-028 | Android debug APK ve iOS simulator debug app build §8, ayrı exit 0 ve output path mevcut. İlk/güncel OS cihaz smoke (NFR-UX-TC-006 tamamı) daha sonra; build kısmını yalnız kısmi kanıt olarak kaydet. |
| TC-SETUP-009 | NFR-035/036, SETUP-001-R05; `scripts/test_check_docs.py` | `test_docs_scope`, `test_flutter_scope`, `test_unknown_path_fails`, `test_missing_link_fails`, `test_secret_pattern_fails`, `test_invalid_sha_fails` — §7.3 fixture, 6 unittest. |
| TC-SETUP-010 | NFR-032/035/036 | PR CI: docs-check success, flutter-check success, backend/emulator/android-e2e skipped ve pdd-gate success; gerçek run URL + SHA. Yerel scope fixture FAIL testleri, canlı yanlış deploy denemesi yapılmaz. |
| TC-SETUP-011 | SETUP-001-R03/NFR-036 | Statik review: main `if (!kDebugMode)` throw önce runApp, Android release debug signing/real signing yok; hiçbir release build/upload çağrısı, Firebase/cloud SDK/config veya deploy workflow yok. Bu production binary veya App Check testi değil. |

TC-SETUP-007/008/010/011 komut/manuel kontrol; Flutter test sayısına katılmaz. TC-SETUP-005/006 subprocess için PATH'teki doğrulanmış `dart` executable; Flutter tester executable veya hardcoded user path kullanılmaz. Temp test fixture'ları asıl repo dışında oluşturup cleanup et. Code coverage `coverage/lcov.info` raporla; domain/backend business code bu görevde olmadığı için PDD-08 ayrı %80 business domain/backend barajı gerekçeli N/A, total app coverage'u %80 iş kuralı garantisi sayma. NFR/UI/E2E envanterinin bütünü NOT RUN.

## 10. Çıktı ve DoD

- [ ] Handoff SHA ile actual start SHA eşleşti, prompt approved ve scope doğrulandı.
- [ ] Mobile project identity, package/manifest/lock/native template wrapper hash, minimum platform ve no secrets/no fake app doğrulandı.
- [ ] Tek ProviderScope/GoRouter, closed debug-only launch; yeni route, ürün ekranı veya auth bypass yok.
- [ ] PDD-10 analysis config, format, analyzer, mimari kontrol, unit/widget/coverage + test fixture gerçek PASS.
- [ ] Android/iOS debug build ve gerçek version kanıtı; eksik zorunlu build BLOCKED, yayın/gerçek cihaz smoke/E2E başka görev.
- [ ] Docs-only vs Flutter CI scope fixtures, pdd-gate gerçek PR run PASS veya PR NOT READY, repo setting değiştirilmedi.
- [ ] `README.md`'de doğru setup/run/test komutları ve teknik foundation durumu; PDD-09'da TC-SETUP-001–011, görev, kaynak, path, expected, actual sonuç / SHA / PR (PR açıldıktan sonra PR body'de link; kendine referanslı commit SHA için PR body yetkili kanıt). Mevcut FR/BR/NFR/SEC/UI test kimliği/durumunu yanlışlıkla PASS yapma; kısmi kanıtı belirt.
- [ ] PDD-08 5.3 ve PDD-10 6.5 DoD: toolchain, fixture, gerçek komutlar/exit code, test sayısı/coverage, local build çıktıları, CI run, diff scope ve açık riskler. Status READY FOR REVIEW ancak tüm bu görevde required kontroller geçtiyse.
- [ ] Kullanıcı merge etmeden main'e alma yok; hiçbir gerçek Firebase hesabı/planı/secret veya production deployment yok; sonraki görev için dur.

Sonraki ayrı görevler: Firebase **local emulator/backend foundation** (Node 22, JDK 25, CLI, rules, ortam guard, gerçek servis olmadan), ortak hata/tip ve tasarım sistemi/marka UI, ardından auth. Her biri yeni prompt/onay, test ve PR. Herhangi biri bu görevle birlikte başlatılmaz.
