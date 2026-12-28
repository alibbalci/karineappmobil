# PDD-NOTIF-001 — Uygulama içi bildirimler ve güvenilir yönlendirme

| Alan | Değer |
|---|---|
| Görev | PDD-NOTIF-001 |
| Sürüm | 1.0 |
| Durum | APPROVED — mevcut onaylı kapsam; yürütme için proje sahibinin exact prompt commit SHA talimatı zorunlu |
| Tasarım başlangıç SHA | 27384331e3a13fd407b60c9fb10399a86fb84dd3 (PR #19 sonrası main) |
| Branch | feature/notifications |
| Repo | alibbalci/karineappmobil |
| Önkoşul | PDD-PROFILE-001 tamamlandı ve PR #19 merge edildi |

## 1. Hedef ve sınırlar

Home'daki bildirim ikonunu çalışan gerçek bildirim ekranına bağla. Önceki modüllerin duyurduğu olayları kullan; yeni dummy bildirim listesi veya paralel olay sistemi kurma. Kullanıcı kendi gerçek geçmişini görür, tek bildirimi veya tüm bildirimleri okundu işaretler, okunmamış sayısı doğru güncellenir ve izinli olay hedeflerine gider. Önceki düello, lig, profil, unvan/rozet akışları korunur. Uygun son saat düello hatırlatması local worker ile üretilir; yayınlanmış genel duyuru alıcısı gerçek notification snapshot'ından metni okuyabilir. Duyuru oluşturma/dağıtım ve admin UI sonraki görevdir.

Zorunlu: AGENTS.md, CLAUDE.md, [PDD-03](../../03-technical-architecture.md), [PDD-04](../../04-database-design.md) §10,11,14–16 (özellikle QRY-19/20/21), [PDD-05](../../05-ui-ux-guidelines.md) §3–4,15, [PDD-06](../../06-authentication-authorization.md), [PDD-07](../../07-non-functional-requirements.md), [PDD-08](../../08-testing-strategy.md), [PDD-09](../../09-requirements-traceability.md), [PDD-10](../../10-coding-standards.md), [PDD-11](../../11-api-contracts.md) §2,5,7–9,11.1–11.3,11.6–11.7,12.5, [MOD-NOTIFICATION](../../modules/notifications.md), [PDD-PROFILE-001](../profile/01-profile-achievements.md), [prototip](../../design-reference/Karine.html).

Scope yalnız demo-karine-test. Gerçek Firebase/FCM/APNs, sistem push izin ekranı, device token binding, cloud scheduler/TTL deploy, AI, gerçek admin yayınlama, avatar/hesap silme bu görevde yok; FCM sonraki altyapı görevinde gerçek olay başlığı/metniyle, ayrı gizlilik modu olmadan (önceki ürün kararı). Uygulama içi geçmiş FCM'den bağımsızdır. Push, admin dağıtımı ve canlı ortam testleri NOT RUN olarak raporlanır. Ücretli servis/secret yok.

## 2. İzinli dosyalar

| Yol | Sorumluluk |
|---|---|
| functions/src/features/notifications/{domain,application,data,presentation}/ | exact DTO, owner query, markRead/markAll, resolver, reminder service |
| functions/src/core/{auth,contract,errors,keys}/, functions/src/index.ts | mevcut guard, operation record, common unread query ve export |
| functions/src/features/{home,duel,league,achievements,profile}/ | yalnız mevcut notification producer reuse, hedef kontrolü ve ortak sayım |
| functions/scripts/{duel_worker_local,league_worker_local,seed_local,seed_home_local}.ts, functions/test/{unit,integration,rules,fixtures}/, firestore.indexes.json | local worker, gerçekçi fixture/test, gerekli indeks |
| lib/features/notifications/{domain,data,presentation}/, lib/app/di/notifications_providers.dart | typed repository/use case, controller, sayfa, kart, detay |
| lib/app/{routing,di}/, lib/app/app.dart, lib/features/{home,duel,league,profile}/ | mevcut bell, hedef route, sonuç/dönüş refresh ve bölüm odaklama |
| lib/core/{errors,firebase,config}/, lib/shared/{theme,widgets}/ | ortak hata/tema bileşeni |
| test/features/, test/app/, test/architecture/, integration_test/ | yeni ve etkilenen testler |
| scripts/{check_architecture.dart,check_docs.py,test_check_docs.py,check_flutter.sh,check_backend.sh,check_emulator.sh,check_toolchain.dart}, .github/workflows/ci.yml | yeni notification suite, mevcut gate korunur |
| README.md, docs/08-testing-strategy.md, docs/09-requirements-traceability.md | gerçek test kayıtları ve komutlar |

Existing architecture (Flutter SDK-free domain, immutable Result, DI composition; backend transaction helper). Diğer feature data katmanına frontend doğrudan erişmez; mevcut use case veya app routing üzerinden kompozisyon. Yeni koleksiyon, paket, native/SDK/Gradle değişikliği yok. Mevcut notification ID/olay metni ve üreticileri korunur. Yeni testler dışında gerçek kullanıcı gibi davranan fixture yazma.

## 3. Callable, şema ve yetkilendirme

Mevcut us-central1 callable contractVersion=1; read operationId=null, mutation UUID v4 ve exact payload. UID yalnız doğrulanmış ACTIVE USER Auth context'ten. Account/config/minBuild ve bakım davranışı önceki görevlerin guard standardına göre, mevcut güvenli okuma ve başlamış oturum bitirme kuralları korunur; bakımda owner read/mark izinli ama yeni düello kabulü/başlatma değil. Firestore private read/list/write kapalı. Bildirim alıcısı dahi başka kullanıcı hedeflerine izin kazanmaz; admin oluşturma callable'ı yok. Eksik/yabancı/süresi dolmuş ID RESOURCE_NOT_FOUND; geçersiz payload INVALID_INPUT. Güvenli target UNAVAILABLE disposition bir hata ayrıntısı sızdırmaz.

| Callable | Payload | Exact success data (PDD-11 §11.3) |
|---|---|---|
| getNotifications read | {cursor:string/null} | {items:[{notificationId,type,title,body,targetType,targetId,readAt,createdAt,expiresAt}],nextCursor:string/null,unreadCount:int} |
| getNotificationUnreadCount read | {} | {unreadCount:int} |
| markNotificationRead mutation | {notificationId} | {notificationId,readAt,unreadCount} |
| markAllNotificationsRead mutation | {} | {status:PENDING/COMPLETED,markedCount,unreadCount} |
| getNotificationTarget read | {notificationId} | {targetType,targetId,disposition,messageCode} |

IDs existing deterministic hash; cursor own notification ID as opaque anchor, validate owner/current visible record and same QRY-19 ordering; missing/expired/foreign cursor INVALID_INPUT or existing safe cursor error consistent with previous history APIs; reset first page. Do not accept caller datetime/route/UID. Timestamps exact ISO UTC, nonnegative counts, type/target shape validation. QRY-19 own userId + expiresAt>trusted now, expiresAt DESC & document ID DESC, limit 20 and lookahead to determine nextCursor; cursor from last returned row. Expired even if physically present excluded, expiry equality excluded. createdAt trusted source instant +90×24h fixed expiresAt. QRY-20 same +readAt=null, no persisted count. Reuse count helper with Home (no divergent filters). Keep queries bounded where applicable; use existing aggregation support or existing accurate count approach, no approximate count.

Single mark: read owner+unexpired in trusted transaction, only first write sets readAt=now; replay even with different operationId returns first readAt retained; same operationId payload identity reuse guard. Query fresh unread count after accepted write; not assume previous count minus one. If response lost retry same UUID. Replays must never mutate another record or reset readAt.

Bulk mark: one accepted operationId fixes cutoffAt=trusted first accepted now, markedCount=0; api_operations existing record PENDING with owner/function/version/hash/cutoffAt/count, no separate collection. Each call at most 200 eligible unread records, trusted now, createdAt<=cutoffAt and expiresAt>now; because expiry exactly +90d, use upper expiry bound cutoffAt+90d with QRY-20, verify stored invariant and createdAt. Query/order/read before writes in transaction; concurrent retries get same record, update still-null records only, increment markedCount by actual changes. Lookahead max201 read to decide PENDING/COMPLETED; max200 notification writes + op record. COMPLETED stored SUCCEEDED, no subsequent mutation on same operationId. Fresh unreadCount for either state, may be nonzero. Another opId may mark remaining eligible independently; no double count. Newer-than-cutoff events stay unread; late older events after completion stay unread. Exact 200/201, retry/concurrency, markSingle race and expired rows tested. PENDING same UUID resumes, UI single flight and bounded continuation with retry; no polling forever, no auto zero. Existing operation helper extends only notification resource type and PENDING state handling required by this contract; no weakening existing successful mutations.

## 4. Olaylar ve target resolver

Use PDD-11 §11.2 deterministic key("notification-event",type,domainId) and key("notification",uid,eventId). Existing producer records preserved, new reminders require transaction check not overwrite. Types and target types fixed. No private e-mail, answer key, opponent private answer/score or arbitrary href included. TITLE_EARNED/BADGE_EARNED no concrete targetId; do not guess badge ID from title/body. Live announcement requires own notification and actual matching announcements/{targetId} status=PUBLISHED, ALL_ACTIVE_USERS, valid publishedAt; snapshot body read only after target authorization. No admin fanout, published fixture only local test.

| Type | Resolver and client destination |
|---|---|
| DUEL_INVITE, DUEL_INVITE_ACCEPTED, DUEL_INVITE_REJECTED, RANKED_MATCH_FOUND, DUEL_DEADLINE_REMINDER | own participant + existing trusted duel access. Valid pending/active → existing detail /duel/:id; resolved → existing result when permitted; cancelled/rejected and inaccessible → safe unavailable. Expired invitation (pending expiry at <=now or INVITE_EXPIRED cancellation) → LOBBY_FALLBACK / DUEL_INVITE_EXPIRED; /duel. No auto accept/open question/queue. |
| DUEL_RESULT | own terminal and safe retained result if applicable; RESOLVED → /duel/:id/result; CANCELLED/invalid → UNAVAILABLE or existing safe cancelled result if already permitted, no score invention; choose safe UNAVAILABLE for cancelled notification. |
| LEAGUE_PROMOTED / DEMOTED | own finalized league history membership for target seasonId → /league/history with matching row focus if loaded/available, otherwise safe /league; foreign/missing finalized relation → UNAVAILABLE. |
| TITLE_EARNED | own valid profile, PROFILE/null → /profile unvan section focus |
| BADGE_EARNED | own valid profile, BADGES/null → /profile rozet section focus |
| APP_ANNOUNCEMENT | own current PUBLISHED announcement target → /notifications/:notificationId; use notification snapshot plain text after auth |

Resolver checks exact expected type-to-target relation and current owner account before returning destination. OPEN has messageCode=null; LOBBY_FALLBACK uses DUEL_INVITE_EXPIRED; UNAVAILABLE uses NOTIFICATION_TARGET_UNAVAILABLE, targetId=null on denied/unavailable. No arbitrary route from payload; existing target detail endpoints recheck permission because status may change between resolver and actual route. Notification alone cannot grant permission. Unknown type/snapshot fails safely (generic display if safe, no target). Existing cancelled announcement historical row may remain with preview, but no full detail/reopen after cancellation. Use current existing list snapshot after successful resolver for detail; direct/cold URL without current same-UID snapshot falls back to list, not a new detail API or unbounded scan. Revalidate on detail entry/foreground; unavailable clears detail content.

Reminder: extend existing local duel worker (and combined local league worker if it already calls duel settling) with bounded ACTIVE scan completionDeadlineAt in (now,now+1h], ordered deadline ASC, ID ASC. For each transaction reread duel and participants; only accepted/matched ACTIVE, deadline-1h<=now<deadline, verified eligible non-COMPLETED participant. Use existing account-health checks and deterministic notice key; transaction creates only missing notification, never resets first createdAt/readAt. Text “Düellonu tamamlamayı unutma” / “Düellonun bitişine bir saatten az kaldı.”; no score. No reminder at/after deadline or after terminal; skip completed seat, no push. Bounded single-flight per worker cycle, stable paging so already-notified first rows do not starve later ones; --once deterministic and safe. Existing settlement behavior retained and covered. Demo-only guard; production scheduled delivery NOT RUN. Expired notification visibility from trusted reads; physical TTL deployment later.

## 5. UI (PDD-05 §15 and prototype)

Open cream existing theme, existing font/logo, 18dp horizontal margins, 19dp cards, >=48dp hit area, 320dp and text scale 2.0. No additional tabs.
- /notifications (ui-notif-001): Home bell opens full-screen, back Home/previous trusted route, centered “Bildirimler”, small brand, no bottom nav. Top text action “Tümünü okundu işaretle” enabled only authoritative unread>0, online and no conflicting pending selection/bulk. First loading skeleton, genuine empty “Henüz bildirimin yok.”, error/retry, pull refresh. Each row 36dp icon (envelope/gavel/scale/clock/up-down/graduation/trophy/announcement) per §15.1, real title 16sp bold, body 14sp max2 lines, İstanbul dd.MM.yyyy HH:mm 12sp, unread dot/softSurface and semantic “Okunmadı”, read normal surface. Keep server ordering, append 20/page, “Daha fazla göster”, no duplicate ID, single-flight, footer retry. No search/filter/delete feature.
- Home existing bell: 0 hidden, 1..99 exact, 100+ “99+” accessible real number. Refresh on return, foreground, initial entry and notification mutations via DI/route lifecycle; safe count from server, never increment from guessed events. Refresh on open/foreground/pull (no background continuous polling).
- Row action: disable repeated taps; await markNotificationRead, update trusted readAt/count, then getNotificationTarget and existing safe route. Mark accepted remains read even if target fails; if mark fails don't fake read or open target. Error “Bildirim açılamadı. Tekrar dene.”; retry same operationId for unresolved mutation. LOBBY_FALLBACK → /duel “Bu davetin süresi doldu.”; UNAVAILABLE stay in list “Bu bildirimle ilgili içerik artık kullanılamıyor.”. Current detail state may require safe fallback if changed. For profile section/league row focus, use internal allowlisted navigation state rather than arbitrary query values; fallback to safe existing screen when item not loaded.
- Bulk: “Bildirimler işaretleniyor…” while PENDING, UI keeps trusted count, same UUID retry, disable next bulk until completion or safe interruption; refetch first page and badge. No infinite loop, at most one in-flight; bounded automatic batches (5 per interaction then offer “Devam et” using same UUID), retry on transient error. If app closed before completion no claim of success; next explicit action may create a new valid operation, old one remains safely idempotent.
- /notifications/:id (ui-notif-002): only current same-UID allowed APP_ANNOUNCEMENT snapshot; id notificationId (not announcementId), title “Duyuru”, full plain text body 16sp and date, scroll, back to list. No HTML/active links or admin actions. Invalid/deleted/cancelled target “Duyuru artık kullanılamıyor.”. Direct URL without current snapshot safely redirects to list (previous contract). Other event type not shown in announcement view.
- Offline safe same-UID in-memory list only, only still unexpired per last trusted server time + elapsed; if time uncertain don't show suspect expired items. “Bildirimlerin güncel olmayabilir.”; mark/bulk/dynamic link disabled without server, no fake unread=0. Auth/logout/UID change discards cache, cursors, pending operations and async results; no foreign screen/data. Current safe maintenance and guarded route behavior stays.

## 6. Test, hızlı yürütme ve teslim

| Suite | Kabul |
|---|---|
| Backend unit/integration | TC-NOTIF-001–005,007–018 kapsam içi; API-NOTIF-TC-001–011 ve duyuru hedef kontrolü; owner vs foreign/expired, exact DTO, cursor tie/20+ page, same event readAt preservation, single replay, bulk 0/200/201+, cutoff new event, concurrency + complete replay, count Home parity, expired equality, expired invite before/after worker, correct active/resolved/forbidden targets, announcement PUBLISHED vs DRAFT/CANCELLED/foreign, reminder strict boundary+completed seat+retry |
| Rules | direct notifications, announcement and api_operations reads/writes/list by mobile owner/foreign denied; no producer/award permission change |
| Flutter unit/widget/router | UI-NOTIF-TC-001–009,014–018 (in-app only); real badge 99+, scroll/empty/loading/error, read-before-target, PENDING count, one active request, no stale UID, unauthorized/direct URL, expiry, existing route, 320dp/2.0 and long announcement |
| integration_test/notifications_flow_test.dart | demo actual two verified accounts; create friend invitation through existing UI/API, target's Home unread, notifications list real invite, row→read+correct detail, return → count updates; actual deterministic profile/announcement fixture to exercise markAll + plain-text detail, cross-UID isolation and no fake UI data. Backend failure/201+ and exact reminder time tested via injected clock, no real-hour wait. |

Use existing demo seeds; only test fixture may create sample notifications/announcements with actual schema/owner, label test data in evidence. User wants speed: during development only changed/impacted unit/widget/backend tests, no repeated full device suite. Add profile-preserving --suite notifications to scripts/check_emulator.sh; full Android CI 7 suites auth,home,practice,duel,ranked,profile,notifications, existing six jobs/gates and coverage unchanged. No local full Android repeat. iOS final behavior SHA once only notifications suite; rerun impacted suite on regression/fix, no unrelated iOS runs or duplicate builds. Final static/unit/backend Rules+integration + CI mandatory; actual results not simulated. Use prior 90-second specific slow integration test limit already in main; no arbitrary blanket timeout expansion/skip. Git diff --check; python3 -m unittest discover -s scripts -p test_check_docs.py; python3 scripts/check_docs.py --base 27384331e3a13fd407b60c9fb10399a86fb84dd3 --head <tested SHA>. Update README/PDD-08/PDD-09 with truthful scope/test counts/exit/CI SHA. Screenshots list/unread+detail from final iOS run where possible. No repeated screenshots/build for cosmetic-only documentation.

Feature branch commit and PR to main, owner merges. No live service or pushing to main. Record required narrow helper changes; stop only meaningful product/security/contract/dependency/cost blocker. Report concise PR, working behavior, real tests, deviations, remaining scope. Push delivery only after owner exact execution instruction; no self-selected next task.
