# MyFiSo — Claude Code Başlangıç Paketi

Bu paket, MyFiSo'yu ilk kez açacağın Claude Code oturumuna hazırlamak için düzenlendi. **Skill dosyaları hazırdır; SKILL.md dosyalarını senin yazman gerekmiyor.** Paketi proje köküne çıkarman yeterli.

## Pakette neler var?

```text
MyFiSo/
├── CLAUDE.md
├── 00_README_START_HERE.md
├── docs/
│   ├── 01_PRODUCT_REQUIREMENTS.md
│   └── 02_TECHNICAL_SPECIFICATION.md
├── prompts/
│   ├── 01_FIRST_SESSION_MESSAGE.md
│   └── 03_CLAUDE_MASTER_PROMPT.md
└── .claude/
    └── skills/
        ├── architecture-review/
        │   └── SKILL.md
        ├── adr-manager/
        │   └── SKILL.md
        └── phase-gate-review/
            └── SKILL.md
```

## Senin yapacağın işlemler

1. ZIP dosyasını indir.
2. ZIP arşivini aç ve içindeki tüm dosya/klasörleri doğrudan MyFiSo projesinin **kök klasörüne** çıkar/kopyala. ZIP içinde üst seviye bir proje klasörü yoktur. `.claude` gizli klasörü de mutlaka kopyalanmalı; Windows'ta klasör adının başındaki nokta normaldir.
3. Kontrol et: `MyFiSo\.claude\skills\architecture-review\SKILL.md` dosyası mevcut olmalı. VS Code veya terminalden Claude Code'u doğrudan MyFiSo kök klasöründe aç. Claude Code'u başka bir üst klasörde başlatma.
4. `prompts/01_FIRST_SESSION_MESSAGE.md` dosyasındaki metni Claude Code'a gönder.
5. Claude belgeleri okuduğunu ve skill'leri tespit ettiğini doğruladıktan sonra terminalde/Claude Code mesaj alanında `/architecture-review` yaz.
6. Claude'un yalnızca analiz ve planlama raporunu hazırlamasını bekle. Mimariyi ve yol haritasını onaylamadan kodlamaya başlatma.

## Skill nasıl çalışır?

Bir skill, Claude Code'un okuyabildiği hazır bir talimat dosyasıdır. Bu paketteki `SKILL.md` içerikleri önceden yazılmıştır. Sen bunları sıfırdan yazmayacaksın.

Claude Code proje kökündeki `.claude/skills/` klasörünü keşfeder. Bu paketteki üç skill bilerek **elle çağrılacak** şekilde ayarlanmıştır; Claude'un kendiliğinden ADR yazmasını veya faz onayı vermesini istemiyoruz.

Kullanabileceğin komutlar:

- `/architecture-review` — ilk mimari ve gereksinim incelemesi; salt okunur.
- `/adr-manager` — Owner tarafından kararı verilmiş teknik konuyu ADR olarak belgeleme.
- `/phase-gate-review` — tamamlanmış geliştirme aşamasını denetleme ve Owner onayı için rapor hazırlama.

Dosyaları ekledikten sonra Claude Code oturumunu yeni başlat. Skill'ler görünmüyorsa doğru proje klasöründe açıldığını ve `.claude/skills/<skill-adı>/SKILL.md` dosyalarının bulunduğunu kontrol et.

## Şimdilik özellikle eklemediğimiz şeyler

İlk kurulumda Hooks, özel Agents, MCP sunucuları ve otomatik geniş izinler eklenmedi. Bunları mimari inceleme sonrasında, gerçekten ihtiyaç ve güvenlik gerekçesi oluşursa ayrı ayrı ekleyeceğiz. Bu aşamada Claude'a geniş terminal veya dosya sistemi izinleri verme.

## Güvenlik hatırlatması

- `.env`, API anahtarı, parola, token, imza anahtarı veya gerçek kullanıcı verisini GitHub'a koyma.
- Claude'un ilk görevi kodlama değildir.
- Veritabanı silme/reset, geri döndürülemez migration, Git geçmişini değiştirme ve production işlemleri açık Owner onayı gerektirir.
