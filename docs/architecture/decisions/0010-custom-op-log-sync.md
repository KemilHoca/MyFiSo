# ADR-0010: Özel operation-log senkronizasyon motoru

- Status: Accepted
- Date: 2026-11-29
- Decision owner: Project Owner
- Related requirements: `docs/02_TECHNICAL_SPECIFICATION.md` §5.3, §12 (sağlayıcı bağımsızlığı, self-hosting); ADR-0005; ilk mimari inceleme raporu §8, §11-D7

## Context
Spesifikasyonun çakışma kuralları çok özel: farklı alanlarda değişiklikler birleştirilir, aynı alanda güvenilir zamana göre LWW uygulanır, zaman sırası belirsizse iki sürüm korunur ve kullanıcıya karşılaştırma sunulur; silmeler tombstone ile temsil edilir ve eski güncellemeler silinmiş kaydı diriltemez. Self-hosted kurulum üçüncü taraf bir servise bağımlı olmamalıdır.

## Decision
- **Sync, NestJS API içinde (`sync` modülü) çalışan özel bir operation-log protokolüdür.**
- İstemci her yerel yazmayı aynı transaction içinde bir gönderim kuyruğuna (outbox) ekler. Her işlem `op_id` (idempotency), `device_id`, varlık, değişen alanlar, `base_revision` ve zaman damgası taşır.
- `POST /api/v1/sync/push` toplu ve idempotent çalışır; her işlem için sonuç döner (uygulandı, birleştirildi, çakışma, tombstone nedeniyle reddedildi).
- `GET /api/v1/sync/pull?cursor=` değişiklikleri ve tombstone'ları sunucu sırasıyla sayfalayarak döner.
- Protokol tipleri istemci ve sunucuda ortak paylaşılan pakette tanımlanır.
- **Seçilmeyen:** PowerSync, LiveStore, TinyBase gibi hazır sync çözümleri.

## Options considered
- **Özel op-log (seçildi):** Kurallar tam kontrolümüzde, ek servis yok, self-hosting basit kalır. Bedeli: daha fazla mühendislik ve kapsamlı test.
- **Hazır çözüm:** Daha hızlı başlangıç, ama ek bir servis ya da farklı bir veri modeli getiriyor ve özel çakışma kurallarını uygulamak yine ek iş gerektiriyor.

## Consequences
- **Olumlu:** Spesifikasyonun çakışma ve tombstone kuralları birebir uygulanabilir. Dış bağımlılık yok.
- **Olumsuz:** En riskli bileşen bizim kodumuz olur. Contract testleri, iki cihaz simülasyonları, saat kayması ve ağ kesintisi testleri zorunludur.
- **Güvenlik:** Sunucu her işlemde sahiplik ve yetki kontrolü yapar; istemciden gelen `user_id`'ye güvenilmez.

## Implementation notes
- Temel sync `v0.2`'de (tek cihaz, LWW), sağlamlaştırma `v0.5`'te (HLC, zaman güveni, çakışma kutusu, tombstone diriltme engeli) yapılır (ADR-0005).
- Sync protokolünün ayrıntılı tasarım belgesi `v0.2` planının parçası olarak Owner'a sunulur.

## Review triggers
- `v0.5` sağlamlaştırma testleri kabul edilemez sayıda veri kaybı veya çakışma hatası gösterirse.
- Hazır bir çözüm, özel çakışma kurallarını ve self-hosting'i ek servis olmadan destekler hale gelirse.
