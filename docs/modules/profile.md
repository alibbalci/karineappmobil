# Profil ve İstatistikler — Modül Gereksinimleri

| Alan | Değer |
|---|---|
| Doküman kimliği | MOD-PROFILE |
| Sürüm | 0.6 |
| Durum | DRAFT — temel profil ve istatistik kararları onaylandı; teknik sözleşmeler açık |
| Referanslar | PDD-01, MOD-AUTH, MOD-HOME, MOD-PRACTICE, MOD-DUEL, MOD-LEAGUE, Karine.html |

## 1. Amaç

Kullanıcıya kendi hesap bilgilerini, çalışma performansını, düello geçmişini, lig durumunu ve ilerleme göstergelerini erişilebilir şekilde sunmak.

## 2. Onaylanan profil kapsamı

| Kimlik | Gereksinim |
|---|---|
| FR-PROFILE-001 | Kullanıcı profil ekranında kendi görünen adı, kullanıcı adı, lig, unvan ve performans özeti bilgilerini görebilmelidir. |
| FR-PROFILE-002 | Kullanıcı ayrıntılı bireysel çalışma istatistiklerini (toplam soru, doğru, yanlış, boş, başarı oranı, ders bazlı performans) görebilmelidir. |
| FR-PROFILE-003 | Kullanıcı düello istatistiklerini ve galibiyet, beraberlik, mağlubiyet sayılarını görebilmelidir. |
| FR-PROFILE-004 | Arkadaş ve lig düello istatistikleri ayrı türler olarak gösterilmelidir. |
| FR-PROFILE-005 | Kullanıcı önceki bireysel oturumların geçmişine ve izinli sonuç incelemesine ulaşabilmelidir. |
| FR-PROFILE-006 | Kullanıcı önceki düelloların geçmişine ve izinli sonuç incelemesine ulaşabilmelidir. |
| FR-PROFILE-007 | Kullanıcı unvan, rozet ve çalışma serisi (streak) ilerlemesini görebilmelidir. |
| FR-PROFILE-008 | Kullanıcı kendi profil/hesap ayarlarına ulaşabilmelidir. |

Prototipte görülen soru, doğruluk, düello, unvan yolculuğu ve rozet vitrini bu gereksinimlerin görsel referansıdır. Ekranlarda gerçek kullanıcı verisi kullanılır; prototip sayıları sabit değer değildir.

## 3. Diğer modül kararları ile bağlantı

- Bireysel oturum başarısı = doğru / gerçek toplam soru × 100; yanlışlar doğruları götürmez.
- Ders ilerlemesinde farklı doğru/yanlış cevaplanan soru kimlikleri bir kez sayılır; tekrar ve boş cevaplar ilerlemeyi artırmaz.
- Tamamlanmış bireysel oturumların sonuçları geçmişe kaydedilir. Sonlandırılan oturumlarda geçerli şekilde kaydedilen önceki cevaplar istatistikte kalır.
- FRIENDLY ve RANKED düello kararları ayrı, LP yalnız RANKED sonuçlarına bağlıdır.
- Kullanıcı adı ilk sürümde değiştirilemez; çıkış, doğrulama ve hesap silme kuralları MOD-AUTH'tan gelir.
- Kullanıcı kendi özel istatistiklerine erişir; herkese açık alanlar Bölüm 6 ile sınırlıdır.

## 4. Ekran adayları

- Profil özeti.
- Ayrıntılı çalışma ve düello istatistikleri.
- Bireysel test geçmişi.
- Düello geçmişi.
- Rozet vitrini / unvan ilerlemesi.
- Profil ve hesap ayarları.

Bunlar onaylı profil kapsamına ait ekran adaylarıdır. UI/UX aşamasında gerçekten bağımsız rotalara sahip ekranlar kesinleştirilir.

## 5. İstatistik metrikleri — onaylanan kurallar

| Kimlik | İş kuralı |
|---|---|
| BR-PROFILE-001 | Bireysel toplam soru = kaydedilmiş doğru + yanlış + boş cevap sayısı. |
| BR-PROFILE-002 | Bireysel başarı oranı = doğru cevap sayısı / bireysel toplam soru sayısı × 100. |
| BR-PROFILE-003 | Ders ilerlemesi = ilgili derste cevaplanmış benzersiz soru sayısı / toplam mevcut soru sayısı × 100. Tekrar cevaplar ilerlemeyi ikinci kez artırmaz, boş cevaplar ilerlemeye dahil edilmez (MOD-HOME). |
| BR-PROFILE-004 | Daha önce cevaplanan bir sorunun yeni bir bireysel oturumda geçerli olarak cevaplanması bireysel istatistiklere eklenir; aynı cevabın tekrar senkronize edilmesi ayrı cevap sayılmaz. |
| BR-PROFILE-005 | Toplam düello = galibiyet + beraberlik + mağlubiyet; sonuçlanan hükmen galibiyet/mağlubiyetler bu sınıflarda yer alır ve ayrıca işaretlenir. |
| BR-PROFILE-006 | Düello kazanma oranı = galibiyet / toplam sonuçlanmış düello × 100. |
| BR-PROFILE-007 | İptal edilmiş düellolar galibiyet, beraberlik veya mağlubiyet olarak sayılmaz. |
| BR-PROFILE-008 | Bireysel ve düello istatistikleri ayrı tutulur; birbirinin toplamlarına eklenmez. |

Sıfır payda durumunda yüzde hesaplanmaz; uygun empty-state ve UI gösterim kuralı belirlenmelidir. Bireysel istatistiklerde tamamlanmamış oturumların geçerli kayıtlı cevaplarının korunması MOD-PRACTICE kuralına bağlıdır.

| Test kimliği | Senaryo | Beklenen sonuç |
|---|---|---|
| TC-PROFILE-001 | Bireysel 6 doğru, 3 yanlış, 1 boş | Toplam 10, başarı %60. |
| TC-PROFILE-002 | Kullanıcı aynı soruyu iki farklı oturumda cevapladı | Bireysel toplamda iki kayıt; benzersiz ders ilerlemesinde bir soru. |
| TC-PROFILE-003 | Aynı cevap tekrar senkronize edildi | İstatistik ikinci kez artmaz. |
| TC-PROFILE-004 | 4 galibiyet, 1 beraberlik, 5 mağlubiyet | Toplam 10 düello, kazanma oranı %40. |
| TC-PROFILE-005 | Davet iptal edildi | Galibiyet/beraberlik/mağlubiyet toplamı değişmez. |
| TC-PROFILE-006 | Bir lig düellosu hükmen kazanılır | Galibiyet içinde sayılır ve hükmen sonucu olarak ayırt edilir. |
| TC-PROFILE-007 | Düello tamamlandı | Düello istatistikleri güncellenir, bireysel soru toplamına düello cevapları eklenmez. |

## 6. Profil ayarları, gizlilik, geçmiş ve çalışma serisi — onaylanan kurallar

| Kimlik | Gereksinim / iş kuralı |
|---|---|
| FR-PROFILE-009 | Kullanıcı kendi ad ve soyadını düzenleyebilir. |
| FR-PROFILE-010 | Kullanıcı profil fotoğrafı ekleyebilir veya varsayılan avatar kullanabilir. |
| BR-PROFILE-009 | Kullanıcı adı ilk sürümde değiştirilemez (MOD-AUTH). |
| BR-PROFILE-010 | Diğer kullanıcılara gösterilebilecek profil alanları kullanıcı adı, avatar, lig ve unvan ile sınırlıdır. |
| BR-PROFILE-011 | E-posta ve kişisel istatistikler kullanıcıya özeldir; başka standart kullanıcılar erişemez. |
| BR-PROFILE-012 | Bireysel oturum ve düello geçmişi en yeni kayıttan en eskiye sıralanır. |
| BR-PROFILE-013 | Çalışma serisi (streak) için bir takvim gününde en az bir boş olmayan geçerli soru cevabı verilmelidir. |
| BR-PROFILE-014 | Bireysel çalışma veya düello içerisindeki geçerli boş olmayan cevaplar çalışma serisine katkı sağlayabilir. Bir gün içinde birden fazla cevap seriye birden fazla gün eklemez. |
| BR-PROFILE-015 | Bir takvim günü çalışma şartı sağlanmazsa kesintisiz seri sona erer. Sonraki uygun günde yeni seri başlar. |
| BR-PROFILE-016 | Çalışma serisi gün sınırı Türkiye saatiyle 00.00'dır (Europe/Istanbul). |

Profil güncellemeleri yalnız hesap sahibinin izinli alanlarına uygulanır. Kullanıcı adı, rol, lig, unvan, LP ve hesaplanan metrikler sıradan profil düzenleme işlemiyle değiştirilemez. Fotoğraf/Storage sözleşmesi PDD-06 Bölüm 7, profil validasyonu Bölüm 3; ham Firestore kişisel belge ve doğrudan published Storage okuma kapalıdır. Onaylanan gün atfı: çevrimdışı bireysel cevap sunucunun ilk kabul ettiği Türkiye takvim gününe yazılır. Sonradan iptal edilen düellodaki güvenilir kabul edilmiş boş olmayan cevap günlük seri katkısını korur; LP, galibiyet/mağlubiyet, farklı doğru, unvan veya doğruluğa dayalı rozet kazanımı oluşturmaz. Günlük seriye dayalı rozet hariçtir. PDD-11 Bölüm 9.6. Aktif pratikte daha sonra hatalı olduğu için değerlendirme dışı bırakılan cevabın istatistik katkısı çıkarılsa da önceden kazanılmış günlük seri, unvan ve rozet korunur (PDD-11 Bölüm 12.7).

| Test kimliği | Senaryo | Beklenen sonuç |
|---|---|---|
| TC-PROFILE-008 | Kullanıcı geçerli ad/soyadla kendi profilini günceller | İzinli alanlar güncellenir. |
| TC-PROFILE-009 | Kullanıcı profil düzenlemesiyle kullanıcı adı veya LP değiştirmeye çalışır | Yetkisiz alanlar değişmez. |
| TC-PROFILE-010 | Başka kullanıcı izinli callable profil DTO alır | Yalnız izinli alanlar döner; e-posta ve özel istatistikler gösterilmez. |
| TC-PROFILE-011 | Birden fazla geçmiş kaydı oluşur | En yeni kayıt ilk sıradadır. |
| TC-PROFILE-012 | Kullanıcı aynı gün 10 geçerli boş olmayan cevap verir | Seriye en fazla bir gün katkı. |
| TC-PROFILE-013 | Kullanıcı yalnız boş cevaplar verir | O gün seri şartı sağlanmaz. |
| TC-PROFILE-014 | Ardışık 3 günde geçerli cevap var | Seri 3 gün. |
| TC-PROFILE-015 | Bir takvim günü atlanır, sonraki gün geçerli cevap verilir | Yeni seri 1 gün. |
| TC-PROFILE-016 | Kullanıcı aynı gün hem bireysel hem düello cevabı verir | Seri yalnız bir günlük katkı alır. |

## 7. Açık kararlar

- Sıfır payda gösterimi, yüzde yuvarlama ve istatistik veri sözleşmesi.
- Hükmen/iptal düello durumlarının geçmişteki kesin filtre ve ekran metinleri.
- Çevrimdışı senkronizasyon ve güvenilir günlük zaman atama kuralı.
- Profil fotoğrafı güvenliği, boyut/tür, veri alanları ve validasyon mesajları.
- Geçmiş listelerinde tarih eşitliği, filtreler, sayfalama ve soru inceleme rotaları.
- Rozet ve unvan kazanım kuralları; ayrı modül.
- Yetkilendirme, veri sözleşmesi ve detaylı testler.

Bu doküman uygulama başlatma izni vermez.

### PDD-06 güvenlik uyumu

Profil, istatistik, geçmiş ve avatar yalnız ilgili yetkili callable DTO ile. Avatar begin/upload/commit ve getProfileAvatar PDD-06 7; özel özet bellek 15 dk, avatar 5 dk. Silinen rakip için eski kullanıcı ID/isim/avatar/kişisel skor yok; izinli kendi geçmiş sonucu PDD-06 5.4 retainedResult ile korunur.
