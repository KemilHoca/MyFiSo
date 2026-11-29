# ADR-0002: Node.js 24 LTS çalışma zamanı

- Status: Accepted
- Date: 2026-11-29
- Decision owner: Project Owner
- Related requirements: `docs/02_TECHNICAL_SPECIFICATION.md` §2.1 ("Package manager ve Node sürümü politikası"), §19.1; ilk mimari inceleme raporu §10, §11-D1

## Context
Backend (NestJS), araçlar (Expo CLI, Prisma, pg-boss) ve CI için tek bir Node.js sürümü sabitlenmeli. 2026-11-29 itibarıyla [GÖZLEM]:
- Node 24 Maintenance LTS durumunda; Maintenance'a geçişi 2026-10-20, EOL'u 2028-04-30.
- Node 26 Active LTS durumunda; LTS'e geçişi 2026-10-28, EOL'u 2029-04-30.
- Geliştirme bilgisayarında Node v24.19.0 kurulu.

Kaynaklar: [Node.js release schedule](https://nodejs.org/en/blog/announcements/evolving-the-nodejs-release-schedule), [nodejs/Release](https://github.com/nodejs/Release).

## Decision
- **Node.js 24 LTS** (`24.x`) kullanılacak. Sürüm `.nvmrc`, `package.json` içindeki `engines` alanı, CI ve Docker imajlarında aynı major sürüme sabitlenecek.
- **Minimum patch: 24.15.** Bu sınırı NestJS 12 CLI generator'ları belirliyor. Mevcut 24.19 bu koşulu karşılıyor.
- **Seçilmeyen:** Node 26 LTS. Daha uzun desteğe sahip olmasına rağmen Owner, ek kurulum gerektirmeyen ve kurulu olan sürümü seçti.

## Options considered
- **Node 24 LTS (seçildi):** Kurulu, olgun ve hedef kütüphanelerin belgelediği aralıkta. Desteği daha kısa (2028-04).
- **Node 26 LTS:** Destek 2029-04'e kadar sürüyor, ancak kurulum gerektiriyor ve Prisma ile pg-boss uyumluluğunun ayrıca doğrulanması gerekiyordu.

## Consequences
- **Olumlu:** Ek kurulum yok. Belgelenen gereksinimlerin hepsi karşılanıyor:
  - Expo SDK 58: 24.3+ ([sdk-58](https://expo.dev/changelog/sdk-58), sayfa özetinden; `v0.0.1`'de doğrulanacak)
  - NestJS 12 CLI: 24.15+ ([NestJS migration](https://docs.nestjs.com/migration-guide))
  - pg-boss 12: 22.12+ ([pg-boss](https://github.com/timgit/pg-boss))
- **Olumsuz:** Node 24 zaten Maintenance aşamasında. Bu sürümde yalnızca kritik ve güvenlik düzeltmeleri yapılır. `v1.0.0` sonrasında yükseltme yapılması kaçınılmaz.
- **Güvenlik:** Güvenlik yamalarının izlenmesi ve 24.x patch sürümlerinin düzenli olarak güncellenmesi gerekiyor.
- **Bakım:** EOL'dan önce planlı bir major yükseltme yapılmalı.

## Implementation notes
- Prisma 7 ile Node 24 uyumluluğu `v0.0.1` spike'ında doğrulanır. Sorun çıkarsa Owner'a raporlanır.
- CI'da `actions/setup-node` ile aynı major sürüm (`24`) kullanılır.

## Review triggers
- **En geç 2027-10-30:** Node 26'ya (ya da o tarihteki Active LTS'e) geçiş planı hazırlanmalı. Bu tarih, EOL'dan (2028-04-30) en az 6 ay önceye denk geliyor.
- Kullanılan bir kütüphane Node 24'ü desteklemeyi bıraktığında.
- Node 24 için kritik bir güvenlik sorunu düzeltilmeden kaldığında.
