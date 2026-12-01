import { calendarDay, dateFromDay } from "./generator.mjs";
import { issueOn, istanbulDate, issues, publishedOn } from "./issues.mjs";
import { readings } from "./readings.mjs";
import { quotes } from "./quotes.mjs";
import {
  createWritingBot, normalizeWritingOptions, reviseWritingEnding,
  writingForms, writingLengths, writingThemes, writingVoices,
} from "./writing-bot.mjs";

const byId = id => document.getElementById(id);
const formatDate = options => new Intl.DateTimeFormat("tr-TR", { timeZone: "UTC", ...options });
const dateFormat = formatDate({ day: "numeric", month: "long", year: "numeric" });
const requestedDate = new URLSearchParams(window.location.search).get("metin");
const archiveRequest = requestedDate !== null;

const copy = byId("copy-text");
const status = byId("copy-status");
const body = byId("issue-body");
const archiveList = byId("archive-list");
const archiveMore = byId("archive-more");
const generate = byId("generate-text");
const generatedText = byId("generated-text");
const generatedStatus = byId("generated-copy-status");
const notes = byId("reading-notes");
const periodFilter = byId("reading-period");
const genreFilter = byId("reading-genre");
const panels = Array.from(document.querySelectorAll(".view"));
const navLinks = Array.from(document.querySelectorAll("[data-view]"));
const notesById = new Map(readings.map(reading => [reading.id, reading]));
const issuesByReading = new Map(issues.filter(issue => issue.reading).map(issue => [issue.reading, issue]));
const noteEntries = new Map();
const quoteEntries = new Map();
const copyRequests = new WeakMap();
const quickWrite = createWritingBot();
const archivePageSize = 20;

let activeIssue;
let activeDay;
let activePanel;
let archiveCursor;
let generatedIssue;

function element(tag, className, content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content) node.append(content);
  return node;
}

function endingSeparator(issue) {
  return issue.endingSeparator ?? (issue.endingBreak ? "\n\n" : " ");
}

function issueText(issue) {
  return issue.ending ? issue.text + endingSeparator(issue) + issue.ending : issue.text;
}

function issueParagraphs(issue) {
  const paragraphs = issue.text.split("\n\n").map(text => element("p", "", text));
  if (issue.ending) {
    const ending = element("em", "", issue.ending);
    if (issue.endingBreak) paragraphs.push(element("p", "", ending));
    else paragraphs.at(-1).append(endingSeparator(issue), ending);
  }
  return paragraphs;
}

function issueUrl(issue) {
  return `?metin=${issue.date}#metin`;
}

function archiveExcerpt(issue) {
  if (issue.teaser) return issue.teaser.replace(/\s+/g, " ");
  const [first, second] = issueText(issue).split("\n\n", 2);
  const opening = first.replace(/\s+/g, " ");
  const limit = 185;
  if (opening.length > limit) return `${opening.slice(0, limit).replace(/\s+\S*$/, "")}…`;
  return second === undefined ? opening : `${opening}…`;
}

function archiveEntry(issue) {
  const time = element("time", "", dateFormat.format(new Date(issue.date)));
  time.dateTime = issue.date;

  const link = element("a", "archive-row", time);
  link.href = issueUrl(issue);
  const summary = element("div", "archive-summary");
  if (issue.title) summary.append(element("strong", "", issue.title));
  summary.append(element("p", "", archiveExcerpt(issue)));
  link.append(summary);

  return element("li", "", link);
}

function quoteFigure(quote, featured = false) {
  const figure = element("figure", "quote-figure");
  const passage = element("blockquote", "quote-body", quote.text);
  passage.setAttribute("cite", quote.url);
  const credit = element("p", "quote-credit", `${quote.author}, `);
  credit.append(element("cite", "", quote.work));
  const caption = element("figcaption", "", credit);
  const source = element("a", "text-link", featured ? "Alıntının künyesi" : quote.reference);
  source.href = featured ? `#alinti-${quote.id}` : quote.url;
  caption.append(source);
  figure.append(passage, caption);
  return figure;
}

function quoteEntry(quote) {
  const item = element("li", "quote-entry", element("p", "quote-genre", quote.genre));
  item.id = `alinti-${quote.id}`;
  item.tabIndex = -1;
  item.append(quoteFigure(quote));
  quoteEntries.set(item.id, item);
  return item;
}

function readingEntry(reading) {
  const title = element("span", "note-title", `${reading.author}, `);
  title.append(element("cite", "", reading.work));
  const summary = element("summary", "", title);
  const entry = element("details", "", summary);
  entry.id = `okuma-${reading.id}`;
  entry.open = Boolean(reading.preview);

  const content = element("div", "note-content");
  const metadata = [reading.period, reading.genre].filter(Boolean).join(" · ");
  if (metadata) content.append(element("p", "note-metadata", metadata));
  content.append(
    element("p", "note-location", reading.passage),
    element("p", "", reading.note),
  );

  const source = element("a", "text-link", "Kaynağı aç");
  source.href = reading.url;
  const links = element("div", "note-links", source);
  const relatedIssue = issuesByReading.get(reading.id);
  let publishedLink;
  let sample;

  if (relatedIssue) {
    publishedLink = element("a", "text-link", "Artakalan metnini oku");
    publishedLink.href = issueUrl(relatedIssue);
    links.append(publishedLink);

    if (reading.preview) {
      sample = element("div", "note-sample", element("p", "", "Yazı denemesi"));
      const passage = element("blockquote");
      passage.append(...issueParagraphs(relatedIssue));
      sample.append(passage);
      content.append(sample);
    }
  }

  content.append(links);
  entry.append(content);
  noteEntries.set(entry.id, { reading, entry, relatedIssue, publishedLink, sample });
  return entry;
}

function addFilterOptions(select, values) {
  for (const value of new Set(values.filter(Boolean))) {
    const option = element("option", "", value);
    option.value = value;
    select.append(option);
  }
}

function filterReadings() {
  let hasResults = false;
  for (const { reading, entry } of noteEntries.values()) {
    const matches = (!periodFilter.value || reading.period === periodFilter.value)
      && (!genreFilter.value || reading.genre === genreFilter.value);
    entry.hidden = !matches;
    hasResults ||= matches;
  }
  byId("reading-empty").hidden = hasResults;
}

function showView(moveFocus = false) {
  const fragment = location.hash.slice(1);
  if (fragment === "icerik" && activePanel) return;

  const note = noteEntries.get(fragment);
  const quote = quoteEntries.get(fragment);
  const targetView = note ? "okuma-defteri" : quote ? "alintilar" : fragment;
  const panel = panels.find(view => view.id === targetView) ?? panels[0];
  for (const view of panels) view.hidden = view !== panel;
  activePanel = panel;

  const currentPage = panel.id === "metin" && archiveRequest ? "arsiv" : panel.id;
  for (const link of navLinks) {
    if (link.dataset.view === currentPage) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }

  if (note) {
    if (note.entry.hidden) {
      periodFilter.value = "";
      genreFilter.value = "";
      filterReadings();
    }
    note.entry.open = true;
  }
  if (moveFocus || note || quote) {
    requestAnimationFrame(() => {
      if (activePanel !== panel) return;
      if (note) {
        note.entry.querySelector("summary").focus({ preventScroll: true });
        note.entry.scrollIntoView({ block: "start" });
      } else if (quote) {
        quote.focus({ preventScroll: true });
        quote.scrollIntoView({ block: "start" });
      } else {
        panel.querySelector("h1").focus({ preventScroll: true });
        window.scrollTo(0, 0);
      }
    });
  }
}

function appendArchivePage(moveFocus = false) {
  const page = publishedOn(dateFromDay(archiveCursor), archivePageSize + 1);
  const rows = page.slice(0, archivePageSize).map(archiveEntry);
  archiveList.append(...rows);
  archiveMore.hidden = page.length <= archivePageSize;
  if (!archiveMore.hidden) archiveCursor = calendarDay(page[archivePageSize].date);
  byId("archive-empty").hidden = Boolean(archiveList.childElementCount);
  if (moveFocus) rows[0]?.firstElementChild.focus();
}

function renderFeaturedQuote(today) {
  const selected = byId("selected-quote");
  selected.hidden = archiveRequest || quotes.length === 0;
  if (selected.hidden) return;
  const index = ((calendarDay(today) % quotes.length) + quotes.length) % quotes.length;
  byId("selected-quote-content").replaceChildren(quoteFigure(quotes[index], true));
}

function render() {
  const today = istanbulDate();
  if (today === activeDay) return;
  activeDay = today;

  activeIssue = archiveRequest
    ? (requestedDate <= today ? issueOn(requestedDate) : undefined)
    : publishedOn(today, 1)[0];

  const label = byId("feature-label");
  const date = byId("issue-date");
  const title = byId("issue-title");
  const source = byId("issue-source");
  const back = byId("archive-back");
  const reading = notesById.get(activeIssue?.reading);

  resetCopy(status);
  date.hidden = !activeIssue;
  source.hidden = !reading;
  copy.hidden = !activeIssue;
  back.hidden = !archiveRequest;
  byId("issue-generated").hidden = !activeIssue?.generated;
  byId("generate-panel").hidden = archiveRequest;
  byId("quote-empty").hidden = Boolean(quotes.length);
  byId("issue-actions").hidden = !activeIssue && !archiveRequest;
  title.textContent = activeIssue?.title ?? "";
  title.hidden = !title.textContent;
  body.classList.toggle("issue-body--long", Boolean(activeIssue && (
    activeIssue.text.includes("\n") || issueText(activeIssue).length > 280
  )));
  body.classList.toggle("issue-body--generated", Boolean(activeIssue?.generated));

  if (activeIssue) {
    if (archiveRequest) label.textContent = "Arşivden";
    else label.textContent = activeIssue.date === today ? "Bugünün metni" : "Son yayımlanan metin";
    const issueDate = new Date(activeIssue.date);
    date.dateTime = activeIssue.date;
    date.textContent = dateFormat.format(issueDate);
    body.replaceChildren(...issueParagraphs(activeIssue));
    if (reading) source.href = `#okuma-${reading.id}`;
  } else {
    label.textContent = archiveRequest ? "Metin bulunamadı" : "Yakında";
    body.replaceChildren(element("p", "", archiveRequest
      ? "Bu tarihe ait yayımlanmış bir metin yok."
      : "İlk metin yakında burada."));
  }

  archiveCursor = calendarDay(today) - 1;
  archiveList.replaceChildren();
  appendArchivePage();
  renderFeaturedQuote(today);
  for (const { relatedIssue, publishedLink, sample } of noteEntries.values()) {
    if (!relatedIssue) continue;
    const isPublished = relatedIssue.date <= today;
    publishedLink.hidden = !isPublished;
    if (sample) sample.hidden = isPublished;
  }
}

function resetCopy(feedback) {
  copyRequests.delete(feedback);
  feedback.textContent = "";
}

async function copyIssue(issue, feedback, content) {
  if (!issue) return;
  const credit = issue.date ? `Artakalan, ${dateFormat.format(new Date(issue.date))}` : "Artakalan";
  const text = [issue.title, issueText(issue)].filter(Boolean).join("\n\n") + `\n— ${credit}`;
  const request = {};
  copyRequests.set(feedback, request);
  try {
    await navigator.clipboard.writeText(text);
    if (copyRequests.get(feedback) === request) feedback.textContent = "Metin panoya kopyalandı.";
  } catch {
    if (copyRequests.get(feedback) !== request) return;
    const selection = window.getSelection();
    if (!selection) return;
    const range = document.createRange();
    range.selectNodeContents(content);
    selection.removeAllRanges();
    selection.addRange(range);
    feedback.textContent = "Metin seçildi. Tarayıcınızın kopyalama komutunu kullanabilirsiniz.";
  }
}

function generateText() {
  generatedIssue = quickWrite({ form: "soz" }, activeIssue?.scene);
  generatedText.replaceChildren(
    element("h3", "", generatedIssue.title),
    ...issueParagraphs(generatedIssue),
  );
  const reading = notesById.get(generatedIssue.reading);
  const source = byId("generated-source");
  source.hidden = !reading;
  if (reading) source.href = `#okuma-${reading.id}`;
  generate.textContent = "Yeni söz üret";
  resetCopy(generatedStatus);
  byId("generated-controls").hidden = false;
}

function setupWritingBot() {
  const write = createWritingBot();
  const form = byId("writing-form");
  const theme = byId("writing-theme");
  const voice = byId("writing-voice");
  const kind = byId("writing-form-kind");
  const length = byId("writing-length");
  const output = byId("writing-output");
  const controls = byId("writing-controls");
  const readingLink = byId("writing-source");
  const rewrite = byId("rewrite-ending");
  const feedback = byId("writing-status");
  let draft;
  let preferredLength = "orta";

  for (const [select, choices] of [[theme, writingThemes], [voice, writingVoices],
    [kind, writingForms], [length, writingLengths]]) {
    for (const { id, label } of choices) {
      const item = element("option", "", label);
      item.value = id;
      select.append(item);
    }
  }

  function updateLength() {
    const supported = normalizeWritingOptions({ form: kind.value, length: "uzun" }).length === "uzun";
    length.disabled = !supported;
    length.value = supported ? preferredLength : "kisa";
  }

  function displayDraft(moveFocus) {
    const title = element("h2", "", draft.title);
    title.tabIndex = -1;
    output.replaceChildren(title, ...issueParagraphs(draft));
    output.hidden = false;
    controls.hidden = false;
    const reading = notesById.get(draft.reading);
    readingLink.hidden = !reading;
    if (reading) readingLink.href = `#okuma-${reading.id}`;
    rewrite.hidden = !draft.ending;
    resetCopy(feedback);
    if (moveFocus) title.focus();
  }

  kind.value = "oyku";
  updateLength();
  kind.addEventListener("change", updateLength);
  length.addEventListener("change", () => { preferredLength = length.value; });
  form.addEventListener("submit", event => {
    event.preventDefault();
    draft = write({ theme: theme.value, voice: voice.value, form: kind.value, length: length.value });
    displayDraft(true);
  });
  rewrite.addEventListener("click", () => {
    draft = reviseWritingEnding(draft);
    displayDraft(false);
    feedback.textContent = "Final yenilendi.";
  });
  byId("copy-writing").addEventListener("click", () => copyIssue(draft, feedback, output));
  form.hidden = false;
}

notes.append(...readings.map(readingEntry));
const periods = ["Erken dönem", "Klasik dönem", "19. yüzyıl", "20. yüzyıl", "21. yüzyıl", "Sözlü gelenek"];
const availablePeriods = new Set(readings.map(reading => reading.period));
addFilterOptions(periodFilter, [...periods, ...availablePeriods].filter(period => availablePeriods.has(period)));
addFilterOptions(genreFilter, readings.map(reading => reading.genre).filter(Boolean)
  .sort((first, second) => first.localeCompare(second, "tr")));
byId("reading-filters").hidden = false;
periodFilter.addEventListener("change", filterReadings);
genreFilter.addEventListener("change", filterReadings);
byId("quote-list").append(...quotes.map(quoteEntry));
setupWritingBot();
render();
showView();
copy.addEventListener("click", () => copyIssue(activeIssue, status, byId("issue-article")));
generate.addEventListener("click", generateText);
byId("copy-generated").addEventListener("click", () => copyIssue(generatedIssue, generatedStatus, generatedText));
archiveMore.addEventListener("click", () => appendArchivePage(true));
window.addEventListener("hashchange", () => showView(true));
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) render();
});
setInterval(render, 30_000);
