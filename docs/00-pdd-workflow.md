# 00 — PDD Çalışma ve Git Süreci

| Alan | Değer |
|---|---|
| Doküman kimliği | PDD-00 |
| Sürüm | 0.4 |
| Durum | DRAFT |
| Kapsam | Karine Mobile ve Firebase entegrasyonu |

## 1. Amaç

PDD yaklaşımı, yapay zekâ destekli geliştirmeyi rastgele komutlardan çıkararak sürümlenmiş gereksinimler, tasarım kararları, açık görev tanımları ve doğrulanabilir kabul kriterleri üzerinden yönetir. Farklı ajanlardan birebir aynı kaynak kodu beklenmez; belirlenen veri sözleşmelerine, katman sınırlarına, iş kurallarına ve kabul testlerine uygun eşdeğer davranış beklenir.

Dokümanlar koddan önce hazırlanır. Belirsiz veya çelişkili bir gereksinim, ajan tarafından sessizce tamamlanmaz. Kullanıcı kararı gerektiren konu kaydedilir; o konuya bağımlı uygulama başlatılmaz.

## 2. Dokümanların statüsü

- **DRAFT:** Tartışmaya açık; henüz uygulama için bağlayıcı değildir.
- **APPROVED:** Proje sahibi tarafından onaylanmış; belirtilen sürümü uygulamada referans alınabilir.
- **SUPERSEDED:** Yeni bir sürüm veya karar ile değiştirilmiş; geçmişi korur.

Bir dosyanın GitHub'da bulunması tek başına onay anlamına gelmez. Bir modülün kodlama promptu hazırlanmadan önce ilgili gereksinim, iş kuralı, veri sözleşmesi ve mimari kararların statüsü kontrol edilir.

## 3. Planlanan dokümantasyon ağacı

Aşağıdaki liste hedef organizasyondur; listelenen dosyaların bir bölümü henüz mevcut değildir.

```text
docs/
├── 00-pdd-workflow.md
├── 01-project-overview.md
├── 02-functional-requirements.md
├── 03-technical-architecture.md
├── 04-database-design.md
├── 05-ui-ux-guidelines.md
├── 06-authentication-authorization.md
├── 07-non-functional-requirements.md
├── 08-testing-strategy.md
├── 09-requirements-traceability.md
├── 10-coding-standards.md
├── 11-api-contracts.md
├── decisions/
├── modules/
│   ├── authentication.md
│   ├── home.md
│   ├── practice.md
│   ├── duel.md
│   ├── league.md
│   ├── profile.md
│   ├── achievements.md
│   ├── ai-explanation.md
│   └── system-states.md
└── prompts/
    ├── 00-prompt-template.md
    ├── project-setup.md
    ├── firebase-integration.md
    ├── authentication.md
    └── ...
```

Modül kapsamının gerektirdiği başka dosyalar sonraki onaylı kararlara göre eklenebilir.

## 4. Kimliklendirme ve izlenebilirlik

| Kimlik | Kullanım |
|---|---|
| FR-<MOD>-<NNN> | Fonksiyonel gereksinim |
| BR-<MOD>-<NNN> | İş kuralı |
| NFR-<NNN> | Fonksiyonel olmayan gereksinim |
| UI-<MOD>-<NNN> | Ekran veya ekran durumu |
| ADR-<NNN> | Mimari karar |
| PDD-<MOD>-<NNN> | Uygulama görevi/prompt |
| TC-<MOD>-<NNN> | Modül test senaryosu |
| E2E-TC-<NNN> | Kritik uçtan uca kabul senaryosu (PDD-08) |

Her uygulama görevi ilgili gereksinim ve test kimliklerini referans göstermelidir. Bir gereksinim değişirse etkilenen iş kuralları, ekranlar, veri sözleşmeleri, testler ve promptlar aynı değişiklik sürecinde gözden geçirilir.

İzlenebilirlik matrisi en az şu alanları içerir: gereksinim kimliği, doküman sürümü, görev kimliği, ilgili ekran/veri sözleşmesi, test kimliği, PR bağlantısı ve doğrulama durumu.

## 5. Her ajan için zorunlu çalışma sözleşmesi

1. Görev promptunda verilen referans dokümanları ve sürümlerini oku.
2. İzin verilen dosyaları, bağımlılıkları ve kapsam dışı işleri belirle.
3. Eksik veya çelişkili sözleşme varsa bunu raporla; kendi başına iş kuralı, veri alanı, süre, rol veya skor uydurma.
4. Mimari katmanları ve kodlama standartlarını koru.
5. Gerçek iş verisini mock veriyle değiştirme. Mock ve fixture sadece belirtilen test veya geliştirme sınırı içinde kullanılabilir.
6. API anahtarlarını ve sunucu kimlik bilgilerini mobil/web kaynak koduna yazma.
7. Belirlenmiş başarılı, başarısız ve yetkisiz senaryoları uygula.
8. Belirtilen test komutlarını çalıştır. Çalıştırılamayan veya başarısız testleri gizleme.
9. Çıktıyı değişen dosyalar, karşılanan gereksinimler, test sonuçları ve açık engeller olarak raporla.
10. Görev dışındaki refactor, yeni bağımlılık, format değişikliği, veri şeması değişikliği veya yayınlama işlemi için ayrı onay iste.

Her ajan uygulama görevi başlamadan önce başlangıç commit SHA'sı, prompt ve onaylı doküman sürümleri, lockfile, fixture ve kabul testleri ile sabitlenir. PDD-08 v1.0 Bölüm 5.4'e göre karşılaştırma istenirse iki ajan bağımsız çalışma ağacında aynı sözleşmelerle değerlendirilir; eşdeğer davranış tüm uygulanabilir testlerin iki tarafta da geçtiği gerçek kanıtla ölçülür. Her görevde iki ajan çalıştırılması şart değildir. [PDD-10 v1.0](10-coding-standards.md) Bölüm 2–6 kodlama, ortam/bağımlılık ve kalite standardı; Bölüm 6.5 Definition of Done her uygulama görevinde uygulanır.

## 6. GitHub çalışma düzeni (öneri)

Tek kalıcı entegrasyon branch'i: `main`. Geliştirme kısa ömürlü branch'lerde yapılır.

| Branch türü | Örnek | Amaç |
|---|---|---|
| docs | docs/pdd-foundation | Doküman ve kararlar |
| feature | feature/auth-login | Onaylı özellik |
| fix | fix/duel-timeout | Hata düzeltmesi |
| test | test/firestore-rules | Test kapsamı |
| chore | chore/ci-setup | Altyapı ve bakım |

- Bir branch ve PR mümkün olduğunca tek bir PDD görevine veya ilişkili görev grubuna karşılık gelir.
- Commit örnekleri: `docs: define project scope`, `feat(auth): implement email login`, `test(duel): cover expired submissions`.
- PR açıklaması görev kimliğini, prompt sürümünü, başlangıç/test SHA'sını, test ortamı/komut/sonuç kanıtını, gereksinim→TC eşlemesini ve açık engelleri içerir (PDD-08 Bölüm 5.3). Docs-only PR için kod testi N/A; henüz çalıştırılmamış aday testler NOT RUN. Doküman onayı gerçek test başarısı değildir.
- Kod PR'ları, ilgili dokümantasyon onaylanmadan uygulamaya geçmez.
- Önerilen birleştirme yöntemi squash merge; tamamlanan görev branch'i sonrasında silinir.
- `main` için doğrudan push'u kısıtlayan koruma, PDD-08 Bölüm 4.3 `pdd-gate` zorunlu kontrolü ve PR inceleme kuralları repo yetkileri elverdiğinde yapılandırılacaktır. Şu anda etkin oldukları varsayılmaz.
- Gerçek Firebase veya mağaza yayını ayrı ve açık onaylı bir aşamadır.

## 7. Aşama kapıları

1. **Analiz:** proje kapsamı, kullanıcı rolleri, iş akışları ve öğretim gereksinimleri onaylanır.
2. **Tasarım:** veri modeli, mimari, UI akışları, güvenlik ve test sözleşmeleri onaylanır.
3. **Kurulum:** repo ve CI, Flutter projesi ve Firebase ortamları tanımlanır.
4. **Uygulama:** modül bazında PDD görevleriyle test edilebilir küçük PR'lar oluşturulur.
5. **Doğrulama:** gereksinim-test-PR izlenebilirliği, rol kontrolleri, çevrimiçi entegrasyon ve platform çalışma durumu kontrol edilir.
6. **Teslim:** en az 15 anlamlı koleksiyon ve 15 farklı ekran kanıtlanır; PDD dokümanları ve uygulama tutarlı hale getirilir.

Kodun başlaması için ilk iki kapının ilgili göreve ait kısımları tamamlanmalıdır.
