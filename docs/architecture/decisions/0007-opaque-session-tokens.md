# ADR-0007: Sunucuda kaydı tutulan opak oturum token'ları

- Status: Accepted
- Date: 2026-11-29
- Decision owner: Project Owner
- Related requirements: `docs/01_PRODUCT_REQUIREMENTS.md` §5 (oturum listesi ve kapatma); `docs/02_TECHNICAL_SPECIFICATION.md` §6 ("Session rotation, revocation ve güvenli token saklama tasarımını Claude önermeli"); ilk mimari inceleme raporu §9, §11-D4

## Context
Kullanıcı açık oturumlarını görebilmeli ve tek tek kapatabilmeli. Çalınan bir oturum hemen geçersiz kılınabilmeli. Web ve native istemciler token'ları farklı yerlerde saklamak zorunda: web'de SecureStore yok, native'de cookie yönetimi güvenilir değil.

## Decision
- **Oturumlar opak token'dır.** Token rastgele üretilir (en az 256 bit) ve kendi içinde bilgi taşımaz. Veritabanında yalnızca token'ın hash'i saklanır, token'ın kendisi saklanmaz.
- Her oturum kaydı cihaz/tarayıcı özeti, oluşturulma ve son etkinlik zamanını tutar. "Açık oturumlarım" listesi ve tekil kapatma bu kayıtlardan çalışır.
- **Saklama:**
  - Web: `HttpOnly`, `Secure`, `SameSite=Lax` cookie ve durum değiştiren isteklerde CSRF token.
  - Native: uzun ömürlü yenileme token'ı SecureStore'da, kısa ömürlü erişim token'ı yalnızca bellekte.
- **Rotation:** Her yenilemede yeni token verilir. Eski bir yenileme token'ı yeniden kullanılırsa o oturum zincirinin tamamı iptal edilir ve bir güvenlik olayı kaydedilir.
- **Seçilmeyen:** JWT tabanlı erişim + yenileme token'ı.

## Options considered
- **Opak token (seçildi):** Anında iptal, doğal oturum listesi, daha az kriptografik yapılandırma hatası riski. Bedeli: her istekte bir veritabanı (ya da önbellek) sorgusu.
- **JWT:** Sunucuda sorgu gerektirmez, ama süresi dolmadan iptal etmek için yine bir engel listesi gerekir. Oturum listesi ayrıca tutulmalıdır; JWT'nin avantajı bu projede ortadan kalkar.

## Consequences
- **Olumlu:** Spesifikasyondaki oturum listesi, kapatma ve rotation gereksinimleri doğrudan karşılanır.
- **Olumsuz:** Her kimlikli istekte oturum sorgusu yapılır. Beklenen ölçekte (yüzler ile binler arası kullanıcı) bu PostgreSQL için sorun değildir; ölçüm gerekirse önbellek eklenir.
- **Güvenlik:** Veritabanı sızsa bile token hash'leri oturum açmaya yetmez. Token'lar loglara yazılmaz.
- **Offline:** Çevrimdışıyken kütüphane erişimi oturum token'ına değil yerel kasanın kilit durumuna bağlıdır (bkz. ADR-0009).

## Implementation notes
- `v0.1`'de `identity` modülünde uygulanır.
- Boşta kalma ve mutlak oturum süreleri `v0.1` planında somut değerlerle önerilip Owner'a sunulur.
- Parola hash'leme (Argon2id), TOTP ve kurtarma kodları bu ADR'nin konusu değildir.

## Review triggers
- Oturum sorgusu ölçülebilir bir performans sorunu yaratırsa.
- Üçüncü taraf istemcilere API açılması gündeme gelirse (şu an `v1.0.0` kapsamı dışında).
