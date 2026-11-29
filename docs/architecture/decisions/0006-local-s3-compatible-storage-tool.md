# ADR-0006: Yerel geliştirme ve CI için S3 uyumlu depolama aracı

- Status: Accepted
- Date: 2026-11-29
- Decision owner: Project Owner (2026-11-29: Owner kararı Claude'un önerisine bıraktı; öneri kabul edildi)
- Related requirements: `docs/02_TECHNICAL_SPECIFICATION.md` §2 (S3 uyumlu Object Storage), §12 (sağlayıcı bağımsızlığı, self-hosting); ilk mimari inceleme raporu §11-D20

## Context
Görsel ve lisans kanıtı depolaması `v0.3` ile başlayacak. Geliştirme ve CI ortamlarında gerçek bir S3 API'sine ihtiyaç olacak.

Bu alanda yaygın kullanılan MinIO artık bir seçenek değil:
- Topluluk sürümünün resmî Docker imajları ve binary'leri yayımlanmıyor.
- Depo bakım moduna alındı (Aralık 2025), ardından arşivlendi (Şubat 2026).
- Son topluluk sürümüne karşı yayımlanmış CVE'ler var.

Kaynaklar: [linuxiac](https://linuxiac.com/minio-ends-active-development/), [Docker blog](https://www.docker.com/blog/minio-end-of-life-how-to-stay-patched-and-audit-ready-with-docker-els/), [github.com/minio/minio](https://github.com/minio/minio).

Bu ADR **yalnızca yerel geliştirme ve CI aracını** kapsar. Resmî hizmetin production depolama sağlayıcısı ayrı bir Owner kararıdır.

## Decision
- **SeaweedFS** (Apache-2.0) tek konteyner olarak, yalnızca yerel geliştirme ve CI'da kullanılsın.
- Compose servisi **`v0.3`'te** depolama modülüyle birlikte eklenecek. `v0.0.1`'de kullanılmayan bir altyapı kurulmayacak.
- Uygulama kodu sağlayıcıya özel hiçbir API kullanmayacak; yalnızca standart S3 işlemleri kullanılacak:
  - presigned PUT ve GET
  - HEAD
  - DELETE
  - multipart upload

## Options considered
| Seçenek | Lisans | Artıları | Eksileri |
|---|---|---|---|
| **SeaweedFS** (öneri) | Apache-2.0 | Tek `docker run`, `weed mini` geliştirme modu, aktif proje | Kimlik bilgisi tanımlanmazsa her isteğe izin veriyor; geliştirmede bile kimlik bilgisi yapılandırılmalı |
| Garage | AGPL-3.0 | Self-hosting için tasarlanmış, MyFiSo ile aynı lisans | Düğüm düzeni, anahtar ve bucket kurulum adımları gerektiriyor; resmî Docker etiketi binary sürümlerinin gerisinde görünüyor |
| RustFS | Apache-2.0 | 1.0 GA, MinIO'ya benzer kullanım | Görece yeni; performans iddiaları büyük ölçüde projenin kendisinden |
| MinIO (topluluk) | AGPL-3.0 | Bilinen araç | Arşivlendi, resmî imaj yok, yamasız CVE'ler |
| LocalStack | Karma | Çok sayıda AWS servisini taklit ediyor | Yalnızca S3 için ağır; lisans ve özellik sınırları değişken |

Kaynaklar: [SeaweedFS README](https://github.com/seaweedfs/seaweedfs), [Garage](https://garagehq.deuxfleurs.fr/), [RustFS](https://github.com/rustfs/rustfs).

## Consequences
- **Olumlu:** Basit ve hızlı yerel kurulum. Kod S3 standardına yazıldığı için production sağlayıcısından bağımsız kalır.
- **Olumsuz:** Geliştirme aracı production sağlayıcısından farklı olacağı için, sağlayıcıya özgü davranışların staging'de ayrıca test edilmesi gerekir.
- **Güvenlik:** Yerel servis yalnızca `127.0.0.1`'e bağlanır, kimlik bilgisi zorunlu tutulur; "izin ver" modu kullanılmaz.
- **Maliyet:** Yok.

## Implementation notes
- Kabul edilirse `v0.3`'te uygulanacak, kabul testleriyle birlikte:
  - presigned PUT ve GET
  - 10 MB sınırı
  - MIME türü kontrolü
  - nesne silme
- SeaweedFS'in güncel sürümü ve `weed mini` seçenekleri o tarihte resmî kaynaktan yeniden doğrulanacak.

## Review triggers
- SeaweedFS'in bakımı durursa ya da lisansı değişirse.
- Production sağlayıcısı seçildiğinde, davranış farkları geliştirmeyi zorlaştırırsa.
