# Artakalan

Türk edebiyatından beslenen bir günlük. Artakalan’ın özgün metinleri günlük yayında ve arşivde, Türk edebiyatı eserlerinden seçilen pasajlar Alıntılar’da, eserlerin anlatım teknikleri Okuma Defteri’nde yer alır.

## Yerelde açma

Proje bir derleme adımı veya paket kurulumu gerektirmez (`npm install` gerekmez). Proje klasöründe şu komutu çalıştırıp tarayıcıda `http://localhost:8000` adresini açın:

```sh
python3 -m http.server 8000 --directory dist
```

## Doğrulama, test ve Atom akışı

Node.js 20+ ile sıfır bağımlılıklı kontrolleri çalıştırabilirsiniz:

```sh
npm run validate      # Veri bütünlüğü ve açık/koyu tema WCAG kontrast kontrolü
npm test              # Birim testleri (node --test)
npm run feed          # Yayımlanmış metinlerden dist/feed.xml Atom akışını üretir
npm run check-links   # Tüm dış kaynak URL'lerini denetler
```

## İçeriği güncelleme

- `dist/issues.mjs` dosyasına İstanbul saatine göre `YYYY-AA-GG` biçiminde, gün başına bir özgün metin ekleyin. Kayıtları eskiden yeniye sıralayın.
  - Zorunlu alanlar: `date`, `theme`, `text`.
  - İsteğe bağlı alanlar: `title` (başlık), `ending` (vurgulu bitiş cümlesi), `reading` (Okuma Defteri `id` bağı).
  - `text` içinde konuşma sıralarını `\n`, paragrafları `\n\n` ile ayırabilirsiniz.
- `dist/quotes.mjs` dosyasına alıntıyı, yazar ve eser adını, tür (`genre`), baskı veya sayfa bilgisini ve kaynak bağlantısını birlikte ekleyin. Ana sayfadaki *Alıntı seçkisi* her gün tarihe göre değişir ve kullanıcı isterse *Başka alıntı* düğmesiyle diğer alıntıları gezebilir.
- `dist/readings.mjs` dosyasına eserle ilgili okuma notu ekleyin. Dönem ve tür filtreleri `period` ve `genre` alanlarını kullanır. `passage` alanında okunan bölümü ve kullanılan kaynağı belirtin. Henüz yayımlanmamış bir metne bağlı notta `preview: true` vererek yayın gününe kadar önizleme gösterebilirsiniz.

## Türk Edebiyatı Araştırma Botu (`scripts/generate-entry.mjs`)

Bot, **Gemini API** (`google_search` aracı ile kaynak doğrulama + yapısal JSON çıktısı) kullanarak Türk edebiyatı kaynaklarını tarar; yeni bir okuma notu, o anlatım tekniğini özgün bir sahneye taşıyan günlük metin ve (yalnızca birebir doğrulanabildiyse) kaynaklı bir alıntı üretir.

### Yerelde çalıştırma

```sh
export GEMINI_API_KEY="AIza..."

# Değişiklik yazmadan deneme (dry-run):
node scripts/generate-entry.mjs --dry-run

# Araştırıp 1 yeni gün ekle (dist/ dosyalarını ve feed.xml'i günceller):
node scripts/generate-entry.mjs

# Mevcut ama henüz metni olmayan bir okuma notundan özgün metin üret:
node scripts/generate-entry.mjs --mode existing

# Belirli bir dönem/konu yönlendirmesiyle 3 gün üret:
node scripts/generate-entry.mjs --count 3 --topic "Cumhuriyet dönemi kadın yazarlar"
```

### GitHub Actions ile otomatik PR

`.github/workflows/artakalan-bot.yml` iş akışı her Pazar TSİ 09:00'da (veya **Actions → Artakalan Bot → Run workflow** ile manuel) çalışır, üretilen içeriği doğrulayıp `main` dalına **Pull Request** açar.

Etkinleştirmek için GitHub deponuzda:
1. **Settings → Secrets and variables → Actions** altından `GEMINI_API_KEY` gizli anahtarını ekleyin.
2. **Settings → Actions → General → Workflow permissions** altından **"Allow GitHub Actions to create and approve pull requests"** seçeneğini işaretleyin.

## Okumadan yazıya

Eser ve yazar künyelerini [Türk Edebiyatı Eserler Sözlüğü](https://tees.yesevi.edu.tr/), [Türk Edebiyatı İsimler Sözlüğü](https://teis.yesevi.edu.tr/) ve [Kadın Eserleri Kütüphanesi bibliyografyaları](https://kadineserleri.org/bibliyografyalar/) üzerinden araştırın. Okuma notunu ilgili sayfaya, yayınevinin yayımladığı pasaja veya kullanılan akademik incelemeye bağlayın. Her notta gözlemlenen bir anlatım tercihini ele alın.

Yeni metinde bu tercihi özgün bir sahneye taşıyın. Kişilerin ilişkisi, yaptıkları iş ve kullandıkları nesneler sahneyi biçimlendirsin. Art arda gelen yayınlarda anlatıcıyı, biçimi ve metin uzunluğunu çeşitlendirin.
