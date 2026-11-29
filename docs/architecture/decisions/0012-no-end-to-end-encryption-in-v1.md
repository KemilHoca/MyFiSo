# ADR-0012: `v1.0.0`'da uçtan uca şifreleme yok

- Status: Accepted
- Date: 2026-11-29
- Decision owner: Project Owner
- Related requirements: `docs/01_PRODUCT_REQUIREMENTS.md` §20, §23; `docs/02_TECHNICAL_SPECIFICATION.md` §6 ("Admin özel kütüphane içeriğine otomatik erişemez"); ilk mimari inceleme raporu §9, §11-D15

## Context
Kütüphaneler özeldir ve admin içeriği varsayılan olarak göremez. Bunun kriptografik olarak mı (uçtan uca şifreleme, E2EE) yoksa yazılım kuralları ve süreçle mi sağlanacağı tanımlı değildi. E2EE sunucu tarafı aramayı, destek erişimini, hesap kurtarmayı ve sunucudaki export işlerini ciddi biçimde zorlaştırır.

## Decision
- **`v1.0.0`'da uçtan uca şifreleme yoktur.** Sunucu kullanıcı verisini teknik olarak okuyabilir.
- Veri iletimde HTTPS ile şifrelenir ve yedekler şifreli saklanır. Sunucu diskinin şifrelenmesi barındırma seçimiyle birlikte (`v0.6`) belirlenir.
- Admin erişimi yazılım ve süreçle sınırlanır: admin uç noktaları özel içerik döndürmez; istisnai destek erişimi gerekçe, kapsam, süre, kullanıcı onayı ve audit kaydı gerektirir.
- Cihazdaki yerel veri ADR-0008'e göre şifrelidir; bu E2EE anlamına gelmez.
- **Seçilmeyen:** Uçtan uca şifreleme.

## Options considered
- **E2EE yok (seçildi):** Sunucu tarafı arama, destek, kurtarma ve export çalışır.
- **E2EE:** En güçlü gizlilik, ama parola kaybında veri kurtarılamaz ve bu işlevlerin çoğu yeniden tasarlanmalıdır.

## Consequences
- **Olumlu:** Daha basit sistem ve güvenilir hesap kurtarma.
- **Olumsuz / gizlilik:** Sunucuya veya yedeğe yetkisiz erişen biri veriyi okuyabilir. Bu risk altyapı güvenliği, erişim kontrolü ve audit ile azaltılır.
- **Şeffaflık zorunluluğu:** Gizlilik politikası ve uygulama içi açıklamalar, verinin uçtan uca şifreli olmadığını ve admin erişiminin nasıl sınırlandığını dürüstçe anlatmalıdır. "Sunucu bile göremez" gibi bir iddia kullanılmaz.

## Implementation notes
- Gizlilik politikası metni `v0.9`'da hukuk incelemesine gider; bu ADR'deki sınır o metne girer.
- Admin içerik erişiminin olmadığı `v0.6`'da yetki testleriyle doğrulanır.

## Review triggers
- Kullanıcı talebi veya hukuki gereklilik E2EE'yi gerektirirse (ileride isteğe bağlı E2EE kasası değerlendirilebilir).
