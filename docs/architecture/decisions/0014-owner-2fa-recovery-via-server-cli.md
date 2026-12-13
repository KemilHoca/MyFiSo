# ADR-0014: Owner 2FA kurtarması sunucu CLI'ı ile

- Status: Accepted
- Date: 2026-12-13
- Decision owner: Project Owner
- Related requirements: `docs/01_PRODUCT_REQUIREMENTS.md` §5 (Owner ve Admin için zorunlu 2FA), §6 ("Owner kurtarma prosedürü tasarlanır"); `docs/02_TECHNICAL_SPECIFICATION.md` §6; `docs/security/threat-model.md` T11, T12; ADR-0007

## Context
Owner ve Admin hesaplarında TOTP 2FA zorunludur. Owner hem telefonunu (authenticator uygulaması) hem de kurtarma kodlarını kaybederse kurulumun en yetkili hesabına erişim tamamen kaybolur. PRD bir Owner kurtarma prosedürü tasarlanmasını istiyor.

## Decision
- **Owner'ın 2FA'sı yalnızca sunucuda çalıştırılan bir CLI komutuyla sıfırlanabilir.** Komut API'nin Docker imajında bulunur ve sunucuya kabuk erişimi gerektirir. HTTP üzerinden tetiklenemez.
- **Sıfırlama şunları yapar:**
  - Owner'ın TOTP anahtarını ve kalan kurtarma kodlarını siler.
  - Owner'ın bütün oturumlarını kapatır.
  - `audit_log`'a bir kayıt ve `critical` önemde bir güvenlik olayı yazar.
  - Owner'a "2FA sıfırlandı" e-postası gönderir.
- **Parola değişmez.** Owner bir sonraki girişte parolasıyla girer ve 2FA'yı yeniden kurmadan başka bir işlem yapamaz (zorunlu 2FA kuralı).
- **Kapsam yalnızca Owner'dır.** Normal kullanıcıların ve Admin'lerin 2FA sıfırlaması, kimlik doğrulama prosedürüyle birlikte yönetim paneli fazında (`v0.6`) ayrıca karara bağlanır. O zamana kadar kullanıcılar kurtarma kodlarıyla geri döner.

## Options considered
- **Sunucu CLI'ı ile sıfırlama (seçildi):** Sunucu erişimi zaten en yüksek güven seviyesidir; bu yetkiye sahip biri veritabanını doğrudan değiştirebilir. Komut yeni bir saldırı yolu açmaz, aynı işi kayıtlı ve bildirimli yapar.
- **Yalnızca kurtarma kodları:** Daha katı. Kodlar da kaybolursa tek yol veritabanını elle düzeltmektir; bu da aynı işi kayıt ve bildirim olmadan yapmak demektir.
- **İkinci bir "acil durum" Owner hesabı:** Saldırı yüzeyini büyütür; tek Owner modeliyle çelişir.

## Consequences
- **Olumlu:** Owner, sunucu erişimi olduğu sürece hesabını her zaman kurtarabilir; işlem iz bırakır ve Owner'a bildirilir.
- **Olumsuz:** Sunucu kabuk erişimi ele geçirilirse saldırgan Owner'ın 2FA'sını kaldırabilir. Ancak hesaba girmek için Owner'ın parolası yine gerekir ve Owner e-postayla uyarılır.
- **Güvenlik:** Sunucu erişim bilgileri (SSH anahtarları, bulut hesabı) Owner hesabı kadar korunmalıdır. Bu, production ortamı kurulurken (`v0.6`) işletim belgesine yazılır.
- **Bakım:** Komut otomatik testlerle kapsanır.

## Implementation notes
- Komut: `node dist/cli.js owner:reset-2fa` (Docker'da `docker compose exec api node dist/cli.js owner:reset-2fa`).
- Owner bootstrap komutu (`owner:bootstrap-code`) aynı CLI'da bulunur.
- Sıfırlama e-postası, Owner'ın kayıtlı e-posta adresine gider; adres CLI'dan değiştirilemez.

## Review triggers
- Birden fazla Owner veya Owner devri gerektiğinde.
- Yönetim paneli ve destek süreçleri tasarlandığında (`v0.6`).
- Donanım güvenlik anahtarı (WebAuthn/passkey) desteği eklendiğinde.
