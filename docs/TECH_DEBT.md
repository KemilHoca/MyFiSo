# Teknik borç kaydı

Teknik spesifikasyon §14 gereği tutulur. Her kayıtta ne olduğu, neden kabul edildiği ve ne zaman ya da hangi koşulda kapatılacağı yazar. Bir kalem kapatıldığında satırı silinmez; durumu "Kapandı" yapılır ve kapatan PR'a bağlantı verilir.

| # | Kalem | Neden kabul edildi | Kapatma koşulu / hedef | Durum |
|---|---|---|---|---|
| TD-1 | `effect` için pnpm override (`^3.22.5`) | `@prisma/config@7.10.1`, `effect@3.20.0` sürümünü sabitliyor; bu sürümde GHSA-7589-6fvf-x4pw (yüksek önem dereceli ReDoS) açığı var. | Prisma sabitlemeyi güncellediğinde override kaldırılır. Her Prisma yükseltmesinde kontrol edilir. | Açık |
| TD-2 | ESLint 10 yerine 9 kullanılıyor | `eslint-config-expo` 58'in React eklentileri ESLint 10'u desteklemiyor. ESLint 9 kurulumda "deprecated" uyarısı veriyor. | `eslint-config-expo` ESLint 10'u desteklediğinde yükseltilir. | Açık |
| TD-3 | Test kapsamı (coverage) görünür değil | `v0.0.1`'de ölçülecek kayda değer domain kodu yok. | Kapsam raporu `v0.1` başında CI'a eklenir (`@vitest/coverage-v8`). | Kapandı ([#12](https://github.com/KemilHoca/MyFiSo/pull/12)) |
| TD-4 | Expo yer tutucu ikonları, marka fontları yüklü değil | Logo ve ikon tasarımı henüz yok (PRD §2). | Marka varlıkları hazır olduğunda; en geç `v0.7`'de. | Açık |
| TD-5 | `spikes/` workspace içinde | Spike'ların tekrar çalıştırılabilmesi için tutuluyor; ürün build'ine dahil değil. Dependabot'ta gürültü yaratabilir. | `v0.2` kararları (D5–D8) ADR'lere işlendiğinde `spikes/` silinir ya da arşivlenir. | Açık |
| TD-6 | Yapılandırılmış loglama (pino) ve log redaction yok | `v0.0.1`'de hassas veri işleyen kod yok; Nest'in varsayılan logger'ı kullanılıyor. | `v0.1`'de kimlik modülünden önce gizlilik filtreli yapılandırılmış log eklenir. | Kapandı ([#12](https://github.com/KemilHoca/MyFiSo/pull/12)) |
| TD-7 | Erken commit'lerde kişisel e-posta adresi | İlk 6 commit, GitHub'ın e-posta gizlilik ayarı açılmadan önce push edildi. Geçmişi yeniden yazmak force push gerektirir. | Geçmiş yeniden yazılmayacak (Owner kararı, 2026-11-29). Yeni commit'ler GitHub noreply adresiyle yapılıyor. | Kabul edildi |
| TD-8 | `minimatch` için pnpm override (`@expo/fingerprint>minimatch: ^11.0.9`) | `@expo/fingerprint@0.22.0` (Expo SDK 58), `minimatch@^10.2.6` istiyor; bu aralıkta GHSA-g3hv-75wg-m249 (orta önem dereceli DoS) açığı var ve 10.x için yama yok. Expo fingerprint işlevi 11.0.9 ile doğrulandı. | `@expo/fingerprint` minimatch 11'e geçtiğinde override kaldırılır. Her Expo SDK yükseltmesinde kontrol edilir. | Açık |
| TD-9 | Güvenlik olaylarındaki IP ve user-agent ile silinen kullanıcıların audit kayıtları için saklama süresi tanımlı değil | `audit_log` ve `security_event` append-only; saklama ve temizleme politikası yedek ve gizlilik kararlarıyla (D14) birlikte belirlenmeli. Tehdit modeli R5. | `v0.6`'da D14 ile birlikte saklama süresi ve onaylı temizleme yöntemi belirlenir. | Açık |
