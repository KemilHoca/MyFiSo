# ADR-0008: Platforma göre şifreli yerel depolama

- Status: Accepted
- Date: 2026-11-29
- Decision owner: Project Owner
- Related requirements: `docs/02_TECHNICAL_SPECIFICATION.md` §5.1, §5.2; ADR-0005; ilk mimari inceleme raporu §8, §11-D5; [v0.0.1 spike raporu](../spikes/v0.0.1-platform-spikes.md)

## Context
ADR-0005 gereği istemci `v0.2`'den itibaren yerel önceliklidir. Yerel veri şifreli olmalı ve hesaplar birbirinden izole edilmelidir. `expo-sqlite`'ın SQLCipher desteği yalnızca native platformlarda var; web desteği alfa durumunda, şifreleme sunmuyor ve COOP/COEP başlıkları gerektiriyor. SecureStore web'de yok.

## Decision
- **Native (Android/iOS):** `expo-sqlite` + SQLCipher. Rastgele 256 bitlik veri anahtarı (DEK) üretimi `expo-crypto` ile yapılır.
- **Web:** IndexedDB'de kayıt bazında AES-GCM-256 şifreleme (Web Crypto). Kilit açıldıktan sonra DEK, dışa aktarılamaz (`extractable:false`) bir `CryptoKey` olarak tutulur. Arama indeksi kilit açıldıktan sonra bellekte kurulur.
- **Ortak kurallar:**
  - Her hesap için ayrı veritabanı; adı immutable `user_id`'den türetilir, e-posta kullanılmaz.
  - Her hesabın anahtarı ayrıdır.
  - İki platform da aynı repository arayüzünü uygular; domain kodu hangi depoyla çalıştığını bilmez.
  - Native'de açılışta `PRAGMA cipher_version` kontrolü zorunludur; SQLCipher etkin değilse veritabanı açılmaz.
  - Native'de Web Crypto API'lerinin var olduğu varsayılmaz.
- DEK'in nasıl kilitlenip açılacağı ADR-0009'dadır.
- **Seçilmeyen:** Web'de `expo-sqlite` (wa-sqlite) + alan bazlı şifreleme.

## Options considered
- **IndexedDB + Web Crypto (seçildi):** Olgun API'ler, COOP/COEP gerektirmiyor. Spike'ta Chromium'da 5.000 kayıt yaklaşık 0,3 sn'de yazıldı ve başka hesabın anahtarı kayıtları çözemedi.
- **expo-sqlite web:** Tek bir SQL katmanı sağlardı, ama alfa durumda, şifrelemesiz ve COOP/COEP başlıkları Turnstile gibi harici iframe'lerle çakışma riski taşıyor.

## Consequences
- **Olumlu:** Her platformda olgun ve şifreli bir depo. Spike'larla doğrulandı (web: Chromium; native: Android 16).
- **Olumsuz:** İki ayrı depolama adaptörü yazılıp test edilir. Web'de SQL yok; sorgular ve arama bellekte yapılır.
- **Güvenlik sınırı:** Web şifrelemesi diske ve tarayıcı profiline erişene karşı korur. Kilit açıkken sayfada çalışan zararlı koda (XSS) karşı korumaz; bu yüzden sıkı CSP zorunludur.

## Implementation notes
- `v0.2`'de uygulanır. Kabul kriterlerine Safari/WebKit (iOS PWA dahil) ve Firefox testi eklenir; spike yalnızca Chromium'da çalıştı.
- iOS'ta SQLCipher ve SecureStore testi Apple Developer üyeliğine bağlıdır (D16).
- iOS Keychain verisi uygulama silinip yeniden kurulduğunda kalabilir; kurulum kimliğiyle eşleştirme yapılır.

## Review triggers
- `expo-sqlite` web desteği kararlı hale gelir ve şifreleme sunarsa.
- Safari veya Firefox'ta IndexedDB/Web Crypto davranışı kabul kriterlerini karşılamazsa.
- Büyük kütüphanelerde (10.000+ şarkı) bellek içi arama hedef süreleri karşılamazsa.
