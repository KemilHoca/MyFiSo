# MyFiSo — İlk Mimari İnceleme Raporu (`/architecture-review`)

**Tarih:** 2026-11-29 · **Statü:** Mimari ve yol haritası Owner tarafından onaylandı (2026-11-29) · **Kapsam:** Salt okunur analiz raporu. Rapor yazıldığı sırada hiçbir proje dosyası oluşturulmamış ya da değiştirilmemişti.

> **Tarihsel kayıt:** Bu belge, onaylandığı anki önerileri olduğu gibi korur. Sonraki Owner kararları aşağıdaki ek bölümde ve ADR'lerde yer alır. Bir öneri ile ADR çeliştiğinde **ADR geçerlidir.** Raporun onaylanması `v0.0.1` uygulamasına başlama izni değildir; bunun için ayrıca açık izin gerekir.

## Ek: Owner kararları (2026-11-29)

| Konu | Karar | Kayıt |
|---|---|---|
| Mimari ve yol haritası (§5, §6, §12) | Onaylandı | ADR-0001, ADR-0005 |
| D1 Node sürümü | **Node 24 LTS.** Rapordaki Node 26 önerisi seçilmedi. | [ADR-0002](decisions/0002-node-24-lts.md) |
| D2 Paket yöneticisi | pnpm workspaces | [ADR-0003](decisions/0003-pnpm-workspaces-monorepo.md) |
| D3 Kuyruk | pg-boss, Redis yok | [ADR-0004](decisions/0004-pg-boss-job-queue.md) |
| D9 Yol haritası sırası | Yerel öncelikli veri katmanı `v0.2`'den itibaren | [ADR-0005](decisions/0005-local-first-data-layer-from-v0-2.md) |
| D21 / C7 Belge etiketleri | Belgelere etiket eklenmeyecek. Raporun §3 C7 satırındaki yorum geçerli. | `prompts/03_CLAUDE_MASTER_PROMPT.md` §1 notu |
| `v0.0.1` ortam izinleri | git init ve feature branch, Node/pnpm kurulumu, Docker Desktop'ı başlatma, `gh` CLI kurulumu. Bu izinler yalnızca `v0.0.1` başladığında kullanılacak. | Bu ek bölüm |
| D20 Yerel S3 aracı | SeaweedFS (Owner kararı Claude'un önerisine bıraktı) | [ADR-0006](decisions/0006-local-s3-compatible-storage-tool.md) |
| D4 Oturum modeli | Opak oturum token'ı (A) | [ADR-0007](decisions/0007-opaque-session-tokens.md) |
| D5 Web yerel depolama | IndexedDB + Web Crypto (A); native'de SQLCipher | [ADR-0008](decisions/0008-encrypted-local-storage-per-platform.md) |
| D6 Offline kilit açma | **Yalnızca çevrimiçi (A).** Rapordaki B önerisi seçilmedi. | [ADR-0009](decisions/0009-online-only-unlock-after-logout.md) |
| D7 Sync motoru | Özel op-log sync (A) | [ADR-0010](decisions/0010-custom-op-log-sync.md) |
| D8 Cihazdaki veri kapsamı | Tüm metadata cihazda, görseller isteğe bağlı (A); PRD §13 yorumu onaylandı | [ADR-0011](decisions/0011-full-metadata-on-device.md) |
| D15 Şifreleme kapsamı | `v1.0.0`'da E2EE yok | [ADR-0012](decisions/0012-no-end-to-end-encryption-in-v1.md) |
| D17 E-posta | Sağlayıcıdan bağımsız arayüz; sağlayıcı `v0.1` içinde seçilir | [ADR-0013](decisions/0013-email-delivery-abstraction.md) |
| `v0.0.1` faz kapısı | Onaylandı. Ürün uygulamasının Android'de çalıştırılması `v0.1`'in ilk işi; iOS testi D16'ya bağlı. | `CHANGELOG.md` |

Karar bekleyen diğer konular için: [decisions/README.md](decisions/README.md).

Etiketler: **[GÖZLEM]** doğrulanmış olgu · **[VARSAYIM]** doğrulanmamış kabul · **[ÖNERİ]** benim tavsiyem · **[KARAR]** Owner kararı gerekiyor.

---

## 1. Yönetici özeti

- MyFiSo, bağımsız müzik üreticileri için **private, offline-first bir kişisel müzik kütüphanesi ve katalog/lisans kayıt sistemi**. Üç eşit ilke: **Music Management** (şarkı, albüm, sanatçı, liste), **Music Identity** (üretim kaynağı, AI platformu/modeli/sürümü, prompt ve söz geçmişi, metadata) ve **Music Ownership** (katkılar ile hak sahipleri ayrımı, lisans geçmişi, kanıt belgeleri). `v1.0.0`'da ses dosyası, çalma ve sosyal özellik yok.
- Onaylanmış teknoloji yönü güncel ekosistemle **uyumlu görünüyor**: Expo SDK 58 / React Native 0.88, NestJS 12, Prisma 7.x, PostgreSQL 18. Uyumsuzluk bulmadım, ancak birkaç sürüm ayrıntısının ilk teknik spike'larla doğrulanması gerekiyor.
- **En büyük teknik risk web'deki şifreli yerel depolama.** `expo-sqlite`'ın SQLCipher desteği yalnızca native platformlarda var; web desteği alfa durumunda ve COOP/COEP başlıkları gerektiriyor. Bu yüzden web için ayrı bir şifreli depolama adaptörü öneriyorum (§8, §11-D5).
- **Gereksinimlerde 9 tutarsızlık ve boşluk buldum** (§3). Önemlileri şunlar: tüm kütüphanenin cihaza yüklenmemesi kuralı ile offline arama ve düzenleme gereksiniminin çatışması; şarkı birden fazla albüm veya sanatçıyla ilişkiliyken lisans mirasının belirsiz kalması; logout sonrası çevrimdışı kilit açma; 3 günlük yedek saklama süresinin kurtarma penceresini daraltması; restore sonrası tombstone uzlaştırmasının yedekle birlikte kaybolma riski.
- **Yol haritası önerisi:** Teknik spesifikasyondaki `v0.0.1 → v1.0.0` sıralamasını koruyorum, tek bir değişiklikle: yerel öncelikli veri katmanı ve temel sync `v0.2`'de başlasın, `v0.5` sync'i sağlamlaştırsın (§12, §11-D9). Bu bir kapsam değişikliği değil, bir sıra değişikliği. Yine de sizin onayınızı gerektiriyor.
- **Ortam:** Node 24.19, npm 11.17, Docker Desktop 29.8 (daemon kapalı), WSL2 ve EAS CLI 22 kurulu. Java, Android SDK, pnpm ve `gh` kurulu değil. Klasör bir Git deposu değil. iOS derlemesi Windows'tan ancak EAS bulut derlemesiyle yapılabilir.

## 2. Depo ve yerel ortam bulguları [GÖZLEM]

| Konu | Bulgu |
|---|---|
| Çalışma klasörü | `C:\Users\talha\cdSpecialCode\myfiso-starter` |
| Git | **Bir Git deposu değil** (`git rev-parse` çıktı vermedi, üst klasörde `.git` yok). Branch, commit ya da uncommitted değişiklik yok. GitHub remote durumu **doğrulanamadı**. |
| Mevcut dosyalar | Yalnızca başlangıç paketi: `CLAUDE.md`, `00_README_START_HERE.md`, `docs/01_*`, `docs/02_*`, `prompts/01_*`, `prompts/03_*`, `.claude/skills/{architecture-review,adr-manager,phase-gate-review}/SKILL.md`. Kod yok, ADR klasörü yok. |
| OS / donanım | Windows 11 Home 10.0.26200 · AMD Ryzen AI 7 350 (8 çekirdek / 16 iş parçacığı) · ~19,6 GB kullanılabilir RAM · C: 163,7 GB boş, G: 155,5 GB boş · BIOS sanallaştırması açık |
| Node / paket yöneticisi | Node **v24.19.0**, npm **11.17.0**, corepack 0.35.0. **pnpm, yarn ve bun yok.** |
| Git / GitHub | git 2.53.0 kurulu. **`gh` CLI yok**, bu yüzden GitHub erişimi doğrulanamadı. |
| Docker | Docker CLI 29.8.2 kurulu. **Daemon çalışmıyor** (Docker Desktop kapalı). WSL2 dağıtımları `Ubuntu` ve `docker-desktop` mevcut, ikisi de Stopped. |
| Mobil araçlar | `eas-cli/22.0.0` global olarak kurulu. **Java, adb, Android SDK ve Android Studio yok.** `expo` global olarak kurulu değil; bu normal, proje içinden `npx expo` ile kullanılır. |
| Diğer | `psql` yok (PostgreSQL Docker'da çalışacağı için gerekli değil). `python` yalnızca WindowsApps yönlendirmesi olarak görünüyor. |

**Planlama sonuçları:**
- iOS: Windows'ta Xcode çalışmıyor. SDK 58'in iOS 27 SDK'sı Xcode 27 gerektiriyor. **iOS derlemesi yalnızca EAS Build ile bulutta yapılabilir.** Gerçek bir iPhone'a kurulum için ücretli Apple Developer Program üyeliği gerekiyor ([Expo](https://expo.dev/articles/testing-and-previewing/test-ios-app-without-mac)).
- Android: Emülatör ve yerel derleme için ileride Android Studio ve JDK kurulumu gerekecek (Owner izniyle). `v0.0.1`'de zorunlu değil; Expo dev build, EAS ya da fiziksel cihaz yeterli.
- RAM (~19,6 GB): Docker (Postgres + API + worker), Metro ve Android emülatörü aynı anda çalışabilir, ama sınırda. Emülatör yerine fiziksel Android cihaz öneriyorum.

## 3. Gereksinim tutarlılık incelemesi

PRD, teknik spesifikasyon ve master prompt genel olarak tutarlı. Bulduğum çelişki ve boşluklar önem sırasıyla:

| # | Önem | Bulgu | Kaynak | Etki |
|---|---|---|---|---|
| C1 | **Yüksek** | *"tüm kütüphane cihazlara topluca yüklenmemelidir"* kuralı, offline-first arama ve düzenleme gereksinimiyle çatışıyor. Offline arama için şarkı, sanatçı ve albüm metadata'sının cihazda bulunması gerekiyor. | PRD §13 ↔ Spec §5.1, §5.4 | Sync tasarımı. Önerim: **metadata (görseller hariç) cihaza artımlı (incremental) senkronize edilsin**, UI sayfalansın, görseller isteğe bağlı inmeye devam etsin → **[KARAR D8]** |
| C2 | **Yüksek** | Lisans mirası *"alt seviye üst seviyeden devralınabilir"* deniyor. Ancak bir şarkı birden fazla albüme ve birden fazla sanatçıya bağlı olabiliyor. Hangi albümün ya da sanatçının lisansının devralınacağı tanımsız. | PRD §10.2, §11.1 ↔ Spec §4.2 | Music Ownership doğruluğu → **[KARAR D10]** |
| C3 | **Yüksek** | Logout sonrası verinin *"yeniden kimlik doğrulama"* ile açılması isteniyor. İnternet yokken kimlik doğrulamanın nasıl yapılacağı tanımsız. | Spec §5.2 | Offline-first deneyimi ve güvenlik → **[KARAR D6]** |
| C4 | **Yüksek** | Restore sonrası tombstone uzlaştırması isteniyor. Ancak silme kayıtları (deletion ledger) yalnızca veritabanında tutulursa, eski bir yedeğe dönüldüğünde o yedekten sonraki silmeler de kaybolur ve silinen veri geri canlanır. | PRD §5, §14 ↔ Spec §4.3, §9.2 | Gizlilik ve KVKK/GDPR riski. Önerim: deletion ledger yedekten **bağımsız** ve daha sık kopyalanan ayrı bir append-only depoda tutulsun → **[KARAR D14]** |
| C5 | Orta | En fazla 3 günlük yedek saklama + 24 saat RPO, ancak 3 günden geç fark edilen bir bozulmanın geri alınamaması demek. Bu durum *"beta veri kaybı önleme zorunludur"* hedefini zayıflatıyor. | Spec §9.2 ↔ §16.2 | Kullanıcı bazlı kurtarma için kalıcı bir değişiklik günlüğü (change log) öneriyorum. Saklama süresi bir maliyet kararı → **[KARAR D14]** |
| C6 | Orta | Self-hosted kurulum resmî hizmetten bağımsız olacak. Ancak resmî mobil uygulamanın self-hosted bir sunucuya bağlanıp bağlanamayacağı tanımsız. Bağlanabilirse, push bildirimleri resmî kimlik bilgilerine (APNs/FCM) bağımlı hale gelir. | PRD §25 ↔ Spec §11, §12 | Push, yapılandırma, mağaza politikası → **[KARAR D12]** |
| C7 | Orta | Master prompt §1, belgelerdeki `KESİNLEŞTİ / GELECEK / ARAŞTIR-ÖNER-ONAY AL` etiketlerine uymamı istiyor. Belgelerde bu etiketler yok. | Master §1 | Şimdilik Spec §2 "kararlaştırılmış", §2.1 ve §19 "araştır", PRD §4.1 ve §24 "gelecek" olarak yorumluyorum. Belgeye etiket eklenmesi isteğe bağlı → **[KARAR D21]** |
| C8 | Düşük | Albüm silinince yalnızca o albüme ait şarkıların Trash'e *"alınabilir"* olduğu söyleniyor. Bunun otomatik mi yoksa kullanıcı seçimi mi olduğu belirsiz. | PRD §11.1 | UI akışı. Önerim: onay ekranında varsayılan olarak seçili gelen bir kullanıcı seçimi → **[KARAR D10b]** |
| C9 | Düşük | MP3 sunucuya yüklenmiyor. Ancak gömülü kapak görselinin ve sözlerin normal görsel yükleme akışına girip girmediği açıkça yazılmamış. | PRD §15.1, §19 | [VARSAYIM] Gömülü kapak cihazda çıkarılır, kırpma ekranından geçer ve normal görsel olarak yüklenir. Ses verisi asla yüklenmez. |

Ek gözlemler (çelişki değil):
- Apple 5.1.1(v), hesap silmenin **uygulama içinden başlatılabilmesini** ve yalnızca devre dışı bırakmanın yeterli olmadığını şart koşuyor. Silmenin makul bir süreçle tamamlanması kabul ediliyor. PRD'deki 14 günlük iptal penceresi bununla uyumlu görünüyor; kullanıcıya süre ve tamamlanma onayı bildirilmeli ([Apple](https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion/)).
- Teknik spesifikasyonun §8'den sonrası İngilizce. Bu tutarlılık açısından bir sorun değil.

## 4. `v1.0.0` kapsamı ve açık hariç tutmalar

**Kapsamda (PRD §4):** Hesap ve kimlik doğrulama (e-posta doğrulama, Owner/Admin için zorunlu TOTP, kurtarma kodları, oturum listesi ve kapatma, hesap kapatma ve 14 gün sonra silme) · kütüphane (şarkı, albüm/single, sanatçı, versiyonlar, favoriler, manuel ve smart listeler, tek seviye klasörler, toplu işlemler, Trash 30 gün) · üretim metadata'sı (kaynak, AI platformu/modeli/sürümü, en fazla 10 prompt ve 10 söz sürümü, TXT/LRC) · katkılar ile hak sahipleri, şarkı/albüm/sanatçı lisansı, append-only lisans geçmişi, PDF/görsel kanıt · MP3 (yerel ID3) ve ZIP içe aktarma, JSON/ZIP dışa aktarma · offline-first ve sync · dashboard, arama (Türkçe normalizasyon, yazım hatası toleransı, offline), filtre, sıralama, onboarding ve demo kütüphane · admin paneli, güvenlik, rate limit, Turnstile (seçici), yedekleme, izleme, maliyet takibi, ticket desteği, bildirim merkezi, push · TR/EN, web, Android, iOS ve PWA · beta/stable/nightly kanalları, feature flag.

**Açıkça hariç (PRD §4.1, §24):** Herkese açık profiller ve paylaşım, Unlisted/Public görünürlük, takip, yorumlar, ortak listeler, sosyal akış, keşfet, öneri motoru · ses yükleme, streaming, çalma · dağıtım (Spotify vb.) · ödeme, abonelik, entitlement · mesajlaşma · masaüstü ve TV uygulamaları · eklenti mağazası · yüzde bazlı hak paylaşımı · Google/Apple ile giriş · SMS 2FA · public üçüncü taraf API, OAuth sağlayıcılığı, webhooks · canlı sohbet desteği.

**Hazırlanabilecek ama kodlanmayacak sınırlar:** Görünürlük alanının ilk günden yalnızca `private` değerini alması; `Party` (kişi/kurum) varlığının ileride hak payı tablosu eklenmesine izin vermesi; API sürümleme. Bunun dışında boş modül, placeholder servis ya da kullanılmayan altyapı kurulmayacak.

## 5. Önerilen mimari ve metinsel diyagram

```
                ┌───────────────────────── İstemciler (tek Expo kod tabanı) ─────────────────────────┐
                │  Web/PWA (Expo Router web + Workbox SW)   Android (dev/EAS build)   iOS (EAS build)  │
                │  ┌──────────── UI (Expo Router, i18n TR/EN, tema, a11y) ────────────┐              │
                │  │  Domain hooks / use-cases (paylaşılan packages/domain)           │              │
                │  │  Local Repository arayüzü ──► Adapter: native=expo-sqlite+SQLCipher           │
                │  │                             └► Adapter: web=IndexedDB+WebCrypto (öneri)     │
                │  │  Sync Engine (outbox, pull cursor, HLC, conflict inbox)          │              │
                │  │  Vault/Key manager (SecureStore | non-extractable CryptoKey)     │              │
                │  └──────────────────────────────────────────────────────────────────┘              │
                └───────────────┬───────────────────────────────────────────────┬────────────────────┘
                     HTTPS REST /api/v1 (OpenAPI)                      Görseller: imzalı URL (GET)
                                │                                               │
 ┌──────────────── Tek VPS · Docker Compose ─────────────────┐                  │
 │  Caddy (TLS, HSTS, CSP, rate-limit ön katman)             │                  │
 │     │                                                     │                  │
 │  API (NestJS modüler monolit)  ◄──── aynı kod ────►  Worker (NestJS ayrı entrypoint)
 │     │  modüller: identity, library, rights, import/export, │  işler: görsel işleme (sharp), PDF tarama,
 │     │  sync, media, notifications, support, admin, audit   │  e-posta, push, export, silme/tombstone,
 │     │                                                      │  yedek tetikleme, metrik toplama
 │     └──────────► PostgreSQL 18 (özel ağ, internete kapalı) ◄┘  kuyruk = pg-boss (Postgres içinde)
 │                 [ClamAV — yalnızca PDF kanıt taraması, KARAR D13]
 └────────────────────────────────────────────────────────────┘
          │ şifreli yedek (restic/pg_dump)                      │ S3 API
          ▼                                                     ▼
  Bağımsız yedek deposu (farklı sağlayıcı)          S3 uyumlu Object Storage (VPS dışı)
  + isteğe bağlı yerel ikincil yedek sunucusu       (kapak, avatar, kanıt; kullanıcı içeriği alan adı ayrı)
```

**İlkeler:**
- **Tek deploy birimi, iki süreç.** API ve worker aynı NestJS kod tabanından çalışır. Mikroservis yok.
- **Redis yok.** Kuyruk pg-boss ile Postgres üzerinde çalışır (pg-boss 12.x, Node 22.12+ ve PostgreSQL 13+ gerektiriyor, [GitHub](https://github.com/timgit/pg-boss)). Böylece ek bir servis gerekmez ve yedekleme tek veritabanından yapılır. Redis yalnızca ölçülmüş bir ihtiyaç ortaya çıkarsa eklenir.
- **İstemcide dosya işleme önce.** MP3 ve ZIP cihazda ayrıştırılır. Sunucuya yalnızca metadata ve onaylanan görseller gider. Bu hem gizliliği hem offline-first'ü destekler.
- **Sağlayıcıdan bağımsızlık.** PostgreSQL, S3 API, SMTP/HTTP e-posta arayüzü ve Docker kullanılır. Self-hosted kurulum aynı Compose dosyasıyla yapılır.

## 6. Domain modülleri ve sınırlar

NestJS modülleri `apps/api/src/modules/<modul>` altında yer alır. Her modül yalnızca kendi tablolarına yazar. Başka bir modüle public servis arayüzü ya da domain event ile erişir.

| Modül | Sorumluluk | Bağımlı olabileceği modüller |
|---|---|---|
| `identity` | Kayıt, e-posta doğrulama, parola (Argon2id), oturumlar, TOTP, kurtarma kodları, Owner bootstrap, ToS/Privacy onay kaydı | `audit`, `notifications` (event) |
| `profile` | Kullanıcı adı, görünen ad, avatar, bio, tercihler (dil, açılış sayfası, dashboard düzeni, görünüm) | `identity`, `media` |
| `library` | Library (birincil/demo/test), Song, Artist, Album/Release, AlbumTrack, SongVersion grubu, söz ve prompt geçmişi, Genre, Tag, Favorite, List, ListFolder, SmartList, Trash, birleştirme, duplicate tespiti, arama | `media`, `audit` |
| `rights` | Party (kişi/kurum), Credit, RightsHolder, License (3 seviye), effective license hesaplama, LicenseEvent (append-only), LicenseEvidence | `library` (okuma), `media` |
| `catalog` | Global AI platform/model kataloğu (Admin), kullanıcıya özel platformlar, hazır tür ve etiket seed'leri | — |
| `sync` | Push/pull protokolü, operation log, HLC, çakışma kayıtları, tombstone, cihaz cursor'ları | `library`, `rights` (domain servisleri üzerinden yazar) |
| `import-export` | ZIP/MP3 import oturumu, idempotency (kaynak fingerprint), JSON/ZIP export işleri | `library`, `rights`, `media` |
| `media` | Yükleme (presigned), MIME allowlist, sharp ile WebP varyantları, kota hesabı, kanıt taraması, imzalı GET URL'leri | — |
| `notifications` | Bildirim merkezi, kategoriler, okundu durumu, push token'ları, e-posta | — |
| `support` | Ticket, mesaj, atama, durum | `notifications`, `media` |
| `admin-security` | IP/hesap kısıtlama, askıya alma, Turnstile doğrulaması, rate-limit politikaları, sınırlı ve onaylı destek erişimi (AdminAccessGrant), feature flag, beta kayıtları | `audit` |
| `audit` | Append-only audit log, security event'leri (içeriksiz) | — |
| `ops` | Sağlık, metrik özeti, yedek durumu ve manuel tetikleme, maliyet kayıtları, uyarı eşikleri | — |
| `analytics` | Yalnızca opt-in anonim ürün olayları (içeriksiz); varsayılan kapalı | — |

İstemci tarafı: `apps/app/src/features/<alan>`. Paylaşılan kod (`packages/domain`): şema doğrulama, sync protokol tipleri, Türkçe normalizasyon, lisans miras kuralı, ZIP satır ayrıştırıcı. Bu paket istemci ve sunucuda **aynı** kuralların çalışmasını sağlar.

## 7. Ön veri modeli ve ilişkiler (ERD açıklaması)

Library varlıklarının hepsi `library_id` ve `owner_user_id` taşır. Kimlik olarak istemcide üretilen **UUIDv7** kullanılır; bu, offline oluşturmayı ve idempotent upsert'i mümkün kılar. Hepsinde `revision`, `created_at`, `updated_at` ve `deleted_at` (Trash) bulunur.

- **Kimlik ve hesap:** `User` 1–N `Session` (opak token hash'i, cihaz/tarayıcı bilgisi, son etkinlik), `Device`, `TotpCredential`, `RecoveryCode` (hash), `ConsentRecord` (belge türü, sürüm, zaman), `AccountDeletionRequest` (planlanan tarih, iptal), `Role` (User/Admin/Owner).
- **Library:** `User` 1–N `Library` (`primary` | `demo` | `test`). Bu ayrım v1 gereksinimlerinden geliyor: demo kütüphane ve beta için izole test kütüphanesi. Demo içerik kotaya sayılmaz.
- **Müzik çekirdeği:**
  - `Song` N–M `Artist` → `SongArtist(role: primary|featured|contributor…, position)`
  - `Song` N–M `Album` → `AlbumTrack(position, disc_no NULL)`. Çok diskli albüm için yalnızca alan var, UI yok.
  - `Album` N–M `Artist` → `AlbumArtist`. Şarkı sanatçılarından bağımsız.
  - `Album.type`: `single` | `album`
  - `Song.work_id` → `Work` (versiyon grubu), `Song.version_type` (genişletilebilir katalog)
  - `Song` 1–N `LyricsVersion(format: txt|lrc, is_active)` ve 1–N `PromptVersion(is_active)`. Uygulama kuralı en fazla 10 sürüm; eski sürüme dönüş yeni bir aktif sürüm yaratır.
  - `Song` 0..1 `ProductionInfo(source: ai|human|human_ai|other, platform_id → AiPlatform | UserAiPlatform, model_id → AiModel NULL, model_version text NULL, production_date NULL)`
  - Teknik alanlar: `isrc`, `bpm`, `musical_key`, `sample_rate`, `bitrate`, `bit_depth`. Hepsi nullable; bilinmeyen değer uydurulmaz.
  - `Genre` (global seed + kütüphaneye özel), `SongGenre` (uygulamada en fazla 3) · `Tag`, `SongTag` · `Favorite(entity_type, entity_id)`
  - `List` N–M `Song` → `ListItem(position, UNIQUE(list_id, song_id))` · `ListFolder` 1–N `List` (nullable) · `SmartList(rules jsonb, sürümlü şema)`
- **Haklar:** `Party(kind: person|organization, name…)`. Credit ile RightsHolder **ayrı ilişkiler**, ancak ikisi de `Party`'yi referans alır.
  - `Credit(song_id, party_id, role)`
  - `License(scope: artist|album|song, scope_id, holder_party_id NULL, license_type, custom_text, ai_terms_ref, commercial_use: yes|no|unknown, derivative_use: yes|no|unknown, source_url, status: set|inherit|unknown)`
  - `LicenseEvent` (önceki/yeni JSON, aktör, zaman, not; append-only, UPDATE/DELETE trigger ile engellenir)
  - `LicenseEvidence(license_id, media_asset_id, name, description)`
  - İleride eklenecek `RightsShare(party_id, percent)` bu modele kırılmadan oturur.
- **Medya:** `MediaAsset(owner, purpose, object_key, mime, bytes, scan_status, variants jsonb)` · `StorageUsage` (kullanıcı başına toplam; tüm varyantlar dahil)
- **Sync:** `SyncOperation(op_id UNIQUE, user_id, device_id, entity, entity_id, fields jsonb, base_revision, hlc, received_at, status)` · `SyncConflict(entity, field, local, remote, durum)` · `Tombstone(entity, entity_id, deleted_hlc)` · `DeviceCursor`
- **Diğer:** `ImportSession` / `ImportItem(fingerprint UNIQUE)`, `ExportJob`, `Notification`, `NotificationPreference`, `PushToken`, `SupportTicket`, `TicketMessage`, `AuditLog`, `SecurityEvent`, `AdminAccessGrant(reason, scope, expires_at, user_consent)`, `FeatureFlag`, `BetaEnrollment`, `CostEntry`, `AlertRule`
- **Silme defteri:** `DeletionLedger` (hesap ve kalıcı silme kayıtları; yalnızca ID/hash ve zaman, kişisel veri yok). DB yedeğinden ayrı olarak dışarı kopyalanır (bkz. C4).
- **Kurallar:**
  - Sanatçının şarkı ilişkisi varken hard delete yok.
  - Albüm silinirken yalnızca başka albümü olmayan şarkılar Trash'e gider.
  - Birleştirme işlemleri `MergeRecord` ile kaydedilir; undo süresi tanımlanacak.
  - Arama için `search_norm` kolonları ve `pg_trgm` indeksleri.

## 8. Offline-first ve senkronizasyon tasarımı

**Yerel depolama [ÖNERİ, KARAR D5]:**
- **Native (Android/iOS):**
  - `expo-sqlite` ve `useSQLCipher` config plugin kullanılır. SQLCipher Android, iOS ve macOS'ta destekleniyor; anahtar açılıştan hemen sonra `PRAGMA key` ile verilir ([Expo SQLite v58](https://docs.expo.dev/versions/v58.0.0/sdk/sqlite/)).
  - **Dikkat:** Belgeye göre SQLCipher derlemede yoksa `PRAGMA key` *sessizce hiçbir şey yapmıyor*. Bu yüzden açılışta şifrelemenin gerçekten etkin olduğunu doğrulayan bir test zorunlu (`PRAGMA cipher_version`).
- **Anahtar saklama (native):**
  - Kullanıcı başına rastgele bir DEK (veri şifreleme anahtarı) üretilir. DEK, `expo-secure-store` içinde saklanır (Android Keystore ile şifreli, iOS Keychain).
  - SecureStore web'i **desteklemiyor** ([SecureStore v58](https://docs.expo.dev/versions/v58.0.0/sdk/securestore/)).
  - iOS'ta Keychain verisi uygulama silinip yeniden kurulunca da kalabiliyor. Bu nedenle kurulum kimliğiyle eşleştirme yapılmalı.
- **Web:**
  - `expo-sqlite` web'de wa-sqlite tabanlı çalışıyor ve alfa durumda (en güncel belgeler). SharedArrayBuffer için COOP/COEP başlıkları gerektiriyor, SQLCipher'ı da desteklemiyor.
  - Önerim: **IndexedDB'de kayıt bazında AES-GCM şifreleme** (Web Crypto). Anahtar, `extractable:false` bir `CryptoKey` olarak saklanır. Kilit açıldıktan sonra bellek içi bir arama indeksi kurulur.
  - Gerekçe: Bu yöntem COOP/COEP gerektirmiyor; COOP/COEP, Turnstile iframe'i ve harici kaynaklarla çakışma riski taşıyor. Ayrıca olgun bir API kullanıyor.
  - Bedeli: İki ayrı depolama adaptörünün bakımı ve testi gerekiyor.
  - **Dürüst sınır:** Web'deki şifreleme diske ve tarayıcı profiline erişen birine karşı koruma sağlar. XSS'e ya da ele geçirilmiş bir tarayıcıya karşı koruma sağlamaz.

**Hesap izolasyonu ve logout:**
- Her hesap için ayrı veritabanı ya da depo kullanılır. Adı **immutable `user_id`** ile belirlenir; e-posta anahtar olarak kullanılmaz. Anahtar da hesaba özeldir.
- Logout sırasında oturum token'ları silinir, DEK bellekten atılır ve kasa kilitlenir. Veri ve sarılmış (wrapped) anahtar cihazda kalır.
- Başka bir hesap kilitli kasayı açamaz.
- **[KARAR D6]** Offline kilit açma:
  - (A) Yalnızca çevrimiçi yeniden giriş: sunucu, DEK'i açan anahtarı (KEK) giriş sonrasında verir. Logout sonrası internet yoksa veri açılamaz.
  - (B) **[ÖNERİ]** Çevrimiçi giriş **veya** çevrimdışıyken parola ile açma (Argon2id ile parolaya dayalı KEK; native'de isteğe bağlı biyometrik). Bedeli: parola başka bir cihazda değiştirildiğinde yerel kasanın bir sonraki çevrimiçi girişte yeniden sarılması gerekir.

**Sync protokolü [ÖNERİ, KARAR D7]:** Özel bir operation-log sync'i öneriyorum.
- Gerekçe: Gereksinimler çok spesifik (alan bazlı birleştirme, güvenilir zamanla LWW, belirsiz durumda iki sürümü koruma, tombstone, kullanıcı bazlı kurtarma). Ayrıca self-hosting'de üçüncü taraf bir sync servisine bağımlılık istenmiyor.
- Alternatifler: PowerSync, LiveStore, TinyBase. Expo'nun local-first rehberi bunları listeliyor ([Expo local-first](https://docs.expo.dev/guides/local-first/)). Ancak ek bir servis ya da farklı bir veri modeli getiriyorlar.
- Akış:
  1. **Yerel yazma:** Kayıt hemen yerel DB'ye yazılır ve aynı transaction içinde `outbox`'a bir işlem eklenir: `op_id` (idempotency), `device_id`, `entity`, `entity_id`, değişen alanlar, `base_revision`, `hlc`.
  2. **Push:** `POST /api/v1/sync/push` toplu ve idempotent çalışır; aynı `op_id` tekrar gelirse aynı sonuç döner. Sunucu sahiplik ve yetki kontrolü yapar, alan bazlı uygular ve her işlem için sonuç döner (`applied`, `merged`, `conflict` ya da `rejected_tombstoned`).
  3. **Pull:** `GET /api/v1/sync/pull?cursor=` sunucu sırasına göre değişiklikleri ve tombstone'ları sayfalayarak döner.
- **Zaman:**
  - Hybrid Logical Clock (HLC) kullanılır. Fiziksel bileşen, son sync'te ölçülen sunucu saati farkıyla düzeltilir.
  - İstemci bir **zaman güveni** değeri tutar: son çevrimiçi sync'ten bu yana geçen süre, reboot ya da cihaz saati sıçraması tespiti.
  - Cihaz saati tek başına güvenilir kabul edilmez.
- **Çakışma kuralları:**
  - Farklı alanlarda değişiklik varsa birleştirilir.
  - Aynı alanda iki değişiklik varsa ve HLC farkı belirsizlik penceresinden büyükse LWW uygulanır.
  - Fark pencerenin içindeyse ya da zaman güveni düşükse iki değer `SyncConflict` olarak saklanır ve kullanıcıya karşılaştırma gösterilir. Sessiz veri kaybı olmaz.
  - Liste sıralaması gibi sıralı veriler için kesirli sıralama anahtarı (fractional index) kullanılır; böylece eşzamanlı sıralama değişiklikleri birleşebilir.
- **Silme:**
  - Trash bir soft delete'tir ve geri alınabilir. Kalıcı silme bir tombstone yaratır; tombstone yalnızca ID ve HLC içerir.
  - Tombstone'lu bir kayda gelen eski bir güncelleme **reddedilir**, kayıt diriltilmez.
  - Trash'ten geri alma açık bir `restore` işlemidir.
  - ID-only tombstone'ların süresiz saklanmasını öneriyorum. Kişisel veri içermedikleri için çok uzun süre offline kalan cihazlar da güvenle uzlaşabilir.
- **Kullanıcı bazlı kurtarma (beta):** `SyncOperation` ve entity geçmişi belirli bir süre tutulur. Tek bir kullanıcının verisi bir zaman noktasına geri sarılabilir; bunun için tüm veritabanını restore etmek gerekmez.
- **Önbellek temizleme:** Storage Manager, hesap başına ve tüm cache için temizleme sunar. Bekleyen outbox varsa önce uyarı gösterir.

## 9. Güvenlik, gizlilik ve tehdit değerlendirmesi

**Kimlik doğrulama [ÖNERİ, KARAR D4]:**
- Parolalar Argon2id ile hash'lenir.
- Oturumlar **opak token** olarak tutulur ve DB'de yalnızca hash'leri saklanır. Bu, oturum listesi ve tekil iptal gereksinimini doğrudan karşılar.
- Web'de `HttpOnly`, `Secure`, `SameSite=Lax` cookie ve CSRF token kullanılır. Native'de refresh token SecureStore'da, kısa ömürlü access token bellekte tutulur.
- Her yenilemede token döndürülür (rotation); eski bir token yeniden kullanılırsa tüm oturum zinciri iptal edilir.
- TOTP ve tek kullanımlık, hash'li kurtarma kodları kullanılır.
- E-posta doğrulama token'ı tek kullanımlık ve süreli olur; yeniden gönderme limitlidir.
- Owner hesabı bir CLI bootstrap komutuyla, tek kullanımlık bir kodla oluşturulur ve ilk girişte 2FA zorunludur.

**Tehdit modeli özeti (STRIDE düzeyinde, v0.1'de ayrıntılandırılacak):**
- **Yetkilendirme (IDOR):** Her sorgu `owner_user_id` kapsamında çalışır. Repository katmanında zorunlu bir scope uygulanır. PostgreSQL Row Level Security ikinci bir savunma hattı olarak değerlendirilecek.
- **XSS:** Sıkı bir CSP kullanılır. Kullanıcı içeriği (söz, prompt, notlar) HTML olarak render edilmez.
- **Kullanıcı yüklemeleri:** Ayrı bir alan adından ve imzalı URL ile sunulur. `Content-Disposition` ve `X-Content-Type-Options` başlıkları ayarlanır.
- **SSRF:** Sunucu, lisans kaynak URL'si gibi kullanıcı girdisi URL'leri **hiçbir zaman fetch etmez**.
- **Dosya:**
  - MIME tipi sihirli baytlardan (magic bytes) doğrulanır.
  - Görseller sharp ile yeniden kodlanır; bu, EXIF ve gömülü yükleri temizler.
  - PDF'ler karantinaya alınır, taranır ve ancak ondan sonra erişime açılır. 10 MB sınırı ve kota kontrolü uygulanır.
- **ZIP (istemcide):**
  - Dosya sayısı, toplam açılmış boyut ve sıkıştırma oranı sınırlanır (ZIP bomb koruması).
  - Yol geçişi (path traversal) ve iç içe ZIP'ler yok sayılır.
  - Satırlar tek tek ayrıştırılır.
  - Import oturumu fingerprint ile idempotent çalışır.
- **Kötüye kullanım:**
  - Rate limit hesap ve IP bazında uygulanır.
  - Turnstile yalnızca riskli akışlarda devreye girer ve token sunucu tarafında doğrulanır. Native uygulamada Turnstile **WebView içinde** çalışıyor; resmî bir native SDK yok ([Cloudflare](https://developers.cloudflare.com/turnstile/get-started/mobile-implementation/)).
  - Paylaşılan IP'ler toptan engellenmez.

**Gizlilik:**
- Admin özel içeriği görmez. İstisnai destek erişimi gerekçe, kapsam, süre, kullanıcı onayı ve audit kaydı gerektirir.
- Loglara ve analitiğe başlık, söz, prompt, dosya içeriği ya da parola yazılmaz. Pino redaction ve izin verilen alan listesi (allowlist) kullanılır.
- Ürün analitiği opt-in ve varsayılan kapalıdır; observability ve security telemetry ondan ayrı çalışır.
- **[VARSAYIM, KARAR D15]** v1'de **uçtan uca şifreleme (E2EE) yok**. Sunucu verisi altyapı düzeyinde okunabilir. Admin kısıtlaması yazılım ve süreçle sağlanır, kriptografik değildir. Bunun kullanıcıya dürüstçe anlatılması gerekiyor.
- KVKK ve GDPR uyumluluğu için garanti verilmez. ToS/Privacy, AGPL, marka ve CLA metinleri hukuk incelemesine gider.

## 10. Platform uyumluluk bulguları (erişim: 2026-11-29)

| Konu | Bulgu | Kaynak |
|---|---|---|
| Expo SDK | **SDK 58** (15 Ekim 2026, React Native 0.88, iOS 27 hedefli). SDK 57 RN 0.86, SDK 56 RN 0.85. | [expo.dev/changelog/sdk-58](https://expo.dev/changelog/sdk-58) |
| SDK 58 ve Node | Node 22.13+, 24.3+ veya 26+; tek numaralı sürümler desteklenmiyor. *(Sayfanın kesilmiş kısmından özetlendi; v0.0.1'de doğrulanacak.)* Yerel Node 24.19 bu aralıkta. | aynı |
| iOS derleme | iOS 27 SDK Xcode 27 gerektiriyor. Windows'tan **EAS Build** ile yapılabilir. Free plan ayda 15 iOS ve 15 Android derlemesi veriyor. Cihaza kurulum için ücretli Apple Developer hesabı gerekiyor. | [Expo pricing](https://expo.dev/pricing), [iOS without Mac](https://expo.dev/articles/testing-and-previewing/test-ios-app-without-mac) |
| Web / PWA | Expo manifest ve favicon üretiyor. **Service worker hazır gelmiyor**, Workbox öneriliyor. Expo SW'nin beklenmedik davranışlara yol açabileceği konusunda uyarıyor. SDK 58'de Expo Router web için `server` çıktısı varsayılan. | [Expo PWA](https://docs.expo.dev/guides/progressive-web-apps/) |
| SQLite / SQLCipher | Native'de SQLCipher var. Web'de SQLCipher yok; COOP/COEP ve wasm gerekiyor; web'in hazır derlemesinde FTS yok. | [Expo SQLite v58](https://docs.expo.dev/versions/v58.0.0/sdk/sqlite/) |
| SecureStore | Android, iOS ve tvOS'ta var; **web'de yok**. | [SecureStore v58](https://docs.expo.dev/versions/v58.0.0/sdk/securestore/) |
| Push | `expo-notifications` yalnızca Android ve iOS'u destekliyor; **web push için ayrı bir VAPID/Service Worker uygulaması gerekiyor**. iOS'ta web push yalnızca ana ekrana eklenmiş PWA'da çalışıyor (iOS 16.4+, standalone mod, kullanıcı etkileşimiyle izin). Açık bir WebKit hatası (268797) bildirime dokunma olayını etkiliyor. | [Expo Notifications v58](https://docs.expo.dev/versions/v58.0.0/sdk/notifications/), [WebKit](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/), [WebKit bug](https://bugs.webkit.org/show_bug.cgi?id=268797) |
| Dosya seçici | `expo-document-picker` `multiple` seçeneğini ve önbelleğe kopyalamayı (`copyToCacheDirectory`) destekliyor; `expo-file-system` `File` API'si var. Çoklu seçimin platform desteği belgelerde tutarsız, **spike gerekiyor**. | [DocumentPicker](https://docs.expo.dev/versions/latest/sdk/document-picker/), [FileSystem](https://docs.expo.dev/versions/latest/sdk/filesystem/) |
| ID3 okuma | `music-metadata` 11.x ID3v1, ID3v2.2, 2.3 ve 2.4'ü destekliyor; tarayıcıda `parseBlob` ile çalışıyor. **React Native desteği doğrulanmadı.** Plan: dosya baytları okunup buffer ile ayrıştırılacak; olmazsa yalnızca ID3 başlığı ve Xing/VBR kaydını okuyan dar bir ayrıştırıcı yazılacak. | [music-metadata](https://github.com/borewit/music-metadata) |
| Monorepo | Expo, Bun, npm, pnpm ve Yarn workspace'lerini birinci sınıf destekliyor. pnpm'de izole kurulum varsayılan; bazı paketlerde `nodeLinker: hoisted` gerekebiliyor. Monorepoda tek bir React ve React Native sürümü zorunlu. | [Expo monorepos](https://docs.expo.dev/guides/monorepos/) |
| Backend | **NestJS 12** (12.1.x): yalnızca ESM, Node en az 20.19 veya 22.12; CLI generator'ları Node 22.22.3+, 24.15+ veya 26+ istiyor. | [NestJS migration](https://docs.nestjs.com/migration-guide), [endoflife.date](https://endoflife.date/nestjs) |
| ORM | **Prisma 7.x** (bulunabilen son sürüm 7.9.x, Temmuz 2026). Rust'sız istemci kullanıyor; driver adapter (`@prisma/adapter-pg`) zorunlu. | [Prisma changelog](https://www.prisma.io/changelog) |
| Veritabanı | **PostgreSQL 18.7** (12 Kasım 2026; 18.x desteği Kasım 2030'a kadar). PG 19 henüz RC aşamasında. | [PG versioning](https://www.postgresql.org/support/versioning/) |
| Node | Node 24 Maintenance LTS'e geçti (20 Ekim 2026, EOL 30 Nisan 2028). Node 26 Active LTS (28 Ekim 2026, EOL 30 Nisan 2029). Node 27'den itibaren yılda bir major sürüm çıkacak. | [Node.js blog](https://nodejs.org/en/blog/announcements/evolving-the-nodejs-release-schedule), [nodejs/Release](https://github.com/nodejs/Release) |
| Google Play | 13 Kasım 2023'ten sonra açılan **kişisel** geliştirici hesapları, production'a geçmeden önce 12 test kullanıcısıyla 14 gün kesintisiz kapalı test yapmak zorunda. | [Play Console Help](https://support.google.com/googleplay/android-developer/answer/14151465) |
| Apple | Hesap silmenin uygulama içinden başlatılabilmesi zorunlu (5.1.1(v)). | [Apple](https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion/) |

## 11. Owner onayı gerektiren teknik seçimler

| ID | Konu | Seçenekler | Öneri ve gerekçe |
|---|---|---|---|
| D1 | Node sürüm politikası | (A) Node 26 Active LTS · (B) Node 24 Maintenance LTS (kurulu) | **A.** Daha uzun destek (EOL 2029). SDK 58 ve NestJS 12 Node 26'yı destekliyor. Prisma 7 ve pg-boss uyumluluğu v0.0.1'de doğrulanacak; sorun çıkarsa B'ye dönülür. `.nvmrc` ve `engines` ile sabitlenir. Kurulum için izniniz gerekiyor. |
| D2 | Paket yöneticisi ve monorepo | (A) pnpm workspaces · (B) npm workspaces · (C) A + Turborepo | **A.** Katı bağımlılık çözümü, `catalog:` ile tek noktadan sürüm sabitleme, Expo'nun birinci sınıf desteği. Turborepo yalnızca CI süresi sorun olursa eklenir. Not: Node 25+ corepack'i birlikte dağıtmıyor; pnpm ayrıca kurulmalı (izinle). |
| D3 | Kuyruk / worker | (A) pg-boss · (B) BullMQ + Redis | **A.** Ek servis yok, tek yedek, düşük maliyet. B yalnızca ölçülmüş bir yük gerekçesiyle seçilmeli. |
| D4 | Oturum modeli | (A) Opak oturum token'ı (web: cookie, native: SecureStore) · (B) JWT access + refresh | **A.** İptal ve oturum listesi gereksinimi doğrudan karşılanıyor; daha basit ve güvenli. |
| D5 | Web yerel depolama | (A) IndexedDB + Web Crypto kayıt şifrelemesi · (B) expo-sqlite web (alfa, COOP/COEP, şifresiz) + alan şifreleme | **A.** Olgun bir API; COOP/COEP ve Turnstile çakışmasından kaçınıyor. Native tarafta SQLCipher. Repository arayüzü ortak olacak. |
| D6 | Logout sonrası offline kilit açma | (A) Yalnızca çevrimiçi · (B) Çevrimiçi veya offline parola (+ biyometrik) | **B.** Offline-first ruhuna uygun. Parola değişikliğinde yeniden sarma gerekiyor. |
| D7 | Sync motoru | (A) Özel op-log sync (NestJS içinde) · (B) PowerSync veya benzeri | **A.** Özel çakışma kurallarını ve self-hosting bağımsızlığını korur; tamamen bizim kontrolümüzde olur. Bedeli daha fazla mühendislik ve test. |
| D8 | Cihazdaki veri kapsamı (C1) | (A) Tüm metadata artımlı olarak cihazda, görseller isteğe bağlı · (B) Kısmi cache, offline arama yalnızca cache içinde | **A.** Offline arama ve düzenleme gereksinimi ancak böyle karşılanır. PRD §13'teki *"topluca yükleme"* ifadesi UI'ın sayfalaması ve ilk açılış yükü olarak yorumlanır; bu yorumu onaylamanızı istiyorum. |
| D9 | Yol haritası sırası | (A) Yerel öncelikli veri katmanı ve temel sync `v0.2`'de, sağlamlaştırma `v0.5`'te · (B) Spesifikasyondaki sıra (sync `v0.5`'te) | **A.** B'de `v0.2`–`v0.4` online-only yazılıp sonra yeniden yazılmak zorunda kalır. A bunu önler. |
| D10 | Lisans mirası (C2) ve albüm silme (C8) | (a) Şarkı lisansı `inherit` ise yalnızca kullanıcının seçtiği **birincil albüm**, o da yoksa **birincil sanatçı** · (b) Birden fazla aday varsa effective değer "belirsiz" olur ve kullanıcıdan seçim istenir | **a + b birlikte:** varsayılan olarak birincil ilişki, belirsizse açık uyarı. C8 için onay ekranında varsayılan olarak seçili gelen bir kullanıcı seçimi. |
| D11 | Push sağlayıcısı | (A) Expo Push Service + ayrı Web Push (VAPID) · (B) Doğrudan FCM ve APNs + Web Push | **B.** Self-hosting ve sağlayıcı bağımsızlığı. Bedeli daha fazla yapılandırma. Kesin karar v0.6 öncesinde verilebilir. |
| D12 | Resmî mobil uygulama ile self-hosted sunucu (C6) | (A) Resmî uygulama yalnızca resmî sunucuya bağlanır; self-hosted kurulumlar kendi derlemelerini üretir · (B) Uygulamada sunucu URL'si seçilebilir | **A** v1 için. B push, Turnstile ve mağaza politikası açısından karmaşık. Daha sonra yeniden değerlendirilebilir. |
| D13 | PDF kanıt taraması | (A) ClamAV konteyneri (ek ~1–2 GB RAM [VARSAYIM]) · (B) Harici tarama API'si | **A.** Gizlilik için daha iyi (dosya dışarı gitmiyor). VPS boyutunu etkiliyor. |
| D14 | Yedek ve silme defteri (C4, C5) | Spesifikasyondaki 3 günlük günlük yedek + **yedekten ayrı DeletionLedger** + kullanıcı bazlı değişiklik günlüğü · ya da saklamanın 7 günlük + 4 haftalık olarak uzatılması | Ledger ayrımı **zorunlu öneri.** Saklama süresinin uzatılması bir maliyet kararı, sizde. PITR/WAL v0.6 sonrasında değerlendirilir. Araç: restic (şifreleme, checksum, saklama politikası) ve `pg_dump`. |
| D15 | Şifreleme kapsamı | v1'de E2EE yok (sunucu tarafında okunabilir) · ya da E2EE (arama, destek ve export'u ciddi şekilde zorlaştırır) | **E2EE yok** ve kullanıcıya şeffaf bir açıklama. Onaylamanızı istiyorum. |
| D16 | Mağaza hesapları | Google Play: kişisel hesap (12 test kullanıcısı / 14 gün zorunlu) ya da kurumsal hesap · Apple Developer Program üyeliğinin zamanı · test cihazları | Kurumsal hesap mümkünse onu öneriyorum. Apple üyeliği v0.2 civarında, gerçek cihazda SecureStore ve SQLCipher testi için gerekli. |
| D17 | E-posta sağlayıcısı | SMTP/HTTP soyutlaması ile Postmark, Amazon SES, Resend ya da kendi SMTP sunucusu | Soyutlama v0.1'de kurulur, sağlayıcı v0.1 içinde maliyet karşılaştırmasıyla seçilir. Geliştirmede Mailpit konteyneri kullanılır. |
| D18 | Sürüm formatı | `v1.2.0-beta.1`, `-rc.1` (SemVer prerelease) | Spesifikasyonun önerisini onaylamanızı istiyorum. |
| D19 | Gözlemlenebilirlik | (A) Yapılandırılmış log (pino) + Prometheus metrikleri + admin panelinde özet · (B) Sentry (SaaS) ya da GlitchTip (self-host) | Başlangıçta A. Hata izleme aracı v0.6'da seçilir; gizlilik filtresi zorunlu. |
| D20 | Yerel geliştirme için S3 | Garage, SeaweedFS ya da LocalStack | [VARSAYIM] MinIO topluluk sürümünün dağıtım modeli değişti. v0.0.1'de doğrulanıp biri seçilecek. Production sağlayıcısı (R2, B2, Hetzner vb.) ayrıca kararınıza kalıyor. |
| D21 | Belge etiketleri (C7) | PRD ve teknik spesifikasyona `KESİNLEŞTİ/GELECEK/ARAŞTIR` etiketlerinin eklenmesi ya da mevcut yorumun kabulü | Onayınızla küçük bir belge PR'ı. |

**Önerilen monorepo düzeni (öneri; henüz hiçbir dosya oluşturulmadı):**
```
myfiso/
├─ apps/
│  ├─ app/            # Expo (Expo Router) — web, Android, iOS
│  └─ api/            # NestJS modüler monolit (main.ts = API, worker.ts = worker)
├─ packages/
│  ├─ domain/         # paylaşılan şemalar, sync protokolü, TR normalizasyon, lisans kuralları
│  ├─ api-client/     # OpenAPI'den üretilen tipli istemci
│  └─ config/         # tsconfig, eslint, prettier ortak ayarları
├─ infra/             # docker compose (dev, staging, prod), Caddy, yedek scriptleri
├─ docs/              # mevcut belgeler + architecture/decisions (ADR) + kılavuzlar
└─ .github/           # workflows, issue/PR şablonları, CODEOWNERS
```

**Geliştirme akışı:**
- `main` korumalı; işler `feat/*`, `fix/*` ve `docs/*` branch'lerinde yapılır ve PR ile birleştirilir.
- CI şunları çalıştırır: lint, typecheck, unit testler, Postgres servis konteyneriyle integration testleri, API Docker imajı, `expo export -p web`, CodeQL/dependency review ve gitleaks.
- Staging ortamına main'e merge sonrasında otomatik deploy yapılır. Production deploy, GitHub Environment onay kuralıyla **yalnızca Owner** tarafından başlatılır.
- EAS derlemeleri manuel tetiklenir. Mağaza yayını ve imzalama Owner'dadır.

## 12. `v0.0.1` → `v1.0.0` faz planı

| Faz | Teslimatlar | Bağımlılık |
|---|---|---|
| **v0.0.1 Temel** | Git deposu ve GitHub (Public, AGPL-3.0, korumalı `main`, şablonlar, SECURITY.md) · monorepo iskeleti · TS strict, ESLint, Prettier · NestJS `/api/v1/health` + OpenAPI · Prisma + PG18 (Docker Compose dev) · pg-boss worker iskeleti · Expo app (3 platformda çalışan boş kabuk, Expo Router, i18n TR/EN, tema token'ları) · CI · ADR 0001–000N · **Spike'lar:** (1) SQLCipher dev build ve şifreleme doğrulama testi, (2) web IndexedDB + WebCrypto prototipi, (3) MP3 ID3 okuma (web ve native), (4) Prisma 7 + NestJS 12 + Node seçimi uyumluluğu, (5) S3 dev aracı seçimi | §15 kararları |
| **v0.1 Kimlik** | Kayıt, e-posta doğrulama, giriş, opak oturumlar, oturum listesi ve kapatma, TOTP, kurtarma kodları, Owner bootstrap, ToS/Privacy onayı, profil, güvenlik bildirimleri (e-posta), hesap kapatma ve 14 günlük silme akışı (Apple uyumlu), rate limit, audit/security event temeli, tehdit modeli belgesi | v0.0.1 |
| **v0.2 Çekirdek kütüphane + yerel öncelik** | Library/Song/Artist/Album/List/Favorite/Genre/Tag CRUD · yerel DB adaptörleri ve outbox · temel push/pull sync (tek cihaz, LWW) · Trash · arama (server: pg_trgm + normalizasyon; istemci: yerel) · navigasyon, dashboard v1, liste ve grid | v0.1, D5–D9 |
| **v0.3 Üretim ve lisans** | ProductionInfo, AI kataloğu (Admin) ve kullanıcıya özel platformlar · prompt ve söz geçmişi (≤10, LRC) · versiyon grupları · Party, Credit, RightsHolder, 3 seviyeli lisans + effective hesaplama · LicenseEvent (append-only) · kanıt yükleme (karantina, tarama) · görsel pipeline (kırpma, WebP varyantları, kota) | v0.2, D10, D13 |
| **v0.4 İçe/dışa aktarma** | MP3 çoklu seçim, ID3, önizleme ve düzenleme tablosu · ZIP (istemcide, bomb koruması, eşleştirme raporu, sanatçı oluşturma onayı, idempotent) · duplicate tespiti · JSON/ZIP export · birleştirme akışları · onboarding ve demo kütüphane | v0.3 + **gerçek ZIP örnekleri** |
| **v0.5 Offline sağlamlaştırma** | Çoklu cihaz, HLC + zaman güveni, çakışma kutusu ve karşılaştırma UI'ı, tombstone ve diriltme engeli, çoklu hesap kasası, logout kilidi, offline kilit açma (D6), Storage Manager, bekleyen sync uyarıları, kaos ve ağ kesintisi testleri | v0.2–v0.4 |
| **v0.6 Admin ve operasyon** | Admin paneli (kullanıcı ve güvenlik işlemleri, içeriğe erişim yok), AdminAccessGrant, Turnstile (web ve WebView), bildirim merkezi + push (D11), destek ticket'ları, izleme ve uyarı eşikleri, maliyet kayıtları, şifreli yedek, DeletionLedger, restore prosedürü ve **gerçek restore testi**, feature flag | v0.5 |
| **v0.7 UI, platform, yerelleştirme** | Smart list oluşturucu, toplu işlemler, özelleştirilebilir görünümler, dashboard düzeninin cihaz sınıfına göre senkronu, PWA (Workbox, web push), erişilebilirlik temeli, reduce-motion, RTL hazırlığı, opt-in analitik | v0.6 |
| **v0.8 Test sertleştirme** | E2E testler (web: Playwright; native: Maestro [VARSAYIM]), güvenlik testleri (OWASP ASVS kontrol listesi, bağımlılık taraması), performans (10 bin şarkılık kütüphane), çapraz platform test matrisi, yük testi | v0.7 |
| **v0.9 Beta** | Beta kanalı (TestFlight, Play kapalı test, beta web alt alan adı), izole test kütüphanesi, kullanıcı bazlı kurtarma, kanal geçiş akışı, hukuk metinlerinin uzman incelemesine gönderilmesi, mağaza hazırlığı | v0.8, D16 |
| **v1.0.0** | Kritik veya yüksek öncelikli açık hata olmadan, Owner onayıyla stable sürüm | Owner |

## 13. Fazlara göre kabul kriterleri ve test stratejisi

**Her faz için ortak kapı:**
- CI'da lint, typecheck, test ve build yeşil.
- Kritik veya yüksek öncelikli açık hata yok.
- Değişen davranışlar belgelenmiş, gereken ADR'ler yazılmış.
- Repoda gizli bilgi (secret) yok (gitleaks).
- `/phase-gate-review` raporu hazırlanmış ve Owner onayı alınmış.

| Faz | Örnek kabul kriterleri | Test katmanları |
|---|---|---|
| v0.0.1 | Temiz bir klonda `pnpm install && docker compose up` sonrası `/api/v1/health` 200 dönüyor · Expo app web, Android ve iOS (EAS) üzerinde açılıyor · CI PR'da çalışıyor · SQLCipher spike'ı şifresiz okumanın başarısız olduğunu kanıtlıyor · ID3 spike'ı üç platformda başlık, sanatçı ve kapak okuyor ya da açıkça belgelenmiş bir boşluk bırakıyor | Smoke, CI |
| v0.1 | Doğrulanmamış kullanıcı kütüphaneye erişemiyor · Admin/Owner 2FA olmadan admin işlemi yapamıyor · token tekrar kullanımı (reuse) oturum zincirini iptal ediyor · oturumlar listeleniyor ve kapatılabiliyor · 14 günlük silme iptal edilebiliyor | Unit, integration (gerçek PG), auth güvenlik testleri, rate-limit |
| v0.2 | Kullanıcı A, B'nin hiçbir kaydına API üzerinden erişemiyor (otomatik IDOR testleri) · çevrimdışıyken oluşturulan şarkı bağlantı gelince bir kez senkronize oluyor (idempotency) · "sarki" araması "şarkı" sonucunu buluyor | Unit, integration, sync contract testleri, Playwright smoke |
| v0.3 | LicenseEvent güncellenemiyor ve silinemiyor (DB düzeyinde) · effective license kural tablosu testleri geçiyor · 10 sürüm sınırı korunuyor · görsel varyantları kotaya sayılıyor | Unit (kural tabloları), integration, dosya fuzz testleri |
| v0.4 | Bozuk satırlar raporlanıyor · aynı ZIP ikinci kez import edildiğinde kopya kayıt oluşmuyor · ZIP bomb örneği reddediliyor · export → import döngüsü veriyi koruyor | Fixture tabanlı testler, property-based testler (ayrıştırıcı) |
| v0.5 | İki cihaz senaryosu: farklı alanlar birleşiyor · aynı alanda belirsiz zaman olunca çakışma kaydı oluşuyor · tombstone'lu kayıt dirilmiyor · B hesabı A'nın kasasını açamıyor · logout veri silmiyor | Simülasyon ve kaos testleri (saat kayması, yeniden deneme, kesinti), çoklu hesap E2E |
| v0.6 | Restore testi başarılı ve RTO ölçülmüş · restore sonrası silinmiş hesap geri gelmiyor · Admin içerik uç noktalarına erişemiyor · uyarı eşikleri tetikleniyor | Restore tatbikatı, yetki testleri, alarm testleri |
| v0.7–v0.8 | Tanımlı akışlar üç platformda E2E geçiyor · 10 bin şarkıda arama < hedef süre (v0.8'de belirlenecek) · ekran okuyucu etiketleri denetlenmiş | E2E, a11y denetimi, performans, güvenlik taraması |
| v0.9 | Beta → stable dönüşünde veri kaybı yok · feature flag hatalı özelliği kapatıyor · kullanıcı bazlı geri sarma çalışıyor | Beta tatbikatı, migration rollback testleri |

## 14. Riskler, varsayımlar ve açık sorular

| Risk | Olasılık / etki | Önlem |
|---|---|---|
| Web yerel şifreleme ve PWA'nın Expo'da olgun olmaması | Orta / yüksek | D5 önerisi, v0.0.1 spike'ı, Workbox, kapsamlı web testleri |
| Özel sync motorunun karmaşıklığı | Yüksek / yüksek | Protokolün erken tanımlanması, contract ve simülasyon testleri, D9 ile erken başlangıç |
| MP3 ID3'ün native platformda çalışmaması | Orta / orta | Spike; gerekirse dar bir özel ayrıştırıcı |
| iOS testinin Mac olmadan zorluğu | Orta / orta | EAS Build, Apple üyeliği, fiziksel cihaz (D16) |
| Play'de 12 test kullanıcısı / 14 gün takvim gecikmesi | Yüksek (kişisel hesapta) / orta | Kurumsal hesap ya da test kullanıcılarının erken toplanması |
| Tek VPS kaynakları (ClamAV, PG, API, worker) | Orta / orta | Kapasite ölçümü; boyutlandırma v0.6'da Owner kararı |
| Yedek saklamanın kısalığı | Orta / yüksek | D14 |
| Bağımlılık sürüm kayması (Expo yılda ~3 SDK çıkarıyor) | Yüksek / orta | Her SDK için yükseltme penceresi, Renovate/Dependabot |
| Hukuki konular (KVKK/GDPR, AGPL, CLA, marka) | — | Uzman incelemesi; garanti verilmez |

**Varsayımlar:** Tek bir resmî production örneği ve tek bölge · ilk kullanıcı ölçeği küçük (yüzler ile binler arası) [VARSAYIM] · alan adı henüz yok [VARSAYIM] · test için en az bir Android ve bir iOS cihazınız var mı, bilmiyorum.

**Açık sorular (belgelerde yanıtı yok):**
1. GitHub deposu hangi hesap ya da organizasyon altında, hangi adla açılacak? Bana hangi erişim verilecek? (`gh` CLI kurulu değil.)
2. Gerçek ZIP içe aktarma örnekleri (anonimleştirilmiş) ne zaman sağlanabilir? Bunlar olmadan ZIP şeması kesinleştirilemez.
3. Test cihazlarınız (Android ve iPhone modelleri) neler?
4. Alan adı ve hedef VPS/sağlayıcı tercihiniz var mı? Bu soru v0.6 öncesinde yanıtlanabilir.

## 15. Owner'dan istenen kesin kararlar

**`v0.0.1`'e başlamadan önce gerekli olanlar:**
1. **Mimari ve yol haritası onayı** (bu belge; D9 sıra değişikliği dahil).
2. **D1** Node 26 LTS kurulumu (alternatifi 24) · **D2** pnpm (alternatifi npm) · **D3** pg-boss.
3. **D21 / C7** Belge etiketleri.
4. GitHub deposu ve erişim bilgisi (açık soru 1) · `git init`, pnpm/Node kurulumu ve Docker Desktop'ın başlatılması için açık izin.

**v0.1–v0.2 öncesinde gerekli olanlar:**
- **D4** oturum modeli · **D5** web depolama · **D6** offline kilit açma · **D7** sync motoru · **D8** cihazdaki veri kapsamı (C1 yorumu) · **D15** E2EE olmaması · **D17** e-posta yaklaşımı.

**Sonraki fazlar öncesinde gerekli olanlar:**
- **D10** lisans mirası ve albüm silme (v0.3) · **D13** PDF taraması (v0.3) · **D11** push ve **D12** self-hosted mobil (v0.6) · **D14** yedek saklama ve DeletionLedger (v0.6) · **D16** mağaza hesapları (v0.2'den itibaren) · **D18** sürüm formatı · **D19** gözlemlenebilirlik · **D20** S3 araçları.

---

**Bu incelemede hiçbir uygulama dosyası oluşturulmadı, değiştirilmedi ya da silinmedi.** Paket kurulmadı, Git işlemi yapılmadı, veritabanı başlatılmadı. Yalnızca salt okunur komutlar ve web araştırması kullanıldı. Kararlarınızı bekliyorum ve uygulamaya kendiliğimden geçmeyeceğim.
