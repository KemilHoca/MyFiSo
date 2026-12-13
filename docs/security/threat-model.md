# MyFiSo tehdit modeli

- **Kapsam:** `v0.1`: kimlik, oturum, e-posta, audit ve güvenlik olayları. Sonraki fazlar kendi bölümlerini ekler.
- **Son güncelleme:** 2026-12-13
- **İlgili kararlar:** ADR-0001, ADR-0004, ADR-0007, ADR-0009, ADR-0012, ADR-0013, ADR-0014; spesifikasyon §6, §6.1, §10.
- **Yöntem:** Her varlık için STRIDE (kimlik sahteciliği, kurcalama, inkâr, bilgi sızıntısı, hizmet engelleme, yetki yükseltme). "Durum" sütunu kontrolün hangi adımda geldiğini gösterir.

## 1. Varlıklar
| Varlık | Neden önemli |
|---|---|
| Hesap kimlik bilgileri (parola, TOTP gizli anahtarı, kurtarma kodları) | Hesabın ele geçirilmesi tüm özel kütüphaneye erişim demek |
| Oturum token'ları (web cookie, native yenileme token'ı) | Parola olmadan hesaba erişim sağlar |
| E-posta doğrulama ve parola sıfırlama bağlantıları | Hesap sahipliğini kanıtlar veya parolayı değiştirir |
| Kişisel veriler (e-posta, IP, cihaz bilgisi) | KVKK/GDPR kapsamında kişisel veri |
| Audit log ve güvenlik olayları | Olay incelemesi ve inkâr edilemezlik için gerekli |
| Owner hesabı | Kurulumun en yetkili hesabı |

## 2. Aktörler ve güven sınırları
- **Aktörler:** Kimliği doğrulanmamış ziyaretçi, normal kullanıcı, başka bir kullanıcının hesabını hedefleyen kullanıcı, Admin/Owner, ağdaki saldırgan, sunucu veya yedeğe erişen saldırgan, kötü niyetli ya da ele geçirilmiş bağımlılık.
- **Güven sınırları:**
  1. İstemci (web/native) ↔ API: HTTPS, istemciden gelen her veri güvenilmez.
  2. API/worker ↔ PostgreSQL: özel ağ, en az yetki.
  3. Worker ↔ SMTP sağlayıcısı: dış servis, yalnızca gönderilecek e-posta çıkar.
  4. CI/CD ↔ depo: gizli bilgiler yalnızca GitHub secrets'ta.

## 3. Tehditler ve kontroller
| # | Tehdit | Kontrol | Durum |
|---|---|---|---|
| T1 | Parola tahmini ve credential stuffing | Argon2id (m=19 MiB, t=2, p=1); IP bazlı rate limit (giriş 10/dk); hesap bazlı başarısız giriş sayacı, 10. denemeden itibaren 15 dk'dan başlayıp 24 saate kadar artan kilit; yaygın parola reddi (sunucuda); isteğe bağlı TOTP; yanlış 2FA kodları da aynı sayaca eklenir | **Uygulandı** (adım 3–4) |
| T2 | Kullanıcı varlığının keşfi (e-posta numaralandırma) | Kayıt ve parola sıfırlamada her durumda aynı yanıt; kayıtta parola her yolda hash'lenir; bilinmeyen e-postada sahte Argon2 doğrulaması; mevcut hesap sahibine bilgi e-postası | **Uygulandı** (adım 3); kabul edilen risk R6 |
| T3 | Oturum token'ı hırsızlığı | Token'lar rastgele (256 bit), DB'de yalnızca SHA-256 hash; web'de `__Host-` önekli `HttpOnly`+`Secure`+`SameSite=Lax` cookie; native'de refresh token SecureStore'da, 15 dk'lık erişim token'ı bellekte; her yenilemede rotation, eski token'ın tekrar kullanımında oturum iptali ve kritik güvenlik olayı; oturum listesi ve kapatma | **Uygulandı** (adım 3); liste ve kapatma adım 5 |
| T4 | CSRF (cookie ile kimlik doğrulama) | `SameSite=Lax`; durum değiştiren isteklerde double-submit CSRF token'ı (`X-CSRF-Token` = HttpOnly cookie, sabit zamanlı karşılaştırma) ve `Origin` = `APP_ORIGIN` kontrolü; CORS yalnızca `APP_ORIGIN` | **Uygulandı** (adım 3) |
| T5 | XSS ile oturum veya veri hırsızlığı | Token'lar JavaScript'e açılmaz (web cookie `HttpOnly`); kullanıcı içeriği HTML olarak render edilmez; CSP | `v0.1` adım 3; CSP üretim ortamıyla `v0.6` |
| T6 | IDOR: başka kullanıcının oturumunu/profilini değiştirme | Varsayılan olarak her rota kimlik doğrulaması ister (global guard, `@Public` istisnası); sorgular oturumdaki kullanıcıya göre kapsamlanır; istemciden gelen kullanıcı kimliğine güvenilmez; otomatik yetki testleri | Guard uygulandı (adım 3); kullanıcıya ait uç noktalar ve testleri adım 5 |
| T7 | E-posta bağlantılarının ele geçirilmesi veya yeniden kullanımı | Tek kullanımlık, süreli token'lar (doğrulama 24 saat, sıfırlama 1 saat); DB'de yalnızca hash; atomik kullanım; yeni bağlantı eskilerini geçersiz kılar; parola sıfırlama tüm oturumları kapatır ve bildirim e-postası gönderir | **Uygulandı** (adım 3) |
| T8 | Token'ların loglara sızması | `nestjs-pino` redaction (parola, token, cookie, `Authorization`, e-posta); istek gövdesi ve sorgu dizesi loglanmaz; birim testi var | **Uygulandı** (adım 2) |
| T9 | Kuyruk tablosunda e-posta bağlantılarının kalması | `mail.send` kuyruğu: tamamlanan işler 1 saat, işlenmeyenler 1 gün sonra silinir; iş verisinde kütüphane içeriği yok | **Uygulandı** (adım 2); kabul edilen risk R2 |
| T10 | Audit kayıtlarının değiştirilmesi veya silinmesi (inkâr) | `audit_log` ve `security_event` tablolarında UPDATE/DELETE/TRUNCATE DB trigger'ı ile reddedilir; e2e testi var | **Uygulandı** (adım 2) |
| T11 | 2FA'nın atlatılması | 2FA açık hesapta parola doğru olsa da oturum açılmaz; yalnızca 5 dakikalık, tek kullanımlık bir doğrulama adımı (en fazla 5 yanlış kod) oluşur. TOTP kodu ±30 saniye pencerede ve her kod bir kez kabul edilir (tekrar kullanım koruması). Kurtarma kodları tek kullanımlık ve Argon2id hash'li; kullanıldığında e-posta gider. TOTP gizli anahtarı AES-256-GCM ile şifreli, kullanıcı kimliğine bağlı. 2FA kurulumu yakın zamanda yeniden doğrulama ister (çalınmış oturumla saldırganın kendi authenticator'ını eklemesi engellenir). | **Uygulandı** (adım 4) |
| T12 | Owner hesabının ele geçirilmesi | Kodda Owner yok. Sunucu CLI'ı, doğrulanmış tek bir e-posta adresine bağlı, 30 dakika geçerli, tek kullanımlık bir kod üretir; yalnızca hiç Owner yokken çalışır ve kod kullanımı veritabanı kilidiyle tekilleştirilir. Owner olunca diğer oturumlar kapanır, oturum süresi kısalır (12 saat / 7 gün) ve 2FA kurulana kadar başka hiçbir işlem yapılamaz. Owner 2FA'sını kapatamaz. Kurtarma yalnızca sunucu CLI'ı ile (ADR-0014), kayıtlı ve bildirimli. | **Uygulandı** (adım 4) |
| T13 | Kritik işlemlerin çalınmış açık oturumla yapılması | Son 10 dakikada parola veya TOTP ile yeniden doğrulama; her işlem için güvenlik e-postası. 2FA kurma, kapatma ve kurtarma kodu yenileme için uygulandı. | 2FA işlemleri **uygulandı** (adım 4); parola/e-posta değişikliği ve hesap silme adım 5 |
| T14 | Kayıt/sıfırlama uç noktalarıyla e-posta bombardımanı | IP bazlı sınır (kayıt, yeniden gönderme ve sıfırlama 5/dk); hesap başına 1 dakikalık bağlantı bekleme süresi | **Uygulandı** (adım 3); Turnstile `v0.6` |
| T15 | Ele geçirilmiş bağımlılık | Kilit dosyası, pnpm `minimumReleaseAge`, install script allowlist, Dependabot, dependency review, CodeQL | **Uygulandı** (`v0.0.1`) |
| T16 | Repoda gizli bilgi | gitleaks (CI), GitHub secret scanning ve push protection; ortam değişkenleri yalnızca isimleriyle hata verir | **Uygulandı** (`v0.0.1`) |
| T17 | Silinen hesabın verilerinin kalması | 14 gün sonra pg-boss işiyle kalıcı silme; yedekten geri dönüşte diriltme engeli D14 ile | `v0.1` adım 5; `v0.6` |
| T18 | TOTP şifreleme anahtarının kaybı veya sızması | Anahtar yalnızca ortam değişkeninde; production'da zorunlu, geliştirme anahtarı production'da kabul edilmez. Şifreli değer kullanıcı kimliğine bağlı olduğu için satırlar arasında kopyalanamaz. | **Uygulandı** (adım 4); anahtarın yedeklenmesi ve döndürülmesi `v0.6` (D14) |

## 4. Kabul edilen riskler
| # | Risk | Gerekçe | Telafi |
|---|---|---|---|
| R1 | Minimum parola uzunluğu 8 karakter | Owner kararı (2026-11-30) | Argon2id, yaygın parola reddi, hesap kilidi, isteğe bağlı TOTP; Owner/Admin için zorunlu TOTP |
| R2 | E-posta bağlantıları kısa süre kuyruk tablosunda düz metin durur | E-postanın kuyrukla güvenilir gönderimi (ADR-0013) | Kısa saklama süresi; token'lar süreli ve tek kullanımlık; DB'ye erişim zaten en yüksek risk sınıfı |
| R3 | Sunucu kullanıcı verisini okuyabilir | ADR-0012 (`v1.0.0`'da E2EE yok) | Erişim kontrolü, audit, şifreli yedek; kullanıcıya açık beyan |
| R4 | Rate limit sayaçları bellekte, API yeniden başlayınca sıfırlanır | Tek API örneği; ek servis yok (ADR-0004) | Hesap bazlı başarısız giriş sayacı DB'de kalıcı |
| R5 | Güvenlik olaylarında IP ve user-agent için saklama süresi tanımlı değil | Saklama politikası yedek ve gizlilik kararlarıyla birlikte verilecek (D14) | Teknik borç TD-9 |
| R6 | Kilitli hesap `ACCOUNT_LOCKED` döndürür; bu, bir e-postanın kayıtlı olduğunu gösterebilir. Ayrıca bir saldırgan başkasının hesabını geçici olarak kilitleyebilir. | Kullanıcıya neden giriş yapamadığını ve parola sıfırlama yolunu göstermek | Kilit için 10 başarısız deneme ve IP sınırı gerekir; kilit en fazla 24 saat; parola sıfırlama kilidi kaldırır; Turnstile `v0.6`'da değerlendirilecek |
| R7 | Geliştirme ve test ortamında TOTP anahtarı herkesçe bilinen sabit bir değerdir | Yeni bir kurulumun ek ayar olmadan çalışması | Yalnızca `NODE_ENV=production` dışında kullanılır; production anahtarsız başlamaz |

## 5. Gözden geçirme
- Her fazın sonunda, faz kapısı raporundan önce güncellenir.
- Yeni bir dış servis, yeni bir kimlik doğrulama yolu ya da yeni bir dosya yükleme akışı eklendiğinde ilgili bölüm yazılmadan o iş tamamlanmış sayılmaz.
