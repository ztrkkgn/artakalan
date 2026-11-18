# Artakalan

Türk edebiyatından beslenen bir günlük. Artakalan’ın özgün metinleri günlük yayında ve arşivde, Türk edebiyatı eserlerinden seçilen pasajlar Alıntılar’da, eserlerin anlatım teknikleri Okuma Defteri’nde yer alır.

## Yerelde açma

Proje bir derleme adımı veya paket kurulumu gerektirmez. Proje klasöründe şu komutu çalıştırıp tarayıcıda http://localhost:8000 adresini açın.

```sh
python3 -m http.server 8000 --directory dist
```

## İçeriği güncelleme

- `dist/issues.mjs` dosyasına İstanbul saatine göre `YYYY-AA-GG` biçiminde, gün başına bir özgün metin ekleyin. Kayıtları eskiden yeniye sıralayın.
- `dist/quotes.mjs` dosyasına alıntıyı, yazar ve eser adını, baskı veya sayfa bilgisini ve kaynak bağlantısını birlikte ekleyin. Listenin ilk kaydı ana sayfada öne çıkar.
- `dist/readings.mjs` dosyasına eserle ilgili okuma notu ekleyin. Özgün metindeki `reading` alanına notun `id` değerini yazarak metni notla ilişkilendirebilirsiniz.
