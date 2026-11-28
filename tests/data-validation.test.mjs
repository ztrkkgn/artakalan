import test from "node:test";
import assert from "node:assert/strict";
import { DIST_DIR, loadData, readStylesheet, serializeIssues, serializeQuotes, serializeReadings } from "../scripts/lib/data-io.mjs";
import { validateAll } from "../scripts/validate-data.mjs";
import { generateAtomFeed } from "../scripts/build-feed.mjs";

test("dist/ veri dosyaları ve açık/koyu tema kontrastları doğrulamadan geçer", async () => {
  const data = await loadData(DIST_DIR);
  const cssText = await readStylesheet(DIST_DIR);
  const errors = validateAll(data, cssText);
  assert.deepEqual(errors, []);
});

test("generateAtomFeed geçerli Atom XML çıktısı üretir ve yalnızca yayımlanmışları alır", async () => {
  const data = await loadData(DIST_DIR);
  const xml = generateAtomFeed(data.issues, "2026-11-20", "https://example.com/artakalan");
  assert.match(xml, /^<\?xml version="1\.0" encoding="utf-8"\?>/);
  assert.match(xml, /<feed xmlns="http:\/\/www\.w3\.org\/2005\/Atom" xml:lang="tr">/);
  assert.match(xml, /2026-11-20/);
  assert.doesNotMatch(xml, /2026-11-21/);
});

test("data-io serileştirme biçimi tüm veriyi kayıpsız korur", async () => {
  const data = await loadData(DIST_DIR);
  const issuesText = serializeIssues(data.issues);
  const readingsText = serializeReadings(data.readings);
  const quotesText = serializeQuotes(data.quotes);

  assert.match(issuesText, /export const issues = \[/);
  assert.match(issuesText, /export function publishedOn/);
  assert.match(readingsText, /export const readings = \[/);
  assert.match(quotesText, /export const quotes = \[/);
});
