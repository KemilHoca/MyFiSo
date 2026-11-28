# MyFiSo — Teknik Spesifikasyon ve Mimari Kısıtlar

**Belge statüsü:** Mimari hazırlık için gereksinimler; nihai teknoloji ayrıntıları Claude araştırması ve Owner onayıyla tamamlanacaktır.  
**Hedef:** `v0.0.1` teknik temelinden `v1.0.0` kararlı ürüne giden uygulanabilir mimari.

## 1. Teknik hedefler

- Web, Android ve iOS için ortak ürün ve mümkün olduğunca ortak kod tabanı.
- Offline-first kişisel müzik kütüphanesi.
- Güvenli kimlik doğrulama, hesap ve veri izolasyonu.
- Sürdürülebilir, modüler ve test edilebilir monolit.
- Tek VPS başlangıç dağıtımı, fakat sağlayıcı bağımsız taşınabilirlik.
- Açık kaynak ve self-hosting desteği.
- İlk sürümün ötesine geçebilecek genişletilebilirlik; ancak gereksiz erken soyutlama yok.

## 2. Teknoloji yönü — kararlaştırılmış tercihler

| Alan | Tercih |
|---|---|
| İstemci | Expo + React Native + TypeScript |
| Navigasyon | Expo Router |
| Hedef istemciler | Web, Android, iOS; web PWA |
| Backend | Node.js + TypeScript + NestJS |
| API | REST, `/api/v1`, OpenAPI/Swagger |
| Veritabanı | PostgreSQL |
| ORM | Prisma |
| Medya ve dosya depolama | S3 uyumlu Object Storage |
| Dağıtım | Docker + Docker Compose |
| CI/CD | GitHub Actions |
| Kod deposu | GitHub Public, `v0.0.1` ile birlikte |
| Lisans | GNU AGPL-3.0 |

### 2.1 Araştırılması ve önerilmesi gereken teknik ayrıntılar

Şu kararlar henüz kesinleştirilmemiştir. Claude güncel resmî dokümantasyonu inceleyip uyumluluk kanıtı ve seçenekler sunmalıdır:

- Monorepo aracı ve workspace düzeni.
- Package manager ve Node sürümü politikası.
- Queue/background worker teknolojisi; Redis/BullMQ gibi seçenekler ancak ihtiyaç ve maliyet analiziyle.
- Auth session/token modeli ve web/native secure storage yaklaşımı.
- Expo web, PWA, native dosya seçici ve MP3 ID3 okuma kütüphaneleri.
- Web ve native için şifreli yerel veritabanı tercihi.
- PostgreSQL arama, Türkçe normalizasyon ve fuzzy match çözümü.
- Push notification sağlayıcı ve web push yaklaşımı.
- E-posta sağlayıcısı.
- Turnstile native entegrasyonu.
- Image processing ve PDF/medya malware scanning.
- Monitoring, error tracking ve log altyapısı.
- S3 sağlayıcısı ve yedekleme hedefleri.
- Production deploy yöntemi ve secrets manager.

Claude bu seçimleri sessizce kilitlememeli. Önemli maliyet, güvenlik veya mimari etkisi olan kararlar ADR ve Owner onayı gerektirir.

## 3. Mimari şekil

### 3.1 Modüler monolit

İlk sürümde modüler monolit tercih edilir. Başlangıçta mikroservis mimarisine geçilmez. Alan modülleri net sorumluluklara ve bağımlılık sınırlarına sahip olmalıdır. İhtiyaç doğarsa gelecekte bağımsız servise ayrılabilecek sınırlar tasarlanır.

Muhtemel domain modülleri (kesin klasör planı Claude tarafından önerilecektir):

- Identity & Access.
- User Profile.
- Library / Songs.
- Artists.
- Albums / Releases.
- Credits.
- Rights & Licensing.
- Genres & Tags.
- Playlists / Favorites.
- Import / Export.
- Offline Sync.
- Notifications.
- Support.
- Admin / Security.
- Storage / Media.
- Audit.
- Analytics (opt-in product analytics ayrı).
- Backup / Operations.

Bu liste modül sınırlarını tartışmak içindir; her başlık için ilk günden ayrı servis veya bağımsız altyapı yaratılmayacaktır.

### 3.2 Servis ayrımı

Tek VPS üzerinde Docker Compose ile en azından aşağıdaki çalışma birimleri ayrılabilir:

- Reverse proxy / TLS termination.
- Backend API.
- PostgreSQL.
- Worker/queue bileşeni (seçilen teknolojiye göre).

Object Storage ve bağımsız backup storage VPS dışında olmalıdır. DB internetten doğrudan erişilebilir olmamalıdır. Servisler health check, restart policy ve log/metric sağlayacak şekilde hazırlanmalıdır.

### 3.3 API

- REST API.
- Prefix: `/api/v1`.
- OpenAPI/Swagger dokümantasyonu.
- Validation ve standart hata formatı.
- Rate limits.
- Pagination ve arama filtreleri.
- Idempotency gereken write/import/sync endpointleri.
- Kullanıcı ve kaynak bazlı authorization.
- API sürüm geçişi ve deprecation politikası.
- Gelecekte public third-party API, OAuth 2.0 authorization ve webhooks için uygun sınırlar; ilk sürümde üçüncü taraf erişimi açılmaz.

## 4. Veri ve domain kuralları

### 4.1 Kullanıcı sahipliği ve izolasyon

- Her kullanıcıya ait kütüphane kayıtları tenant/user scope ile izole edilir.
- Aynı hesap farklı cihazlarda çalışabilir.
- Bir cihazda birden fazla hesabın offline cache'i aynı anda bulunabilir; immutable server `user_id` ile ayrıştırılır, e-posta anahtar değildir.
- Başka bir hesap asla önceki hesabın kütüphane cache'ini göremez.
- Her sorguda server-side authorization ve ownership doğrulanır.

### 4.2 Domain ilişkileri

- Song, Artist, Album, AlbumTrack/Release relation, List, Favorite, Genre, Tag, Credit, License, LicenseEvidence gibi domain ilişkileri ayrıştırılmalı.
- Tek şarkı birden fazla albüm/single yayınıyla ilişkilendirilebilir; her albüm ilişkisi kendi track order bilgisini taşır.
- Album artist ilişkileri ve track artist ilişkileri birbirinden bağımsızdır.
- Artist ID, adından bağımsız ve kalıcıdır.
- Credits ve Rights Holders birbirinden ayrıdır.
- İlk sürüm gelişmiş yüzde sahipliği dağıtımını uygulamaz; model gelecekte genişleyebilir.
- License artist, album ve song katmanlarında bulunabilir. Alt katman override edebilir; miras ve effective value mantığı açıkça belgelenmelidir.
- Lisans değişiklik geçmişi append-only audit/history olarak korunmalıdır.
- Lisans kanıtı dosyaları ilgili hak/lisans kaydına bağlanmalıdır.
- Song versions ayrı song kayıtları olarak parent/work/group relation ile bağlanır.

### 4.3 Soft delete ve tombstones

- Trash/soft delete ve restore kuralları tanımlanır.
- Silinen/erişimi kapanan içerik, başka kullanıcıların listelerinde referans olarak kalması gereken gelecek paylaşım senaryolarını destekleyecek şekilde tasarlanabilir; bu özellik ilk sürümde public content gerektirmez.
- Hesap silme sonrası tombstone bilgisi yedek restore sürecinde silinmiş verinin geri canlanmasını önlemelidir.
- Album silme sırasında yalnızca o albüme bağlı benzersiz şarkılar Trash'e alınır; başka albüm ilişkisi olan şarkılar korunur.
- Artist ilişkisi varken artist identity hard delete yapılmaz.

## 5. Offline-first ve senkronizasyon

Offline-first MyFiSo'nun temel mimari gereksinimidir. `v1.0.0` içinde gerçek kullanıcı iş akışları çalışmalıdır.

### 5.1 Yerel saklama

- Web: uygun IndexedDB/Web Crypto yaklaşımı.
- Android/iOS: şifreli local DB ve OS secure key store (Keychain/Keystore) yaklaşımı.
- Bu teknolojilerin Expo ve hedef platformlarla uyumu Claude tarafından araştırılmalıdır; çalışmayan native API varsayılmamalıdır.
- Şarkı metadata ve sözleri otomatik cache edilebilir.
- Görseller on-demand indirilir; albüm/liste pinleme offline metadata/görsellerini saklayabilir.
- İlk sürümde ses dosyası upload veya audio playback yoktur; dolayısıyla offline audio listening yoktur.

### 5.2 Logout ve çoklu hesap

- Logout sırasında offline library verisi silinmez.
- Aktif session tokenları temizlenir; hesap kasası kilitlenir.
- Offline veriyi koruyabilmek için hesabın/device-scoped encryption key'i uygun OS secure storage içinde güvenle kalabilir; logout anahtarı yanlışlıkla yok etmemelidir.
- Veriye yeniden erişim için aynı immutable user ID'ye ait hesapla yeniden kimlik doğrulama gerekir.
- Hesap başına cache temizleme ve tüm cache'i temizleme, uygulama içi Storage Manager'dan yapılabilir.
- Pending sync varsa kullanıcı veri temizlemeden önce uyarılır.
- Hesap değiştirildiğinde farklı kullanıcı verisi açılmamalıdır.

### 5.3 Sync queue ve conflict resolution

Her yerel işlem mümkün olduğunca şu bilgilerle izlenir:

- User ID.
- Device ID.
- Operation ID / idempotency key.
- Sequence/version.
- Changed fields.
- Sync status.
- Güvenilir zaman tahmini / server time reference.

- Yerel saat tek güvenilir zaman kaynağı kabul edilmez.
- Son online server time referansı ve monotonic timing mümkün olduğunda kullanılır.
- Cihaz saati değişimi, reboot ve browser closure gibi belirsizlikler hesaba katılır.
- Farklı alan değişiklikleri merge edilir.
- Aynı alan çakışmasında en yeni güvenilir zaman kazanır (Last-Write-Wins).
- Zaman sırası belirsiz/örtüşüyorsa iki sürüm korunur ve kullanıcıya karşılaştırma seçeneği sunulur; sessiz veri kaybı olmaz.
- Silmeler tombstone ile temsil edilir; eski cihaz güncellemesi silinen kaydı diriltemez.
- Sync idempotent, retryable ve optimistic revision/version check destekli olmalıdır.
- Offline işlemler otomatik senkronize edilir; kullanıcıdan her seferinde onay istenmez.

### 5.4 Offline kapsamı

Offline: song ekle/düzenle/sil, artist/album metadata, lyrics, list operations/sorting, tags/genres, favorites ve arama. Account/password ve admin işlemleri internet gerektirir.

## 6. Kimlik doğrulama ve güvenlik

- E-posta/parola; e-posta doğrulama zorunlu.
- İlk sürümde Google/Apple OAuth login yoktur.
- Owner/Admin TOTP 2FA zorunlu; normal kullanıcı optional.
- Recovery codes.
- Session rotation, revocation ve güvenli token saklama tasarımını Claude önermeli.
- Web ve native token/cookie saklama platform bazında değerlendirilmeli.
- CSRF, XSS, CORS, SSRF, injection, authz ve file upload threat model hazırlanmalı.
- Rate limiting ve şüpheli davranış koruması.
- Cloudflare Turnstile şüpheli aktivitelerde challenge; tüm kullanıcıları veya ortak IP'leri blanket block etme.
- Server secrets yalnızca environment/secret manager; GitHub repo'ya veya logs'a yazılmaz.
- HTTPS, SSH keys, DB private network, firewall, automatic restart, health checks.
- Least privilege; Admin özel kütüphane içeriğine otomatik erişemez.
- İdari erişim audit log; gerekçe ve süre.
- CSP/headers ve dependency scanning gibi uygun web güvenlik kontrolleri.

### 6.1 Güvenlik olayları ve bildirim

Security telemetry ürün analitiğinden bağımsızdır. Şüpheli login, yetki değişikliği, dosya upload saldırısı, API abuse vb. kaydedilir. Loglara şarkı adı, söz, prompt, parola veya özel dosya içeriği yazılmaz.

## 7. Medya, depolama ve dosya işleme

- Kullanıcı başına başlangıç kotası 1 GB; Admin ayarlayabilir.
- Genel yükleme üst sınırı 10 MB; dosya türü kullanım amacına göre allowlist.
- Kullanıcı görseli giriş formatları JPG/JPEG/PNG/WebP; output WebP.
- 1:1 crop UI, pan/zoom, preview, no distortion.
- Song/album cover 1000x1000; artist/profile 512x512.
- Variant sizes: cover 128/256/1000; profile/artist uygun küçük varyantlar.
- Tüm varyantlar kota sayımına dahil.
- Lazy load, responsive asset selection, caching.
- Orijinal görsel saklanmaz; yalnızca onaylı optimize edilmiş crop saklanır.
- PDF ve image evidence için ayrı güvenli allowlist ve malware scan.
- Audio upload disabled in v1.0.
- MP3 local parsing only, upload yok.
- Export storage quota haricinde.

## 8. İçe/dışa aktarma ve veri bütünlüğü

- MP3 multi-select yerel ID3 parse; preview/edit; duplicate check.
- ZIP import için strict parser, Unicode normalization, malformed line report, manual file mapping, preview, artist creation confirmation.
- Import idempotency key / source fingerprint ve retry safety.
- JSON ve ZIP export.
- Export, all related metadata, images, lyrics, release relations, license history and evidence references/files according to user's rights/preferences.
- External music catalog compatibility future-ready; don't assume external API contracts.

## 9. Admin / operations

### 9.1 Monitoring

Admin dashboard:
- CPU/RAM/disk.
- PostgreSQL status, connections and query performance.
- API latency/error rate.
- Object Storage state.
- Active sessions/users.
- worker queue.
- logs and backup state.
- infrastructure costs.
- capacity trends and projection.

Alert defaults:
- CPU/RAM 80% warning, 90% critical when sustained 5 minutes.
- Disk 80% warning, 90% critical.
- DB connection loss immediate.
- thresholds editable; duplicate notifications deduplicated; resolved event also shown.

Capacity planning includes storage, DB connections, traffic, API/worker load and user growth. Automatic paid upgrade/scaling requires Owner approval.

### 9.2 Backup and Disaster Recovery

- Daily automated backups.
- Retain maximum 3 daily backup generations (newest 3 days).
- Manual backups supported.
- Independent backup storage separate from VPS/provider.
- Include PostgreSQL, critical configuration and Object Storage metadata/data (or verifiable snapshot strategy).
- Encrypt backup; key management separate from backup files.
- Checksums/integrity checks.
- Restore tests.
- Restore requires Owner authorization, confirmation and audit record.
- Deletion tombstones reconciled after restore.
- Optional local server may hold secondary encrypted backup; not required to be online continuously. When it is offline, next connection may resume transfer. Cloud backup remains primary independent copy.
- Backup status and manual trigger in Admin panel.
- User JSON/ZIP exports are separate from infrastructure backups.

Targets:
- **RPO:** 24 hours at initial stage.
- **RTO:** 12 hours at initial stage.
These are operational targets, not guarantees. Actual RPO depends on successful backup cadence; Claude should evaluate WAL/PITR/hourly improvements later without silently changing cost scope.

### 9.3 Costs

Track VPS, Object Storage, backups, traffic, email, external API, domain/SSL and other infrastructure costs. Monthly/yearly view, service breakdown, comparison, forecast, budget alerts, manual entry and optional provider API integration. Exact provider integration is not first-release prerequisite.

## 10. Observability and analytics separation

Three independent systems:

1. **Observability:** system and app health.
2. **Product Analytics:** anonymous, opt-in, disabled by default; user may revoke.
3. **Security Telemetry:** security events and technical errors.

Product Analytics must not contain song names, lyrics, prompt, private content, passwords or actual user files. Disabling Product Analytics does not disable security telemetry or health monitoring.

## 11. Support and notification infrastructure

- Ticket support, no live chat initially.
- In-app notification center with import/export/security/admin-system/general categories.
- Push for Android, iOS and web; user opt-in and category settings.
- Cross-device read status.
- Invalid push token cleanup.
- E-mail notification service; provider to be selected after research.
- Help/support team without blanket private library access.

## 12. Deployment, environments and portability

- Initial production on one VPS via Docker Compose.
- Staging and production separate.
- Backend, DB, worker and reverse proxy separated as appropriate.
- DB private, HTTPS public endpoints.
- Object Storage and backup outside VPS.
- Docker images versioned; migrations; health checks; rollback plan.
- DB migrations should be backward-compatible where possible (expand/contract); rollback limitations documented.
- Production deployment only with explicit Owner approval.
- CI builds and tests automatically.
- Provider-agnostic design: avoid proprietary lock-in; PostgreSQL, S3-compatible storage, Docker and environment configuration.
- Self-hosted deployment independent of official service; own user DB/storage/Owner/Admin/secrets/notifications.
- No automatic synchronization with official MyFiSo.
- Self-hosted updates manually via GitHub release/docs/scripts/migrations; no separate update service required.
- Document restore and move-to-another-provider procedures.

## 13. GitHub, open source and engineering governance

### 13.1 Repository and license

- Public from `v0.0.1`.
- AGPL-3.0.
- `.env`, secrets, signing keys, passwords and user data never committed.
- Brand/logo and official service use governed by separate trademark/brand policy.
- AGPL does not itself transfer ownership to founder; contribution agreement/CLA and copyright policy require legal review.

### 13.2 Branching and PR

- Protected `main`; no direct push/commit.
- Each feature/fix on branch.
- PR required; automated tests required; at least one authorized review.
- Security/auth sensitive changes require Owner approval.
- Merge permissions not automatically granted to Claude; Claude can prepare PR and request review; merge only within explicitly granted authority and approval policy.
- Production deployment and store release require Owner approval.

### 13.3 GitHub management

Claude may manage Issues, labels, milestones, Projects, PR drafts and progress reports within permissions. Board columns:

- Backlog.
- Planned.
- In Progress.
- In Review.
- Testing.
- Done.

Issues include bugs, feature requests, task, docs, design, translation and testing. New feature scope cannot be self-approved by Claude.

GitHub Discussions categories:
Announcements, General, Q&A, Ideas, Show and Tell, Polls. Community moderators may moderate content, but do not receive repo Owner/Admin or production access. Security vulnerabilities use a private channel.

### 13.4 Conventional Commits

Format: `<type>(<scope>): <description>`; English messages.

Types include `feat`, `fix`, `refactor`, `docs`, `test`, `chore`, and appropriate conventional types. Keep commits logically scoped. Changelog and release notes can derive from commit history.

### 13.5 ADR and documentation

Important architecture decisions recorded in `docs/architecture/decisions/` using ADR: context, problem, alternatives, choice, consequences, status, date. Docs update with relevant code changes.

Documentation includes user guide, developer guide, installation, architecture, API, database model, security, self-hosting, contribution, release, backup and restore.

## 14. Coding standards and quality gates

- TypeScript strict mode.
- ESLint + Prettier.
- Consistent naming and folder conventions.
- Avoid unnecessary `any`.
- DRY and SOLID where appropriate, not dogmatically.
- Modular, readable, testable code.
- Centralized error handling.
- Code review.
- Test strategy: unit, integration, E2E, security and cross-platform tests.
- Lint, typecheck, tests, build and appropriate security scans in CI.
- Critical/high priority bugs must be resolved before phase close.
- Maintain test coverage visibility and technical debt register.
- Each phase: summary, tests, docs, unresolved issues, architecture integrity check, ask Owner before next phase.

## 15. Accessibility, SEO and localization

- Accessibility foundation: semantic components, screen-reader labels, keyboard navigation, scalable text, contrast tokens, reduce motion. Full WCAG 2.2 AA compliance may be a later dedicated objective; don't claim achieved without audits.
- SEO is relevant only to future public pages. Private content must never be indexed. Claude should consult current official Google Search Central guidance and implement only appropriate, verified practices: page metadata, canonical URLs, sitemap/robots policy, Open Graph, structured data and multilingual SEO where suitable. No indexing for private/unlisted content.
- Turkish and English first; i18n externalized; locale-aware date/time/number/currency; fallback Turkish; RTL foundation; user content is not auto-translated.

## 16. Release channels and version policy

Release channels:
- Stable: general users.
- Beta: voluntary application/approval program.
- Nightly: developers only; hidden from normal user channel selection.

Version semantic intent:
- Major: large product/migration/API/architectural transition; e.g. `v2.0.0`.
- Minor: new features and enhancements without major compatibility break; e.g. `v1.2.0`.
- Patch: bug/security fixes; e.g. `v1.2.1`.
- Beta pre-release: proposed format `v1.2.0-beta.1`, `v1.2.0-beta.2`.
- Optional RC: `v1.2.0-rc.1`.
- Stable final: `v1.2.0`.

User explicitly wants beta builds separated from stable and increments between betas; the above SemVer prerelease syntax is the recommended convention. Claude should include the convention in its proposal and get confirmation if exact syntax is still disputed.

Initial milestones are planning targets, not a promise of fixed release dates:
- `v0.0.1`: project skeleton and technical foundations.
- `v0.1.x`: identity/auth/profile.
- `v0.2.x`: core library, songs/albums/artists/lists.
- `v0.3.x`: production and licensing.
- `v0.4.x`: import/export.
- `v0.5.x`: offline-first implementation and sync.
- `v0.6.x`: admin, security, backup and operations.
- `v0.7.x`: UI/platform/localization completion.
- `v0.8.x`: integration, security, performance and cross-platform testing.
- `v0.9.x`: beta and release preparation.
- `v1.0.0`: first stable web/Android/iOS release.

Offline-first architecture must be considered from day one, even if its complete user features are implemented in the later phase.

### 16.1 Channel switching

User selects desired channel from MyFiSo settings. Channel switch is initiated in-app. Android/iOS may require official store test-track or TestFlight steps; the application should explain and deep-link/instruct where supported. Do not promise that an app can bypass platform distribution. On return to Stable, guide the user through the official store path.

Before changing channel:
- Check server sync state.
- Warn about pending offline operations.
- Explain possible incompatibility.
- Preserve user-local encrypted data.
- Validate account/cache integrity after update.

### 16.2 Beta data protection

- Beta users can test on their real library and also have an isolated test library option.
- Beta data loss prevention is mandatory: user-scoped recovery, backups/snapshots where feasible, audit/change records, compatible migrations, feature kill switch and restore procedure.
- Before risky beta migrations/release, create and verify recoverable data protection point.
- Avoid whole-database restore to fix one user's data if user-scoped recovery is possible.
- All beta users receive the beta feature together; no percentage/cohort rollout is required.
- If safe rollback cannot be implemented, do not offer that migration as a beta feature without explicit risk decision.
- Beta protection reduces risk; never claim zero risk.

## 17. Error handling and UX resilience

- Plain-language messages instead of raw technical errors.
- Retry transient network failures with bounded/backoff rules.
- Preserve unsaved changes where possible.
- Queue eligible offline writes.
- Secure error logs without private library data.
- User can submit error report with consent and selected diagnostic context.

## 18. Claude project governance

Claude must:
- Review all requirements before proposing implementation.
- Inspect current repo, existing code and local development environment before edits.
- Identify conflicts, missing decisions, technical feasibility and platform API support.
- Research current official docs for changing/version-sensitive technologies.
- Present architecture and phased plan first.
- Wait for explicit Owner approval before implementation.
- Never silently alter product scope or approved business rules.
- Suggest alternatives with impact/cost/security analysis when blocked.
- Maintain ADR, Issues, PRs, changelog, docs and technical debt.
- Run self-audits for architecture, security, dependencies, performance and test quality.
- End each phase with an evidence-backed report and wait for next-phase approval.

## 19. Open technical questions for architecture phase

Claude should list and recommend options for, at minimum:

1. Monorepo/package manager and workspace.
2. Expo version and compatibility matrix for Web/Android/iOS/PWA.
3. Queue/background worker solution and whether Redis is justified.
4. Auth/session design for web vs native.
5. Encrypted offline DB for each platform, key lifecycle and logout lock behavior.
6. Reliable sync data model and conflict implementation.
7. MP3 ID3 parsing libraries and native/web capability support.
8. ZIP parser, large archive safety and ZIP bomb protection.
9. Image crop/processing pipeline and WebP variants.
10. PDF/document scanning, storage and quota behavior.
11. Search normalization and fuzzy matching for Turkish.
12. Push and e-mail providers, cost and portability.
13. Turnstile approach on web/native.
14. Backup/PITR strategy, encryption key recovery and local secondary backup sync.
15. User-level beta restore architecture.
16. Monitoring/error tracking and privacy-safe analytics.
17. Release channel behavior across Play Store/TestFlight/Web.
18. App Store/Play policy and signing requirements.
19. SEO only for future public content, with current official guidance.
20. Legal review requirements: KVKK/GDPR, terms, privacy, AGPL, brand and contributor agreements.

Do not begin coding these unresolved subsystems merely by guessing. Recommend a path, identify tradeoffs, and ask for Owner approval for material decisions.
