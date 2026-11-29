# ADR-0009: Logout sonrası kasa yalnızca çevrimiçi girişle açılır

- Status: Accepted
- Date: 2026-11-29
- Decision owner: Project Owner
- Related requirements: `docs/02_TECHNICAL_SPECIFICATION.md` §5.2 ("Veriye yeniden erişim için aynı immutable user ID'ye ait hesapla yeniden kimlik doğrulama gerekir"); ADR-0007, ADR-0008; ilk mimari inceleme raporu §3-C3, §8, §11-D6

## Context
Logout yerel veriyi silmez, yalnızca kasayı kilitler. Spesifikasyon, internet yokken yeniden kimlik doğrulamanın nasıl yapılacağını tanımlamıyordu. İncelemede iki seçenek sunuldu: (A) kilit yalnızca çevrimiçi girişle açılır, (B) çevrimdışıyken parola veya biyometrik ile de açılabilir. İnceleme B'yi önermişti.

## Decision
- **Seçenek A seçildi:** Kullanıcı logout yaptıktan sonra yerel veriye yeniden erişmek için çevrimiçi giriş yapması gerekir. Logout sonrasında internet yoksa veri açılamaz.
- Logout yapılmadığı sürece uygulama çevrimdışı normal çalışır; offline-first kapsamı (spesifikasyon §5.4) bu karardan etkilenmez.
- Kasayı açan anahtar materyali cihazda tek başına yeterli olmayacak şekilde tutulur: DEK, sunucunun başarılı girişten sonra verdiği hesap ve cihaz bazlı bir anahtarla sarılır. Logout sırasında açık DEK bellekten ve cihazdan atılır; sarılmış DEK ve şifreli veri cihazda kalır.
- **Seçilmeyen:** Parolaya dayalı çevrimdışı kilit açma (B) ve biyometrik kilit açma.

## Options considered
- **A, yalnızca çevrimiçi (seçildi):** Daha basit. Parola tahmini cihazda çevrimdışı denenemez, çünkü kilidi açan anahtar sunucudadır. Hesap kapatma veya oturum iptali, bir sonraki açılışta cihazdaki erişimi de keser.
- **B, çevrimdışı parola:** Logout sonrası internet yokken erişim sağlar. Bedeli: cihazda çalınan veriye karşı çevrimdışı parola tahmini mümkündür ve parola değişikliğinde yerel kasanın yeniden sarılması gerekir.

## Consequences
- **Olumlu:** Daha güçlü cihaz güvenliği ve daha az durum yönetimi.
- **Olumsuz:** Logout yapıp internetsiz kalan kullanıcı verisine erişemez. Bu, onboarding ve logout ekranında açıkça söylenmelidir.
- **Bekleyen değişiklikler:** Logout öncesi gönderilmemiş (outbox'ta bekleyen) işlemler varsa kullanıcı uyarılır; işlemler kaybolmaz, bir sonraki çevrimiçi girişte gönderilir.
- **Spike etkisi:** `v0.0.1` web spike'ı parolaya dayalı KEK (B) ile yapıldı. Şifreleme ve hesap izolasyonu sonuçları geçerli; kilit açma akışı bu ADR'ye göre yeniden tasarlanır.

## Implementation notes
- Temel kilitleme `v0.2`'de, çoklu hesap kasasıyla birlikte tam akış `v0.5`'te uygulanır (ADR-0005).
- **Açık konu (`v0.5` öncesi Owner kararı):** Çevrimdışıyken oturum süresi dolarsa kasanın açık kalıp kalmayacağı. Öneri `v0.5` planında sunulacak.

## Review triggers
- Kullanıcı geri bildirimi, logout sonrası çevrimdışı erişimin gerçek bir ihtiyaç olduğunu gösterirse (B yeniden değerlendirilir).
