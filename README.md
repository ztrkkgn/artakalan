# Artakalan

Türk edebiyatından beslenen bir günlük. Artakalan’ın özgün metinleri günlük yayında ve arşivde, edebiyat eserlerinden seçilen pasajlar Alıntılar’da, eserlerin anlatım teknikleri Okuma Defteri’nde yer alır.

## Yerelde açma

Proje bir derleme adımı veya paket kurulumu gerektirmez. Proje klasöründe şu komutu çalıştırıp tarayıcıda http://localhost:8000 adresini açın.

```sh
python3 -m http.server 8000 --directory dist
```

## Günlük yayın, gezinme ve söz üretimi

- **Bugün** İstanbul takvimini izler. 14 Aralık 2026’ya kadar editoryal takvim, 15 Aralık’tan itibaren otomatik üretim kullanılır. Aynı tarih herkes için aynı metni açar.
- Metinler arasında sayfa yenilenmeden **Önceki / Sonraki** düğmeleriyle (veya klavyeden `←` / `→` tuşlarıyla) gezilebilir; **Bağlantıyı kopyala** ilgili günün kalıcı adresini panoya kopyalar, **Kaydet** metni tarayıcıda yer imlerine ekler, mobilde **Paylaş** yerel paylaşım menüsünü açar.
- **Arşiv** eski yayınları 20’şer gösterir; Türkçe uyumlu arama, tema süzgeci, **Yalnızca kaydedilenler** ve **Rastgele metin** ile eski metinler keşfedilebilir.
- **Alıntılar** sekmesinde tür süzgeci, arama, **Kaydet / Yalnızca kaydedilenler**, alıntı kopyalama ve ilgili eserler için Okuma Defteri bağlantıları yer alır. Ana sayfadaki **Alıntı seçkisi** günlük değişir ve **Başka alıntı** düğmesiyle gezilebilir.
- **Okuma defteri** kademeli `Dönem × Tür` süzgeçleri, arama, **Tümünü aç / kapat** ve **Yalnızca metni olanlar** seçeneği sunar.
- Ana sayfadaki **Bir söz daha** bölümünden istenen anda Yazı botuyla özlü söz üretilebilir. Bu metinler arşive eklenmez.
- Üst çubuktaki **Koyu / Açık** düğmesi sistem tercihini izler ve seçimi tarayıcıda saklar. Sayfa ayrıca baskı (`@media print`) ve çevrimdışı okuma (`manifest.webmanifest` + `sw.js`) için uyarlanmıştır.

## Yazı botu

**Yazı botu** sekmesinde tema, anlatıcı, biçim ve uzunluk seçilir. Öykü ve diyalog kısa, orta ya da uzun yazılabilir. Özlü söz tek paragraf, serbest şiir kısa bir kıta olarak üretilir. Uzun öykü, somut ayrıntıya ve dönemeçten sonra sahnede kalanlara yer açar. **Finali değiştir** ile metnin kapanışı yeniden yazılır; aynı oturumda üretilen son taslaklara alttaki listeden geri dönülebilir.

Bot, sekiz temayı üç anlatıcıyla işleyen 28 özgün sahneye dayanır. Her biçim aynı sahneye ait parçaları bir araya getirir. Özlü söz ve şiir kendi açılış ve kapanış dizilerinden kurulur. Çıktıdaki **Okuma izi**, kullanılan anlatım tercihiyle ilişkili Okuma Defteri kaydını açar.

## İçeriği güncelleme

- `dist/scenes.mjs` üretim seçkisidir. Her sahne benzersiz bir `id`, bir `title`, isteğe bağlı bir `reading` ve `beats` içinde üç alternatif dizisi içerir. Her açılış, kırılma ve son cümle aynı sahnenin diğer alternatifleriyle anlamlı bir bütün kurmalıdır. Ayrı paragraflar için `breaks: true` kullanın.
- Bir seçki yayına girdikten sonra sırasını ve parçalarını koruyun. Yeni seçkiyi ayrı bir dosyaya yazıp `dist/generator.mjs` içindeki `editions` listesine ileri tarihli bir sürüm olarak ekleyin. Böylece eski tarihli bağlantılar aynı metni açar.
- `dist/writing-scenes-a.mjs` ve `dist/writing-scenes-b.mjs` Yazı botunun sahne seçkileridir. Bir sahnede `opening`, `detail`, `tension`, `turn`, `aftermath` ve `ending` parçaları aynı olay, anlatıcı ve zaman çizgisini izler. Açılış, dönemeç ve final kendi başlarına kısa bir öykü kurabilmelidir. `sayings` ve `verses` açılış ve kapanış alternatiflerini, `dialogues` ise aynı sahneye özgü konuşmaları taşır. Yeni tema veya anlatıcı eklerken bütün tema ve anlatıcı eşleşmelerine en az bir sahne hazırlayın.
- İleri tarihli editoryal bir yayın eklemek için `dist/issues.mjs` dosyasına İstanbul saatine göre `YYYY-AA-GG` biçiminde bir kayıt yazın. Kayıtları eskiden yeniye sıralayın. Bu kayıt ilgili tarihteki otomatik metnin önüne geçer.
- `dist/quotes.mjs` dosyasına alıntıyı, yazar ve eser adını, baskı veya sayfa bilgisini ve kaynak bağlantısını birlikte ekleyin. Eserin Okuma Defteri’nde karşılığı varsa `reading` alanıyla ilişkilendirebilirsiniz. Ana sayfadaki seçki günlük değişir.
- `dist/readings.mjs` dosyasına eserle ilgili okuma notu ekleyin. Dönem ve tür filtreleri `period` ve `genre` alanlarını kullanır. `passage` alanında okunan bölümü ve kullanılan kaynağı belirtin. Özgün metindeki `reading` alanına notun `id` değerini yazarak metni notla ilişkilendirebilirsiniz.
- `dist/feed.xml` (Atom 1.0 akışı) ve `dist/sitemap.xml` dosyalarını güncellemek veya dış kaynak bağlantılarını denetlemek için Node.js 20 ve üzeriyle şu komutları çalıştırın (`.github/workflows/pages.yml` günlük akışı ve site haritasını otomatik yenileyip `dist/` klasörünü GitHub Pages’e yayınlar; `.github/workflows/link-check.yml` dış bağlantıları haftalık tarar):

```sh
node scripts/build-feed.mjs
node scripts/build-sitemap.mjs
node scripts/check-links.mjs
```

## Günlük X paylaşımı (@edebiyatartakal)

`.github/workflows/daily-tweet.yml` iş akışı her gün **20:00 TRT** (`17:00 UTC`) hedefiyle İstanbul takvimine göre günün Artakalan metnini (`issueOn`) otomatik olarak [@edebiyatartakal](https://x.com/edebiyatartakal) hesabında paylaşır. GitHub Actions zamanlanmış görev kuyruğundaki olası saatlik gecikmelere karşı iş akışı gün içine yayılmış `:00` dışı tetikleyiciler ve sıkı bir akşam penceresi kullanır: gece veya sabah saatlerine sarkan tetiklemeler otomatik atlanır, `19:30–19:59 TRT` arasında gelen çalışma tam `20:00:00 TRT`’ye kadar bekler ve planlı paylaşım yalnızca **20:00–23:59 TRT** aralığında yapılır. 280 karakteri aşan metinler cümle ve paragraf bütünlüğü korunarak otomatik zincir (thread) hâlinde yayımlanır. İstenirse harici bir cron servisinden `repository_dispatch` (`event_type: daily-tweet`) ile saniyesi saniyesine tetikleme de yapılabilir.

Yerelde önizleme (X API çağrısı yapmadan) için:

```sh
node scripts/post-daily-tweet.mjs --dry-run
node scripts/post-daily-tweet.mjs --date 2026-12-15 --dry-run
node scripts/post-daily-tweet.mjs --date 2026-12-15 --include-link --dry-run
```

GitHub Actions otomasyonunu etkinleştirmek için **Repository Settings → Secrets and variables → Actions** altında **OAuth 2.0 (1 Aralık 2026 sonrası yeni X uygulamaları için zorunlu)** sırlarını tanımlayın:

- `X_CLIENT_ID` (OAuth 2.0 Client ID)
- `X_CLIENT_SECRET` (OAuth 2.0 Client Secret)
- `X_REFRESH_TOKEN` (`tweet.write` + `offline.access` izinli Refresh Token)
- `GH_SECRETS_TOKEN` (yalnızca bu depoda `Secrets: Read and write` izinli Fine-Grained PAT — X her kullanımda `refresh_token`’ı tek kullanımlık olarak yenilediği için yeni token’ı otomatik olarak `X_REFRESH_TOKEN` sırrına geri yazar)

*(Eski / 1 Aralık 2026 öncesi OAuth 1.0a uygulamaları için `X_API_KEY`, `X_API_SECRET`, `X_ACCESS_TOKEN`, `X_ACCESS_TOKEN_SECRET` desteği de korunmaktadır.)*

İsteğe bağlı Repository Variables:

- `X_INCLUDE_LINK`: Varsayılan olarak `false` (düz metin paylaşımı, X API kullandıkça öde modelinde daha düşük maliyetlidir). `true` yapıldığında gönderinin veya zincirin son tweetine kalıcı metin bağlantısı (`?metin=YYYY-AA-GG#metin`) eklenir.
- `X_HANDLE`: Varsayılan `edebiyatartakal`.

Aynı gün içinde mükerrer paylaşım önbellekle engellenir. **Actions → Günlük X Paylaşımı (@edebiyatartakal) → Run workflow** üzerinden önce `dry_run: true` ile önizleme yapabilir, ardından `dry_run: false` ile canlı paylaşımı test edebilirsiniz.

X profil görselleri (`dist/assets/x-avatar.jpg`, 800×800 ve `dist/assets/x-banner.jpg`, 1500×500) depoda saklanır; `dist/index.html` içindeki `twitter:image` etiketi de geniş kart önizlemeleri için `x-banner.jpg` görselini kullanır.

## Test

Node.js 20 ve üzeriyle tarih geçişi, arşiv, yardımcı işlevler, veri bütünlüğü ve üretim kontrollerini çalıştırın.

```sh
node --test
```

## Okumadan yazıya

Eser ve yazar künyelerini [Türk Edebiyatı Eserler Sözlüğü](https://tees.yesevi.edu.tr/), [Türk Edebiyatı İsimler Sözlüğü](https://teis.yesevi.edu.tr/) ve [Kadın Eserleri Kütüphanesi bibliyografyaları](https://kadineserleri.org/bibliyografyalar/) üzerinden araştırın. Okuma notunu ilgili sayfaya, yayınevinin yayımladığı pasaja veya kullanılan akademik incelemeye bağlayın. Her notta gözlemlenen bir anlatım tercihini ele alın.

Yeni metinde bu tercihi özgün bir sahneye taşıyın. Kişilerin ilişkisi, yaptıkları iş ve kullandıkları nesneler sahneyi biçimlendirsin. Art arda gelen yayınlarda anlatıcıyı, biçimi ve metin uzunluğunu çeşitlendirin.
