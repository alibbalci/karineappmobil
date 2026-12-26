# 09 — Gereksinim İzlenebilirliği (Başlangıç Kaydı)

| Alan | Değer |
|---|---|
| Doküman kimliği | PDD-09 |
| Sürüm | 0.1 |
| Durum | DRAFT — modül düzeyi indeks |
| Referans | PDD-00, PDD-02 ve modül kaynakları |

Her FR/BR, gelecekte PDD görev kimliği, kesin TC kimliği, test dosyası ve PR ile eşleştirilecektir. Aşağıdaki tablo yalnızca mevcut doküman envanteridir; FR ve TC aralıklarının aynı satırda bulunması aralıktaki her testin her gereksinimi doğruladığı anlamına gelmez.

| Modül | Fonksiyonel gereksinim aralığı | İş kuralı aralığı | Aday test aralığı | Görev ve test durumu |
|---|---|---|---|---|
| [Authentication](modules/authentication.md) | FR-AUTH-001–FR-AUTH-009 | BR-AUTH-005–BR-AUTH-003 | TC-AUTH-010–TC-AUTH-023 | Taslak; uygulama ve test çalıştırması yok |
| [Ana Sayfa](modules/home.md) | FR-HOME-001–FR-HOME-010 | BR-HOME-001–BR-HOME-016 | TC-HOME-001–TC-HOME-023 | Taslak; uygulama ve test çalıştırması yok |
| [Soru Çözümü](modules/practice.md) | FR-PRACTICE-001–FR-PRACTICE-009 | BR-PRACTICE-001–BR-PRACTICE-026 | TC-PRACTICE-001–TC-PRACTICE-034 | Taslak; uygulama ve test çalıştırması yok |
| [Hukuk Düellosu](modules/duel.md) | FR-DUEL-001–FR-DUEL-012 | BR-DUEL-001–BR-DUEL-046 | TC-DUEL-001–TC-DUEL-046 | Taslak; uygulama ve test çalıştırması yok |
| [Lig Sistemi](modules/league.md) | FR-LEAGUE-001–FR-LEAGUE-004 | BR-LEAGUE-001–BR-LEAGUE-018 | TC-LEAGUE-001–TC-LEAGUE-021 | Taslak; uygulama ve test çalıştırması yok |
| [Profil ve İstatistikler](modules/profile.md) | FR-PROFILE-001–FR-PROFILE-010 | BR-PROFILE-001–BR-PROFILE-016 | TC-PROFILE-001–TC-PROFILE-016 | Taslak; uygulama ve test çalıştırması yok |
| [Unvan ve Rozetler](modules/achievements.md) | FR-ACH-001–FR-ACH-003 | BR-ACH-001–BR-ACH-010 | TC-ACH-001–TC-ACH-017 | Taslak; uygulama ve test çalıştırması yok |
| [AI Destekli Açıklama](modules/ai-explanation.md) | FR-AI-001–FR-AI-002 | BR-AI-001–BR-AI-019 | TC-AI-001–TC-AI-015 | Taslak; uygulama ve test çalıştırması yok |
| [Bildirimler](modules/notifications.md) | FR-NOTIF-001–FR-NOTIF-006 | BR-NOTIF-001–BR-NOTIF-009 | TC-NOTIF-001–TC-NOTIF-019 | Taslak; uygulama ve test çalıştırması yok |
| [Sistem Durumları ve İçerik Bildirimi](modules/system-states.md) | FR-SYSTEM-001–FR-SYSTEM-010 | BR-SYSTEM-001–BR-SYSTEM-011 | TC-SYSTEM-001–TC-SYSTEM-014 | Taslak; uygulama ve test çalıştırması yok |

## Ayrıntılı eşleştirme şablonu

| FR/BR ID | Gereksinim sürümü | Modül | PDD görev ID | İlgili TC ID | Fixture / beklenen sonuç | Test dosyası | PR | Doğrulama |
|---|---|---|---|---|---|---|---|---|

Her gerçek geliştirme görevinde bu satırlar doldurulur. Bir test “PASS” sayılmadan önce yürütülmüş test komutu ve sonucu kaydedilmeli; çalıştırılamayan testler “BLOCKED” olarak işaretlenmeli; yalnızca senaryo taslağında “DRAFT” kullanılmalıdır.

Mevcut durumda hiçbir uygulama kodu ve çalıştırılmış modül testi bulunmadığından, tüm test senaryoları DRAFT durumundadır.
