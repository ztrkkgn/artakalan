import { variantCombinations } from "./generator.mjs";
import { writingScenesA } from "./writing-scenes-a.mjs";
import { writingScenesB } from "./writing-scenes-b.mjs";

export const writingThemes = [
  { id: "aile", label: "Aile ve ev" },
  { id: "hafiza", label: "Hafıza" },
  { id: "sehir", label: "Şehir ve mahalle" },
  { id: "emek", label: "Emek ve geçim" },
  { id: "ayrilik", label: "Ayrılık ve hasret" },
  { id: "dayanisma", label: "Dayanışma" },
  { id: "adalet", label: "Adalet ve ironi" },
  { id: "zaman", label: "Zaman ve değişim" },
];

export const writingVoices = [
  { id: "ben", label: "Ben anlatıcı" },
  { id: "o", label: "Üçüncü kişi" },
  { id: "biz", label: "Biz anlatıcı" },
];

export const writingForms = [
  { id: "oyku", label: "Öykü" },
  { id: "diyalog", label: "Diyalog" },
  { id: "soz", label: "Özlü söz" },
  { id: "siir", label: "Serbest şiir" },
];

export const writingLengths = [
  { id: "kisa", label: "Kısa" },
  { id: "orta", label: "Orta" },
  { id: "uzun", label: "Uzun" },
];

const scenes = [...writingScenesA, ...writingScenesB];
const scenesById = new Map(scenes.map(scene => [scene.id, scene]));
const recipes = {
  oyku: {
    kisa: [["opening", "turn"], ["ending"]],
    orta: [["opening", "detail"], ["tension", "turn"], ["ending"]],
    uzun: [["opening", "detail"], ["tension", "turn"], ["aftermath"], ["ending"]],
  },
  diyalog: {
    kisa: [["opening"], ["dialogues"], ["ending"]],
    orta: [["opening", "tension"], ["dialogues"], ["turn"], ["ending"]],
    uzun: [["opening", "detail"], ["tension"], ["dialogues"], ["turn", "aftermath"], ["ending"]],
  },
  soz: { kisa: [["opening"], ["ending"]] },
  siir: { kisa: [["opening"], ["ending"]] },
};

function option(list, value, fallback) {
  return list.some(item => item.id === value) ? value : fallback;
}

export function normalizeWritingOptions(options) {
  const form = option(writingForms, options?.form, "oyku");
  const length = option(writingLengths, options?.length, "orta");
  return {
    theme: option(writingThemes, options?.theme, ""),
    voice: option(writingVoices, options?.voice, ""),
    form,
    length: Object.hasOwn(recipes[form], length) ? length : "kisa",
  };
}

function shuffled(choices, random) {
  const order = [...choices];
  for (let index = order.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [order[index], order[other]] = [order[other], order[index]];
  }
  return order;
}

function partsFor(scene, form) {
  if (form === "soz") return scene.sayings;
  if (form === "siir") return scene.verses;
  return scene.beats;
}

export function createWritingBot(random = Math.random) {
  const rotations = new Map();
  const variants = new Map();
  let previousScene;

  return (options, excludedScene) => {
    const { theme, voice, form, length } = normalizeWritingOptions(options);
    const rotationKey = `${theme}/${voice}`;
    if (!rotations.has(rotationKey)) {
      const matching = scenes.filter(scene => (!theme || scene.theme === theme) && (!voice || scene.voice === voice));
      if (!matching.length) throw new Error("Bu tema ve anlatıcı için sahne bulunamadı.");
      rotations.set(rotationKey, { order: shuffled(matching, random), next: 0 });
    }
    const rotation = rotations.get(rotationKey);
    const eligible = rotation.order.filter(scene => scene.id !== excludedScene);
    const pool = eligible.length ? eligible : rotation.order;
    const alternatives = pool.filter(scene => scene.id !== previousScene);
    const wanted = new Set(alternatives.length ? alternatives : pool);
    let scene;
    do {
      scene = rotation.order[rotation.next];
      rotation.next = (rotation.next + 1) % rotation.order.length;
    } while (!wanted.has(scene));
    previousScene = scene.id;

    const groups = recipes[form][length];
    const variantKey = `${scene.id}/${form}/${length}`;
    if (!variants.has(variantKey)) {
      const source = partsFor(scene, form);
      const cycle = variantCombinations(groups.flat().map(slot => slot === "dialogues" ? scene.dialogues : source[slot]));
      variants.set(variantKey, { cycle, next: Math.floor(random() * cycle.size) });
    }
    const variant = variants.get(variantKey);
    const parts = variant.cycle.at(variant.next);
    variant.next = (variant.next + 1) % variant.cycle.size;

    let offset = 0;
    const paragraphs = groups.map(group => {
      const paragraph = parts.slice(offset, offset + group.length).join(" ");
      offset += group.length;
      return paragraph;
    });
    const ending = paragraphs.pop();
    const endingSeparator = form === "siir" ? "\n" : form === "soz" ? " " : "\n\n";

    return {
      title: scene.title,
      text: paragraphs.join("\n\n"),
      ending,
      endingBreak: endingSeparator === "\n\n",
      endingSeparator,
      reading: scene.reading,
      theme: scene.theme,
      voice: scene.voice,
      form,
      length,
      scene: scene.id,
      generated: true,
    };
  };
}

export function reviseWritingEnding(issue) {
  if (!issue?.ending) return issue;
  const scene = scenesById.get(issue.scene);
  if (!scene) return issue;
  const endings = partsFor(scene, issue.form).ending;
  if (endings.length < 2) return issue;
  const next = (endings.indexOf(issue.ending) + 1) % endings.length;
  return { ...issue, ending: endings[next] };
}

export function writingEndingMeta(issue) {
  if (!issue?.ending) return { index: 0, total: 0 };
  const scene = scenesById.get(issue.scene);
  if (!scene) return { index: 0, total: 0 };
  const endings = partsFor(scene, issue.form).ending;
  const position = endings.indexOf(issue.ending);
  return { index: position >= 0 ? position + 1 : 0, total: endings.length };
}
