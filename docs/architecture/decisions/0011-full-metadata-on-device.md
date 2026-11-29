# ADR-0011: Kütüphane metadata'sının tamamı cihazda, görseller isteğe bağlı

- Status: Accepted
- Date: 2026-11-29
- Decision owner: Project Owner
- Related requirements: `docs/01_PRODUCT_REQUIREMENTS.md` §13 ("tüm kütüphane cihazlara topluca yüklenmemelidir"); `docs/02_TECHNICAL_SPECIFICATION.md` §5.1, §5.4; ADR-0005, ADR-0008; ilk mimari inceleme raporu §3-C1, §11-D8

## Context
PRD §13 tüm kütüphanenin cihazlara topluca yüklenmemesini istiyor. Spesifikasyon §5.4 ise çevrimdışı arama ve düzenleme istiyor. Çevrimdışı arama ancak aranan verinin cihazda bulunmasıyla mümkün; bu iki gereksinim birebir okunduğunda çatışıyor.

## Decision
- **Kütüphanenin metin metadata'sının tamamı cihaza senkronize edilir:** şarkı, sanatçı, albüm, liste, tür, etiket, favori, söz, prompt, üretim ve lisans bilgileri.
- Senkronizasyon artımlıdır (incremental): ilk eşitleme parça parça yapılır, sonrasında yalnızca değişiklikler iner.
- **Görseller isteğe bağlı iner.** Albüm veya liste sabitlendiğinde (pin) görselleri de çevrimdışı saklanır (spesifikasyon §5.1).
- **PRD §13 yorumu (Owner onaylı):** "Topluca yüklenmemelidir" ifadesi, ekranın her şeyi tek seferde açmaması (sayfalama ve sanal liste) ve ilk açılışta görsellerle birlikte tüm kütüphanenin tek istekte indirilmemesi olarak yorumlanır.
- **Seçilmeyen:** Yalnızca son kullanılan verinin önbelleklenmesi ve çevrimdışı aramanın bu önbellekle sınırlı kalması.

## Options considered
- **Tüm metadata cihazda (seçildi):** Çevrimdışı arama ve düzenleme tam çalışır.
- **Kısmi önbellek:** Daha az cihaz alanı kullanır, ama çevrimdışı arama eksik sonuç verir ve kullanıcıyı yanıltır.

## Consequences
- **Olumlu:** Spesifikasyon §5.4'teki çevrimdışı kapsam karşılanır.
- **Olumsuz:** Büyük kütüphanelerde ilk eşitleme ve cihaz alanı. Metin metadata'sı küçük olduğu için (görseller hariç) beklenen boyut düşüktür; `v0.8`'de 10.000 şarkıyla ölçülür.
- **Gizlilik:** Cihazdaki tüm veri ADR-0008'e göre şifreli tutulur.

## Implementation notes
- `v0.2`'de uygulanır. Arama yerel indeks üzerinden çalışır; sunucu tarafı arama ayrıca kalır.
- Storage Manager hesap başına kullanılan alanı gösterir (`v0.5`).

## Review triggers
- Ölçümler, hedef kütüphane boyutunda ilk eşitleme süresinin veya cihaz alanının kabul edilemez olduğunu gösterirse.
