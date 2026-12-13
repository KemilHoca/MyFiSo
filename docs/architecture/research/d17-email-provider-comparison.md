# D17: E-posta sağlayıcısı karşılaştırması

- **Durum:** Owner kararı bekliyor. Karar verilince ADR olarak kaydedilir (ADR-0013'ün devamı).
- **Tarih:** 2026-12-14. Fiyatlar bu tarihte resmî sayfalardan okundu; işaretli olanlar doğrulanamadı.
- **İlgili:** [ADR-0013](../decisions/0013-email-delivery-abstraction.md), PRD §5 ve §20, spesifikasyon §11–§12.

## 1. Ne gönderiyoruz?
- **Yalnızca işlemsel e-posta:** e-posta doğrulama, parola sıfırlama, e-posta değiştirme onayı ve güvenlik bildirimleri. Pazarlama e-postası yok.
- **İçerik:** Kütüphane içeriği hiçbir zaman e-postaya girmez (ADR-0013). Alıcı adresi, dil ve tek kullanımlık bağlantılar sağlayıcıya gider; yeni cihaz bildiriminde cihaz/tarayıcı adı da gider.
- **Hacim tahmini [VARSAYIM]:** `v1.0.0` yayınından sonraki ilk dönemde 1.000'den az kullanıcı ve kullanıcı başına ayda 3–5 e-posta. Bu, **ayda 5.000'in altı** demek.
- **Mevcut kod:** API zaten SMTP ile gönderiyor (`nodemailer`). Aşağıdaki adayların hepsi SMTP destekliyor. **Sağlayıcı seçimi kod değişikliği gerektirmiyor**, yalnızca `SMTP_*` ve `MAIL_FROM` ortam değişkenleri ayarlanıyor.

## 2. Adaylar
| | Amazon SES (Frankfurt, `eu-central-1`) | Scaleway TEM | Postmark | Resend | Brevo | Kendi SMTP sunucumuz |
|---|---|---|---|---|---|---|
| Şirket | AWS (ABD) | Scaleway (Fransa) | ActiveCampaign (ABD) | Resend (ABD) | Brevo (Fransa) | — |
| Verinin tutulduğu yer | Seçilen AWS bölgesi (AB içinde seçilebilir) | AB | ABD (Postmark'ın AB sunucusu yok, AB'den aktarım SCC ile) | Gönderim bölgesi seçilebilir (İrlanda dahil), ama hesap verisi ve loglar ABD'de | AB (Fransa, Almanya) | Kendi sunucumuz |
| Ücretsiz kullanım | Yeni AWS hesaplarına 6 ay geçerli kredi | Ayda 300 e-posta | Ayda 100 e-posta | Ayda 3.000, günde en fazla 100 | Günde 300 [Brevo'nun kendi sayfaları; fiyat sayfası okunamadı] | — |
| Ücretli fiyat | À la carte: 1.000 e-posta başına $0,10. Yeni hesaplar varsayılan olarak "Essentials" planında başlar: 1.000 e-posta başına $0,16; à la carte'a geçilebilir | 1.000 e-posta başına €0,25 (ilk 300 ücretsiz); "Scale" planı €80/ay | Basic: $15/ay, 10.000 e-posta; fazlası 1.000 başına $1,80 | Pro: $20/ay, 50.000 e-posta | Doğrulanamadı | Sunucu + operasyon maliyeti |
| Ayda 5.000 e-postanın yaklaşık maliyeti | ≈ $0,50 (à la carte) / $0,80 (Essentials) | ≈ €1,20 | $15 | $20 (ücretsiz plan günlük 100 sınırına takılır) | Muhtemelen ücretsiz plan yeter [doğrulanmadı] | VPS'e dahil |
| Teslim edilebilirlik | Güçlü; yeni hesap önce "sandbox"ta (günde 200, yalnızca doğrulanmış alıcılar), production için AWS'ye başvuru gerekir (ilk yanıt 96 saate kadar) | Daha genç ürün; büyük ölçekte geçmiş daha az belirgin | İşlemsel e-postada en iyi bilinen ünlerden biri | İyi; geliştirici odaklı | Pazarlama ağırlıklı; işlemsel de destekliyor | Zayıf: yeni IP'nin itibarı yok; birçok bulut sağlayıcısında 25. port kapalı; PTR, SPF, DKIM, DMARC ve kara liste takibi bizde |
| Kurulum zorluğu | Orta: AWS hesabı, IAM, alan adı doğrulama, sandbox'tan çıkış | Düşük | Düşük | Düşük | Düşük | Yüksek |
| Taşınabilirlik | SMTP, kilitlenme yok | SMTP | SMTP | SMTP | SMTP | — |

**Her sağlayıcı için ortak gereklilikler:**
- Gmail tüm göndericilerden SPF veya DKIM istiyor; günde 5.000'den fazla gönderende DMARC de zorunlu. `From:` alan adı SPF veya DKIM alan adıyla uyumlu olmalı.
- Bu nedenle hangi sağlayıcı seçilirse seçilsin, alan adına SPF, DKIM ve DMARC kayıtları eklenecek. Alan adı kararı ise `v0.6`'ya kadar açık.

## 3. Hukuki not: KVKK
- Adayların hiçbiri Türkiye'de veri tutmuyor. Bu yüzden hangisi seçilirse seçilsin, alıcı e-posta adresi **yurt dışına aktarılmış** olur.
- 2024 değişikliğinden sonra KVKK m. 9, bu aktarım için güvence yollarından birini istiyor; bunlardan biri standart sözleşme. Standart sözleşme imzalandıktan sonra 5 iş günü içinde Kurum'a bildirilmesi gerekiyor.
- AB'deki işleme GDPR'a tabi. ABD'ye aktarım (Postmark, Resend) için de SCC gerekiyor.
- Bu bir hukuki değerlendirme değildir. Seçilen sağlayıcıyla yapılacak sözleşme ve Gizlilik Politikası metni yayından önce hukuk incelemesine girmeli (PRD §20).

## 4. Öneri
**Resmî hizmet için Amazon SES, Frankfurt (`eu-central-1`) bölgesinde, à la carte fiyatlandırmayla.**
- **Maliyet:** Hacim tahminimizde ayda 1 doların altında; hacim yüzlerce kat artsa bile maliyet önemsiz kalır.
- **Veri konumu:** E-postalar AB içinde işlenir. Veri işleme koşulları AWS'nin standart DPA'sında (AB SCC dahil) yer alıyor.
- **Teslim edilebilirlik:** Güçlü. Sandbox'tan çıkış başvurusu, kötüye kullanıma karşı AWS'nin uyguladığı bir kontrol.
- **Kod değişikliği yok:** Mevcut SMTP adaptörü SES'in SMTP uç noktasıyla çalışıyor.

**İkinci seçenek: Scaleway TEM.**
- Tamamen AB şirketi ve AB'de tutulan veri istenirse uygun; maliyeti de çok düşük.
- Bedeli, teslim edilebilirlik geçmişinin SES kadar uzun olmaması.

**Önerilmeyenler:**
- **Postmark:** Teslim edilebilirlik açısından en rahat seçenek, ama veri ABD'de ve bu hacimde 15–30 kat pahalı.
- **Resend:** Ücretsiz planın günlük 100 sınırı yetersiz; hesap verisi ABD'de.
- **Brevo:** Fiyatı resmî sayfadan doğrulanamadı; pazarlama ağırlıklı bir ürün.
- **Kendi SMTP sunucumuz:** Teslim edilebilirlik riski ve operasyon yükü yüksek. Self-hosted kurulumlar yine kendi SMTP'lerini kullanabilir; ADR-0013 bunu zaten sağlıyor.

## 5. Karar verilirse yapılacaklar (ayrı onayla)
1. AWS hesabı. Hesabı Owner açar; kimlik bilgileri depoya girmez.
2. SES'te alan adı doğrulama, DKIM, SPF ve DMARC kayıtları, ardından sandbox'tan çıkış başvurusu.
3. Bounce ve şikâyet bildirimleri için bir sonraki adım (SNS veya olay hedefi) `v0.6` ile birlikte ele alınır.
4. Kararın ADR olarak kaydı; Gizlilik Politikası taslağında alt işleyen olarak sağlayıcının adı.

## Kaynaklar
Resmî sayfalar 2026-12-14'te okundu.
- [Amazon SES pricing](https://aws.amazon.com/ses/pricing/)
- [Amazon SES: Production access and sending limits](https://docs.aws.amazon.com/ses/latest/dg/request-production-access.html)
- [Amazon SES endpoints](https://docs.aws.amazon.com/general/latest/gr/ses.html)
- [Amazon SES introduces pricing plans (2026-07)](https://aws.amazon.com/about-aws/whats-new/2026/07/amazon-ses-pricing-plans/)
- [Scaleway Transactional Email](https://www.scaleway.com/en/transactional-email-tem/)
- [Scaleway TEM capabilities and limits](https://www.scaleway.com/en/docs/transactional-email/reference-content/tem-capabilities-and-limits/)
- [Postmark pricing](https://postmarkapp.com/pricing)
- [Postmark EU data protection](https://postmarkapp.com/eu-privacy)
- [Postmark GDPR FAQ](https://postmarkapp.com/support/article/1218-gdpr-faq)
- [Resend pricing](https://resend.com/pricing)
- [Resend: Choosing a region](https://resend.com/docs/dashboard/domains/regions)
- [Resend GDPR](https://resend.com/security/gdpr)
- [Brevo transactional email](https://www.brevo.com/products/transactional-email/)
- [Brevo free SMTP server](https://www.brevo.com/en/free-smtp-server/)
- [Gmail email sender guidelines](https://support.google.com/mail/answer/81126?hl=en)
- [Gmail sender guidelines FAQ](https://support.google.com/mail/answer/14229414?hl=en)
- [KVKK: Kişisel verilerin yurt dışına aktarılması rehberi](http://www.kvkk.gov.tr/Icerik/8142/Kisisel-Verilerin-Yurt-Disina-Aktarilmasi-Rehberi)
- [KVKK: Standart sözleşmelerde dikkat edilecek hususlar](https://www.kvkk.gov.tr/Icerik/8170/Yurt-Disina-Kisisel-Veri-Aktariminda-Kullanilacak-Standart-Sozlesmelerde-Dikkat-Edilmesi-Gereken-Hususlara-Iliskin-Kamuoyu-Duyurusu)
