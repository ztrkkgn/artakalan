import assert from "node:assert/strict";
import test from "node:test";
import { calendarDay, createPreviewGenerator, dateFromDay, firstGeneratedDay } from "../dist/generator.mjs";
import { issueOn, issues, istanbulDate, publishedOn } from "../dist/issues.mjs";
import { quotes } from "../dist/quotes.mjs";
import { readings } from "../dist/readings.mjs";
import { scenes } from "../dist/scenes.mjs";
import { writingScenesA } from "../dist/writing-scenes-a.mjs";
import { writingScenesB } from "../dist/writing-scenes-b.mjs";

test("İstanbul'da gece yarısı yayın gününü değiştirir", () => {
  const before = istanbulDate(new Date("2026-12-14T20:59:59Z"));
  const after = istanbulDate(new Date("2026-12-14T21:00:00Z"));
  assert.equal(before, "2026-12-14");
  assert.equal(after, "2026-12-15");
  assert.equal(issueOn(before), issues.find(issue => issue.date === before));
  assert.equal(issueOn(after).generated, true);
});

test("geçersiz veya yayın öncesi arşiv tarihleri metin döndürmez", () => {
  for (const date of ["", "2026-2-12", "2027-02-29", "2027-04-31", "2026-11-14"]) {
    assert.equal(issueOn(date), undefined);
    assert.deepEqual(publishedOn(date, 20), []);
  }
  assert.equal(dateFromDay(calendarDay("2028-02-29")), "2028-02-29");
});

test("editoryal kayıtlar eskisi gibi tarih bağlantılarında açılır", () => {
  for (const issue of issues) assert.equal(issueOn(issue.date), issue);
});

test("arşiv sayfaları geçiş tarihinde atlama veya tekrar yapmaz", () => {
  const date = "2027-01-03";
  const first = publishedOn(date, 20);
  const second = publishedOn(dateFromDay(calendarDay(first.at(-1).date) - 1), 20);
  assert.deepEqual([...first, ...second], publishedOn(date, 40));
  assert.equal(first.at(-1).date, "2026-12-15");
  assert.equal(second[0].date, "2026-12-14");
  assert.equal(second[0].generated, undefined);
  for (const issue of [...first, ...second]) assert.deepEqual(issueOn(issue.date), issue);
});

test("ilk yıl günlük metinler farklıdır ve her sahne sırayla görünür", () => {
  const year = Array.from({ length: 365 }, (_, offset) => issueOn(dateFromDay(firstGeneratedDay + offset)));
  assert.equal(new Set(year.map(issue => issue.text + issue.ending)).size, 365);
  assert.equal(new Set(year.slice(0, scenes.length).map(issue => issue.scene)).size, scenes.length);
  for (const issue of year) assert.deepEqual(issueOn(issue.date), issue);
});

test("isteğe bağlı üretim günün sahnesini atlar ve art arda farklı sonuçlar verir", () => {
  const preview = createPreviewGenerator(() => .42);
  const currentScene = issueOn(dateFromDay(firstGeneratedDay)).scene;
  const results = Array.from({ length: 60 }, () => preview(currentScene));
  assert.ok(results.every(issue => issue.generated && !issue.date && issue.scene !== currentScene));
  assert.equal(new Set(results.map(issue => issue.text + issue.ending)).size, results.length);
  for (let index = 1; index < results.length; index++) {
    assert.notEqual(results[index].scene, results[index - 1].scene);
  }
});

test("üretim sahneleri ve alıntılar benzersiz kimlik ve kaynak bilgisi taşır", () => {
  const readingIds = new Set(readings.map(reading => reading.id));
  assert.equal(new Set(scenes.map(scene => scene.id)).size, scenes.length);
  for (const scene of scenes) {
    assert.ok(!scene.reading || readingIds.has(scene.reading));
    assert.ok(scene.title.trim());
    assert.equal(scene.beats.length, 3);
    for (const beat of scene.beats) {
      assert.ok(beat.length >= 3 && beat.every(part => part.trim() === part && part.length));
      assert.equal(new Set(beat).size, beat.length);
    }
  }
  assert.equal(new Set(quotes.map(quote => quote.id)).size, quotes.length);
  for (const quote of quotes) {
    assert.equal(new URL(quote.url).protocol, "https:");
    assert.ok(quote.author && quote.work && quote.reference);
    assert.ok(!quote.reading || readingIds.has(quote.reading), quote.id);
  }
});

test("editoryal kayıtlar ve okuma notları veri bütünlüğünü korur", () => {
  const readingIds = new Set(readings.map(reading => reading.id));
  assert.equal(readingIds.size, readings.length);
  for (const reading of readings) {
    assert.equal(new URL(reading.url).protocol, "https:", reading.id);
    for (const field of ["author", "work", "period", "genre", "passage", "note"]) {
      assert.ok(typeof reading[field] === "string" && reading[field].trim(), `${reading.id}.${field}`);
    }
  }

  for (let index = 0; index < issues.length; index++) {
    const issue = issues[index];
    assert.ok(Number.isFinite(calendarDay(issue.date)), issue.date);
    assert.ok(issue.text.trim().length > 0, issue.date);
    assert.ok(!issue.reading || readingIds.has(issue.reading), issue.date);
    if (index > 0) {
      assert.ok(issues[index - 1].date < issue.date, `sıra hatası: ${issue.date}`);
    }
  }

  const referencedReadings = new Set([
    ...issues.map(issue => issue.reading),
    ...scenes.map(scene => scene.reading),
    ...writingScenesA.map(scene => scene.reading),
    ...writingScenesB.map(scene => scene.reading),
  ].filter(Boolean));
  for (const reading of readings) {
    assert.ok(referencedReadings.has(reading.id), `bağlantısız okuma notu: ${reading.id}`);
  }
});
