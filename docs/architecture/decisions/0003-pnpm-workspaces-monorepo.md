# ADR-0003: pnpm workspaces ile monorepo

- Status: Accepted
- Date: 2026-11-29
- Decision owner: Project Owner
- Related requirements: `docs/02_TECHNICAL_SPECIFICATION.md` §2.1 ("Monorepo aracı ve workspace düzeni", "Package manager"), §19.1; ilk mimari inceleme raporu §11-D2 ve önerilen monorepo düzeni

## Context
Expo istemcisi, NestJS backend'i ve ortak paketler tek bir depoda tutulacak. Bunun için bir paket yöneticisi ve workspace düzeni seçilmeli. Expo; Bun, npm, pnpm ve Yarn workspace'lerini birinci sınıf olarak destekliyor ([Expo monorepos](https://docs.expo.dev/guides/monorepos/)).

## Decision
- **Paket yöneticisi: pnpm workspaces.** Ek bir monorepo orkestrasyon aracı (Turborepo, Nx vb.) **kullanılmayacak**.
- **Başlangıç klasör düzeni:**
  ```
  apps/app        # Expo (Expo Router) — web, Android, iOS
  apps/api        # NestJS modüler monolit (API + worker entrypoint)
  packages/domain # paylaşılan şemalar, sync protokolü, TR normalizasyon, lisans kuralları
  packages/api-client # OpenAPI'den üretilen tipli istemci
  packages/config # tsconfig / eslint / prettier ortak ayarları
  infra/          # docker compose, reverse proxy, yedek scriptleri
  docs/           # belgeler ve ADR'ler
  .github/        # workflows ve şablonlar
  ```
- **Sürüm tutarlılığı:** Paylaşılan bağımlılıkların sürümleri tek bir noktadan yönetilir (pnpm `catalog:` özelliği). Monorepoda tek bir React ve tek bir React Native sürümü bulunur; Expo bunu zorunlu tutuyor.
- **pnpm sürümü:** `package.json` içindeki `packageManager` alanıyla sabitlenir.

## Options considered
- **pnpm workspaces (seçildi):** Katı bağımlılık çözümü (gizli bağımlılıkları yakalar), disk verimliliği, tek noktadan sürüm sabitleme, Expo'nun birinci sınıf desteği.
- **npm workspaces:** Kurulu, ek araç gerektirmiyor. Ancak bağımlılık kontrolü daha gevşek ve tek noktadan sürüm yönetimi yok.
- **pnpm + Turborepo:** Görev önbellekleme sağlıyor, ama başlangıç için gereksiz karmaşıklık.

## Consequences
- **Olumlu:** Bağımlılık hataları erken yakalanır. Kurulumlar hızlıdır. Sürüm kayması azalır.
- **Olumsuz:** pnpm'in bilgisayara ayrıca kurulması gerekiyor. Bazı React Native paketleri izole (isolated) kurulumda sorun çıkarabiliyor.
- **Güvenlik:** Lockfile (`pnpm-lock.yaml`) commit edilir. CI'da `--frozen-lockfile` kullanılır. Bağımlılık taraması CI'a eklenir.
- **Bakım:** Kurulum ve geliştirici kılavuzunda pnpm kurulumu belgelenmeli.

## Implementation notes
- pnpm, Owner'ın verdiği kurulum izniyle ve ancak `v0.0.1` başladığında kurulur.
- Expo uygulamasında izole kurulumla ilgili sorun çıkarsa `pnpm-workspace.yaml` dosyasında `nodeLinker: hoisted` ayarına geçilir. Bu değişiklik ve gerekçesi kaydedilir.

## Review triggers
- CI süresi kabul edilemez seviyeye çıkarsa (Turborepo değerlendirmesi).
- Expo veya React Native'in pnpm ile ciddi bir uyumsuzluğu kalıcı hale gelirse.
- Paket sayısı, düzeni yönetilemez kılacak kadar artarsa.
