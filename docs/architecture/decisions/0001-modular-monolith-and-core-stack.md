# ADR-0001: Modüler monolit ve temel teknoloji yönü

- Status: Accepted
- Date: 2026-11-29
- Decision owner: Project Owner
- Related requirements: `CLAUDE.md` §3; `docs/02_TECHNICAL_SPECIFICATION.md` §1, §2, §3.1, §3.2; `docs/01_PRODUCT_REQUIREMENTS.md` §3.1; ilk mimari inceleme raporu (2026-11-29) §5, §6

## Context
MyFiSo `v1.0.0`'da web, Android, iOS ve PWA istemcileri olan, offline-first bir kişisel müzik kütüphanesi olacak. Başlangıçta tek bir VPS üzerinde çalışacak, self-hosting desteklenecek ve sağlayıcıdan bağımsız kalacak. Teknik spesifikasyon teknoloji yönünü belirledi; mimarinin biçimi ise ilk mimari incelemede önerildi ve Owner tarafından onaylandı.

## Decision
- **Mimari biçim:** Modüler monolit. Tek bir NestJS kod tabanı iki süreçle çalışır: API (`main`) ve worker (ayrı bir entrypoint). İlk sürümde mikroservis yok.
- **Teknoloji yönü:**
  - İstemci: Expo + React Native + TypeScript + Expo Router (web, Android, iOS, PWA)
  - Backend: NestJS + Node.js + TypeScript
  - Veri: PostgreSQL + Prisma
  - API: REST `/api/v1` + OpenAPI
  - Depolama: S3 uyumlu Object Storage
  - Dağıtım ve CI: Docker Compose, GitHub Actions
- **Domain modülleri (başlangıç sınırları):** `identity`, `profile`, `library`, `rights`, `catalog`, `sync`, `import-export`, `media`, `notifications`, `support`, `admin-security`, `audit`, `ops`, `analytics` (opt-in).
- **Modül kuralı:** Her modül yalnızca kendi tablolarına yazar. Diğer modüllere public servis arayüzü ya da domain event ile erişir.
- **Paylaşılan kurallar:** İstemci ve sunucuda aynı kuralların çalışması için ortak bir paket kullanılır (`packages/domain`). Kapsamı: şema doğrulama, sync protokol tipleri, Türkçe normalizasyon, lisans kuralları.
- **Kapsam dışı (bu ADR):** Kesin kütüphane ve sürüm seçimleri (Expo SDK, Prisma ve NestJS sürümleri); bunlar `v0.0.1` uyumluluk doğrulamasıyla sabitlenir. Ayrıca sync motoru, yerel depolama, oturum modeli ve push sağlayıcısı; bunlar ayrı ADR'lerle kararlaştırılacak.

## Options considered
- **Modüler monolit (seçildi):** Tek deploy birimi, basit operasyon, net modül sınırları.
- **Mikroservisler:** Tek VPS ve küçük ekip için operasyon yükü ve maliyet açısından gerekçesiz; spesifikasyon da açıkça reddediyor.
- **Klasik (sınırsız) monolit:** Kısa vadede daha hızlı, ama modül sınırları bulanıklaşır ve gelecekte bir modülü ayırmak zorlaşır.

## Consequences
- **Olumlu:** Tek veritabanı, tek yedek, tek deploy, kolay self-hosting ve modüller arası transaction kolaylığı.
- **Olumsuz:** Modül sınırları disiplinle korunmazsa sıkı bağlılık (coupling) oluşur. API ve worker aynı sürümle deploy edilir.
- **Güvenlik ve gizlilik:** Yetkilendirme tek yerde merkezi olarak uygulanabilir. Admin'in özel içeriğe erişememesi `admin-security` modül sınırında zorunlu tutulur.
- **Maliyet:** En düşük altyapı maliyeti.
- **Bakım:** Expo'nun yılda yaklaşık 3 SDK çıkarması nedeniyle düzenli yükseltme penceresi gerekir.

## Implementation notes
- Modüller arası erişim kurallarının bir lint kuralı ya da bağımlılık kontrolüyle zorlanması `v0.0.1`'de değerlendirilir.
- Worker ve API'nin aynı Docker imajından farklı komutlarla çalıştırılması önerilir.

## Review triggers
- Bir modülün ölçülmüş yük ya da bağımsız ölçekleme ihtiyacı nedeniyle ayrılması gerektiğinde.
- Ekip büyüklüğünün bağımsız deploy döngülerini gerektirdiğinde.
- Onaylı teknoloji yönünden herhangi birinin hedef platformlarda çalışmadığı kanıtlandığında.
