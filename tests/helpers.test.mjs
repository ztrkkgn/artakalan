import test from "node:test";
import assert from "node:assert/strict";
import {
  archiveExcerpt,
  dailyQuoteIndex,
  formatIssueCopyText,
  isPdfOrDownloadUrl,
  issueLengthTier,
  issueText,
  normalizeSlug,
} from "../dist/helpers.mjs";
import { istanbulDate, issues, publishedOn } from "../dist/issues.mjs";

test("archiveExcerpt çift noktalama (.…) üretmez", () => {
  const sample = {
    text: "Birinci paragraf burada biter.\n\nİkinci paragraf başlar.",
  };
  const excerpt = archiveExcerpt(sample);
  assert.equal(excerpt, "Birinci paragraf burada biter…");
  assert.equal(/\.\s*…$/.test(excerpt), false);
});

test("archiveExcerpt uzun ilk paragrafı kelime sınırında keser ve noktalamayı temizler", () => {
  const longOpening = "A".repeat(170) + " sonkelime. " + "B".repeat(40);
  const excerpt = archiveExcerpt({ text: longOpening }, 185);
  assert.ok(excerpt.endsWith("…"));
  assert.equal(/\.\s*…$/.test(excerpt), false);
});

test("issueLengthTier üç kademeli ölçeği doğru seçer", () => {
  assert.equal(issueLengthTier({ text: "Kısa bir sahne." }), "short");
  assert.equal(issueLengthTier({ text: "İlk satır.\nİkinci satır." }), "medium");
  assert.equal(issueLengthTier({ text: "A".repeat(170) }), "medium");
  assert.equal(issueLengthTier({ text: "İlk paragraf.\n\nİkinci paragraf." }), "long");
  assert.equal(issueLengthTier({ text: "1\n2\n3\n4" }), "long");
  assert.equal(issueLengthTier({ text: "A".repeat(285) }), "long");
});

test("dailyQuoteIndex deterministiktir ve sınırları korur", () => {
  assert.equal(dailyQuoteIndex("2026-11-28", 0), -1);
  const idxA = dailyQuoteIndex("2026-11-28", 11);
  const idxB = dailyQuoteIndex("2026-11-28", 11);
  assert.equal(idxA, idxB);
  assert.ok(idxA >= 0 && idxA < 11);
});

test("isPdfOrDownloadUrl PDF ve /download adreslerini tanır", () => {
  assert.equal(isPdfOrDownloadUrl("https://example.com/dosya.pdf#page=10"), true);
  assert.equal(isPdfOrDownloadUrl("https://acikerisim.erbakan.edu.tr/bitstreams/123/download"), true);
  assert.equal(isPdfOrDownloadUrl("https://tees.yesevi.edu.tr/madde/123"), false);
});

test("normalizeSlug Türkçe karakterleri temizler", () => {
  assert.equal(normalizeSlug("Şinâsi — Şair Evlenmesi (İstanbul)"), "sinasi-sair-evlenmesi-istanbul");
});

test("formatIssueCopyText çok paragraflı metinlerde imza öncesi boş satır bırakır", () => {
  const single = formatIssueCopyText({ text: "Kısa metin." }, "28 Kasım 2026");
  assert.equal(single, "Kısa metin.\n— Artakalan, 28 Kasım 2026");

  const multi = formatIssueCopyText(
    { title: "Başlık", text: "Birinci satır.\nİkinci satır." },
    "28 Kasım 2026",
  );
  assert.equal(multi, "Başlık\n\nBirinci satır.\nİkinci satır.\n\n— Artakalan, 28 Kasım 2026");
});

test("issueText ending alanını boşlukla birleştirir", () => {
  assert.equal(issueText({ text: "Başladı.", ending: "Bitti." }), "Başladı. Bitti.");
});

test("istanbulDate ve publishedOn tarih sırasını güvenli döndürür", () => {
  const date = istanbulDate(new Date("2026-11-28T21:30:00Z"));
  assert.equal(date, "2026-11-29");
  const list = publishedOn("2026-11-20");
  assert.equal(list[0].date, "2026-11-20");
  assert.equal(list.at(-1).date, issues[0].date);
  for (let i = 1; i < list.length; i += 1) {
    assert.ok(list[i - 1].date > list[i].date);
  }
});
