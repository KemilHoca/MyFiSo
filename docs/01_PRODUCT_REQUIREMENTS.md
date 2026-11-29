# MyFiSo — Ürün Gereksinimleri Belgesi (PRD)

**Sürüm:** 1.0 taslak  
**Ürün:** MyFiSo — My First Song  
**Slogan:** Your Music. Your Library. Your Space.  
**İlk geliştirme etiketi:** `v0.0.1`  
**İlk kararlı sürüm hedefi:** `v1.0.0`

---

## 1. Ürün tanımı

MyFiSo, bağımsız müzik üreticilerinin eserlerini düzenleyebildiği, kataloglayabildiği, üretim geçmişini ve lisans bilgilerini takip edebildiği, kişisel müzik kütüphanelerini yönetebildiği bir platformdur.

AI müzik üreticileri öncelikli hedef kitlelerden biridir; ancak insan tarafından üretilen veya insan ve AI iş birliğiyle oluşturulan müzikler de eşit şekilde desteklenir. MyFiSo yalnızca AI müzik araçlarının yardımcı uygulaması olarak konumlandırılmayacaktır.

### 1.1 Üç eşit ürün ilkesi

1. **Music Management:** Şarkıların, albümlerin, sanatçıların ve koleksiyonların yönetimi.
2. **Music Identity:** Eserin üretim kaynağı, üretim geçmişi, metadata, katkılar ve lisans bilgilerinin kaydı.
3. **Music Ownership:** Kullanıcıların eserleri üzerindeki haklarının, sorumluluklarının ve kontrolünün açık biçimde yönetilmesi.

Bu ilkeler ürün kararlarına yön verir. Bir kullanıcının eseri sisteme eklemesi, tek başına telif hakkı sahibi olduğunu kanıtlamaz.

## 2. Marka ve görsel kimlik

- Marka adı: **MyFiSo**.
- Açılım: **My First Song**.
- Slogan: **Your Music. Your Library. Your Space.**
- Karakter: Modern, minimal, profesyonel, müzik teknolojisi odaklı ve zamansız.
- Ana renkler: Antrasit `#252D32`, turkuaz `#35C6B2`.
- Destek renkleri: Koyu antrasit `#171D21`, açık gri `#F2F6F5`, açık turkuaz `#B9EDE5`.
- Yazı tipi yaklaşımı: Başlıkta Manrope, gövdede Inter; logo için özel tipografi değerlendirilebilir.
- Logo yönü: Geometrik, ses dalgası hissi taşıyan M sembolü ve merkezde play fikri; birleşik logo ve bağımsız uygulama ikonu.
- Ana logo altında “My First Song” ifadesi kullanılabilir. Slogan landing page, tanıtım ve açılış ekranlarında kullanılabilir.
- Tasarım dili müzik klişelerine yaslanmamalı.

## 3. Platformlar ve ürün sınırları

### 3.1 `v1.0.0` platformları

- Web uygulaması.
- Android uygulaması.
- iOS uygulaması.
- Web için PWA desteği.
- Ortak ürün deneyimi ve mümkün olduğunca ortak kod tabanı; platforma özgü farklılıklar gerektiğinde korunur.

### 3.2 Gelecek platformları

- Windows, macOS ve Linux masaüstü uygulamaları.
- Android TV / Google TV ve diğer uygun Smart TV / TV Box platformları.
- TV arayüzü uzaktan kumanda ve büyük ekran için özel tasarlanır.

Bunlar `v1.0.0` kapsamına dahil değildir.

## 4. İlk sürüm kapsamı — `v1.0.0`

İlk kararlı sürüm, aşağıdaki temel alanları çalışır ve test edilmiş şekilde içermelidir:

1. Hesap, kimlik doğrulama ve profil yönetimi.
2. Kişisel müzik kütüphanesi: şarkı, albüm, sanatçı, favoriler ve listeler.
3. Üretim metadata'sı, üretim kaynağı, AI aracı/model/sürüm bilgisi.
4. Temel katkı rolleri ve lisans yönetimi; lisans geçmişi ve kanıt belgeleri.
5. MP3 ve ZIP içe aktarma; JSON ve ZIP dışa aktarma.
6. Offline-first veri yönetimi ve senkronizasyon.
7. Dashboard, arama, filtreleme, sıralama, toplu işlemler ve onboarding.
8. Admin paneli, güvenlik, yedekleme, izleme, destek ve bildirimler.
9. Türkçe ve İngilizce arayüz; web, Android ve iOS deneyimleri.
10. Test, dokümantasyon ve yayın süreçleri.

### 4.1 `v1.0.0` kapsamı dışındaki özellikler

Aşağıdakiler uzun vadeli ürün vizyonudur; ilk kararlı sürümde etkinleştirilmez:

- Herkese açık kullanıcı ve sanatçı profilleri.
- Kullanıcı ve sanatçı takip sistemi.
- Herkese açık şarkı, albüm ve çalma listesi paylaşımı.
- Playlist takip etme, yorumlar, yanıtlar ve ortak çalma listeleri.
- Sosyal akış, Keşfet ve popüler içerik sıralamaları.
- Kişiselleştirilmiş müzik öneri motoru.
- Ses dosyası yükleme, streaming ve MyFiSo üzerinden müzik dinleme.
- Başka kullanıcıların herkese açık eserlerini çevrimdışı dinleme.
- MyFiSo üzerinden Spotify, Apple Music, YouTube Music vb. platformlara müzik dağıtımı.
- Abonelik, ücretli paket ve ödeme altyapısının etkinleştirilmesi.
- Özel mesajlaşma (yalnızca ileride değerlendirilecek).
- Windows/macOS/Linux ve Smart TV/TV Box uygulamaları.
- Eklenti mağazası ve üçüncü taraf eklenti çalıştırma platformu.
- Gelişmiş çok taraflı hak sahipliği ve yüzde dağılımı yönetimi.

Gelecekteki bazı özellikler için veri modeli veya entegrasyon sınırı hazırlanabilir; kullanılmayan işlevler erkenden kodlanmamalıdır.

## 5. Hesap, kayıt ve profil

- Kayıt e-posta ve parola ile yapılır.
- E-posta doğrulaması zorunludur; doğrulanmamış kullanıcı kütüphane özelliklerine erişemez.
- Doğrulama tokenları tek kullanımlık ve süreli olmalıdır; yeniden gönderme sınırlandırılmalıdır.
- İlk sürümde Google ve Apple ile sosyal giriş yoktur.
- Profil alanları: benzersiz kullanıcı adı, görünen ad, avatar, biyografi ve isteğe bağlı sosyal bağlantılar.
- İlk sürümde profil yalnızca hesap sahibinin yönettiği kişisel profildir; herkese açık profil ve sosyal profil sayfası yoktur.
- Aynı hesap birden fazla cihazda eşzamanlı kullanılabilir.
- Aktif oturumlar cihaz/tarayıcı ve son etkinlik bilgileriyle listelenebilir; tekil oturum veya diğer oturumlar kapatılabilir.
- Şüpheli giriş, yeni cihaz, parola/e-posta değişikliği, 2FA ve yönetici yetkisi değişimi gibi olaylarda güvenlik bildirimi gönderilir.
- Güvenlik bildirimleri kapatılabiliyorsa kullanıcı risk konusunda uyarılır.
- Owner ve Admin için 2FA zorunlu; normal kullanıcı için isteğe bağlıdır.
- İlk sürümde TOTP authenticator uygulamaları ve kurtarma kodları desteklenir; SMS 2FA yoktur.
- Hesap geçici kapatma ve kalıcı silme sunulur. Kalıcı silme talebinden sonra 14 günlük iptal penceresi bulunur.
- Silme süresi tamamlandığında veriler kalıcı silinir. Eski yedek geri yüklendiğinde silinmiş hesabın verileri yeniden canlanmamalıdır; deletion tombstone / restore reconciliation uygulanmalıdır.
- Kalıcı silmeden önce JSON/ZIP veri dışa aktarma önerilir.

## 6. Roller ve yetki modeli

- **User:** Kendi kişisel kütüphanesini ve hesabını yönetir.
- **Admin:** Operasyon, kullanıcı güvenliği, destek, yedekleme ve yönetim paneli işlevlerini yönetir.
- **Owner:** Resmî kurulumun nihai sahibi; kritik yetki, production, kurtarma ve marka kararları Owner kontrolündedir.

Owner hesabı kod içine gömülmez. İlk kurulumda güvenli bootstrap süreciyle oluşturulur. Owner kurtarma prosedürü tasarlanır.

Admin olmak kullanıcının özel müzik kütüphanesine otomatik ve sınırsız erişim sağlamaz. Destek/güvenlik amacıyla istisnai erişim gerekiyorsa gerekçe, kapsam, süre ve aktör kaydedilmeli; en az ayrıcalık uygulanmalı ve mümkün olduğunda kullanıcı onayı alınmalıdır.

## 7. Kütüphane navigasyonu ve dashboard

### 7.1 Ana navigasyon

- Desktop: Sabit sol sidebar.
- Mobil: Alt navigasyon ve gerekirse “More” menüsü.
- Bölümler: Overview, Songs, Albums, Artists, Lists, Import, Favorites.
- Profil ve ayarlar hesap menüsünde.
- Admin alanı normal kullanıcı navigasyonundan ayrı.
- Giriş sonrası varsayılan ekran Dashboard/Overview; kullanıcı varsayılan açılış sayfasını değiştirebilir.

### 7.2 Dashboard

Gerçek veriden üretilen bileşenler:

- Toplam şarkı, albüm/single ve sanatçı sayısı.
- Şarkı sayısına göre öne çıkan sanatçılar.
- Tür dağılımı.
- Son eklenenler.
- Zaman içinde eklenen şarkılar.
- Etkileşimli grafikler.

Dashboard bileşenleri gizlenebilir, sıralanabilir ve gelecekte yeni widget türleri eklenebilir. Desktop ve mobile düzenleri ayrı saklanır ve aynı cihaz sınıfındaki kullanıcının diğer cihazlarına senkronize edilir. Tablet için uyarlanabilir davranış belirlenir.

### 7.3 Görünüm tercihleri

- Liste ve grid görünümü.
- Liste kolonlarını seçme ve sıralama.
- Kartta görünen bilgileri seçme.
- Yoğunluk ayarı.
- Varsayılan temiz arayüz; ileri ayarlar “Customize view” içinde.
- Tercihler uygun olduğu ölçüde hesapla senkronize edilir.

## 8. Şarkı veri modeli ve detay sayfası

### 8.1 Temel alanlar

- Şarkı adı (zorunlu).
- En az bir sanatçı (zorunlu).
- Bir veya birden fazla sanatçı; roller: ana sanatçı, featured, contributor vb.
- Albüm ilişkisi isteğe bağlı; bir şarkı birden fazla albüm/single yayınıyla ilişkilendirilebilir.
- Kapak görseli.
- Süre.
- Şarkı sözleri.
- AI/üretim platformu, model ve model sürümü.
- Üretim tarihi (isteğe bağlı).
- Üretim kaynağı: AI, insan, insan + AI, diğer.
- Tek bir nihai üretim promptu ve prompt geçmişi.
- Dil.
- En fazla üç tür.
- Sınırsız etiket.
- Yayın tarihi (isteğe bağlı).
- Notlar.
- Otomatik eklenme tarihi.

### 8.2 Teknik metadata

İsteğe bağlı alanlar: ISRC, BPM, Key, Sample Rate, Bitrate, Bit Depth. Bilinmeyen alanlar boş kalabilir. MP3 için bulunmayan bit depth uydurulmamalıdır; uygun olmayan teknik alanlar `null` kalır.

### 8.3 Detay arayüzü

Şarkı detay ekranı aynı sayfada bağımsız açılıp kapanabilen bölümlerden oluşur:

- Basic Info — varsayılan açık.
- Lyrics.
- Production Info.
- Extra Info.
- Technical Info.

Diğer bölümlerin her biri varsayılan kapalıdır. Her bölümün kendi Edit/Save/Cancel akışı vardır. Bir bölüm açıldığında diğerleri açılmaz. Kaydedilmemiş değişikliklerde uyarı verilir.

### 8.4 Şarkı sözleri ve prompt geçmişi

- Plain TXT ve zaman kodlu LRC sözleri desteklenir.
- Söz geçmişinde en fazla 10 sürüm tutulur.
- Prompt geçmişinde de en fazla 10 sürüm tutulur.
- Eski sürüme dönüldüğünde seçilen sürüm aktif olur; eski aktif sürüm geçmişe eklenir; limit korunur.
- Karşılaştırma ve geri yükleme sunulur; her işlem zaman damgasıyla kaydedilir.

### 8.5 Şarkı versiyonları

Original, Remix, Acoustic, Live, Remastered, Instrumental gibi türler ayrı şarkı kayıtları olarak tutulur ve aynı ana eser/grup kaydıyla ilişkilendirilir. Her versiyonun metadata, sanatçı, söz ve üretim bilgisi bağımsız olabilir. Versiyon türleri genişletilebilir; özel tür eklemek değerlendirilebilir.

## 9. AI üretim aracı, model ve sürüm kaydı

- AI platformu, model ve model sürümü birbirinden ayrı alanlardır.
- Platform kataloğu yönetilebilir olmalıdır; sabit kod listesine bağlanmamalıdır.
- Admin genel AI araç kataloğunu yönetebilir.
- Kullanıcı katalogda olmayan platformu kendi kütüphanesinde özel kayıt olarak ekleyebilir; otomatik olarak global kataloğa eklenmez.
- Seçilen platformun modelleri ayrı listelenebilir.
- Model sürümü (ör. 3.0, 3.1) kullanıcı tarafından girilebilir; bilinmiyorsa boş kalabilir.
- MP3 dosyasından platform/model/sürüm otomatik tespit edildiği varsayılmamalıdır. Ancak güvenilir metadata veya resmî API entegrasyonu varsa Claude bunun doğruluğunu araştırabilir.
- Her şarkı için tek nihai üretim promptu ve geçmişi tutulur; ayrı ayrı çok sayıda deneme oturumu ilk sürüm kapsamı değildir.

## 10. Katkıda bulunanlar ve hak sahipliği/lisans

### 10.1 Katkılar (Credits)

Katkıda bulunanlar ile hak sahipleri farklı kavramlardır. Katkı sahibi olmak tek başına telif sahipliği anlamına gelmez.

Desteklenecek katkı rolleri örnekleri:

- Besteci.
- Söz yazarı.
- Aranjör.
- Prodüktör.
- Vokalist.
- Enstrümanist.
- Mix mühendisi.
- Mastering mühendisi.
- AI destekli üretim katkısı.
- Diğer.

### 10.2 Hak sahipliği ve lisans

İlk sürümde şarkı, albüm ve sanatçı seviyelerinde lisans bilgisi desteklenir. Alt seviyedeki bilgi üst seviyeden devralınabilir; ancak şarkı/albüm/sanatçı lisansları farklı olabilir ve bağımsız olarak düzenlenebilir.

Lisans alanları:

- Hak sahibi bilgisi (kişi/kurum kaydı temel düzeyde).
- Lisans türü veya özel lisans açıklaması.
- AI platformunun lisans koşullarına referans.
- Ticari kullanım izni.
- Türev eser izni.
- Lisans kaynağı/URL.
- Son güncelleme tarihi.
- Bilinmiyor seçeneği.

Lisans/hak sahipliği değişiklik geçmişi silinmez: önceki/yeni bilgi, tarih, değiştiren aktör ve isteğe bağlı not saklanır.

Lisans kanıtı olarak PDF ve görsel belgeler eklenebilir; belge ilgili şarkı, albüm veya sanatçıya bağlanır. Belge adı, açıklaması ve eklenme tarihi saklanır. Belge erişimi yetkilendirilir; dosyalar güvenlik taramasından geçirilir. Belgeler kullanıcı depolama kotasına dahildir.

Kullanıcı müziği kaydederken platforma ekleme/yönetme hakkı olduğunu beyan eder. Bu beyan, hukuken telif hakkı sahibi olunduğunun doğrulanması anlamına gelmez.

### 10.3 Geleceğe bırakılan hak sahipliği ayrıntıları

Bir eserin birden fazla hak sahibine ait olması, kişi/kurum bazında ayrıntılı hak dağılımı ve yüzde sahiplik ilk sürümde gelişmiş özellik olarak uygulanmayacaktır. Ancak Credits ile Rights Holders ayrımı mimaride korunmalı; gelecekte sahiplik oranları eklenebilir olmalıdır.

## 11. Albümler ve sanatçılar

### 11.1 Albümler

- Yayın türleri: Single ve Album.
- EP ve Compilation ilk modelde Album olarak ele alınır.
- Albüm kapağı, başlık, sanatçı(lar), parçalar, parça sırası, şarkı sayısı, toplam süre, yayın tarihi ve açıklama.
- Albüm sanatçıları ile tek tek şarkı sanatçıları bağımsız olabilir.
- Parçalar drag-and-drop ile sıralanabilir.
- Toplam süre ve parça sayısı otomatik hesaplanır.
- Şarkı birden fazla albüm/single kaydıyla ilişkilendirilebilir; canonical song kaydı tek kalır, albüm ilişkileri ve parça sırası ayrıdır.
- Çok diskli albüm veri modeli ileride genişletilebilir; ilk sürümde çok diskli UI zorunlu değildir.
- Albümden şarkı kaldırmak şarkıyı silmez.
- Albüm silinirse yalnızca o albüme ait şarkılar Trash'e alınabilir; başka albüm ilişkisi olan şarkılar korunur. Albüm geri yüklenince ilişkiler geri getirilebilir.

### 11.2 Sanatçılar

- İsim zorunlu; fotoğraf, biyografi, ülke ve sosyal bağlantılar isteğe bağlı.
- Sanatçı profilleri ilk sürümde kütüphane bazındadır; global/public sanatçı kataloğu yoktur.
- Sanatçı ekleme alanı otomatik profil oluşturmaz. Kullanıcı mevcut sanatçıyı seçer veya açıkça “Create New Artist” der.
- ZIP içe aktarmada yeni sanatçı profili oluşacaksa önizlemede gösterilir ve onay alınır.
- Şarkı ilişkisi bulunan sanatçı silinemez. Profilin isteğe bağlı metadata'sı temizlenebilir; sanatçı adı/kimliği ve şarkı ilişkileri korunur.
- Sanatçı birleştirme desteklenir: önizleme, canonical kayıt seçimi, metadata uzlaştırma, ilişkilerin aktarımı, yinelenen ilişkilerin temizliği, geçmiş ve mümkünse geri alma.
- Sanatçı kimliği isimden bağımsız benzersiz ID ile temsil edilir.

## 12. Türler, etiketler, favoriler ve listeler

### 12.1 Türler

Hazır tür kataloğu geniş tutulur; örnekler: Pop, Rock, Indie, Alternative, Hip-Hop, Rap, Trap, R&B, Soul, Electronic, House, Techno, Ambient, Jazz, Blues, Classical, Folk, Country, World Music, Metal, Punk, Hard Rock, Arabesk, Fantezi, Türk Halk Müziği, Türk Sanat Müziği, Tasavvuf, İlahi, Soundtrack, Cinematic, Instrumental. Kullanıcı özel tür oluşturabilir. Türler kütüphane bazındadır; şarkı başına en fazla 3 tür.

### 12.2 Etiketler

Hazır etiketler ve kullanıcıya özel etiketler desteklenir. Örnekler: Emotional, Sad, Epic, Acoustic, Piano, Orchestral, Energetic, Romantic, Motivation, Night Listening, Instrumental, Cinematic. Etiket sayısı sınırsızdır; filtreleme, arama ve smart list kurallarında kullanılabilir.

### 12.3 Favoriler

Favoriler, manuel listelerden bağımsız bir alandır: Favorite Songs, Albums, Artists. İlişkiler senkronize edilir. İlk sürümde bunlar kullanıcının kendi kütüphanesindeki öğeler içindir.

### 12.4 Manuel listeler

- Kullanıcı liste adı, açıklaması ve kapak belirler.
- Bir şarkı birden fazla listeye eklenebilir.
- Aynı şarkı aynı listede yinelenemez.
- Sıralama drag-and-drop ile yapılabilir.
- Ekleme, çıkarma, düzenleme, yeniden adlandırma ve silme desteklenir.
- Silme listede bulunan şarkı kayıtlarını silmez.

### 12.5 Smart Lists

- Yapılandırılmış koşullar.
- AND/OR ve iç içe koşul grupları.
- Alan bazlı filtreler.
- Canlı önizleme ve otomatik güncelleme.
- Varsayılan basit oluşturucu; isteğe bağlı gelişmiş mod.

### 12.6 Klasörler

- Listeler için tek seviyeli klasörleme.
- Bir liste en fazla bir klasörde bulunur; unfiled listeler mümkündür.
- Klasör silme listeleri silmez, listeler unfiled olur.

### 12.7 Toplu işlemler

Grid ve list görünümünde çoklu seçim: albüme ekleme/değiştirme, birden fazla listeye ekleme, listelerden kaldırma, etiket ekleme/çıkarma ve silme. Mobilde kullanılabilir olmalı. Yalnızca seçim varken toplu işlem çubuğu görünür. Yıkıcı işlemlerde onay gerekir.

## 13. Arama, sıralama, filtreleme ve yinelenen kayıtlar

- Tek arama alanı: şarkı, sanatçı, albüm.
- Anlık sonuç; gruplandırılmış sunum.
- Türkçe karakter normalizasyonu: “sarki” ile “şarkı” eşleşmesi.
- Yazım hatası toleransı.
- Çevrimdışı yerel arama.
- Filtreler: sanatçı, albüm, tür, etiket.
- Sıralama: A-Z/Z-A, eklenme tarihi, süre, sanatçı, albüm, manuel sıra.
- Sunucu tarafında indeksleme, sayfalama ve arama optimizasyonu; tüm kütüphane cihazlara topluca yüklenmemelidir.
  - _Owner kararı (2026-11-29, [ADR-0011](architecture/decisions/0011-full-metadata-on-device.md)):_ "Topluca yüklenmemelidir" ifadesi; ekranın her şeyi tek seferde açmaması (sayfalama) ve ilk açılışta görsellerle birlikte tüm kütüphanenin tek istekte indirilmemesi anlamına gelir. Çevrimdışı arama için kütüphanenin metin metadata'sı cihaza artımlı olarak senkronize edilir; görseller isteğe bağlı iner.

Yinelenen şarkı tespiti başlık, sanatçı(lar), albüm ve versiyon bilgisiyle; büyük/küçük harf, boşluk ve Türkçe karakter normalizasyonu ve yaklaşık eşleştirme kullanılarak yapılır. MP3, ZIP ve manuel girişte uyarı sunulur. Kullanıcı: mevcut kaydı koru, güncelle veya yeni kayıt ekle seçeneklerinden birini seçer. Otomatik birleştirme yapılmaz. Farklı versiyonlar yanlışlıkla yinelenen kabul edilmemelidir.

İlk sürümde sanatçı, albüm ve şarkı profillerini güvenli birleştirme akışları desteklenir; birleştirme önizlemesi, metadata uzlaştırma ve ilişki aktarımı yapılır.

## 14. Trash ve silme davranışları

- Silinen şarkı/albüm öğeleri için 30 günlük Trash saklama süresi.
- Albüm silme davranışı 11.1'de tanımlanan ilişki kurallarını izler.
- Sanatçı ilişki varken silinemez; isteğe bağlı profil metadata'sı temizlenebilir.
- Kalıcı silme ve hesap silme, yedek geri yükleme sonrası tombstone kurallarıyla uyumlu olmalıdır.

## 15. İçe aktarma

### 15.1 MP3

- Çoklu MP3 seçimi.
- MP3 dosyası sunucuya yüklenmez; yerel olarak okunur.
- Mümkün olduğunda ID3 metadata: başlık, sanatçı, albüm, süre, gömülü kapak, gömülü söz.
- Tüm metadata önizlemede düzenlenebilir.
- Toplu tablo, satır bazlı seçim ve toplu onay.
- Yinelenen kayıt kontrolü.
- MP3 parser ve dosya erişiminin web, Android ve iOS uyumluluğu Claude tarafından araştırılmalıdır; desteklenmeyen API varsayılmamalıdır.

### 15.2 ZIP

ZIP içinde beklenen girdi yapısı:

1. TXT: her satır `Şarkı Adı - Sanatçı Adı - Albüm/Single Adı` biçiminde ve tam üç alandır. İsim alanlarında `-` karakteri kullanılmadığı kabulü ilk şema kuralıdır.
2. Kapak: `[Şarkı adı] (JPG).jpg` biçiminde olabilir.
3. Gelecekte sözler: `[Şarkı Adı] şarkı sözleri.txt`; yokluğu hata değildir.

Gerçek ZIP yapısı ve dosya adları incelenmeden varsayım yapılmamalıdır. Satırlar tek tek ayrıştırılır, boş/bozuk satırlar raporlanır, encoding ve Türkçe karakterler korunur. Dosyalar büyük/küçük harf ve Unicode normalizasyonuyla eşleştirilir. Eşleşmeyen dosyalar için manuel eşleştirme sunulur.

Önizleme raporu: hatalı satırlar, eksik kapak/sözler, eşleşmeyen dosyalar, yinelenen kayıtlar ve oluşturulacak yeni sanatçılar. Yeni sanatçı oluşturma kullanıcı onayına bağlıdır. Tekrar denemeler idempotent olmalı, aynı kayıtları çoğaltmamalıdır.

### 15.3 Manuel giriş

Şarkı, albüm ve sanatçı manuel olarak oluşturulabilir.

## 16. Dışa aktarma ve veri taşınabilirliği

- JSON dışa aktarma.
- ZIP dışa aktarma: metadata, görseller, sözler ve ilgili dosyalar.
- Dışa aktarmalar kullanıcı depolama kotasına dahil edilmez.
- Veri şeması başka müzik sistemlerine taşınabilirliği destekleyecek biçimde tasarlanır.
- MusicBrainz, Spotify veya diğer kataloglarla uyumluluk gelecekte entegrasyon olarak araştırılabilir; katalogların özel alanları veya API erişimleri varsayılmamalıdır.
- Kullanıcı verileri üzerinde kontrol sahibi olmalı; taşınabilirlik dokümante edilmelidir.

## 17. Görünüm, tema ve dil

- İlk sürüm dilleri: Türkçe ve İngilizce.
- Varsayılan dil cihaz dilidir; desteklenmiyorsa Türkçe.
- Dil tercihi hesapla senkronize edilir.
- Kullanıcı içeriği (şarkı sözü, prompt, metadata) otomatik çevrilmez.
- Yeni dil eklemek kolay olmalıdır; RTL diller için temel mimari hazırlığı.
- Tema tercihi cihaz bazlıdır: açık, koyu, sistem. Cihazlar arasında veya hesaplar arasında zorunlu senkronize edilmez.
- Animasyonlar sade, akıcı ve performans odaklıdır; sistemin reduce-motion ayarı desteklenir.
- İlk aşamada erişilebilirlik temeli: semantik bileşenler, ekran okuyucu etiketleri, klavye navigasyonuna uygun yapı, ölçeklenebilir metin ve kontrastı yönetilebilir tokenlar. Tam WCAG 2.2 AA uyumluluğu ayrıca planlanabilir.

## 18. Onboarding ve demo kütüphanesi

- E-posta doğrulamasından sonra isteğe bağlı onboarding.
- MP3 içe aktar, ZIP içe aktar, ilk şarkıyı manuel ekle veya atla.
- Onboarding yeniden açılabilir ve tamamlanan adımlar hatırlanabilir.
- İsteğe bağlı demo kütüphanesi; gerçek olmayan/kurgusal şarkı, sanatçı, albüm ve listeler içerir.
- Demo verileri gerçek kullanıcının içerikleriyle karışmaz; demo olarak işaretlenir ve kaldırılabilir.
- Demo metadata/görselleri depolama kotasını tüketmez.
- Ses dosyası veya playback olmayacak; örnekler metadata ve görseller üzerinden tanıtılır.
- Demo seçmeyen kullanıcı temiz boş durum ekranları, sıfır istatistikler ve içe aktarma/ekleme yönlendirmeleri görür.

## 19. Depolama ve görsel kuralları

- İlk sürümde kullanıcı başına varsayılan kota 1 GB; Admin ayarlayabilir.
- Genel dosya yüklemelerinde azami dosya boyutu 10 MB; dosya türleri kullanım amacına göre allowlist ile ayrılmalıdır.
- Kullanıcı görsellerinde giriş formatları JPG/JPEG/PNG/WebP; sunucuda WebP türevleri saklanır.
- Kullanıcı 1:1 kırpma alanını, yakınlaştırma ve konumu seçebilir; önizleme sunulur. Görüntü bozulmaz; gerekirse arka planla sığdırma seçeneği verilir.
- Orijinal dosya saklanmaz; onaylanan optimize edilmiş sürüm saklanır.
- Şarkı/albüm kapakları 1000x1000; sanatçı/profil görselleri 512x512 hedef boyut.
- Kapaklar için 128, 256 ve 1000 px varyantlar; küçük profil/artist varyantları.
- Tüm varyantlar kullanıcı kotasına sayılır.
- Lazy loading ve uygun çözünürlük seçimi.
- Görsel ve lisans belge depolaması için kota ölçümü.
- Lisans kanıt dosyaları PDF ve görseller olabilir; medya görsel politikasıyla belgeler için ayrı MIME allowlist uygulanır. Dosyalar zararlı içerik kontrolünden geçer.
- Ses dosyası yükleme ilk sürümde kapalıdır.

## 20. Gizlilik, izin ve analitik

- Tüm kişisel kütüphaneler ilk sürümde özeldir.
- Gelecekte `Private`, `Unlisted`, `Public` görünürlük seçenekleri desteklenebilir; ilk sürümde yalnızca Private etkin.
- Terms of Service ve Privacy Policy kaydı zorunludur; checkbox önceden seçili değildir; belge sürümü ve kabul zamanı kaydedilir. Maddi değişiklikte yeniden onay istenir.
- Anonymous product analytics varsayılan kapalıdır; açık rıza/opt-in ile etkinleşir ve kullanıcı sonradan kapatabilir.
- Analytics'e şarkı adı, söz, prompt, özel içerik, parola veya yüklenen dosya eklenmez.
- Security telemetry ve sistem sağlığı, ürün analitiğinden bağımsız çalışır.
- Veri minimizasyonu, saklama süresi, dışa aktarma, silme ve kayıt süreçleri KVKK ve uluslararası kullanım için GDPR yönünden uzman incelemesine uygun hazırlanır.
- Yasal uyumluluk garantisi verilmez; hukuki metinler yayımdan önce uzman incelemesine sunulur.

## 21. Bildirim sistemi

Bildirim merkezi web, Android ve iOS'ta bulunur.

Kategoriler:
- Import.
- Export.
- Security.
- Admin/System.
- General.

Okundu/okunmadı, tümünü okundu işaretleme ve deep link desteklenir. Okunma durumu cihazlar arasında senkronize edilir.

Push: Android, iOS APNs ve web push. İzinler opt-in olmalıdır. Cihaz tokenları yönetilir; geçersiz token temizlenir. Kullanıcı kategori bazında tercih belirler. Güvenlik bildirimlerini kapatırken risk uyarısı verilir.

Gelecekteki sosyal bildirimler (takipçi, sanatçı yayını, liste yorumu, ortak liste değişikliği) ancak sosyal modüller etkinleştirilirse eklenir.

## 22. Destek sistemi

İlk sürümde canlı sohbet değil, ticket tabanlı yardım sistemi bulunur:

- Kategori, başlık, açıklama, isteğe bağlı ekran görüntüsü.
- Kullanıcının önceki talepleri ve durum takibi.
- Admin atama, yanıt, öncelik, çözme/kapatma ve geçmiş.
- Uygulama içi ve uygun e-posta bildirimleri.
- Destek personeli özel kütüphaneye otomatik erişemez; kullanıcı belirli veriyi kendisi ekleyebilir.

## 23. Yönetim paneli, güvenlik ve kötüye kullanım

- IP bazlı geçici kısıtlama/block, hesap askıya alma/devre dışı bırakma ve geri açma.
- Mümkün olduğunca paylaşılan IP'lerde masum kullanıcıları topluca engellemekten kaçın; hesap bazlı yaptırımları tercih et.
- Her müdahale için gerekçe, aktör, zaman ve audit kaydı.
- Rate limiting, şüpheli davranış kayıtları ve bot koruması.
- Cloudflare Turnstile, şüpheli kayıt/giriş ve tekrarlanan başarısızlık gibi durumlarda seçici challenge için değerlendirilecektir; tüm kullanıcıları veya ortak IP'leri varsayılan olarak engelleme.
- Turnstile sunucu tarafı doğrulanmalı, secret backend'de kalmalı, native akış için uyumlu entegrasyon araştırılmalı.
- Admin sistem ve güvenlik durumlarını görebilir; özel müzik içeriğine genel erişim alamaz.

## 24. Gelecek sosyal platform vizyonu

Bu bölüm `v1.0.0` özelliği değildir. Mimari gereksiz yere erken uygulanmamalı; gerektiği kadar genişleme sınırı korunmalıdır.

### 24.1 Görünürlük ve paylaşım

Gelecekte içerik görünürlüğü: Private, Unlisted (bağlantıya sahip olanlar), Public. İlk sürümde yalnızca Private aktiftir.

Public içerikte olası izinler:
- Görüntüleme ve streaming.
- Favorilere ekleme.
- Başka kullanıcının listesine ekleme.
- Lisans izin veriyorsa çevrimdışı dinleme.
- Hak sahibi olmayanların ses dosyasını dışa aktarması yasak.
- Erişim/streaming hakkı eser hakkı veya sahipliği vermez.

Bir eser silinir veya Private yapılırsa başka kullanıcıların listelerindeki referans otomatik silinmek yerine erişilemez/silinmiş olarak görünür; liste düzeni korunur. İçerik yeniden Public yapılırsa bağlantı yeniden çözülebilir. Cache erişim yetkisi değiştiğinde uygun şekilde geçersiz kılınır.

### 24.2 Sanatçı profilleri

- Global/public sanatçı profilleri ve benzersiz Artist ID.
- Aynı isimli sanatçılar ayrı kimliklerle ayrıştırılır; isim tek başına birleştirme nedeni değildir.
- Profil fotoğrafı, biyografi, ülke/şehir, türler, sosyal bağlantılar, ilişkili yayınlar ve gelecekte takipçi sayısı.
- Profili oluşturan kullanıcı başlangıçta profil yöneticisi; profil yönetimi gerçek hak sahipliğinden ayrıdır.
- Gerçek sanatçı veya yetkili temsilcisi doğrulama/claim başvurusu yapabilir.
- Resmî web sitesi/sosyal hesap/temsil belgesi gibi kanıtlarla doğrulama; yönetici incelemesi; rozet, devir, iptal geçmişi.
- Sanatçı profilleri birleştirilebilir; önizleme, ilişki taşıma, history ve mümkünse undo.

### 24.3 Sosyal özellikler

- Kullanıcılar birbirini takip edebilir.
- Kullanıcılar sanatçıları takip edebilir.
- Herkese açık çalma listeleri takip edilebilir.
- Playlist yorumları ve yanıtları.
- Ortak çalma listesi: liste sahibi editör davet edebilir; editör şarkı ekler/çıkarır/sıralar; sahibi son yönetim yetkisini korur; audit/history.
- Kullanıcı engelleme, spam ve moderasyon.
- Takipçi, yeni yayın, liste yorumu/yanıtı ve ortak liste değişikliği bildirimleri.
- Herkese açık kullanıcı profili için ayrı gizlilik ayarları; özel içerik otomatik açılmaz.
- Keşfet sayfası: popüler/yükselen sanatçı, yeni yayın, listeler, tür, topluluk ve editör seçkileri.
- Kişiselleştirilmiş öneriler: içerik tabanlı, iş birlikçi filtreleme ve editör seçkilerinden hibrit yaklaşım. Kullanıcı kişiselleştirmeyi kapatabilir ve öneri geçmişini sıfırlayabilir. Kişisel veri izinleri ve privacy tasarımı gerekir.
- Özel mesajlaşma yalnızca değerlendirilecek, taahhüt edilmiş özellik değildir.

### 24.4 Dağıtım ve gelir modeli

- Uzun vadede MyFiSo kendi müzik dağıtım hizmetini sunabilir.
- AI üretimi şeffafça beyan edilir; platform, model, sürüm ve insan katkıları kaydedilir.
- Dağıtımdan önce lisans ve hak kontrolü gerekir; belirsiz hakla dağıtım yapılmaz.
- MyFiSo dağıtımcı kaynak kaydı ve yayın kimliklerini izler.
- Harici platformlarda AI etiketi/metadata gösterimi ilgili platformun güncel kurallarına bağlıdır; MyFiSo gösterim biçimini garanti etmez.
- İlk aşamada tüm temel kütüphane özellikleri ücretsiz.
- Gelecekte ücretli dağıtım, ek depolama, profesyonel analiz ve gelişmiş sanatçı araçları düşünülebilir.
- Free/Pro/Artist gibi paketleri tanımlayacak entitlement/plan altyapısı ileride değerlendirilebilir; ilk sürümde ödeme alınmaz ve özellik kısıtlaması uygulanmaz.
- Temel kütüphane erişimi ücretli paketle rehin alınmamalıdır.

## 25. Açık kaynak topluluğu

- GitHub deposu `v0.0.1` döneminden itibaren Public.
- Lisans: GNU AGPL-3.0.
- Resmî MyFiSo marka, logo ve resmî hizmet kimliği proje sahibinin kontrolündedir; trademark/brand policy ayrıca hazırlanır.
- Self-hosted kurulumlar resmî hizmetten bağımsızdır: kendi kullanıcıları, veritabanı, depolama, Owner/Admin hesapları, yapılandırma ve bildirim servisleri.
- Resmî MyFiSo ile otomatik veri paylaşımı veya merkezi hesap bağlantısı yoktur.
- Self-hosted güncellemeler GitHub release, migration, script ve dokümantasyon üzerinden kullanıcının kendi sorumluluğundadır; özel update servisi zorunlu değildir.
- Katkı sınıfları: Contributor, Developer, Core Developer, Maintainer. Maintainer otomatik Owner/Admin olmaz.
- Katkılar kod, test, dokümantasyon, tasarım, çeviri ve bug report olabilir.
- GitHub Issues: bug/feature/task yönetimi.
- GitHub Projects: Backlog, Planned, In Progress, In Review, Testing, Done.
- GitHub Discussions: Announcements, General, Q&A, Ideas, Show and Tell, Polls.
- Topluluk moderatörü atanabilir; bu rol repo admin veya production yetkisi vermez.
- Dış katkılarda PR, test ve review zorunlu; security issue özel kanaldan bildirilir.
- CLA/katkı telif devri veya benzeri hukuki politika ayrıca uzmanla incelenmelidir. AGPL tek başına proje mülkiyetini kurucuya devretmez.

## 26. İlk kullanım ve yayın yaklaşımı

- Onboarding isteğe bağlıdır.
- İsteğe bağlı demo library ve boş kütüphane state'leri desteklenir.
- Beta programı başvuru/katılım esaslıdır; normal kullanıcı Stable'da kalır.
- Beta kullanıcıları gerçek kütüphanelerinde test yapabilmeli; ayrıca izole demo/test kütüphanesi de kullanılabilmelidir.
- Beta kaynaklı veri riskini azaltmak için kullanıcı bazlı yedek/restore, değişiklik günlüğü, migration güvenliği ve feature disable mekanizmaları zorunludur.
- Beta özellikleri beta kullanıcılarına aynı anda sunulur; kullanıcı bazlı yüzde rollout istenmemiştir. Feature flag ile sorunlu özellik kapatılabilir.
- Stable'a geçiş öncesi kritik/yüksek hata, test, veri bütünlüğü, güvenlik, beta geri bildirimi ve dokümantasyon kontrolü yapılır; son yayın onayı Owner'dadır.
- Uygulama içinden kanal değiştirme akışı başlatılır. Android/iOS mağaza/TestFlight gibi resmi dağıtım adımlarının gerektiği durumlarda kullanıcıya platforma özgü yönlendirme yapılır.
- Nightly normal kullanıcı kanal seçicisinde görünmez; geliştirici kanalındadır.
