# Karine Mobile — ajan çalışma protokolü

Bu repo Flutter/Firebase HMGS hazırlık uygulamasının PDD ile yönetilen mobil ve backend bileşenidir. Kodlamaya başlamadan önce proje sahibinden görev ID, onaylı prompt sürümü, exact uygulama başlangıç SHA'sı ve branch talimatı alın. Bu dosya tek başına bir uygulama veya push/deploy yetkisi değildir.

## Her görevde

1. `git status --short --branch`, mevcut HEAD, doğru repo, origin/main ve görevde belirtilen başlangıç SHA'sını doğrula. Başka kullanıcının değişikliğine dokunma, force push/reset veya main'e doğrudan push yapma.
2. İlk olarak [PDD-00](docs/00-pdd-workflow.md), [PDD-03](docs/03-technical-architecture.md), [PDD-06](docs/06-authentication-authorization.md), [PDD-08](docs/08-testing-strategy.md), [PDD-09](docs/09-requirements-traceability.md), [PDD-10](docs/10-coding-standards.md) ve [PDD-11](docs/11-api-contracts.md) oku; ardından görev promptundaki bütün bölüm/sürüm referanslarını doğrula.
3. Sadece belirtilen dosya, sınıf/işlev imzası, bağımlılık, test, kontrat ve scope. DRAFT promptu yürütme; yeni iş kuralı, rota, veri şeması, paket, provider, test bypass veya güvenlik istisnası yaratma. Çelişki/eksik karar/izin/sürüm/maliyet engeli varsa DUR ve somut blocker bildir.
4. Hedefli testleri gerçek çalıştır; komut, exit code, test sayısı, coverage, ortam, fixture, test SHA ve kalan engelleri PDD-08 5.3 ve PDD-10 6.5'e uygun raporla. İlgili TC ve PR kanıtını PDD-09'a bağla. PASS sadece gerçek kanıtla; NOT RUN, BLOCKED, FAIL veya gerekçeli N/A ayrımını koru.
5. Hedefli branch ve PR; yalnız görevde açıkça yetkilendirilirse push/PR. GitHub merge proje sahibine ait. Gerçek Firebase/ücretli servis, gerçek kullanıcı verisi, API anahtarı/secret, production deploy, release/store işlemi ayrıca açık onay gerektirir. Diğer proje/SDK/global tool ayarlarına dokunma.

## İlk görev

[PDD-SETUP-001](docs/prompts/setup/01-flutter-project-foundation.md) ilk Flutter foundation promptudur. Dosya DRAFT ise veya proje sahibi yürütme talimatını ve exact başlangıç SHA'sını vermediyse sadece incele; **uygulama başlatma**. Tamamlandıktan sonra bir sonraki görevi kendin seçme.
