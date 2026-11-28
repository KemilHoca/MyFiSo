# İlk Claude Code oturumunda gönderilecek mesaj

Aşağıdaki metni Claude Code açıldıktan sonra tek mesaj olarak gönder:

---

MyFiSo projesini ilk kez devralıyorsun. Bu nedenle sohbet geçmişine sahip olduğunu varsayma.

Önce proje kökündeki `CLAUDE.md` dosyasını, ardından `docs/01_PRODUCT_REQUIREMENTS.md`, `docs/02_TECHNICAL_SPECIFICATION.md` ve `prompts/03_CLAUDE_MASTER_PROMPT.md` dosyalarını eksiksiz oku.

`.claude/skills/` altında bulunan proje skill'lerini de listele ve amaçlarını kısaca açıkla. Ardından ilk mimari incelemeyi yapmak için `/architecture-review` skill'ini çalıştırmamı bekle.

Şu anda hiçbir kod yazma, dosya oluşturma/düzenleme/silme, paket yükleme, veritabanı başlatma, migration uygulama, Git branch/commit/push işlemi veya deployment yapma. İlk görevimiz yalnızca mevcut depo ve geliştirme ortamını incelemek, gereksinimleri değerlendirmek, güncel teknik araştırma yapmak ve önerilen mimari ile geliştirme yol haritasını hazırlamak.

Belirsizlikleri kendin kesinleştirme. Onaylanmış kararlarla çelişki görürsen raporla. Ürün kapsamı, veri politikaları, güvenlik sınırları ve büyük mimari kararlar için benim onayımı bekle.

İlk yanıtında dosyaları okuduğunu doğrula, skill'leri listele ve mimari inceleme için hazır olduğunu belirt. Kodlamaya başlama.

---

## Sonraki adım

Claude dosyaları okuduğunu doğruladıktan sonra kullanıcı olarak `/architecture-review` yaz. Bu skill salt okunur analiz ve raporlama içindir.
