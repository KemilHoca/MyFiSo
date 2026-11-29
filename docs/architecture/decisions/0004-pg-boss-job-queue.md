# ADR-0004: Arka plan işleri için pg-boss (Redis yok)

- Status: Accepted
- Date: 2026-11-29
- Decision owner: Project Owner
- Related requirements: `docs/02_TECHNICAL_SPECIFICATION.md` §2.1 ("Queue/background worker teknolojisi; Redis/BullMQ gibi seçenekler ancak ihtiyaç ve maliyet analiziyle"), §3.2, §19.3; ilk mimari inceleme raporu §5, §11-D3

## Context
Uygulamanın asenkron çalışması gereken işleri var: görsel işleme (WebP varyantları), kanıt dosyası taraması, e-posta ve push gönderimi, JSON/ZIP export, Trash süresinin dolması, 14 günlük hesap silme, yedek tetikleme ve metrik toplama. Spesifikasyon Redis'i ancak ihtiyaç ve maliyet gerekçesiyle kabul ediyor.

## Decision
- **Kuyruk: pg-boss.** Mevcut PostgreSQL veritabanını kuyruk olarak kullanır. İşler, ADR-0001'deki worker sürecinde çalışır.
- **Kapsam dışı:** Redis, BullMQ ve ayrı bir mesaj aracısı (RabbitMQ vb.) kullanılmayacak.
- İş tanımları ilgili domain modülünde yer alır. Kuyruk erişimi tek bir ince altyapı servisi üzerinden yapılır, böylece ileride kuyruk teknolojisi değiştirilebilir.

## Options considered
- **pg-boss (seçildi):** Ek servis gerektirmiyor. Kuyruk verisi DB yedeğine dahil oluyor. İş ekleme, veri yazımıyla aynı transaction içinde yapılabiliyor. Gereksinimleri Node 22.12+ ve PostgreSQL 13+ ([pg-boss](https://github.com/timgit/pg-boss)).
- **BullMQ + Redis:** Yüksek hacimde daha düşük gecikme sağlıyor. Ancak ek servis, ek yedekleme ve izleme, ek RAM ve maliyet getiriyor.
- **Basit cron + tablo:** Yeniden deneme, zamanlama ve eşzamanlılık kontrollerinin elle yazılması gerekiyor.

## Consequences
- **Olumlu:** Daha az altyapı. Self-hosting kolaylaşıyor. Tek yedek. Transaction tutarlılığı.
- **Olumsuz:** Kuyruk yükü PostgreSQL üzerinde. Çok yüksek iş hacminde DB üzerinde baskı oluşabilir.
- **Güvenlik ve gizlilik:** İş verisine (payload) özel içerik (şarkı adı, söz, prompt) konmaz; yalnızca ID'ler yazılır. Böylece kuyruk tabloları ve loglar hassas veri taşımaz.
- **Performans:** Başlangıç ölçeği için yeterli olduğu varsayılıyor [VARSAYIM]. `v0.8`'deki yük testinde ölçülecek.
- **Maliyet:** Ek maliyet yok.

## Implementation notes
- pg-boss'un kendi şeması, Prisma'nın yönettiği şemadan ayrı tutulur. Kurulum ve sürüm yükseltmelerindeki otomatik şema güncellemesi yedekleme ve migration planına dahil edilir.
- Node 24 (ADR-0002) ve PostgreSQL 18 ile uyumluluk `v0.0.1` spike'ında doğrulanır.

## Review triggers
- Kuyruk gecikmesi ya da DB yükü, ölçülmüş hedefleri aşarsa.
- Gerçek zamanlı yayın/abonelik (pub/sub) ya da çok yüksek iş hacmi gerektiren yeni bir onaylı özellik gelirse.
- pg-boss bakımı durursa veya kullanılan Node/PostgreSQL sürümünü desteklemezse.
