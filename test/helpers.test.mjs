import assert from "node:assert/strict";
import test from "node:test";
import { firstGeneratedDay } from "../dist/generator.mjs";
import {
  adjacentIssueDates, archiveExcerpt, availableReadingOptions, filterArchiveList,
  filterQuoteList, filterReadingList, formatIssueShareText, formatQuoteShareText,
  isPdfUrl, issueText, matchesQuery, normalizeTurkish, parseSavedList, pickRandomDate,
  readingIssuesMap, toggleSavedItem,
} from "../dist/helpers.mjs";
import { firstEditorialDate, issueOn, issues, publishedOn } from "../dist/issues.mjs";
import { quotes } from "../dist/quotes.mjs";
import { readings } from "../dist/readings.mjs";
import { scenes } from "../dist/scenes.mjs";
import { buildAtomFeed, escapeXml } from "../scripts/feed-xml.mjs";
import { buildSitemapXml } from "../scripts/sitemap-xml.mjs";

test("archiveExcerpt çok paragraflı ve uzun metinlerde çift noktalama üretmez", () => {
  for (const issue of issues) {
    const excerpt = archiveExcerpt(issue);
    assert.ok(excerpt.length > 0, issue.date);
    assert.ok(!/[.,;:—–-]…$/u.test(excerpt), `${issue.date}: ${excerpt}`);
    assert.ok(!excerpt.includes("……"), `${issue.date}: ${excerpt}`);
  }
  const icCep = issues.find(issue => issue.date === "2026-11-28");
  assert.equal(
    archiveExcerpt(icCep),
    "Sol dış cep: iki düğme, otobüs fişi. Sağ dış cep: boş. İç cep: yarım limon, bir çay kaşığı…",
  );
  assert.equal(archiveExcerpt({ text: "Tek cümle." }), "Tek cümle.");
  assert.equal(archiveExcerpt({ text: "Kısa soru?\n\nİkinci paragraf." }), "Kısa soru?");
  assert.equal(archiveExcerpt({ teaser: "  Özel   özet  ", text: "Gövde" }), "Özel özet");
});

test("Türkçe arama büyük-küçük harf duyarlılığını doğru ele alır", () => {
  assert.equal(normalizeTurkish("İSTANBUL IŞIK"), "istanbul ışık");
  assert.equal(matchesQuery(["İstanbul", "Güzide Sabri"], "istanbul sabri"), true);
  assert.equal(matchesQuery(["Işık", "Kuyruklu Yıldız"], "ışık yıldız"), true);
  assert.equal(matchesQuery(["Fatma Aliye", "Muhâdarât"], "sait faik"), false);
});

test("adjacentIssueDates yayın sınırları içinde önceki ve sonraki tarihleri bulur", () => {
  const hasIssue = date => Boolean(issueOn(date));
  assert.deepEqual(adjacentIssueDates(firstEditorialDate, "2026-12-01", firstEditorialDate, hasIssue), {
    prev: null,
    next: "2026-11-16",
  });
  assert.deepEqual(adjacentIssueDates("2026-12-01", "2026-12-01", firstEditorialDate, hasIssue), {
    prev: "2026-11-30",
    next: null,
  });
  assert.deepEqual(adjacentIssueDates("2026-11-28", "2026-12-01", firstEditorialDate, hasIssue), {
    prev: "2026-11-27",
    next: "2026-11-29",
  });
  assert.deepEqual(adjacentIssueDates("2026-12-10", "2026-12-01", firstEditorialDate, hasIssue), {
    prev: null,
    next: null,
  });
  assert.deepEqual(adjacentIssueDates("gecersiz", "2026-12-01", firstEditorialDate, hasIssue), {
    prev: null,
    next: null,
  });
});

test("isPdfUrl sayfa parçası ve sorgu parametresi içeren PDF bağlantılarını tanır", () => {
  assert.equal(isPdfUrl("https://ekitap.yek.gov.tr/Uploads/test.pdf#page=33"), true);
  assert.equal(isPdfUrl("https://ornek.gov.tr/dosya.PDF?CHK=123#page=5"), true);
  assert.equal(isPdfUrl("https://teis.yesevi.edu.tr/madde-detay/nesati-ahmed-dede"), false);
  assert.equal(isPdfUrl("https://www.yapikrediyayinlari.com.tr/semaver.aspx"), false);
});

test("paylaşım metni biçimlendirme başlık, içerik ve künyeyi korur", () => {
  const issue = issues.find(item => item.date === "2026-11-18");
  const formatted = formatIssueShareText(issue, "18 Kasım 2026");
  assert.ok(formatted.includes(issueText(issue)));
  assert.ok(formatted.endsWith("— Artakalan, 18 Kasım 2026"));

  const quote = quotes[0];
  const formattedQuote = formatQuoteShareText(quote);
  assert.ok(formattedQuote.startsWith("“"));
  assert.ok(formattedQuote.includes(quote.author));
  assert.ok(formattedQuote.includes(quote.work));
});

test("okuma defteri kademeli süzgeçleri yalnızca eşleşen dönem ve türleri etkin bırakır", () => {
  const linked = new Set(issues.filter(i => i.date <= "2026-12-01" && i.reading).map(i => i.reading));
  const erken = availableReadingOptions(readings, { period: "Erken dönem" }, linked);
  assert.deepEqual([...erken.genres], ["Yazıt"]);

  const onlyPublished = filterReadingList(readings, { onlyWithIssue: true }, linked);
  assert.ok(onlyPublished.length > 0 && onlyPublished.every(reading => linked.has(reading.id)));

  const searched = filterReadingList(readings, { query: "halide edib" }, linked);
  assert.equal(searched.length, 1);
  assert.equal(searched[0].id, "halide-edib");
});

test("alıntı ve arşiv süzgeçleri tür, tema ve Türkçe arama destekler", () => {
  const divanQuotes = filterQuoteList(quotes, { genre: "Divan şiiri" });
  assert.equal(divanQuotes.length, 4);
  const searchedQuote = filterQuoteList(quotes, { query: "semaver" });
  assert.equal(searchedQuote.length, 1);
  assert.equal(searchedQuote[0].id, "sait-faik-semaver");

  const past = publishedOn("2026-11-30", 30);
  const vardiya = filterArchiveList(past, { theme: "Vardiya" });
  assert.equal(vardiya.length, 1);
  assert.equal(vardiya[0].date, "2026-11-19");

  const byAuthor = filterArchiveList(past, { query: "fuzûlî" }, id => (
    id === "fuzuli" ? "Fuzûlî Leylâ vü Mecnûn" : ""
  ));
  assert.equal(byAuthor.length, 1);
  assert.equal(byAuthor[0].date, "2026-11-26");
});

test("readingIssuesMap editoryal metinleri ve yayımlanmış otomatik sahneleri eşler", () => {
  const beforeAuto = readingIssuesMap(issues, "2026-12-01", {
    dailyScenes: scenes,
    firstGeneratedDay,
    issueOn,
  });
  assert.equal(beforeAuto.has("kul-tigin"), false);
  assert.equal(beforeAuto.get("fuzuli")?.[0].date, "2026-11-26");

  const afterAuto = readingIssuesMap(issues, "2026-12-15", {
    dailyScenes: scenes,
    firstGeneratedDay,
    issueOn,
  });
  assert.equal(afterAuto.get("kul-tigin")?.[0].date, "2026-12-15");
});

test("buildAtomFeed geçerli ve kaçışlanmış Atom 1.0 XML üretir", () => {
  assert.equal(escapeXml(`A & <B> "C" 'D'`), "A &amp; &lt;B&gt; &quot;C&quot; &apos;D&apos;");
  const items = publishedOn("2026-12-01", 30);
  const xml = buildAtomFeed({ items, siteUrl: "https://ztrkkgn.github.io/artakalan/" });
  assert.ok(xml.startsWith('<?xml version="1.0" encoding="utf-8"?>'));
  assert.ok(xml.includes('<?xml-stylesheet type="text/css" href="feed.css"?>'));
  assert.ok(xml.includes('<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="tr">'));
  assert.ok(xml.includes("<id>tag:artakalan,2026-12-01:metin</id>"));
  assert.ok(!xml.includes("2026-12-02"), "gelecek tarihler akışa girmemeli");
  assert.ok(!xml.includes(".…"), "akış özetlerinde çift noktalama olmamalı");
});

test("yer imleri, rastgele tarih seçimi ve kayıtlı süzgeçler doğru çalışır", () => {
  assert.deepEqual(toggleSavedItem([], "2026-12-03"), ["2026-12-03"]);
  assert.deepEqual(toggleSavedItem(["2026-12-03"], "2026-12-03"), []);
  assert.deepEqual(parseSavedList('["a","b","a",123,""]'), ["a", "b"]);
  assert.deepEqual(parseSavedList("bozuk-json"), []);

  const picked = pickRandomDate("2026-11-15", "2026-12-03", "2026-12-03", () => 0.99);
  assert.ok(picked >= "2026-11-15" && picked <= "2026-12-02" && picked !== "2026-12-03");
  assert.equal(pickRandomDate("2026-12-03", "2026-12-03", "2026-12-03"), "2026-12-03");
  assert.equal(pickRandomDate("2026-12-05", "2026-12-03"), null);

  const savedDates = new Set(["2026-11-28", "2026-12-03"]);
  const archiveSaved = filterArchiveList(publishedOn("2026-12-03", 30), { onlySaved: true }, () => "", savedDates);
  assert.deepEqual(archiveSaved.map(item => item.date), ["2026-12-03", "2026-11-28"]);

  const savedQuoteIds = new Set(["baki", "sait-faik-semaver"]);
  const quotesSaved = filterQuoteList(quotes, { onlySaved: true }, savedQuoteIds);
  assert.deepEqual(quotesSaved.map(item => item.id), ["baki", "sait-faik-semaver"]);
});

test("buildSitemapXml yalnızca yayımlanmış tarihleri içeren geçerli site haritası üretir", () => {
  const items = publishedOn("2026-12-03", 500);
  const xml = buildSitemapXml({ items, siteUrl: "https://ztrkkgn.github.io/artakalan/" });
  assert.ok(xml.startsWith('<?xml version="1.0" encoding="utf-8"?>'));
  assert.ok(xml.includes('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'));
  assert.ok(xml.includes("<loc>https://ztrkkgn.github.io/artakalan/</loc>"));
  assert.ok(xml.includes("<loc>https://ztrkkgn.github.io/artakalan/?metin=2026-12-03</loc>"));
  assert.ok(!xml.includes("2026-12-04"), "gelecek tarihler sitemap içine girmemeli");
});
