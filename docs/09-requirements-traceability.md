# 09 — Gereksinim İzlenebilirliği (Başlangıç Kaydı)

| Alan | Değer |
|---|---|
| Doküman kimliği | PDD-09 |
| Sürüm | 0.10 |
| Durum | DRAFT — modül, API, UI, güvenlik, NFR ve E2E tasarım indeksi; uygulama kanıtları açık |
| Referans | PDD-00, PDD-02, PDD-08 v1.1, PDD-10 v1.0 ve modül kaynakları |

Her FR/BR, gelecekte PDD görev kimliği, kesin TC kimliği, test dosyası ve PR ile eşleştirilecektir. Aşağıdaki tablo yalnızca mevcut doküman envanteridir; FR ve TC aralıklarının aynı satırda bulunması aralıktaki her testin her gereksinimi doğruladığı anlamına gelmez.

| Modül | Fonksiyonel gereksinim aralığı | İş kuralı aralığı | Aday test aralığı | Görev ve test durumu |
|---|---|---|---|---|
| [Authentication](modules/authentication.md) | FR-AUTH-001–FR-AUTH-009 | BR-AUTH-001–BR-AUTH-009 | TC-AUTH-001–TC-AUTH-023 | Taslak; uygulama ve test çalıştırması yok |
| [Ana Sayfa](modules/home.md) | FR-HOME-001–FR-HOME-010 | BR-HOME-001–BR-HOME-016 | TC-HOME-001–TC-HOME-023 | Kısmi uygulama; kanıt ve açık kalanlar PDD-HOME-001 bölümünde |
| [Soru Çözümü](modules/practice.md) | FR-PRACTICE-001–FR-PRACTICE-009 | BR-PRACTICE-001–BR-PRACTICE-026 | TC-PRACTICE-001–TC-PRACTICE-034 | Kısmi uygulama (çevrimiçi); kanıt ve açık kalanlar PDD-PRACTICE-001 bölümünde |
| [Hukuk Düellosu](modules/duel.md) | FR-DUEL-001–FR-DUEL-012 | BR-DUEL-001–BR-DUEL-046 | TC-DUEL-001–TC-DUEL-046 | Kısmi uygulama (arkadaş ve lig düellosu); kanıt ve açık kalanlar PDD-DUEL-001 ve PDD-LEAGUE-001 bölümlerinde |
| [Lig Sistemi](modules/league.md) | FR-LEAGUE-001–FR-LEAGUE-004 | BR-LEAGUE-001–BR-LEAGUE-018 | TC-LEAGUE-001–TC-LEAGUE-021 | Yerel uygulama; kanıt ve açık kalanlar PDD-LEAGUE-001 bölümünde |
| [Profil ve İstatistikler](modules/profile.md) | FR-PROFILE-001–FR-PROFILE-010 | BR-PROFILE-001–BR-PROFILE-016 | TC-PROFILE-001–TC-PROFILE-016 | Kısmi uygulama (avatar ve hesap silme yok); kanıt ve açık kalanlar PDD-PROFILE-001 bölümünde |
| [Unvan ve Rozetler](modules/achievements.md) | FR-ACH-001–FR-ACH-003 | BR-ACH-001–BR-ACH-010 | TC-ACH-001–TC-ACH-017 | Yerel uygulama; kanıt ve açık kalanlar PDD-PROFILE-001 bölümünde |
| [AI Destekli Açıklama](modules/ai-explanation.md) | FR-AI-001–FR-AI-002 | BR-AI-001–BR-AI-019 | TC-AI-001–TC-AI-015 | Taslak; uygulama ve test çalıştırması yok |
| [Bildirimler](modules/notifications.md) | FR-NOTIF-001–FR-NOTIF-006 | BR-NOTIF-001–BR-NOTIF-009 | TC-NOTIF-001–TC-NOTIF-019 | Kısmi uygulama (yalnız uygulama içi; anlık bildirim yok); kanıt ve açık kalanlar PDD-NOTIF-001 bölümünde |
| [Sistem Durumları ve İçerik Bildirimi](modules/system-states.md) | FR-SYSTEM-001–FR-SYSTEM-010 | BR-SYSTEM-001–BR-SYSTEM-011 | TC-SYSTEM-001–TC-SYSTEM-014 | Taslak; uygulama ve test çalıştırması yok |

## API sözleşmesi aday test indeksi

[PDD-11](11-api-contracts.md) Bölüm 3–12 API senaryolarını ekler. Bunlar ayrı API-...-TC-NNN kimliğine sahiptir; modül TC kimlikleri ile eşit veya çalıştırılmış kabul edilmez. Uygulama promptları, ilgili FR/BR + modül TC + API TC eşlemesini belirler.

| API alanı | PDD-11 bölümü | Aday test kimlik öneki |
|---|---|---|
| Authentication | 3 | API-AUTH |
| Ana sayfa/profil | 4 | API-HOME, API-PROFILE |
| Tekilleştirme | 5 | PDD-11 Bölüm 5 aday senaryoları |
| Bireysel çalışma | 6 | API-PRACTICE |
| Düello/davet/eşleştirme | 7–8 | API-DUEL-INV, API-DUEL-MATCH, API-DUEL-PLAY |
| Lig/istatistik/başarı | 9 | API-LEAGUE, API-ACH |
| AI | 10 | API-AI |
| Bildirim/rapor/sistem | 11 | API-NOTIF, API-REPORT, API-SYSTEM |
| Admin ve İçerik Stüdyosu | 12 | API-ADMIN, API-STUDIO |

Her satırın doğrulama durumu DRAFT; test kodu, test sonucu ve uygulama PR bağlantısı henüz yoktur.

## Ayrıntılı eşleştirme şablonu

| Gereksinim ID (FR/BR/NFR/UI/API/SEC) | Kaynak/sürüm/bölüm | PDD görev ID / prompt sürümü | TC ID / seviye | Fixture / eylem / beklenen | Test dosyası / adı | Test edilen SHA / PR / koşum kanıtı | Tasarım durumu | Koşum sonucu |
|---|---|---|---|---|---|---|---|---|

Her gerçek geliştirme görevinde bu satırlar PDD-08 Bölüm 5'e göre doldurulur. DRAFT/READY test tasarım ve hazırlık durumu; PASS/FAIL/NOT RUN/BLOCKED/N/A ayrı koşum sonucu. PASS yalnız ilgili SHA üzerinde gerçek test komutu, çıktısı ve tüm zorunlu assertion'lar kanıtlandığında yazılır. Çalıştırılmayan test NOT RUN, ortam/izin nedeniyle ilerlemeyen test BLOCKED, yalnız gerekçeli kapsam dışı N/A. PDD-08 Bölüm 5.3 zorunlu PR raporu ve kanıt sözleşmesidir.

Mevcut durumda hiçbir uygulama kodu ve çalıştırılmış modül testi bulunmadığından, tüm test senaryoları DRAFT durumundadır.


## UI tasarım ve aday kabul testi indeksi

[PDD-05 v1.2](05-ui-ux-guidelines.md) 27 Aralık 2026 tarihli proje sahibi onayıyla onaylandı. Bu bölüm ekran ve UI aday test kapsamını modül düzeyinde eşleştirir; bir satırdaki her testin her FR'yi doğruladığı anlamına gelmez. Tek tek FR/BR → test fixture → test dosyası → PDD görev/PR eşleştirmesi ve gerçek test sonuçları uygulama aşamasında doldurulur.

| FR kapsamı | Ekran/durum kimliği | PDD-05 bölüm | UI aday test kimliği | Uygulama/doğrulama |
|---|---|---|---|---|
| FR-AUTH-001–009 | UI-AUTH-001–005 (001 açılış durumu); UI-PROFILE-005 | 9, 14.5 | UI-AUTH-TC-001–022; UI-PROFILE-TC-024–026 | DRAFT |
| FR-HOME-001–010 | UI-HOME-001 | 10 | UI-HOME-TC-001–015 | DRAFT |
| FR-PRACTICE-001–009 | UI-PRACTICE-001–004, UI-PROFILE-003 | 11, 14.3 | UI-PRACTICE-TC-001–025; UI-PROFILE-TC-013 | DRAFT |
| FR-DUEL-001–012 | UI-DUEL-001–007, UI-PROFILE-004, UI-NOTIF-001 | 12, 14.4, 15 | UI-DUEL-TC-001–028; UI-PROFILE-TC-014; UI-NOTIF-TC-006, 013 | DRAFT |
| FR-LEAGUE-001–004 | UI-LEAGUE-001–002, UI-HOME-001, UI-NOTIF-001 | 10.2, 13, 15 | UI-LEAGUE-TC-001–019; UI-HOME-TC-009–010; UI-NOTIF-TC-014 | DRAFT |
| FR-PROFILE-001–010 | UI-PROFILE-001–006 ve ilgili sonuç/inceleme rotaları | 14 | UI-PROFILE-TC-001–028 | DRAFT |
| FR-ACH-001–003 | UI-PROFILE-001, UI-NOTIF-001 | 14.1, 15 | UI-PROFILE-TC-008–012; UI-NOTIF-TC-014 | DRAFT |
| FR-AI-001–002 | UI-PRACTICE-002/004, UI-DUEL-007, ortak AI kartı | 11.4, 12.7 | UI-PRACTICE-TC-005, 008, 017, 019, 022–024; UI-DUEL-TC-016, 026–027 | DRAFT |
| FR-NOTIF-001–006 | UI-NOTIF-001–002, UI-HOME-001; cihaz bildirimi | 10, 15 | UI-NOTIF-TC-001–018; UI-HOME-TC-001–002 | DRAFT |
| FR-SYSTEM-001–010 | Ortak ekran durumları, rapor paneli (UI-PRACTICE-002/004, UI-DUEL-007) | 16 | UI-SYSTEM-TC-001–018; UI-BASE-TC-001–010 | DRAFT |

Ekran ve aday test sayısı: **26 bağımsız fonksiyonel ekran, 183 benzersiz UI aday test kimliği** (10 temel + 22 Auth + 15 Home + 25 Practice + 28 Duel + 19 League + 28 Profile + 18 Notification + 18 System). UI-AUTH-001 açılış, ortak hata/bakım/rapor/dialog, AI kartı, terfi ve sonuç varyantları ayrı ekran sayılmaz. Uygulama henüz yazılmamıştır; test case sayısı test çalıştırma sonucu değildir. Tüm aday testlerin doğrulama durumu DRAFT, uygulama görevleri/PR'ları TBD; UI sözleşmesinin APPROVED olması bunları PASS yapmaz.

## Güvenlik sözleşmesi aday test indeksi

[PDD-06 v0.12](06-authentication-authorization.md) Bölüm 2–10, 27 Aralık 2026 tarihli onaylı güvenlik kararları. Aşağıdaki indeks 125 benzersiz SEC aday test kimliğini kapsar; doğrudan FR→TC birebir eşleme değildir.

| Alan | SEC aday aralığı | Adet | Durum |
|---|---|---:|---|
| Rol/provisioning, FR-AUTH, FR-SYSTEM | SEC-ROLE-TC-001–010 | 10 | Yerel kapsam: [ADMIN-API-AUTH-001](#admin-api-auth-001--yönetici-yetkisi-ve-yerel-provisioning); TC-007 NOT RUN |
| Auth, FR-AUTH | SEC-AUTH-TC-001–015 | 15 | DRAFT / NOT RUN |
| Askı/restore, FR-SYSTEM, FR-PRACTICE, FR-DUEL | SEC-LIFE-TC-001–014 | 14 | Yerel kapsam: [ADMIN-API-001](#admin-api-001--yönetim-işlemleri); TC-011 NOT RUN |
| Hesap silme, FR-AUTH, FR-PROFILE, FR-DUEL | SEC-DELETE-TC-001–015 | 15 | DRAFT / NOT RUN |
| Rules; tüm korumalı modüller | SEC-RULES-TC-001–018 | 18 | DRAFT / NOT RUN |
| Avatar, FR-PROFILE-010 | SEC-STORAGE-TC-001–017 | 17 | DRAFT / NOT RUN |
| Offline ve session, FR-PRACTICE/FR-HOME/FR-AUTH | SEC-OFFLINE-TC-001–018 | 18 | DRAFT / NOT RUN |
| Admin Web ve API-ADMIN | SEC-ADMIN-TC-001–006 | 6 | DRAFT / NOT RUN |
| App Check, abuse, secret/IAM, FCM | SEC-OPS-TC-001–012 | 12 | DRAFT / NOT RUN |

Toplam **125** aday. PDD-06 11.2 SEC-GATE-01–04: tasarım incelemesi, uygulama PR otomatik testleri, ayrı dev/cihaz ve yayın öncesi güvenlik doğrulaması. Gerçek test komutu, fixture, dosya yolu, CI sonucu ve PR henüz yok; uygulama promptuna birebir eşleme zorunlu.

## Fonksiyonel olmayan gereksinimler ve aday test indeksi

[PDD-07 v1.0](07-non-functional-requirements.md) — 27 Aralık 2026 onayı; 36 ölçülebilir NFR ve 40 benzersiz aday test. Bu indeks gerçek test sonucu değildir; her uygulama promptunda birebir NFR/FR/BR ve TC eşlemesi, fixture, komut, dosya, PR ve sonuç tutulur.

| NFR alanı | Gereksinim aralığı | Aday test aralığı | Adet | Durum |
|---|---|---|---:|---|
| Performans | NFR-001–007 | NFR-PERF-TC-001–008 | 8 | DRAFT / NOT RUN |
| Kapasite, kaynak, maliyet | NFR-008–014 | NFR-CAP-TC-001–008 | 8 | DRAFT / NOT RUN |
| Güvenilirlik/recovery | NFR-015–022 | NFR-REL-TC-001–010 | 10 | DRAFT / NOT RUN |
| Erişilebilirlik/platform | NFR-023–029 | NFR-UX-TC-001–007 | 7 | DRAFT / NOT RUN |
| Bakım, güvenlik, kabul | NFR-030–036 | NFR-QUAL-TC-001–007 | 7 | DRAFT / NOT RUN |

Toplam 40 aday; PDD-08 v1.0 Bölüm 3–5 ortak fixture, doğrulama komutları, coverage ve CI sözleşmesini tanımlar; paket sürümleri, script implementasyonu ve kesin dosya yolları PDD-10/uygulama promptlarında sabitlenir. 50 eşzamanlı test kullanıcı/5.000 soru fixture hedefi, performans p95, RPO/RTO ve Android/iOS gerçek ölçümü henüz yoktur. NFR onaylı olması test PASS anlamına gelmez.

## Kritik uçtan uca kabul senaryoları

[PDD-08 v1.0](08-testing-strategy.md) Bölüm 3.3 — 12 benzersiz E2E aday senaryosu. Aşağıdaki ilişki modül düzeyi indeksidir, FR/BR/API/SEC ile tek tek assertion eşleştirmesi değildir. Her uygulama görevinde ilgili testin kesin fixture, dosya/komut ve PR kanıtı eklenir.

| E2E ID | Kapsam | Kaynak sözleşme | Tasarım / koşum |
|---|---|---|---|
| E2E-TC-001 | Kayıt, doğrulama, giriş | MOD-AUTH, PDD-06 2–3 | DRAFT / NOT RUN |
| E2E-TC-002 | Eksik soru havuzu, çözüm, sonuç | MOD-PRACTICE, PDD-11 6 | DRAFT / NOT RUN |
| E2E-TC-003 | Offline devam ve idempotent sync | MOD-PRACTICE, PDD-06 8 | DRAFT / NOT RUN |
| E2E-TC-004 | FRIENDLY davet, kabul, çözüm | MOD-DUEL, PDD-11 7–8 | DRAFT / NOT RUN |
| E2E-TC-005 | RANKED, puan ve tekil resolve | MOD-DUEL, MOD-LEAGUE, PDD-11 8–9 | Uygulandı; sonuç PDD-LEAGUE-001 PR'ında |
| E2E-TC-006 | AI erişimi, cache, kota | MOD-AI, PDD-11 10 | DRAFT / NOT RUN |
| E2E-TC-007 | Bildirim, okunma ve sahiplik | MOD-NOTIF, PDD-11 11, PDD-06 | DRAFT / NOT RUN |
| E2E-TC-008 | Avatar ve Storage erişimi | MOD-PROFILE, PDD-06 7 | DRAFT / NOT RUN |
| E2E-TC-009 | Admin rolü, askı/restore | PDD-06 4, 9; PDD-11 12 | DRAFT / NOT RUN |
| E2E-TC-010 | Hesap silme ve tekrar worker | MOD-PROFILE, PDD-06 5 | DRAFT / NOT RUN |
| E2E-TC-011 | İçerik Stüdyosu yayın/geri çekme | PDD-11 12.7 | DRAFT / NOT RUN |
| E2E-TC-012 | Bakım, güncelleme ve auth guard | MOD-SYSTEM, PDD-11 11.6 | DRAFT / NOT RUN |

Bu 12 senaryo 183 UI, 125 SEC ve 40 NFR aday testinin yerine geçmez; hiçbirinin yazıldığı/çalıştırıldığı ileri sürülmez. Doküman-only PR'da kod testi ve coverage ölçülmez.

## Ortak kodlama ve kalite kontrolleri

[PDD-10 v1.0](10-coding-standards.md) Bölüm 3.5 ve 4.6 ortak teknik test adayları; Bölüm 5–6 sürüm, format, mimari, güvenlik ve DoD kapılarına kaynak oluşturur. Bu kontroller mevcut FR/BR/UI/API/SEC/NFR/TC kimliklerini değiştirmez.

| Kontrol grubu | Kaynak | Durum / kanıt |
|---|---|---|
| Immutable model, Result/hata eşlemi, controller ve guard | PDD-10 3.5 | Aday; NOT RUN |
| Callable parser/yetki, transaction, key/payload hash ve güvenli log | PDD-10 4.4–4.6 | Aday; 4 hash değeri doküman hesabı, gerçek helper testi NOT RUN |
| Pin/lock, format/lint/typecheck, mimari sınırları ve DoD | PDD-10 5–6, PDD-08 4–5 | Aday; kurulum/CI NOT RUN |

Kesin yeni teknik test ID, fixture, kaynak/test yolu, komut ve SHA/PR kanıtı ilgili uygulama promptunda eklenir. Bu indeks yeni başarılı koşum veya yeni iş kuralı değildir.

## PDD-SETUP-001 — Flutter foundation (onaylı görev tasarımı)

[İlk kurulum promptu](prompts/setup/01-flutter-project-foundation.md) v1.1 (v1.0 üzerine yalnız Gradle 9.9.4 güvenlik güncellemesi), TC-SETUP-001–011 teknik kontrollerini tanımlar. Android/iOS kimliği tr.com.karineapp.mobile proje sahibi tarafından 27 Aralık 2026'da onaylandı. Proje sahibi kapsamı da onayladı; uygulama, b270908dacdfa819423fc504bc62ce41264568b9 başlangıç SHA'lı handoff ile `chore/flutter-foundation` branch'inde yapıldı.

| Test ID | Kaynak ve kapsam | Test dosyası veya komut | Beklenen | Tasarım / koşum |
|---|---|---|---|---|
| TC-SETUP-001 | SETUP-001-R01, PDD-03 3–5 | `test/app/foundation_status_test.dart`: `renders the closed local foundation` | Tek teknik ekran, iki metin, etkileşim yok | APPROVED / PASS |
| TC-SETUP-002 | NFR-027, SETUP-001-R01 | aynı dosya: `foundation fits a narrow viewport` | 320×568 dp'de taşma yok, Türkçe metin tam | APPROVED / PASS |
| TC-SETUP-003 | SETUP-001-R02 | `test/app/app_router_test.dart`: `starts at the launch route` | Tek rota `/launch`, `ui-auth-001` | APPROVED / PASS |
| TC-SETUP-004 | SETUP-001-R02 | aynı dosya: `redirects every non-launch location to launch` | Altı farklı URI `/launch` rotasına döner | APPROVED / PASS |
| TC-SETUP-005 | NFR-030, SETUP-001-R04 | `test/architecture/check_architecture_test.dart`: `accepts the four-file foundation graph` | exit 0 | APPROVED / PASS |
| TC-SETUP-006 | NFR-030 | aynı dosya: `rejects extra or forbidden directives and files` | Yedi ihlalin her biri exit 1 | APPROVED / PASS |
| TC-SETUP-007 | NFR-031/032, SETUP-001-R04 | `scripts/check_flutter.sh`, `scripts/check_toolchain.dart` | Tüm komutlar exit 0, lock aynı; bozulmuş pin veya kimlik exit 1 | APPROVED / PASS |
| TC-SETUP-008 | NFR-028 (kısmi) | `flutter build apk --debug --no-pub`, `flutter build ios --simulator --debug --no-pub` | İki ayrı debug build, exit 0 | APPROVED / PASS |
| TC-SETUP-009 | NFR-035/036, SETUP-001-R05 | `scripts/test_check_docs.py`, altı unittest | Kapsam, link, secret ve SHA fixture'ları | APPROVED / PASS |
| TC-SETUP-010 | NFR-032/035/036 | `.github/workflows/ci.yml` PR koşumu | docs-check, flutter-check ve pdd-gate success; diğer üç iş skipped | APPROVED / PASS |
| TC-SETUP-011 | SETUP-001-R03, NFR-036 | `lib/main.dart`, `android/app/build.gradle.kts`, `ci.yml` statik inceleme | Debug dışı başlatma engelli; imzalama, servis veya deploy yok | APPROVED / PASS |

Test edilen SHA, komut çıktıları, exit code ve CI koşum bağlantısı görev PR'ının açıklamasındadır. TC-SETUP-008 build kanıtı cihaz smoke testi değildir; NFR-UX-TC-006 bütünüyle NOT RUN kalır.

Kesin dosyalar, test adları ve fixture'lar görev promptu Bölüm 9'dadır. Mevcut FR/BR/UI/API/SEC/NFR/E2E adaylarının durumları değişmemiştir.

## PDD-UI-001 — Karine marka ve auth arayüzü (yerel önizleme)

[Görev promptu](prompts/ui/01-brand-auth-preview.md) v1.0, proje sahibinin 27 Aralık 2026 tarihli yürütme talimatıyla `feature/auth-ui-foundation` branch'inde uygulandı. Kanıt yalnız arayüz önizlemesini kapsar: UI-AUTH-001 statik görünüm, UI-AUTH-002, 003 ve 005 form düzeyinde kısmidir. Gerçek Auth, form doğrulaması, UI-AUTH-004 ve bütün TC-AUTH/UI-AUTH-TC adayları NOT RUN kalır.

| Test ID | Kaynak ve kapsam | Test dosyası veya komut | Beklenen | Tasarım / koşum |
|---|---|---|---|---|
| TC-UI-FOUNDATION-001 | UI-AUTH-002 (kısmi), PDD-05 9.1/9.3 | `test/features/auth/auth_preview_test.dart`: `shows original Karine brand and login form` | Varsayılan ekran giriş; özgün SVG, iki alan, iki link, kapalı gönderme butonu | APPROVED / PASS |
| TC-UI-FOUNDATION-002 | UI-AUTH-003 (kısmi), PDD-05 9.4 | aynı dosya: `opens registration and returns to login` | Altı alan sabit sırada, yardımcı metinler, girişe dönüş | APPROVED / PASS |
| TC-UI-FOUNDATION-003 | UI-AUTH-005 (kısmi), PDD-05 9.6 | aynı dosya: `opens reset form without sending email` | Tek e-posta alanı, kapalı gönderme, geri ve giriş linki | APPROVED / PASS |
| TC-UI-FOUNDATION-004 | PDD-05 9.1 | aynı dosya: `password visibility is independent` | İki şifre alanı birbirinden bağımsız gösterilir ve gizlenir | APPROVED / PASS |
| TC-UI-FOUNDATION-005 | NFR-027, PDD-05 3.3 | aynı dosya: `auth pages fit narrow large-text viewport` | 320×568 dp ve 1.3 yazı ölçeğinde taşma yok, son aksiyon erişilebilir | APPROVED / PASS |
| TC-UI-FOUNDATION-006 | UI-AUTH-001 (statik, kısmi), PDD-05 9.2 | aynı dosya: `renders dark launch brand from local assets` | Koyu gradient, 185 dp işaret, KARINE; spinner ve zamanlayıcı yok | APPROVED / PASS |
| TC-UI-FOUNDATION-007 | PDD-10 3.4 | `test/app/app_router_test.dart`: `only guest preview routes are available` | Dört rota; diğer, sorgulu ve fragmanlı adresler `/login` rotasına döner | APPROVED / PASS |
| TC-UI-FOUNDATION-008 | NFR-030 | `test/architecture/check_architecture_test.dart`: üç test | Yeni graph kabul; yasak import, cycle, fazla/eksik dosya ve symlink ret | APPROVED / PASS |
| TC-UI-FOUNDATION-009 | NFR-028 (kısmi), NFR-031/032/035/036 | `scripts/check_flutter.sh`, `scripts/test_check_docs.py`, `scripts/check_docs.py`, iki debug build, simülatör, CI | Tüm komutlar exit 0; giriş, kayıt ve açılış görüntüleri | APPROVED / sonuç görev PR'ında |

Test edilen SHA, komut çıktıları, exit code, CI koşumu ve simülatör görüntüleri görev PR'ının açıklamasındadır. Kurulum ekranı kaldırıldığı için TC-SETUP-001–006 satırları yalnız PDD-SETUP-001 sürümünün tarihsel kaydıdır; yukarıdaki testler onların yeniden koşumu sayılmaz.

## PDD-AUTH-001 — Firebase e-posta kimlik doğrulama ve kayıt

[Görev promptu](prompts/auth/01-firebase-email-auth.md) v1.1 (v1.0 üzerine yalnız Node 22 uyumlu iki test paketi), proje sahibinin 27 Aralık 2026 tarihli yürütme talimatıyla `feature/firebase-auth` branch'inde uygulandı. Bütün kanıt yerel `demo-karine-test` emülatörlerine aittir; fixture PDD-08 3.1 ve prompt Bölüm 8'dir.

| İlgili test ID | Test dosyası | Kapsam | Koşum |
|---|---|---|---|
| TC-AUTH-007–015; SEC-AUTH-TC-001–005; UI-AUTH-TC-006–007 | `test/features/auth/domain/auth_validation_test.dart` (6 test) | Kod noktası sınırları, Unicode boşluk, kontrol karakteri, kullanıcı adı, e-posta ve parola bileşimi | PASS; SEC-AUTH-TC-001 sağlayıcı politikası NOT RUN |
| SEC-AUTH-TC-009/015; API-AUTH-TC-014–015; UI-AUTH-TC-010–011 | `test/features/auth/domain/verification_cooldown_test.dart` (6 test) | 59/60 sn, yeniden açılış, ayrı UID, başarısız ve paralel gönderim, geri alınan saat, depolama hatası | PASS |
| TC-AUTH-001/003/016–017; SEC-AUTH-TC-007/008/012/014 | `test/features/auth/domain/resolve_access_test.dart` (10 test) | Bütün erişim kararları, güncelleme/bakım önceliği, eksik yanıtta Home kapalı, eski UID reddi | PASS |
| API-AUTH-TC-006/007/009; SEC-AUTH-TC-010 | `test/features/auth/data/auth_data_test.dart` (8 test) | İstek ve yanıt zarfı, DTO reddi, güvenli hata eşlemesi, hesap varlığı ayrımı yok | PASS |
| UI-AUTH-TC-002–020; SEC-AUTH-TC-006/008/010/015; TC-UI-FOUNDATION-001–006 regresyonu | `test/features/auth/auth_flow_test.dart` | Sahte repository ile bütün ekran akışları, tek istek, aynı UUID ile tekrar, 320 dp ve 1.3 yazı | PASS |
| UI-AUTH-TC-001–002/014; TC-AUTH-001/003 | `test/app/app_router_test.dart`, `test/app/firebase_bootstrap_test.dart` | Her karar için izinli rota, sorgu/fragment/derin link, öne gelince yeniden kontrol, ortam guard'ı | PASS |
| SEC-AUTH-TC-003–005/007–008/011/014; API-AUTH-TC-001–004/006/007/009 | `functions/test/unit/{auth_validation,auth_state,contract_keys}.test.ts` (74 test) | Sunucu doğrulaması, katı zarf, PDD-10 hash vektörleri, oturum önceliği, güvenli hata ve log | PASS |
| API-AUTH-TC-001–004/006–009; SEC-AUTH-TC-006–008/011; TC-AUTH-004–005 | `functions/test/integration/auth.test.ts` (10 test) | Gerçek Auth, Functions ve Firestore emülatörü: atomik kayıt, yarış, tekrar, enjeksiyon, tutarsızlık, iptal | PASS (emülatör) |
| TC-AUTH-002; SEC-RULES ilgili satırlar | `functions/test/rules/auth.rules.test.ts` (27 test) | Dokuz FX-AUTH fixture'ı yalnız `app_config/mobile` okur; diğer Firestore ve Storage erişimi kapalı | PASS (emülatör) |
| E2E-TC-001; FR-AUTH-001–007/009 | `integration_test/auth_flow_test.dart`: `account lifecycle on the local emulators` | Kayıt, doğrulama, Home, çıkış, giriş, sıfırlama ve ad çakışması gerçek uygulamada | sonuç görev PR'ında (iOS simülatörü ve CI Android emülatörü) |
| NFR-028 (kısmi)/030–032/035/036 | `scripts/check_*.sh`, `scripts/check_*.dart`, `scripts/check_docs.py`, CI | Yeni mimari graph, pinler, dört kapsam ve altı CI işi | sonuç görev PR'ında |

Aşağıdakiler bu görevle kapanmaz ve NOT RUN / açık kalır:

- API-AUTH-TC-005 (`startPracticeSession` henüz yok), API-AUTH-TC-010/011 ve SEC-AUTH-TC-013 (hesap silme), UI-AUTH-TC-021–023 (açılış animasyonu).
- API-AUTH-TC-013 ve SEC-AUTH-TC-001'in sağlayıcı kısmı: gerçek Firebase parola politikası, e-posta teslimi, enumeration koruması ve platform düzeyinde token iptali.
- App Check zorunluluğu, admin provisioning, gerçek dev/prod projesi ve cloud region seçimi.

Test edilen SHA, komutlar, exit code, sayılar, coverage, CI bağlantısı ve simülatör görüntüleri görev PR'ının açıklamasındadır. `auth_preview_test.dart` kaldırıldı; TC-UI-FOUNDATION-001–006 denetimleri `auth_flow_test.dart` içinde sürer, 007 ve 008 güncel dosyalarındadır.

## PDD-HOME-001 — Gerçek ana sayfa ve alt navigasyon

[Görev promptu](prompts/home/01-home-overview.md) v1.0, proje sahibinin 28 Aralık 2026 tarihli yürütme talimatıyla `feature/home-overview` branch'inde uygulandı. Bütün kanıt yerel `demo-karine-test` emülatörlerine ve sentetik veriye aittir. Prompt tablosunda olmayan `scripts/check_toolchain.dart` (yeni görsellerin hash kontrolü) ve `functions/src/core/errors/app-error.ts` (Home ret kodları) proje sahibinin aynı günkü ek onayıyla değişti.

| İlgili test ID | Test dosyası | Kapsam | Koşum |
|---|---|---|---|
| API-HOME-TC-001–006; TC-HOME-001–005/011–012/014 | `functions/test/unit/home_overview.test.ts` (23 test) | 50/200, geri çekilen soru, %100 ve boş havuz, ders sırası, bozuk kayıt, davet ve bildirim süresi, sıralama eşitliği, 5/6 kişilik grup, İstanbul haftası | PASS |
| API-HOME-TC-001–006; TC-HOME-014 | `functions/test/integration/home.test.ts` (7 test) | Gerçek SDK ve callable: iki hesap yalnız kendi verisini alır, hiçbir belge değişmez; hazır olmayan hesap, sahte alan ve config önceliği | PASS (emülatör) |
| TC-HOME-015; SEC-RULES ilgili satırlar | `functions/test/rules/home.rules.test.ts` (12 test) | Hiçbir kullanıcı Home verisini doğrudan okuyamaz, listeleyemez veya yazamaz | PASS (emülatör) |
| API-HOME-TC-003/006 (istemci) | `test/features/home/data/home_dto_test.dart` (5 test) | Katı DTO, eksik/fazla/yanlış tipte alan reddi, güvenli hata eşlemesi | PASS |
| UI-HOME-TC-001–006/008–011/014; TC-HOME-006/016–019/021 | `test/features/home/home_page_test.dart` (12 test) | Selamlama, badge, ilerleme, boş durum, devam kartı, lig metinleri, skeleton, hata, yenileme, 320 dp ve 2.0 yazı, beş sekme | PASS |
| UI-HOME-TC-011/015 (kısmi); TC-HOME-017–018/021/023 (kısmi) | `test/features/home/home_controller_test.dart` (8 test) | Tek istek, geç gelen yanıtın atılması, hesap değişimi, bağlantısız durumda uydurma veri yok | PASS |
| UI-HOME-TC-001/006–008 (yalnız rota) | `test/app/app_router_test.dart` (18 test) | Erişim olmadan sayfa ve veri yok, sekmeler, bilinmeyen ders/oturum reddi, Profil'den çıkış, Home reddinde yeniden kontrol | PASS |
| UI-HOME-TC-001/003–008/010; TC-HOME-006/011/015 (kısmi) | `integration_test/home_overview_test.dart`: `home overview on the local emulators` | Yeni hesapta gerçek ad ve 0/5, 0/3, 0/0; veri yazılınca yenileme; bütün hedefler; ikinci hesaba sızıntı yok | sonuç görev PR'ında (iOS simülatörü ve CI Android emülatörü) |
| E2E-TC-001 regresyonu | `integration_test/auth_flow_test.dart`: `account lifecycle on the local emulators` | Önceki hesap akışı; çıkış artık Profil sekmesinde | sonuç görev PR'ında |
| NFR-028 (kısmi)/030–032/035/036 | `scripts/check_*.sh`, `scripts/check_*.dart`, `scripts/check_docs.py`, CI | Home katman kuralları, görsel hash'leri, yeni yollar, iki ayrı uçtan uca test | sonuç görev PR'ında |

Aşağıdakiler bu görevle kapanmaz:

- UI-HOME-TC-006/007/008/015 ve TC-HOME-007/008/009/010/013: yalnız kart, rota ve yeniden yükleme denendi. Çalışma başlatma, sürdürme ve düello lobisi henüz yok; hedef sayfalar geçicidir.
- TC-HOME-020/022 ve UI-HOME-TC-012/013: şifreli çevrimdışı kayıt ve devam izni NOT RUN.
- Lig kartı uçtan uca testte yalnız üyelik beklerken görülür; hazır lig birim, entegrasyon ve widget testlerindedir. Gerçek lig yaşam döngüsü NOT RUN.
- Üretim p95 süresi, gerçek dev Firebase projesi, Firestore indekslerinin buluta kurulumu ve App Check NOT RUN.

Test edilen SHA, komutlar, exit code, sayılar, coverage, CI bağlantısı ve simülatör görüntüleri görev PR'ının açıklamasındadır.

## PDD-PRACTICE-001 — Çevrimiçi bireysel soru çözme

[Görev promptu](prompts/practice/01-online-practice.md) v1.0, proje sahibinin 28 Aralık 2026 tarihli yürütme talimatıyla `feature/practice-online` branch'inde uygulandı. Bütün kanıt yerel `demo-karine-test` emülatörlerine ve sentetik veriye aittir.

| İlgili test ID | Test dosyası | Kapsam | Koşum |
|---|---|---|---|
| TC-PRACTICE-001–013/028 | `functions/test/unit/practice.test.ts` | Az ve boş havuz, 5/10 hedef, dört öncelik grubu, eşitlik ve karıştırma, bozuk aday, durum, sayaç, başarı yüzdesi ve seri sınırları | PASS |
| API-PRACTICE-TC-001–016/019–022 (çevrimiçi) | `functions/test/integration/practice.test.ts` | Gerçek SDK ve callable: tek aktif oturum, aynı işlem kimliğiyle tekrar, açık soruda cevap sızıntısı yok, yarışan kilitler, ilerleme, sonlandırma, geçmiş, inceleme, geri çekilen içerik, sayaçlar | PASS (emülatör) |
| SEC-RULES ilgili satırlar | `functions/test/rules/practice.rules.test.ts` | Hiçbir kullanıcı oturum, cevap, soru, çözüm ve sayaçlara doğrudan erişemez | PASS (emülatör) |
| API-PRACTICE sözleşmesi (istemci) | `test/features/practice/data/practice_dto_test.dart` | Katı DTO, çelişkili alan reddi, yalnız kendi isteğinin yanıtı, güvenli hata eşlemesi | PASS |
| UI-PRACTICE-TC-001/004/006/007/011/020/025; TC-PRACTICE-033 (çevrimiçi) | `test/features/practice/practice_controllers_test.dart` | Geç gelen yanıt, tek istek, belirsiz sonuçta aynı işlem kimliği, başka cihazda kilit, erişim kaybında silme | PASS |
| UI-PRACTICE-TC-001–010/012–018/021/025 (çevrimiçi) | `test/features/practice/practice_pages_test.dart` | Dört ekran, seçili/doğru/yanlış/boş, iptal ve değerlendirme dışı görünüm, güvenli hata, 320 dp ve 2.0 yazı | PASS |
| UI-PRACTICE rotaları; UI-HOME-TC-006/007 | `test/app/app_router_test.dart` | Erişim olmadan sayfa ve istek yok, bozuk bağlantı reddi, hesap değişiminde içerik kapanır | PASS |
| E2E-TC-002; UI-PRACTICE-TC-001/002/004–011/015/016/025 | `integration_test/practice_flow_test.dart`: `individual practice on the local emulators` | Medeni Hukuk hedef 10, gerçek 3; doğru, yanlış, boş; Home'dan sürdürme; %33 sonuç, 3 inceleme, Home 2/3; sonlandırma; ikinci hesaba sızıntı yok | sonuç görev PR'ında (iOS simülatörü ve CI Android emülatörü) |
| Home ve hesap regresyonu | `integration_test/home_overview_test.dart`, `integration_test/auth_flow_test.dart` | Önceki akışlar; Home artık gerçek soru ekranlarını açar | sonuç görev PR'ında |
| NFR-028 (kısmi)/030–032/035/036 | `scripts/check_*.sh`, `scripts/check_*.dart`, `scripts/check_docs.py`, CI | Practice katman kuralları, yeni yollar, üç ayrı uçtan uca test | sonuç görev PR'ında |

Aşağıdakiler bu görevle kapanmaz:

- API-PRACTICE-TC-017/018, TC-PRACTICE-031/032 ve E2E-TC-003: çevrimdışı çözme ve eşitleme NOT RUN. API-PRACTICE-TC-019 ve TC-PRACTICE-033 yalnız çevrimiçi tekrar ve yarış için geçti.
- UI-PRACTICE-TC-019 (çevrimdışı) ve 022–024 (yapay zekâ), ayrıca TC-008'in yetkili yapay zekâ kısmı ve soru bildirme NOT RUN; yapay zekâ kartı yalnız kapalı durumunu gösterir.
- UI-PRACTICE-TC-013/014: geri çekilen ve iptal edilen oturum hazır veriyle gösterildi. Gerçek geri çekme işlemi ve onun sonuçları yeniden hesaplaması NOT RUN.
- TC-PRACTICE-026: geçmiş listesi sunucuda ve istemci sözleşmesinde test edildi; profil geçmişi ekranı yoktur.
- Rozet ve unvan üretimi, gerçek içerik stüdyosu, gerçek dev Firebase projesi, Firestore indekslerinin buluta kurulumu, üretim p95 süresi ve App Check NOT RUN.
- Her cevap kilidinde dersin güncel soru havuzu sunucuda yeniden okunur. Bunun büyük havuzdaki maliyeti ve süresi ölçülmedi.

Test edilen SHA, komutlar, exit code, sayılar, coverage, CI bağlantısı ve simülatör görüntüleri görev PR'ının açıklamasındadır.

## PDD-DUEL-001 — Arkadaş düellosu

[Görev promptu](prompts/duel/01-friendly-duel.md) v1.0, proje sahibinin 28 Aralık 2026 tarihli yürütme talimatıyla `feature/duel-friendly` branch'inde uygulandı. Bütün kanıt yerel `demo-karine-test` emülatörlerine ve sentetik veriye aittir.

| İlgili test ID | Test dosyası | Kapsam | Koşum |
|---|---|---|---|
| TC-DUEL-001–008/009–014/019/021–023/025–027/035–042/045/046 (FRIENDLY) | `functions/test/unit/duel.test.ts` | Tam kullanıcı adı, davet, 3 düello sınırı, soru öncelik grupları, kabulden önce oynama, süre eşitliği, karar, hükmen sonuç, iki tarafın da tamamlamaması, tek sefer sonuçlandırma, istek sınırları | PASS |
| Hesap uygunluğu | `functions/test/unit/account_health.test.ts` | Doğrulanmış ve eksiksiz hesap; silinen, askıdaki ve yalnız uygun olmayan hesap ayrımı | PASS |
| API-DUEL-INV-TC-001–012; API-DUEL-PLAY-TC-001–011/014–021 (FRIENDLY) | `functions/test/integration/duel.test.ts` | Gerçek SDK ve callable: arama sınırı, karşılıklı davet yarışı, kabul/ret/geri çekme yarışı, aynı 5 soru, puan ve cevap sızıntısı yok, eşzamanlı son kilitler, çalışanın iki kez koşması, içerik ve hesap iptali, sayfalama | PASS (emülatör) |
| SEC-RULES ilgili satırlar | `functions/test/rules/duel.rules.test.ts` | Hiçbir kullanıcı düello, katılımcı, cevap ve ilgili kayıtlara doğrudan erişemez | PASS (emülatör) |
| Bakımda süren çalışma (PDD-11 11.6) | `functions/test/unit/practice.test.ts`, `functions/test/integration/practice.test.ts`, `functions/test/integration/duel.test.ts` | Yeni oturum, davet ve kabul reddedilir; süren oturum ve kabul edilmiş düello bitirilir; ret ve geri çekme açık; eski sürüm ve bozuk ayar reddi önceliklidir | PASS (emülatör) |
| API-DUEL sözleşmesi (istemci) | `test/features/duel/data/duel_dto_test.dart` | Katı DTO, çelişkili alan reddi, yalnız kendi isteğinin yanıtı, güvenli hata eşlemesi | PASS |
| UI-DUEL-TC-003/004/006–008/013–021 (FRIENDLY) | `test/features/duel/duel_controllers_test.dart` | Yapay monoton saat, 0'da kilit, geç gelen yanıt, tek istek, belirsiz sonuçta aynı işlem kimliği, bağlantı kaybında kilit iddiası yok | PASS |
| UI-DUEL-TC-001/003–008/014/016/018–021/023–028 (FRIENDLY) | `test/features/duel/duel_pages_test.dart` | Altı ekran, boş/hata/yükleme, 10 saniye uyarısı, geri uyarısı, 15 saniyelik yoklama ve arka planda durma, bütün karar metinleri, geri çekilen cevap, 320 dp ve 2.0 yazı | PASS |
| UI-DUEL rotaları; bakım paneli | `test/app/app_router_test.dart` | Bozuk bağlantı reddi, bakımda soğuk açılış, yeni iş kapalı, süren iş bakım başında ve sonunda korunur, hesap değişiminde kapanır | PASS |
| UI-PRACTICE görsel düzeltmeleri | `test/features/practice/practice_pages_test.dart` | Sonuç halkasının boş kısmı en az 3:1, yanlış cevap kartındaki kaynak satırı en az 4.5:1 | PASS |
| E2E-TC-004 | `integration_test/duel_flow_test.dart`: `friendly duel on the local emulators` | İki yeni hesap; kabulden önce 4 doğru 1 yanlış; diğer hesapta davet, kabul, 2 doğru 3 yanlış; iki tarafta karar ve kendi incelemesi; aynı sorular, tek bildirim, lig kaydı yok; gerçek 30 saniye ve ayrılınca işleyen süre | sonuç görev PR'ında (iOS simülatörü ve CI Android emülatörü) |
| Hesap, Home ve soru çözme regresyonu | `integration_test/auth_flow_test.dart`, `integration_test/home_overview_test.dart`, `integration_test/practice_flow_test.dart` | Önceki akışlar; Home artık gerçek lobiyi açar | sonuç görev PR'ında |
| NFR-028 (kısmi)/030–032/035/036 | `scripts/check_*.sh`, `scripts/check_*.dart`, `scripts/check_docs.py`, CI | Düello katman kuralları, yeni yollar, dört ayrı uçtan uca test | sonuç görev PR'ında |

PR #16'daki "bakımda bütün soru çözme çağrıları reddedilir" davranışı PDD-11 11.6 ile çelişiyordu. Bu görev onu düzeltir: yalnız yeni çalışma reddedilir, süren çalışma güvenle bitirilir. Düşük `minBuild` için `UPDATE_REQUIRED` engeli değişmedi.

Aşağıdakiler bu görevle kapanmaz:

- Ligden rakip bulma, eşleştirme kuyruğu ve lig puanı: E2E-TC-005, API-DUEL-MATCH-TC (ortak soru seçimi dışında), API-DUEL-PLAY-TC-012/013 ve UI-DUEL-TC-009–012/022 NOT RUN. RANKED kayıtlar bu sürümde bulunamadı sayılır.
- Yapay zekâ açıklaması ve soru bildirme NOT RUN; kart yalnız kapalı durumunu gösterir.
- Bildirim kayıtları oluşur ve Home sayısına girer. Bildirim ekranı, anlık bildirim ve hatırlatma NOT RUN.
- Süre kapanışını bulutta tetikleyen zamanlanmış görev NOT RUN; yalnız yerel çalışan denendi.
- Hesap silme çalışanı ve üretimde içerik geri çekme işlemi NOT RUN; düellonun bu durumlara tepkisi hazır veriyle test edildi.
- Gerçek dev Firebase projesi, Firestore indekslerinin buluta kurulumu, üretim p95 süresi ve App Check NOT RUN.

Test edilen SHA, komutlar, exit code, sayılar, coverage, CI bağlantısı ve simülatör görüntüleri görev PR'ının açıklamasındadır.

## PDD-LEAGUE-001 — Lig düellosu, haftalık lig ve puan sistemi

[Görev promptu](prompts/league/01-ranked-league.md) v1.0, proje sahibinin 28 Aralık 2026 tarihli yürütme talimatıyla `feature/ranked-league` branch'inde uygulandı. Bütün kanıt yerel `demo-karine-test` emülatörlerine ve sentetik veriye aittir. Bu bölüm PDD-DUEL-001 bölümünde açık bırakılan lig satırlarını kapsar.

| İlgili test ID | Test dosyası | Kapsam | Koşum |
|---|---|---|---|
| TC-LEAGUE-001/003–007/009–013/018/021; API-LEAGUE-TC-001/002/006–009/011 | `functions/test/unit/league.test.ts` | Haftada tek üyelik, 9. üyeye yeni grup, 0 LP, grup içi sıra, 5/6/8 kişilik kapanış, puansız ilk üç, Sulh ve Genel Kurul sınırı, bildirim, çalışanın tekrarı, tutmayan puanda onarım yerine durma, geçmişte 20'lik sayfa | PASS |
| TC-LEAGUE-002/014–017; API-LEAGUE-TC-004 | `functions/test/unit/home_overview.test.ts` | İstanbul haftası, LP, galibiyet, doğru sayısı, puana ulaşma zamanı ve kimlik sırası; Home ve Lig aynı hesabı kullanır | PASS |
| TC-LEAGUE-008/019/020; API-DUEL-MATCH-TC-001–009; API-DUEL-PLAY-TC-012/013; API-LEAGUE-TC-005/010 | `functions/test/unit/league_ranked.test.ts` | 24 saatlik arama, aynı ders ve lig, son 24 saatin rakibinden kaçınma, soru seçimi, +3/+1/+0, hükmen sonuç, iptalde puan yok, hafta değişiminde bekleyen karar, bozuk puan kaydında kapalı kalma | PASS |
| API-LEAGUE-TC-001–003/009/011; API-DUEL-MATCH-TC-001/005/008; API-DUEL-PLAY-TC-012 | `functions/test/integration/league.test.ts`, `functions/test/integration/ranked.test.ts` | Gerçek SDK ve Firestore: aynı anda 9 üyelik ve eşleşme, iptal ve eşleşme yarışı, tek puan kaydı çifti, kapanış ve yeni hafta, 22 haftalık geçmiş ve yabancı imleç, bakım ve eski sürüm reddi | PASS (emülatör) |
| SEC-RULES ilgili satırlar | `functions/test/rules/league.rules.test.ts` | Hiçbir kullanıcı hafta, grup, üyelik, puan ve kuyruk kayıtlarına doğrudan erişemez | PASS (emülatör) |
| API-LEAGUE sözleşmesi (istemci); UI-LEAGUE-TC-002/013/014 | `test/features/league/data/league_dto_test.dart` | Katı DTO; sıra, grup büyüklüğü ve kendi satırı çelişkisi reddedilir | PASS |
| UI-LEAGUE-TC-001/002/012/013/019 | `test/features/league/league_controllers_test.dart` | Tek istek, yalnız eksik üyelikte kayıt, aynı işlem kimliği, hesap değişiminde geç yanıtın atılması, cihaz saatinden bağımsız kalan süre | PASS |
| UI-LEAGUE-TC-001–014/017–019 | `test/features/league/league_pages_test.dart` | 1/5/6/8 kişilik gerçek satırlar ve çizgiler, bekleyen grup, haftanın bitişi, hata ve bağlantısız durum, geçmiş, 320 dp ve 2.0 yazı | PASS |
| UI-DUEL-TC-002/003/009–012/022/028 (RANKED); API-DUEL sözleşmesi (RANKED) | `test/features/duel/` altındaki üç test dosyası | Lig modu, arama ekranı, 15 saniyelik yoklama ve arka planda durma, iptal yarışı, süre sonu, puanlı karar; lobinin sonu alt menünün altında kalmaz | PASS |
| UI rotaları; bakım paneli; lig kaydı | `test/app/app_router_test.dart` | Yeni üç bağlantının kesin listesi, eksik üyelikte tek kayıt ve Home yenilemesi, bakımda süren arama ve lig düellosu, hesap değişimi | PASS |
| E2E-TC-005 | `integration_test/ranked_flow_test.dart`: `ranked duel on the local emulators` | İki yeni hesap aynı grupta; gerçek arama ve eşleşme; 4'e 2; +3 ve +0; iki puan kaydı, tekrar açınca değişmez; Lig ve Home aynı sıra | sonuç görev PR'ında (iOS simülatörü ve CI Android emülatörü) |
| E2E-TC-004 ve önceki akışlar | `integration_test/` altındaki diğer dört dosya | Arkadaş düellosu lig puanını değiştirmez; yeni hesap Home'da gerçek sırasını görür | sonuç görev PR'ında |
| NFR-028 (kısmi)/030–032/035/036 | `scripts/check_*.sh`, `scripts/check_*.dart`, `scripts/check_docs.py`, `scripts/test_check_docs.py`, CI | Lig katman kuralları, yeni yollar, seçmeli `--suite` ve hatalı parametre, beş uçtan uca test | sonuç görev PR'ında |

Aşağıdakiler bu görevle kapanmaz:

- UI-LEAGUE-TC-015/016: bildirimden lige geçiş ve geçişin vurgulanması NOT RUN; bildirim ekranı yoktur. Terfi, düşme ve eşleşme bildirimlerinin kayıtları oluşur.
- Haftayı kapatan, eşleştiren ve karar veren bulut görevi NOT RUN; yalnız yerel çalışan denendi.
- Hesap silme çalışanının lig üyeliğini düzenlemesi NOT RUN; lig silinmiş hesabın kaydını hazır veriyle korur.
- Gerçek dev Firebase projesi, Firestore indekslerinin buluta kurulumu, anlık bildirim, App Check ve üretim p95 süresi NOT RUN.
- Unvan, rozet ve profil istatistik ekranı yoktur; yalnız sunucu sayaçları yazılır.

Test edilen SHA, komutlar, exit code, sayılar, coverage, CI bağlantısı ve simülatör görüntüleri görev PR'ının açıklamasındadır.

## PDD-PROFILE-001 — Profil, istatistikler, unvan ve rozetler

[Görev promptu](prompts/profile/01-profile-achievements.md) v1.0, proje sahibinin 28 Aralık 2026 tarihli yürütme talimatıyla `feature/profile-achievements` branch'inde uygulandı. Bütün kanıt yerel `demo-karine-test` emülatörlerine ve sentetik veriye aittir. Bu bölüm PDD-LEAGUE-001 bölümünde açık bırakılan unvan, rozet ve istatistik satırını kapsar.

| İlgili test ID | Test dosyası | Kapsam | Koşum |
|---|---|---|---|
| TC-ACH-001–017; API-ACH ilgili satırlar | `functions/test/unit/achievements.test.ts` | Altı rozetin koşulu ve ilerlemesi, 100/500/1000 unvan sınırları, geri alınmayan unvan ve rozet, tekrar eden olayda tek ödül ve tek bildirim, eski sonuçlardan ekleme ve tekrarı | PASS |
| TC-PROFILE-001–016 (avatar dışı); API-PROFILE ilgili satırlar | `functions/test/unit/profile.test.ts` | Yalnız kendi hesabı, ayrı bireysel, arkadaş ve lig sayıları, sıfır paydada boş oran, arşivlenen ders, İstanbul gününe göre seri, ad kuralları, yasak alanların reddi, aynı işlem kimliğinin tekrarı | PASS |
| Aynı ID'lerin puan ve sonuç bağları | `functions/test/unit/practice.test.ts`, `duel.test.ts`, `league_ranked.test.ts`, `league.test.ts` | Ödülün cevap, karar ve hafta kapanışıyla aynı işlemde yazılması; süren düellonun doğrularının erken görünmemesi | PASS |
| API-PROFILE, API-ACH; eşzamanlı ödül | `functions/test/integration/profile.test.ts`, `functions/test/integration/duel.test.ts` | Gerçek SDK ve Firestore: hesaplar arası gizlilik, ad değişikliği ve tekrarı, aynı anda biten işlemde tek rozet ve bildirim | PASS (emülatör) |
| SEC-RULES ilgili satırlar | `functions/test/rules/profile.rules.test.ts` | Özel profil, istatistik ve rozet kayıtları istemciden yazılamaz; başkasınınki okunamaz | PASS (emülatör) |
| API-PROFILE, API-ACH sözleşmesi (istemci) | `test/features/profile/data/profile_dto_test.dart` | Eksik, fazla veya çelişkili alan reddedilir; hiçbir değer varsayılmaz | PASS |
| UI-PROFILE-TC-002/010/015 | `test/features/profile/profile_controller_test.dart` | Tek istek, rozetlerin ayrı hatası, hesap değişiminde geç yanıtın atılması, sonucu bilinmeyen kaydın aynı işlem kimliğiyle tekrarı, eski yanıtın yeni adı ezmemesi | PASS |
| UI-PROFILE-TC-001/003/004/010/015/016/019/020 | `test/features/profile/profile_pages_test.dart` | Gerçek sayılar, sahte %0 olmaması, üç ayrı bölüm, rozet ayrıntısı, çıkış ve kaydedilmemiş değişiklik onayı, 320 dp ve 2.0 yazı, dokunma alanı ve kontrast | PASS |
| UI-PROFILE-TC-012–014 | `test/features/practice/practice_history_test.dart`, `test/features/duel/duel_history_test.dart` | Tamamlanan, yarım kalan ve iptal edilen kayıtlar, hükmen sonuç, silinmiş rakip, sayfalama ve yineleme, sonuçtan geçmişe dönüş | PASS |
| UI rotaları | `test/app/app_router_test.dart` | Altı profil rotasının kesin listesi, yetkisiz ve bozuk bağlantı, hesap değişimi, uygulamaya dönüşte yenileme | PASS |
| FR-PROFILE-001–009, FR-ACH-001–003 | `integration_test/profile_flow_test.dart`: `profile and achievements on the local emulators` | İki yeni hesap; sıfırdan başlama, gerçek soru çözümü, İlk Dosya, geçmişten sonuç, ad değişikliği, ikinci hesapta yalıtım | sonuç görev PR'ında (iOS simülatörü ve CI Android emülatörü) |
| Önceki akışlar | `integration_test/` altındaki diğer beş dosya | Çıkış artık onay ister; beklentiler gevşetilmedi | sonuç görev PR'ında (CI Android emülatörü) |
| NFR-028 (kısmi)/030–032/035/036 | `scripts/check_*.sh`, `scripts/check_*.dart`, `scripts/check_docs.py`, `scripts/test_check_docs.py`, CI | Yeni yollar, katman kuralları, `--suite profile`, altı uçtan uca test | sonuç görev PR'ında |

Aşağıdakiler bu görevle kapanmaz:

- Avatar yükleme ve hesap silme NOT RUN; ekranda yalnız "Yakında" yazar.
- UI-PROFILE bildirimden dönüş ve FCM NOT RUN; bildirim ekranı yoktur. Unvan ve rozet bildirimlerinin kayıtları oluşur.
- PDD-11 12.7: geri çekilen sorunun kazanılmış sayaçlarını düzelten yayın akışı bu repoda yoktur; yalnız verilmiş unvan ve rozetin geri alınmadığı denendi.
- Çevrimdışı ad değişikliği ve kalıcı çevrimdışı kayıt yoktur; yalnız aynı hesabın bellekteki son verisi uyarıyla gösterilir.
- Gerçek dev Firebase projesi, indekslerin buluta kurulumu, üretim verisinde geçmişten ödül ekleme ve p95 süresi NOT RUN.

Test edilen SHA, komutlar, exit code, sayılar, coverage, CI bağlantısı ve simülatör görüntüleri görev PR'ının açıklamasındadır.

## PDD-NOTIF-001 — Uygulama içi bildirimler

[Görev promptu](prompts/notifications/01-in-app-notifications.md) v1.0, proje sahibinin 28 Aralık 2026 tarihli yürütme talimatıyla `feature/notifications` branch'inde uygulandı. Bütün kanıt yerel `demo-karine-test` emülatörlerine ve sentetik veriye aittir. Bu bölüm önceki görev bölümlerinde açık bırakılan bildirim ekranı ve düello hatırlatması satırlarını kapsar.

| İlgili test ID | Test dosyası | Kapsam | Koşum |
|---|---|---|---|
| TC-NOTIF-001–005/007–018 (uygulama içi); API-NOTIF ilgili satırlar | `functions/test/unit/notifications.test.ts` | Yalnız kendi ve süresi dolmamış kayıtlar, eşit zamanda sıralama ve sayfalama, ilk okunma zamanının korunması, 200'lük toplu işaretleme ve kesim anı, işlem tekrarı, hedefin açık, kapalı ve süresi dolmuş durumları, bir saatlik hatırlatma sınırı | PASS |
| API-NOTIF; eşzamanlılık | `functions/test/integration/notifications.test.ts` | Gerçek SDK ve Firestore: hesaplar arası gizlilik, Home sayısıyla eşitlik, 201 kayıtta devam eden toplu işlem, tek hatırlatma, duyuru hedefi | PASS (emülatör) |
| SEC-RULES ilgili satırlar | `functions/test/rules/notifications.rules.test.ts` | Bildirim, duyuru ve işlem kayıtları istemciden okunamaz ve yazılamaz | PASS (emülatör) |
| API-NOTIF sözleşmesi (istemci) | `test/features/notifications/data/notification_dto_test.dart` | Eksik, fazla veya çelişkili alan reddedilir; yalnız sabit hedef tablosu izlenir | PASS |
| UI-NOTIF-TC-004/005/007–009/015–017 | `test/features/notifications/notification_controller_test.dart` | Önce okuma sonra hedef, aynı işlem kimliğiyle tekrar, tek istek, sayfa birleştirme, beş adımdan sonra "Devam et", hesap değişiminde geç yanıtın atılması, bellekte süresi dolan satır | PASS |
| UI-NOTIF-TC-001–009/014–018 (uygulama içi) | `test/features/notifications/notification_pages_test.dart` | Liste durumları, hedef ekranlar ve geri dönüş, süresi dolmuş davet, kapanan duyuru, düz metin, 320 dp ve 2.0 yazı, dokunma alanı ve kontrast | PASS |
| UI-HOME-TC-001–002; UI rotaları | `test/features/home/home_page_test.dart`, `test/features/home/home_controller_test.dart`, `test/app/app_router_test.dart` | "99+" ve gerçek sayının okunması, yeni sayının eski yanıtla ezilmemesi, iki bildirim rotası ve yetkisiz bağlantı | PASS |
| E2E-TC-007; FR-NOTIF-001–006 (uygulama içi) | `integration_test/notifications_flow_test.dart`: `notifications on the local emulators` | İki yeni hesap, gerçek davet ve ret, Home sayısı, okuma, toplu işaretleme, duyuru metni, hesap yalıtımı; duyuru ve bildirimi test verisidir | sonuç görev PR'ında (iOS simülatörü ve CI Android emülatörü) |
| Önceki akışlar | `integration_test/` altındaki diğer altı dosya | Davranış değişmedi | sonuç görev PR'ında (CI Android emülatörü) |
| NFR-028 (kısmi)/030–032/035/036 | `scripts/check_*.sh`, `scripts/check_*.dart`, `scripts/check_docs.py`, `scripts/test_check_docs.py`, CI | Yeni yollar, katman kuralları, `--suite notifications`, yedi uçtan uca test | sonuç görev PR'ında |

Aşağıdakiler bu görevle kapanmaz:

- Cihaza anlık bildirim (FCM), izin isteme ve bildirimden uygulamayı açma NOT RUN.
- Yönetici duyuru yayınlama akışı yoktur; duyuru yalnız test verisiyle denendi.
- Hatırlatma yalnız yerel çalışanla yazılır. Bulut zamanlayıcısı, süresi dolan kayıtların TTL ile silinmesi ve yeni indeksin buluta kurulumu NOT RUN.
- Kalıcı çevrimdışı kayıt yoktur; yalnız aynı hesabın bellekteki son listesi uyarıyla gösterilir.
- Gerçek dev Firebase projesi ve p95 süresi NOT RUN.

Test edilen SHA, komutlar, exit code, sayılar, coverage, CI bağlantısı ve simülatör görüntüleri görev PR'ının açıklamasındadır.

## ADMIN-API-AUTH-001 — Yönetici yetkisi ve yerel provisioning

[Görev promptu](prompts/admin/01-admin-api-auth.md) v1.0, proje sahibinin 28 Aralık 2026 tarihli yürütme talimatıyla `feature/admin-api-auth` branch'inde uygulandı. Bütün kanıt yerel `demo-karine-test` emülatörlerine ve sentetik veriye aittir.

| İlgili test ID | Test dosyası | Kapsam | Koşum |
|---|---|---|---|
| SEC-ROLE-TC-002/003/005/009 | `functions/test/unit/admin_access.test.ts` | WEB zarfının kesin alanları, mobil zarfın WEB'i reddetmesi, yönetici kontrolünün hata önceliği, bakım ve yüksek minimum sürümde okuma, fazla alanın dönmemesi | PASS |
| Provisioning (PDD-06 2.2) | `functions/test/unit/admin_provision.test.ts` | Seçenekler, `.test` e-posta, şifre kuralı, yanlış ortamda hiçbir adım atılmaması, kapalı hesap, belge ve açma sırası, her adımdaki hatada güvenli çıkış | PASS |
| SEC-ROLE-TC-002–005/008/009; SEC-AUTH-TC-008; API-ADMIN-TC-001 (yalnız `adminGetMobileConfig`) | `functions/test/integration/admin.test.ts` | Gerçek SDK, Auth ve Firestore: tam yanıt, sahte claim ve payload, açık oturumda rol ve durum kaybı, doğrulanmamış, iptal edilmiş, kapalı ve silinmiş hesap, yöneticinin mobil çağrılarda reddi, gerçek komut, yükseltme girişimi, aynı kullanıcı adı yarışı | PASS (emülatör) |
| SEC-ROLE-TC-006 | `functions/test/rules/admin.rules.test.ts` | Yönetici ve kullanıcı ham belge okuyamaz, listeleyemez, yazamaz; yalnız `app_config/mobile` okunur | PASS (emülatör) |
| SEC-ROLE-TC-001/008/010; API-ADMIN-TC-002 | `functions/test/integration/auth.test.ts` ile profil, soru çözme ve düello testleri | Standart kayıt `USER`/`FREE` dört belge üretir, rol alanı reddedilir, başkasının kaynağı açılmaz; davranış değişmedi | PASS (emülatör) |

Aşağıdakiler bu görevle kapanmaz:

- SEC-ROLE-TC-007 (stüdyo yayın ve geri çekme yetkisi) NOT RUN; bu çağrılar yoktur.
- `adminGetMobileConfig` dışındaki yönetim callable'ları ve denetim kaydı yoktur.
- Admin Web girişi ayrı repoda sonraki görevdir (ADMIN-AUTH-001).
- App Check, gerçek Firebase projesi ve gerçek yönetici hesabı NOT RUN.
- Flutter ve cihaz testleri kapsam gereği çalıştırılmadı; mobil istemci değişmedi.

Test edilen SHA, komutlar, exit code, sayılar, coverage ve CI bağlantısı görev PR'ının açıklamasındadır.

## ADMIN-API-001 — Yönetim işlemleri

[Görev promptu](prompts/admin/02-admin-management-api.md) v1.0, proje sahibinin 29 Aralık 2026 tarihli yürütme talimatıyla `feature/admin-api` branch'inde uygulandı. Bütün kanıt yerel `demo-karine-test` emülatörlerine ve sentetik veriye aittir.

| İlgili test ID | Test dosyası | Kapsam |
|---|---|---|
| API-ADMIN-TC-003–005/008–013/015; SEC-LIFE-TC-001–003/009/012 | `functions/test/unit/admin_management.test.ts` | Kesin payload, Unicode metin sınırları, cursor bağı, eşit zamanlı sayfalama, kişisel alanların gizlenmesi, durum ve sürüm çakışması, tekrar, audit alan listesi |
| API-ADMIN-TC-011; SEC-LIFE-TC-006/007/010 | `functions/test/unit/admin_worker.test.ts` | Sınırlı ve süreli çalışan, eski askının etkisizliği, hatadan sonra devam, dağıtım konumu, iptal ve 90 gün sınırı |
| API-ADMIN-TC-001/003–005/008–013; SEC-LIFE-TC-001/002/004/006–009/012/013 | `functions/test/integration/admin_management.test.ts` | Gerçek SDK, Auth, Firestore ve Functions: on çağrının dört yetkisiz çağırana kapalılığı, 24 kullanıcılı liste, askı–telafi–geri açma–yeni giriş, eşzamanlı istek ve çalışan, ayar ve bakım, iki gerçek alıcıya sayfa sınırını aşan duyuru, denetim kaydı |
| SEC-ROLE-TC-006 | `functions/test/rules/admin.rules.test.ts` | users, audit, duyuru ve ayar belgelerine doğrudan yazma reddi; kurallar değişmedi |

Aşağıdakiler bu görevle kapanmaz:

- API-ADMIN-TC-006/007 (içerik raporu) ve yayımlanmış içerik listesi henüz uygulanmadı.
- SEC-LIFE-TC-011 (çevrimdışı cihaz) NOT RUN. TC-014'ün sınır saniyeleri mevcut oturum testlerindedir.
- Bulut zamanlayıcısı, indekslerin buluta dağıtımı, App Check, FCM ve gerçek Firebase projesi NOT RUN.
- Admin Web ekranları ayrı repoda sonraki görevdir (ADMIN-UI-001).
- Flutter ve cihaz testleri kapsam gereği çalıştırılmadı; mobil istemci değişmedi.

Test edilen SHA, sayılar, coverage ve CI bağlantısı görev PR'ının açıklamasındadır.

## PDD-CLOUD-001 — Firebase Development ortamına hazırlık

[Görev promptu](prompts/setup/02-firebase-cloud-development.md) v1.0, proje sahibinin 1 Ocak 2027 tarihli yürütme talimatıyla `feature/firebase-cloud-development` branch'inde uygulandı. Bütün kanıt birim testlerine ve yerel `demo-karine-test` emülatörlerine aittir; `karine-dev` projesine hiçbir çağrı yapılmadı. Prompt listesinde olmayan iki kontrol dosyası (`scripts/check_architecture.dart` yeni ortam dosyası, `scripts/check_toolchain.dart` `dev` alias'ı) proje sahibinin aynı günkü onayıyla güncellendi.

| İlgili test ID | Test dosyası | Kapsam |
|---|---|---|
| CLOUD-TC-001 | `test/app/firebase_bootstrap_test.dart`, `scripts/test_check_docs.py` | Yerel host, platform ve proje koşulları aynı; tanımsız başlangıç ve dev değeri karışan yerel başlangıç Firebase'den önce durur |
| CLOUD-TC-002 | `test/app/firebase_bootstrap_test.dart` | Sentetik değerlerle Android ve iOS seçenekleri; yanlış ortam, proje, derleme, platform, gönderici, uygulama kimliği, bundle ve boş ya da yer tutucu değerin reddi; hatada değer görünmez |
| CLOUD-TC-003 | `test/core/firebase/firebase_environment_test.dart` | Yedi veri kaynağı iki projeyi kabul eder, bilinmeyeni reddeder; `lib/` içinde bölge adı tek dosyadadır |
| CLOUD-TC-004 | `functions/test/unit/runtime_environment.test.ts`, `contract_keys.test.ts`, `admin_provision.test.ts` | Yerel denetim değişmedi; dev ortamı yerel komutlarda reddedilir |
| CLOUD-TC-005 | `functions/test/unit/runtime_environment.test.ts` | Kabul koşulları, 30 ret durumu, yabancı Admin SDK uygulaması; istek verisi ortamı değiştirmez, kimlik ve veri adımına ulaşılmaz |
| CLOUD-TC-006 | `functions/test/unit/callable_options.test.ts` | Gerçek giriş noktasındaki 47 işlev, pinli SDK ve CLI çözümlemesiyle: emülatörde parametresiz `us-central1`, dev parametresiyle `europe-west3`; en az 0, en çok 1 örnek |
| CLOUD-TC-007 | `functions/test/rules/`, `functions/test/integration/` | Mevcut kural ve callable testleri gerçek emülatörlerde, değiştirilmeden |
| CLOUD-TC-008 | `scripts/test_check_docs.py`, `scripts/check_docs.py`, `scripts/check_toolchain.dart` | İki yerel yapılandırma dosyası PR'da reddedilir; gizli değer taraması; varsayılan demo, açık `dev` alias'ı |
| CLOUD-TC-009 | CI `pdd-gate` | Zorunlu işler ve Android uçtan uca testleri |

CLOUD-TC-010 gereği aşağıdakiler NOT RUN ve bu görevle kapanmaz:

- Gerçek Firebase çağrısı, dağıtım, başlangıç verisi, yönetici hesabı ve gerçek cihaz denemesi.
- Console'dan indirilen Android ve iOS yapılandırma dosyalarının doğrulanması ve `config/karine-dev.local.json` dosyasının hazırlanması: dosyaların yeri bildirilmedi (BLOCKED).
- Bulut zamanlayıcısı; lig süreleri ve duyuru dağıtımı bulutta hazır değildir.
- App Check, kota ve harcama incelemesi.
- Proje kimliği, bölge, kayıtlı uygulamalar, plan ve bütçe uyarısının dağıtım öncesi doğrulanması.

Test edilen SHA, komutlar, exit code, sayılar, coverage ve CI bağlantısı görev PR'ının açıklamasındadır.

## PDD-CLOUD-002 — Firebase Development çalışma ortamı, A aşaması

[Görev promptu](prompts/setup/03-firebase-cloud-runtime.md) v1.0, proje sahibinin 1 Ocak 2027 tarihli ve yalnız A aşamasını kapsayan onayıyla `feature/firebase-cloud-runtime` branch'inde uygulandı. Bütün kanıt birim testlerine, CI'a ve yerel `demo-karine-test` emülatörlerine aittir; `karine-dev` projesine hiçbir çağrı yapılmadı.

| İlgili test ID | Test dosyası | Kapsam |
|---|---|---|
| CLOUD2-TC-001 | `functions/test/unit/callable_options.test.ts`, `runtime_environment.test.ts`, mevcut testler | 47 callable ve varsayılan demo projesi aynı; iki zamanlanmış işlev ayrıca listelenir; yerel ortam yeni ayarı reddeder |
| CLOUD2-TC-002 | `functions/test/unit/dev_cli.test.ts` | Yanlış veya eksik proje, emülatör, anahtar dosyası, karışık ve yinelenen argüman; hiçbir bağlantı, soru veya parola adımına ulaşılmaz |
| CLOUD2-TC-003 | `functions/test/unit/dev_cli.test.ts`, `functions/test/integration/maintenance.test.ts` | 20 ve 5 yapay soruluk havuz, sabit kimlikler, çelişki reddi; gerçek emülatörde plan yazmaz, ikinci uygulama 0 oluşturur, var olan belge korunur |
| CLOUD2-TC-004 | `functions/test/unit/dev_cli.test.ts`, `functions/test/integration/maintenance.test.ts` | Kapalı hesap, atomik kayıt, açma sırası; var olan hesap ve yarım kalma; etkileşimsiz terminal, `.test` adresi ve `--verified-fixture` reddi; çıktıda e-posta, parola, UID yok |
| CLOUD2-TC-005 | `functions/test/unit/callable_options.test.ts`, `runtime_environment.test.ts` | Pinli SDK ve CLI çözümlemesinde dakika, UTC, bölge, 90 saniye, tek örnek, tekrar yok; dev dışında veri erişiminden önce ret |
| CLOUD2-TC-006 | `functions/test/unit/maintenance.test.ts`, `functions/test/integration/maintenance.test.ts` | Yarışta tek sahip, süresi dolmuş sahibin yazamaması, yarıda kalan turdan devam, tam zaman hassasiyeti, 20 bozuk durum |
| CLOUD2-TC-007 | `functions/test/unit/maintenance.test.ts`, `functions/test/integration/maintenance.test.ts` | Faz süreleri, süre kesimi ve devam, hata yalıtımı, beşinci hatada uyarı, arama sınırı; gerçek Firestore ve Auth emülatöründe hafta kapanışı, düello, eşleşme, askı ve duyuru, yinelenen çağrıda ikinci etki yok |
| CLOUD2-TC-008 | `functions/test/rules/maintenance.rules.test.ts` | Ziyaretçi, kullanıcı ve yönetici için okuma, liste ve yazma reddi; kurallar ve indeksler değişmedi |
| CLOUD2-TC-009 | `test/app/firebase_bootstrap_test.dart`, `functions/test/unit/callable_options.test.ts` | Debug sağlayıcı diğer SDK'lardan önce, yanlış projede hiç; gerçek SDK işleyicisinde eksik ve bozuk token 37 mobil işlevde ret, 10 yönetim işlevinde kendi denetimi |
| CLOUD2-TC-010 | `scripts/check_*.sh`, CI `pdd-gate` | Pinli araçlarla tam kalite kontrolleri, emülatör ve Android uçtan uca testleri; iOS auth ve practice sonucu PR açıklamasındadır |

A aşaması kapandığında CLOUD2-TC-011 (B aşaması) ve aşağıdakiler NOT RUN durumundaydı; güncel sonuçları aşağıdaki B aşaması bölümündedir:

- Dağıtım, indekslerin kurulumu, başlangıç verisi, yönetici hesabı, gerçek e-posta ve gerçek zamanlayıcı.
- Geçerli App Check tokenıyla gerçek cihaz çağrısı ve zorunluluğun açılması.
- Plan, bütçe uyarısı, yetki ve maliyet doğrulaması.

Promptun B denemesindeki "5 ve 20 quiz" maddesi uygulamada karşılık bulmaz: uygulama 5 ve 10 soruluk çalışma sunar. Havuz 20 sorudur, B denemesi 5 ve 10 ile yapılacaktır.

Test edilen SHA, komutlar, exit code, sayılar, coverage ve CI bağlantısı görev PR'ının açıklamasındadır.

## PDD-CLOUD-002-B — `karine-dev` dağıtımı ve gerçek test (CLOUD2-TC-011)

[Görev promptu](prompts/setup/04-firebase-cloud-deployment.md) v1.0, proje sahibinin her kapı için ayrı onayıyla 1–2 Ocak 2027'de uygulandı. Sunucu `dddd971c187641a249e8a154d34f7dcb8932109a` kodundan dağıtıldı. Simgeden açılan iOS sürümü `6b671bcc6bdb49d3c3cdc988e1f0700eba7065d7` kodundandır ([PR 26](https://github.com/alibbalci/karineappmobil/pull/26)). Saatler UTC'dir. CLOUD2-TC-011 kısmen tamamlandı: NOT RUN satırları açıktır.

### Dağıtım

| Adım | Gözlenen | Durum |
|---|---|---|
| Kod kanıtı | PR 24 head ağacı ile aynı; CI 6/6; yeniden koşumda backend 547, Flutter 361 test | PASS |
| Proje, konum, plan | `karine-dev`, Firestore `europe-west3`, Blaze; iki uygulama kaydı ve yapılandırma dosyaları uyumlu | PASS |
| Bütçe uyarısı | Aylık 25 TRY, %50/90/100; proje sahibinin Console ekranından görüldü, kapsamı onun beyanı | PASS |
| Kurallar ve indeksler | 28 indeks `READY`; anonim `app_config/mobile` okuması 200, korumalı belge 403 | PASS |
| Başlangıç verisi | 86 belge oluştu; ikinci çalıştırma 0 yeni, 86 var olan | PASS |
| İşlevler | 47 callable `ACTIVE`, `europe-west3`, Node.js 22, en çok 1 örnek; girişsiz çağrı 401 `AUTH_REQUIRED` | PASS |
| Yetkiler | Google'ın verdiği Editor, Compute ve App Engine hesaplarından kaldırıldı; Google APIs Service Agent'taki Editor Google'ın yönettiği hesapta kaldı | PASS |
| Zamanlayıcılar | 13:07–13:37 arası 31+31 tur, hepsi başarılı, çakışma yok; girişsiz istek 403; sonra ikisi de `PAUSED`, yeni tetik yok | PASS |
| Yönetici hesabı | `10eea82` kodundan `provision:dev:admin` ve gerçek doğrulama e-postası; hesap `APP_ADMIN`, `ACTIVE`, doğrulanmış; var olan iki `USER` hesabı değişmedi | PASS |
| Güncel fatura tutarı | Dağıtım hesabının fatura erişimi sınırlı | NOT RUN |

### Gerçek deneme

Sonuçlar proje sahibinin cihazlarında ve sunucu çağrı kayıtlarında görüldü. Kayıtlardan yalnız işlev adı, durum kodu ve sayılar alındı.

| Akış | iOS | Android |
|---|---|---|
| Kayıt, gerçek e-posta doğrulaması, profil | PASS (iPad) | NOT RUN |
| Ana sayfa, ders listesi, profil, lig, rozet, bildirim ekranlarının açılması | PASS | NOT RUN |
| 5 soruluk çalışma | PASS (iPad) | NOT RUN |
| İki doğrulanmış hesapla arkadaş düellosu: davet, kabul, 5+5 cevap, sonuç | PASS | NOT RUN |
| Lig düellosu | NOT RUN: sıraya giriş başarılı; ikinci bir düello tamamlandı ama kayıtlar türünü göstermiyor | NOT RUN |
| Profile sürümünün hata ayıklayıcısız açılması | PASS (iPad, iPhone 13) | NOT RUN |
| Çıkış ve yeniden giriş, şifre sıfırlama | NOT RUN | NOT RUN |
| 10 soruluk çalışma, vaka, takip | NOT RUN | NOT RUN |

### Bulutta denenmeyenler

- Hafta kapanışı, süresi dolan düellonun sonuçlanması, hatırlatma, askı ve duyuru dağıtımı: zamanlayıcı turlarında bekleyen iş yoktu. Yerel emülatör kanıtı CLOUD2-TC-007'dedir.
- App Check token kaydı ve zorunluluğu: proje sahibi erteledi. Cihaz tokenları kayıtlı değildir; zorunluluk kapalı olduğu için istekler kabul edilir.
- Yönetici girişiyle `admin*` işlev çağrısı, duyuru ve askı; başka kullanıcının verisine gerçek istemciyle erişim reddi.

Gerçek kullanıcılardan önce App Check, zamanlayıcıların açılması ve Android denemesi tamamlanmalıdır. Zamanlayıcılar sürekli açık kalırsa 31 günde 89.280 çağrı olur. 30 dakikalık ölçümden çıkarılan kaba tahmin, ücretsiz kota hesaba katılmadan ayda yaklaşık 2 USD'dir; kullanıcı sayısıyla artar, bölge fiyatı farklı olabilir ve garanti değildir. Duraklatma öbür kalemlerin masrafını durdurmaz.
