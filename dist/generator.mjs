import { scenes } from "./scenes.mjs";

const millisecondsPerDay = 86_400_000;

export function calendarDay(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return NaN;
  const time = Date.parse(`${date}T00:00:00Z`);
  return Number.isFinite(time) && dateFromDay(time / millisecondsPerDay) === date
    ? time / millisecondsPerDay
    : NaN;
}

export function dateFromDay(day) {
  return new Date(day * millisecondsPerDay).toISOString().slice(0, 10);
}

// Yeni seçkileri ileri tarihli bir sürüm olarak ekleyin. Eski sürümlerin sırası
// ve parçaları, tarihle açılan metinlerin içeriğini belirler.
const editions = [
  { start: calendarDay("2026-12-15"), scenes },
];

export const firstGeneratedDay = editions[0].start;

function greatestCommonDivisor(first, second) {
  while (second) [first, second] = [second, first % second];
  return first;
}

export function variantCombinations(parts) {
  const size = parts.reduce((count, alternatives) => count * alternatives.length, 1);
  let stride = Math.max(1, Math.floor(size * .618));
  while (greatestCommonDivisor(size, stride) !== 1) stride++;
  return {
    size,
    at(sequence) {
      let combination = (sequence * stride) % size;
      return parts.map(alternatives => {
        const part = alternatives[combination % alternatives.length];
        combination = Math.floor(combination / alternatives.length);
        return part;
      });
    },
  };
}

const compilations = editions.map(edition => ({
  start: edition.start,
  scenes: edition.scenes.map(scene => ({ ...scene, variants: variantCombinations(scene.beats) })),
}));

function compose(scene, sequence) {
  // Aralarında asal adım, bir sahneye dönüldüğünde farklı parçalar kullanır.
  const [opening, turn, ending] = scene.variants.at(sequence);
  const separator = scene.breaks ? "\n\n" : " ";
  return {
    generated: true,
    scene: scene.id,
    reading: scene.reading,
    title: scene.title,
    teaser: opening,
    text: opening + separator + turn,
    ending,
    endingBreak: Boolean(scene.breaks),
  };
}

export function generateDailyIssue(day) {
  const edition = compilations.findLast(item => item.start <= day);
  if (!edition) return undefined;
  const offset = day - edition.start;
  const sceneIndex = offset % edition.scenes.length;
  const sequence = Math.floor(offset / edition.scenes.length) + sceneIndex * 7;
  return { ...compose(edition.scenes[sceneIndex], sequence), date: dateFromDay(day) };
}

export function createPreviewGenerator(random = Math.random) {
  const order = compilations.at(-1).scenes.map(scene => ({
    scene,
    sequence: Math.floor(random() * scene.variants.size),
  }));
  for (let index = order.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [order[index], order[other]] = [order[other], order[index]];
  }
  let index = 0;

  return excludedScene => {
    if (order[index].scene.id === excludedScene && order.length > 1) {
      index = (index + 1) % order.length;
    }
    const item = order[index];
    index = (index + 1) % order.length;
    return compose(item.scene, item.sequence++);
  };
}
