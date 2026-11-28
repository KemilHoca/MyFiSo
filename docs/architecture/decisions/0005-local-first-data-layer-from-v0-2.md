# ADR-0005: Yerel öncelikli veri katmanı `v0.2`'den itibaren

- Status: Accepted
- Date: 2026-11-29
- Decision owner: Project Owner
- Related requirements: `docs/02_TECHNICAL_SPECIFICATION.md` §5, §16 ("Offline-first architecture must be considered from day one, even if its complete user features are implemented in the later phase."); `prompts/03_CLAUDE_MASTER_PROMPT.md` §3, §5; ilk mimari inceleme raporu §11-D9, §12

## Context
Teknik spesifikasyondaki taslak kilometre taşlarında çekirdek kütüphane `v0.2.x`'te, offline-first ve sync `v0.5.x`'te yer alıyor. Kütüphane özellikleri önce yalnızca çevrimiçi yazılırsa, `v0.5`'te tüm veri erişim yolunun yeniden yazılması gerekir. Bu da hem gereksiz iş hem de veri bütünlüğü riski demek.

## Decision
- **İstemcinin veri katmanı `v0.2`'den itibaren yerel önceliklidir.**
  - Kütüphane yazma işlemleri önce cihazdaki yerel depoya yapılır.
  - Aynı işlem bir gönderim kuyruğuna (outbox) eklenir.
  - Bu işlemler temel bir push/pull sync ile sunucuya iletilir.
- **`v0.2` kapsamı (temel sync):**
  - Tek cihaz senaryosu.
  - İdempotent işlem kimliği (`op_id`).
  - Sunucuda sahiplik ve yetki kontrolü.
  - Basit alan bazlı birleştirme ve LWW.
- **`v0.5` kapsamı (sağlamlaştırma):**
  - Çoklu cihaz.
  - Güvenilir zaman (HLC, zaman güveni).
  - Belirsiz çakışmalarda iki sürümün korunması ve karşılaştırma ekranı.
  - Tombstone ile diriltme engeli.
  - Çoklu hesap kasası, logout kilidi, offline kilit açma.
  - Storage Manager.
- **Bu ADR'nin belirlemedikleri:** Aşağıdaki konular ayrı ADR'lerle kararlaştırılacak:
  - Yerel depolama teknolojisi (web: IndexedDB + Web Crypto önerisi; native: SQLCipher)
  - Sync motorunun kendisi (özel op-log önerisi)
  - Offline kilit açma politikası
  - Cihazda tutulacak verinin kapsamı
  
  Bunlar mimari incelemedeki D5, D6, D7 ve D8 kararlarıdır ve `v0.1`–`v0.2` öncesinde Owner tarafından verilecek.

## Options considered
- **Yerel öncelik `v0.2`'den (seçildi):** Veri katmanı bir kez yazılır. Offline-first ilk günden test edilir.
- **Spesifikasyondaki sıra (sync yalnızca `v0.5`'te):** İlk fazlar daha hızlı ilerler, ama `v0.2`–`v0.4` arasındaki veri erişim kodunun yeniden yazılması gerekir. Riskli bir geçiş getirir.

## Consequences
- **Olumlu:** Yeniden yazma ihtiyacı yok. Offline davranışı erken doğrulanır. Sync protokolü olgunlaşmak için daha fazla zaman bulur.
- **Olumsuz:** `v0.2` fazı büyür ve süresi uzar. Yerel depolama ve sync kararlarının (D5–D8) `v0.2`'den önce verilmesi gerekir.
- **Güvenlik ve gizlilik:** Yerel şifreleme ve hesap izolasyonu `v0.2`'den itibaren hesaba katılmalı. Tam çoklu hesap kasası `v0.5`'te tamamlanır.
- **Kapsam:** Bu bir ürün kapsamı değişikliği değil; yalnızca fazların sırası değişiyor. `v1.0.0` kapsamı aynı kalıyor.

## Implementation notes
- Kilometre taşı açıklamaları ilgili GitHub milestone'larına bu ADR'ye uygun şekilde yazılır.
- Sync protokol tipleri ilk günden `packages/domain` içinde tanımlanır (ADR-0001, ADR-0003).
- Teknik spesifikasyon §16'daki kilometre taşı listesi taslak olarak kalır. Bu ADR, ilgili sıralamayı açıklayan kayıttır. Spesifikasyon metninin güncellenmesi ayrıca Owner onayına bağlıdır.

## Review triggers
- `v0.2` sırasında temel sync, fazın süresini kabul edilemez ölçüde uzatırsa.
- D5–D8 kararları, yerel öncelikli yaklaşımı `v0.2`'de uygulanamaz kılarsa.
