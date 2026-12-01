# Artakalan

Türk edebiyatından beslenen bir günlük. Artakalan’ın özgün metinleri günlük yayında ve arşivde, edebiyat eserlerinden seçilen pasajlar Alıntılar’da, eserlerin anlatım teknikleri Okuma Defteri’nde yer alır.

## Yerelde açma

Proje bir derleme adımı veya paket kurulumu gerektirmez. Proje klasöründe şu komutu çalıştırıp tarayıcıda http://localhost:8000 adresini açın.

```sh
python3 -m http.server 8000 --directory dist
```

## Günlük yayın ve söz üretimi

- **Bugün** İstanbul takvimini izler. 14 Aralık 2026’ya kadar editoryal takvim, 15 Aralık’tan itibaren otomatik üretim kullanılır. Aynı tarih herkes için aynı metni açar. **Arşiv** eski yayınları 20’şer gösterir.
- Ana sayfadaki **Bir söz daha** bölümünden istenen anda yeni bir kısa metin üretilebilir. Bu metinler arşive eklenmez.
- Üretici, bir sahnenin açılışını, kırılma anını ve son cümlesini uyumlu parçalardan birleştirir. Tarayıcıda çalışır ve API anahtarı gerektirmez.

## İçeriği güncelleme

- `dist/scenes.mjs` üretim seçkisidir. Her sahne benzersiz bir `id`, bir `title`, isteğe bağlı bir `reading` ve `beats` içinde üç alternatif dizisi içerir. Her açılış, kırılma ve son cümle aynı sahnenin diğer alternatifleriyle anlamlı bir bütün kurmalıdır. Ayrı paragraflar için `breaks: true` kullanın.
- Bir seçki yayına girdikten sonra sırasını ve parçalarını koruyun. Yeni seçkiyi ayrı bir dosyaya yazıp `dist/generator.mjs` içindeki `editions` listesine ileri tarihli bir sürüm olarak ekleyin. Böylece eski tarihli bağlantılar aynı metni açar.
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
