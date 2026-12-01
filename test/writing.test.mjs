import assert from "node:assert/strict";
import test from "node:test";
import { issueOn } from "../dist/issues.mjs";
import { readings } from "../dist/readings.mjs";
import {
  createWritingBot, normalizeWritingOptions, reviseWritingEnding, writingEndingMeta,
  writingForms, writingLengths, writingThemes, writingVoices,
} from "../dist/writing-bot.mjs";
import { writingScenesA } from "../dist/writing-scenes-a.mjs";
import { writingScenesB } from "../dist/writing-scenes-b.mjs";

const scenesById = new Map([...writingScenesA, ...writingScenesB].map(scene => [scene.id, scene]));
const readingIds = new Set(readings.map(reading => reading.id));
const themes = ["aile", "hafiza", "sehir", "emek", "ayrilik", "dayanisma", "adalet", "zaman"];
const voices = ["ben", "o", "biz"];
const forms = ["soz", "oyku", "diyalog", "siir"];
const lengths = ["kisa", "orta", "uzun"];
const fixedLengthForms = new Set(["soz", "siir"]);
const fixedRandom = () => .42;

function bodyOf({ text, ending, endingBreak, endingSeparator }) {
  return ending ? text + (endingSeparator ?? (endingBreak ? "\n\n" : " ")) + ending : text;
}

function countWords(text) {
  return text.match(/\p{L}+(?:['’]\p{L}+)*/gu)?.length ?? 0;
}

test("yazı tercihleri benzersiz ve etiketli seçenekler sunar", () => {
  for (const [options, expected] of [
    [writingThemes, themes], [writingVoices, voices], [writingForms, forms], [writingLengths, lengths],
  ]) {
    const ids = options.map(option => option.id).filter(Boolean);
    assert.equal(new Set(ids).size, ids.length);
    assert.deepEqual([...ids].sort(), [...expected].sort());
    assert.ok(options.every(option => typeof option.label === "string" && option.label.trim()));
  }
});

test("bilinmeyen tercihler varsayılanlara, kısa biçimler uygun uzunluğa döner", () => {
  const defaults = { theme: "", voice: "", form: "oyku", length: "orta" };
  assert.deepEqual(normalizeWritingOptions(), defaults);
  assert.deepEqual(normalizeWritingOptions(null), defaults);
  assert.deepEqual(normalizeWritingOptions({
    theme: "bilinmeyen", voice: "<script>", form: "masal", length: 7,
  }), defaults);
  assert.deepEqual(normalizeWritingOptions({
    theme: "hafiza", voice: "biz", form: "diyalog", length: "uzun",
  }), { theme: "hafiza", voice: "biz", form: "diyalog", length: "uzun" });
  for (const form of fixedLengthForms) {
    assert.equal(normalizeWritingOptions({ form, length: "uzun" }).length, "kisa");
  }
});

test("seçkinin sahneleri benzersizdir ve okuma izleri geçerli kayıtlara bağlanır", () => {
  assert.equal(scenesById.size, writingScenesA.length + writingScenesB.length);
  assert.ok(scenesById.size >= 24);
  for (const scene of scenesById.values()) {
    assert.ok(themes.includes(scene.theme), scene.id);
    assert.ok(voices.includes(scene.voice), scene.id);
    assert.ok(readingIds.has(scene.reading), scene.id);
    const storySlots = ["opening", "detail", "tension", "turn", "aftermath", "ending"];
    const slots = [
      ...storySlots.map(slot => [slot, scene.beats[slot]]),
      ["özlü söz açılışı", scene.sayings.opening], ["özlü söz sonu", scene.sayings.ending],
      ["şiir açılışı", scene.verses.opening], ["şiir sonu", scene.verses.ending],
      ["diyalog", scene.dialogues],
    ];
    for (const [slot, parts] of slots) {
      const label = `${scene.id}/${slot}`;
      assert.ok(Array.isArray(parts), label);
      assert.ok(parts.length >= 3 && parts.every(part => part.trim() && part === part.trim()), label);
      assert.equal(new Set(parts).size, parts.length, label);
    }
  }
});

test("desteklenen tema, anlatıcı, biçim ve uzunluk birleşimleri farklı metinler üretir", () => {
  for (const form of forms) {
    const availableLengths = fixedLengthForms.has(form) ? ["kisa"] : lengths;
    for (const length of availableLengths) {
      for (const theme of ["", ...themes]) {
        for (const voice of ["", ...voices]) {
          const selections = { theme, voice, form, length };
          const label = JSON.stringify(selections);
          const matches = scene => (!theme || scene.theme === theme) && (!voice || scene.voice === voice);
          assert.ok([...scenesById.values()].some(matches), label);
          const write = createWritingBot(fixedRandom);
          const results = Array.from({ length: 3 }, () => write(selections));
          const bodies = results.map(bodyOf);
          assert.equal(new Set(bodies).size, bodies.length, label);
          for (const result of results) {
            const scene = scenesById.get(result.scene);
            assert.ok(result.generated && scene && result.title.trim(), label);
            assert.equal(result.date, undefined, label);
            assert.equal(result.theme, scene.theme, label);
            assert.equal(result.reading, scene.reading, label);
            assert.ok(voices.includes(result.voice), label);
            if (voice) assert.equal(result.voice, voice, label);
            if (theme) assert.equal(result.theme, theme, label);
            assert.equal(result.form, form, label);
            assert.equal(result.length, length, label);
            const body = bodyOf(result);
            assert.ok(body.trim() && !/[\u0000\uFFFD]/u.test(body), label);
          }
        }
      }
    }
  }
});

test("özlü söz ve şiir aynı tema ve anlatıcıda dokuz farklı açılış ve son birleşimi kurar", () => {
  for (const form of fixedLengthForms) {
    for (const scene of scenesById.values()) {
      const options = { theme: scene.theme, voice: scene.voice, form };
      const write = createWritingBot(fixedRandom);
      const drafts = Array.from({ length: 9 }, () => write(options));
      const label = `${scene.id}/${form}`;
      assert.equal(new Set(drafts.map(bodyOf)).size, drafts.length, label);
      assert.ok(new Set(drafts.map(draft => draft.text)).size >= 3, label);
      assert.ok(new Set(drafts.map(draft => draft.ending)).size >= 3, label);
      for (const draft of drafts) assert.equal(draft.endingSeparator, form === "siir" ? "\n" : " ", label);
    }
  }
});

test("kapanışı yenileme başlığı, metnin gövdesini ve tercihleri korur", () => {
  const write = createWritingBot(fixedRandom);
  for (const form of forms) {
    const original = write({ theme: "hafiza", voice: "ben", form });
    const edited = reviseWritingEnding(original);
    const alternate = reviseWritingEnding(edited);
    assert.equal(new Set([original.ending, edited.ending, alternate.ending]).size, 3, form);
    for (const key of ["title", "text", "reading", "theme", "voice", "form", "length", "scene", "endingBreak", "endingSeparator"]) {
      assert.equal(edited[key], original[key], form);
    }
  }
});

test("uzun öykü anlatıyı genişletir, diyalog ve şiir kendi satır yapısını korur", () => {
  for (const { id, theme, voice } of scenesById.values()) {
    const write = (form, length) => createWritingBot(fixedRandom)({ theme, voice, form, length });
    const shortStory = write("oyku", "kisa");
    const mediumStory = write("oyku", "orta");
    const longStory = write("oyku", "uzun");
    assert.ok(countWords(bodyOf(mediumStory)) > countWords(bodyOf(shortStory)), id);
    assert.ok(countWords(bodyOf(longStory)) > countWords(bodyOf(mediumStory)), id);
    assert.ok(longStory.text.split("\n\n").length >= 3, id);

    const dialogue = bodyOf(write("diyalog", "uzun"));
    assert.ok(dialogue.split("\n").filter(line => line.trimStart().startsWith("—")).length >= 2, id);
    assert.ok(countWords(dialogue) > countWords(bodyOf(write("diyalog", "kisa"))), id);
    const poem = bodyOf(write("siir", "uzun"));
    assert.ok(poem.split("\n").filter(line => line.trim()).length >= 3, id);
    const saying = bodyOf(write("soz", "uzun"));
    assert.ok(countWords(saying) < countWords(bodyOf(mediumStory)), id);
  }
});

test("geniş seçimde bugünün sahnesi sonuçların dışında kalır", () => {
  const write = createWritingBot(fixedRandom);
  const options = { theme: "", voice: "", form: "oyku", length: "orta" };
  const excluded = write(options).scene;
  const results = Array.from({ length: 6 }, () => write(options, excluded));
  assert.ok(results.every(result => result.scene !== excluded));
  assert.equal(new Set(results.map(bodyOf)).size, results.length);
});

test("yazı botu tarihli günlük metinlerin içeriğini değiştirmez", () => {
  const first = issueOn("2026-12-15");
  assert.deepEqual([first.title, first.text, first.ending], [
    "Levhanın arkası",
    "Biz içeride koli yaparken kapımıza “Boş bina” levhası asıldı. Annem levhayı ters çevirip dizine dayadı. Kalemi dişleriyle açtı.",
    "“Boş”un tam arkasına babamın adını yazdı.",
  ]);
  const second = issueOn("2026-12-16");
  assert.deepEqual([second.title, second.text, second.ending], [
    "Prova",
    "Terzi elbisenin boyunu alırken annem bir de iç cep istedi. Dışarıdan belli olmayacak, bir otobüs bileti alacak kadar.",
    "Eve dönünce cebimde yan yana iki koltuk vardı.",
  ]);
});

test("yazı botu sahneleri tipografik kesme işareti kullanır ve final konumunu bildirir", () => {
  for (const scene of scenesById.values()) {
    const allTexts = [
      scene.title,
      ...Object.values(scene.beats).flat(),
      ...scene.sayings.opening,
      ...scene.sayings.ending,
      ...scene.verses.opening,
      ...scene.verses.ending,
      ...scene.dialogues,
    ];
    for (const part of allTexts) {
      assert.ok(!part.includes("'"), `düz kesme işareti bulundu (${scene.id}): ${part}`);
    }
  }

  const write = createWritingBot(fixedRandom);
  const draft = write({ theme: "hafiza", voice: "ben", form: "oyku" });
  const firstMeta = writingEndingMeta(draft);
  assert.ok(firstMeta.index >= 1 && firstMeta.index <= firstMeta.total);
  assert.equal(firstMeta.total, 3);
  const revised = reviseWritingEnding(draft);
  const secondMeta = writingEndingMeta(revised);
  assert.equal(secondMeta.index, (firstMeta.index % firstMeta.total) + 1);
  assert.equal(secondMeta.total, firstMeta.total);
});
