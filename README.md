# Artakalan

Türk edebiyatından beslenen bir günlük. Artakalan’ın özgün metinleri günlük yayında ve arşivde, edebiyat eserlerinden seçilen pasajlar Alıntılar’da, eserlerin anlatım teknikleri Okuma Defteri’nde yer alır.

## Yerelde açma

Proje bir derleme adımı veya paket kurulumu gerektirmez. Proje klasöründe şu komutu çalıştırıp tarayıcıda http://localhost:8000 adresini açın.

```sh
python3 -m http.server 8000 --directory dist
```

## Günlük yayın ve söz üretimi

- **Bugün** İstanbul takvimini izler. 14 Aralık 2026’ya kadar editoryal takvim, 15 Aralık’tan itibaren otomatik üretim kullanılır. Aynı tarih herkes için aynı metni açar. **Arşiv** eski yayınları 20’şer gösterir.
- Ana sayfadaki **Bir söz daha** bölümünden istenen anda Yazı botuyla özlü söz üretilebilir. Bu metinler arşive eklenmez.
- Üretici, bir sahnenin açılışını, kırılma anını ve son cümlesini uyumlu parçalardan birleştirir. Tarayıcıda çalışır ve API anahtarı gerektirmez.

## Yazı botu

**Yazı botu** sekmesinde tema, anlatıcı, biçim ve uzunluk seçilir. Öykü ve diyalog kısa, orta ya da uzun yazılabilir. Özlü söz tek paragraf, serbest şiir kısa bir kıta olarak üretilir. Uzun öykü, somut ayrıntıya ve dönemeçten sonra sahnede kalanlara yer açar. **Finali değiştir** ile metnin kapanışı yeniden yazılır.

Bot, sekiz temayı üç anlatıcıyla işleyen 24 özgün sahneye dayanır. Her biçim aynı sahneye ait parçaları bir araya getirir. Özlü söz ve şiir kendi açılış ve kapanış dizilerinden kurulur. Çıktıdaki **Okuma izi**, kullanılan anlatım tercihiyle ilişkili Okuma Defteri kaydını açar.

## İçeriği güncelleme

- `dist/scenes.mjs` üretim seçkisidir. Her sahne benzersiz bir `id`, bir `title`, isteğe bağlı bir `reading` ve `beats` içinde üç alternatif dizisi içerir. Her açılış, kırılma ve son cümle aynı sahnenin diğer alternatifleriyle anlamlı bir bütün kurmalıdır. Ayrı paragraflar için `breaks: true` kullanın.
- Bir seçki yayına girdikten sonra sırasını ve parçalarını koruyun. Yeni seçkiyi ayrı bir dosyaya yazıp `dist/generator.mjs` içindeki `editions` listesine ileri tarihli bir sürüm olarak ekleyin. Böylece eski tarihli bağlantılar aynı metni açar.
- `dist/writing-scenes-a.mjs` ve `dist/writing-scenes-b.mjs` Yazı botunun sahne seçkileridir. Bir sahnede `opening`, `detail`, `tension`, `turn`, `aftermath` ve `ending` parçaları aynı olay, anlatıcı ve zaman çizgisini izler. Açılış, dönemeç ve final kendi başlarına kısa bir öykü kurabilmelidir. `sayings` ve `verses` açılış ve kapanış alternatiflerini, `dialogues` ise aynı sahneye özgü konuşmaları taşır. Yeni tema veya anlatıcı eklerken bütün tema ve anlatıcı eşleşmelerine en az bir sahne hazırlayın.
- İleri tarihli editoryal bir yayın eklemek için `dist/issues.mjs` dosyasına İstanbul saatine göre `YYYY-AA-GG` biçiminde bir kayıt yazın. Kayıtları eskiden yeniye sıralayın. Bu kayıt ilgili tarihteki otomatik metnin önüne geçer.
- `dist/quotes.mjs` dosyasına alıntıyı, yazar ve eser adını, baskı veya sayfa bilgisini ve kaynak bağlantısını birlikte ekleyin. Ana sayfadaki seçki günlük değişir.
- `dist/readings.mjs` dosyasına eserle ilgili okuma notu ekleyin. Dönem ve tür filtreleri `period` ve `genre` alanlarını kullanır. `passage` alanında okunan bölümü ve kullanılan kaynağı belirtin. Özgün metindeki `reading` alanına notun `id` değerini yazarak metni notla ilişkilendirebilirsiniz.

## Test

Node.js 20 ve üzeriyle tarih geçişi, arşiv ve üretim kontrollerini çalıştırın.

```sh
node --test
```

## Okumadan yazıya

Eser ve yazar künyelerini [Türk Edebiyatı Eserler Sözlüğü](https://tees.yesevi.edu.tr/), [Türk Edebiyatı İsimler Sözlüğü](https://teis.yesevi.edu.tr/) ve [Kadın Eserleri Kütüphanesi bibliyografyaları](https://kadineserleri.org/bibliyografyalar/) üzerinden araştırın. Okuma notunu ilgili sayfaya, yayınevinin yayımladığı pasaja veya kullanılan akademik incelemeye bağlayın. Her notta gözlemlenen bir anlatım tercihini ele alın.

Yeni metinde bu tercihi özgün bir sahneye taşıyın. Kişilerin ilişkisi, yaptıkları iş ve kullandıkları nesneler sahneyi biçimlendirsin. Art arda gelen yayınlarda anlatıcıyı, biçimi ve metin uzunluğunu çeşitlendirin.
