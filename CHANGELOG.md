# Değişiklik günlüğü

Bu dosya [Keep a Changelog](https://keepachangelog.com/tr-TR/1.1.0/) biçimini izler. Sürüm numaraları [SemVer](https://semver.org/lang/tr/) kurallarına göre verilir.

## [Unreleased]

### Eklendi

- `v0.1` ve `v0.2` öncesi mimari kararlar: ADR-0007 – ADR-0013 (oturum modeli, yerel depolama, logout sonrası kilit açma, sync motoru, cihazdaki veri kapsamı, E2EE kapsamı, e-posta gönderimi).
- Ürün uygulaması için EAS Android önizleme derlemesi (`preview` profili, APK). Uygulamanın cihazda açıldığını Owner doğruladı; `v0.0.1`'den taşınan kabul kriteri kapandı.
- Yapılandırılmış JSON log (`nestjs-pino`); parola, token, cookie, `Authorization` ve e-posta alanları maskelenir.
- E-posta gönderimi: SMTP adaptörü, TR/EN şablonlar, pg-boss `mail.send` kuyruğu; geliştirmede ve CI'da Mailpit.
- Değiştirilemez `audit_log` ve `security_event` tabloları; ilk Prisma migration'ları; CI'da test kapsamı raporu.
- `packages/domain`: API ve uygulamanın ortak doğrulama şemaları, tipleri ve hata kodları.
- Kayıt (Argon2id, en az 8 karakter, yaygın parola reddi), e-posta doğrulama, giriş/çıkış ve parola sıfırlama. Kayıt ve sıfırlama, hesabın var olup olmadığını belli etmez.
- Oturumlar (ADR-0007): web'de `HttpOnly` cookie + CSRF koruması, native'de kısa ömürlü erişim token'ı ve her yenilemede değişen refresh token; eski refresh token'ın tekrar kullanımı oturumu kapatır.
- IP bazlı istek sınırı ve hesap bazlı artan süreli giriş kilidi.
- TASLAK Kullanım Koşulları ve Gizlilik Politikası; kabul edilen sürümlerin kaydı ve sürüm değişince yeniden onay.
- Tehdit modeli belgesi (`docs/security/threat-model.md`).
- İki adımlı doğrulama (TOTP, RFC 6238): QR kodu veya elle girilen anahtarla kurulum, girişte ikinci adım, tek kullanımlık 10 kurtarma kodu, tekrar kullanılan kodların reddi. Owner ve Admin için zorunlu.
- Kritik işlemlerden önce yeniden doğrulama (son 10 dakika içinde parola veya 2FA kodu).
- Owner bootstrap: sunucu komutu `owner:bootstrap-code` tek kullanımlık bir kod üretir; Owner kodu uygulamada girer ve 2FA kurmadan devam edemez.
- Owner 2FA kurtarması: sunucu komutu `owner:reset-2fa --confirm` (ADR-0014).
- 2FA açma/kapatma, kurtarma kodu kullanımı ve yenilenmesi, Owner rolü ve 2FA sıfırlaması için güvenlik e-postaları.
- Uygulamada Güvenlik ekranı.
- Profil: benzersiz kullanıcı adı (Türkçe harfler ASCII'ye çevrilir, ayrılmış adlar reddedilir), görünen ad, biyografi, en fazla 5 sosyal bağlantı ve uygulama/e-posta dili. Profil yalnızca hesap sahibine görünür.
- E-posta değiştirme: yeni adrese onay bağlantısı, eski adrese istek ve sonuç bildirimi.
- Uygulama içinden parola değiştirme; diğer cihazlardaki oturumlar kapatılır.
- Oturum listesi (cihaz/tarayıcı ve son etkinlik), tekil oturum ve diğer tüm oturumları kapatma.
- Hesabı geçici kapatma (tekrar girişte açılır) ve 14 günlük iptal süreli kalıcı silme; süre dolunca worker hesabı siler.
- Yeni cihazdan giriş, parola ve e-posta değişikliği, hesap kapatma/açma ve silme için güvenlik e-postaları.
- Worker'da zamanlanmış işler: silinecek hesaplar (15 dakikada bir) ve biten oturumlarla kullanılmış tek kullanımlık kodların temizliği (günlük).
- E-posta sağlayıcısı karşılaştırması ve önerisi (D17, `docs/architecture/research/`); Android cihaz veya emülatörde test rehberi (`CONTRIBUTING.md`).

### Değişti

- Giriş yanıtı artık `status` alanı taşır (`authenticated` veya `mfa_required`).
- `MeResponse` yeni alanlar içerir: `username`, `deletionScheduledFor`. Silme bekleyen hesapta API, oturum, çıkış ve iptal dışındaki istekleri `ACCOUNT_DELETION_PENDING` ile reddeder.
- Expo SDK 58 yama sürümleri birlikte güncellendi (`expo install --fix`): `expo` 58.1.3, `expo-router` 58.1.0, `react-native` 0.88.2, `react-native-screens` 4.31.0 ve ilgili modüller. `@react-native/metro-config` 0.88.2'ye sabitlendi.
- `nodemailer` 10.6.6 (bir e-postanın eklerinin sonraki e-postalara karışması dahil hata düzeltmeleri).

### Güvenlik

- `cross-spawn` 7.1.2: Windows'ta komut ve argüman enjeksiyonu açıkları (GHSA-ghv9-86vm-4v8m, GHSA-m6qr-m48x-3xhh, GHSA-w3gc-668g-rf8f).
- `minimatch` 11.0.10: düşük önem dereceli önbellek açığı.

## [0.0.1] - 2026-11-29

Teknik temel sürümü. Kullanıcıya yönelik bir ürün özelliği içermez.

### Eklendi

- pnpm 12 workspaces monorepo, Node 24 LTS, TypeScript strict, ESLint, Prettier ve Vitest yapılandırması.
- NestJS 12 API iskeleti: `/api/v1/health`, `/api/v1/health/ready` (veritabanı kontrolü), OpenAPI belgeleri, helmet güvenlik başlıkları ve zod ile ortam değişkeni doğrulaması.
- Prisma 7 + PostgreSQL 18 bağlantısı ve pg-boss worker iskeleti.
- API ve worker için tek Docker imajı (root olmayan kullanıcı) ve Docker Compose geliştirme ortamı.
- Expo SDK 58 uygulama kabuğu: Expo Router, Türkçe/İngilizce dil desteği, marka renkleri ve açık/koyu tema.
- GitHub Actions CI: lint, typecheck, test (gerçek PostgreSQL ile), build, API Docker imajı, gitleaks ve dependency review.
- Depo yönetişimi: AGPL-3.0 lisansı, SECURITY.md, CONTRIBUTING.md, CODEOWNERS, issue ve PR şablonları, Dependabot.
- Mimari inceleme raporu, ADR-0001 – ADR-0006, platform spike raporu ve teknik borç kaydı.

### Güvenlik

- `effect` paketindeki GHSA-7589-6fvf-x4pw açığı pnpm override ile kapatıldı (TD-1).

### Bilinen eksikler

- Ürün uygulaması Android'de derlenip çalıştırılmadı; yalnızca spike uygulaması Android 16'da doğrulandı. `v0.1`'in ilk işi.
- iOS'ta hiçbir test yapılmadı (cihaz ve Apple Developer üyeliği yok, D16).
- Web şifreli depo spike'ı yalnızca Chromium'da çalıştırıldı; Safari ve Firefox `v0.2` kabul kriteri.
- Teknik borç kalemleri için: [docs/TECH_DEBT.md](docs/TECH_DEBT.md).

[Unreleased]: https://github.com/KemilHoca/MyFiSo/compare/v0.0.1...HEAD
[0.0.1]: https://github.com/KemilHoca/MyFiSo/releases/tag/v0.0.1
