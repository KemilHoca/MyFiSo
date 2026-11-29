# ADR-0013: Sağlayıcıdan bağımsız e-posta gönderimi

- Status: Accepted
- Date: 2026-11-29
- Decision owner: Project Owner
- Related requirements: `docs/01_PRODUCT_REQUIREMENTS.md` §5 (e-posta doğrulama, güvenlik bildirimleri); `docs/02_TECHNICAL_SPECIFICATION.md` §11 ("E-mail notification service; provider to be selected after research"), §12 (sağlayıcı bağımsızlığı); ADR-0004; ilk mimari inceleme raporu §11-D17

## Context
`v0.1`'de e-posta doğrulama, parola sıfırlama ve güvenlik bildirimleri için e-posta gerekiyor. Spesifikasyon sağlayıcının araştırmadan sonra seçilmesini istiyor. Self-hosted kurulumlar kendi sağlayıcılarını kullanabilmeli.

## Decision
- **Uygulama kodu tek bir e-posta gönderim arayüzü kullanır.** Somut sağlayıcı yapılandırmayla seçilir; kod sağlayıcıya özel API kullanmaz.
- E-postalar ADR-0004'teki pg-boss kuyruğu üzerinden worker'da gönderilir; yeniden deneme ve hata kaydı kuyrukta yapılır.
- Yerel geliştirme ve CI'da gerçek e-posta gönderilmez; sahte bir SMTP sunucusu (Mailpit) kullanılır.
- **Resmî hizmetin sağlayıcısı `v0.1` içinde seçilir.** Adaylar (Postmark, Amazon SES, Resend, kendi SMTP sunucusu) maliyet, teslim edilebilirlik, veri konumu ve taşınabilirlik açısından karşılaştırılıp Owner'a sunulur.
- E-posta içeriğinde ve loglarda şarkı adı, söz, prompt veya kütüphane içeriği yer almaz.

## Options considered
- **Arayüz + sonradan seçilen sağlayıcı (seçildi):** Taşınabilirlik ve self-hosting uyumu.
- **Doğrudan tek bir sağlayıcının SDK'sı:** Daha hızlı başlangıç, ama sağlayıcıya bağımlılık ve self-hosted kurulumlarda sorun.

## Consequences
- **Olumlu:** Sağlayıcı değişikliği yalnızca yapılandırma ve bir adaptör gerektirir.
- **Olumsuz:** Sağlayıcıya özel özellikler (şablon yönetimi, gelişmiş analitik) kullanılmaz.
- **Maliyet:** Sağlayıcı seçimi sırasında Owner'a sunulur.

## Implementation notes
- `v0.1`'de Mailpit, Compose geliştirme dosyasına eklenir; yalnızca `127.0.0.1`'e bağlanır.
- Sağlayıcı kimlik bilgileri yalnızca ortam değişkeni veya secret manager'da tutulur.

## Review triggers
- Seçilen sağlayıcının teslim edilebilirliği, fiyatı veya veri işleme koşulları kabul edilemez hale gelirse.
