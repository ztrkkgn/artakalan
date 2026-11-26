# Artakalan

Türk edebiyatından beslenen bir günlük. Artakalan’ın özgün metinleri günlük yayında ve arşivde, Türk edebiyatı eserlerinden seçilen pasajlar Alıntılar’da, eserlerin anlatım teknikleri Okuma Defteri’nde yer alır.

## Yerelde açma

Proje bir derleme adımı veya paket kurulumu gerektirmez. Proje klasöründe şu komutu çalıştırıp tarayıcıda http://localhost:8000 adresini açın.

```sh
python3 -m http.server 8000 --directory dist
```

## İçeriği güncelleme

- `dist/issues.mjs` dosyasına İstanbul saatine göre `YYYY-AA-GG` biçiminde, gün başına bir özgün metin ekleyin. Kayıtları eskiden yeniye sıralayın.
- `title` isteğe bağlı metin başlığıdır. `text` içinde konuşma sıralarını `\n`, paragrafları `\n\n` ile ayırabilirsiniz.
- `dist/quotes.mjs` dosyasına alıntıyı, yazar ve eser adını, baskı veya sayfa bilgisini ve kaynak bağlantısını birlikte ekleyin. Listenin ilk kaydı ana sayfada öne çıkar.
- `dist/readings.mjs` dosyasına eserle ilgili okuma notu ekleyin. Dönem ve tür filtreleri `period` ve `genre` alanlarını kullanır. `passage` alanında okunan bölümü ve kullanılan kaynağı belirtin. Özgün metindeki `reading` alanına notun `id` değerini yazarak metni notla ilişkilendirebilirsiniz.

## Okumadan yazıya

Eser ve yazar künyelerini [Türk Edebiyatı Eserler Sözlüğü](https://tees.yesevi.edu.tr/), [Türk Edebiyatı İsimler Sözlüğü](https://teis.yesevi.edu.tr/) ve [Kadın Eserleri Kütüphanesi bibliyografyaları](https://kadineserleri.org/bibliyografyalar/) üzerinden araştırın. Okuma notunu ilgili sayfaya, yayınevinin yayımladığı pasaja veya kullanılan akademik incelemeye bağlayın. Her notta gözlemlenen bir anlatım tercihini ele alın.

Yeni metinde bu tercihi özgün bir sahneye taşıyın. Kişilerin ilişkisi, yaptıkları iş ve kullandıkları nesneler sahneyi biçimlendirsin. Art arda gelen yayınlarda anlatıcıyı, biçimi ve metin uzunluğunu çeşitlendirin.
