# MyFiSo Architecture Decision Records

Önemli mimari kararlar burada kayıtlıdır. Format ve kurallar için `.claude/skills/adr-manager/SKILL.md` dosyasına bakın. `Accepted` durumundaki kayıtlar değiştirilmez; kararı değiştirmek için eski kaydı geçersiz kılan yeni bir ADR yazılır.

ADR'lerde geçen "ilk mimari inceleme raporu" şu belgedir: [../00_ARCHITECTURE_REVIEW_2026-11-29.md](../00_ARCHITECTURE_REVIEW_2026-11-29.md).

| ADR | Başlık | Durum | Tarih |
|---|---|---|---|
| [0001](0001-modular-monolith-and-core-stack.md) | Modüler monolit ve temel teknoloji yönü | Accepted | 2026-11-29 |
| [0002](0002-node-24-lts.md) | Node.js 24 LTS çalışma zamanı | Accepted | 2026-11-29 |
| [0003](0003-pnpm-workspaces-monorepo.md) | pnpm workspaces ile monorepo | Accepted | 2026-11-29 |
| [0004](0004-pg-boss-job-queue.md) | Arka plan işleri için pg-boss (Redis yok) | Accepted | 2026-11-29 |
| [0005](0005-local-first-data-layer-from-v0-2.md) | Yerel öncelikli veri katmanı `v0.2`'den itibaren | Accepted | 2026-11-29 |
| [0006](0006-local-s3-compatible-storage-tool.md) | Yerel geliştirme ve CI için S3 uyumlu depolama aracı | Accepted | 2026-11-29 |
| [0007](0007-opaque-session-tokens.md) | Sunucuda kaydı tutulan opak oturum token'ları | Accepted | 2026-11-29 |
| [0008](0008-encrypted-local-storage-per-platform.md) | Platforma göre şifreli yerel depolama | Accepted | 2026-11-29 |
| [0009](0009-online-only-unlock-after-logout.md) | Logout sonrası kasa yalnızca çevrimiçi girişle açılır | Accepted | 2026-11-29 |
| [0010](0010-custom-op-log-sync.md) | Özel operation-log senkronizasyon motoru | Accepted | 2026-11-29 |
| [0011](0011-full-metadata-on-device.md) | Kütüphane metadata'sının tamamı cihazda, görseller isteğe bağlı | Accepted | 2026-11-29 |
| [0012](0012-no-end-to-end-encryption-in-v1.md) | `v1.0.0`'da uçtan uca şifreleme yok | Accepted | 2026-11-29 |
| [0013](0013-email-delivery-abstraction.md) | Sağlayıcıdan bağımsız e-posta gönderimi | Accepted | 2026-11-29 |
| [0014](0014-owner-2fa-recovery-via-server-cli.md) | Owner 2FA kurtarması sunucu CLI'ı ile | Accepted | 2026-12-13 |

## Owner kararı bekleyen konular (henüz ADR yok)

Bu konular ilk mimari incelemede (2026-11-29) öneri olarak sunuldu. Owner kararı verilmediği için kayıt açılmadı.

- **Sonraki fazlar:**
  - D10 lisans mirası ve albüm silme
  - D11 push sağlayıcısı
  - D12 resmî uygulama ile self-hosted sunucu ilişkisi
  - D13 PDF taraması
  - D14 yedek saklama ve silme defteri
  - D16 mağaza hesapları
  - D18 sürüm formatı
  - D19 gözlemlenebilirlik
