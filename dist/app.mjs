import { calendarDay, dateFromDay, firstGeneratedDay } from "./generator.mjs";
import {
  adjacentIssueDates, archiveExcerpt, availableReadingOptions, endingSeparator,
  filterArchiveList, filterQuoteList, filterReadingList, formatIssueShareText,
  formatQuoteShareText, isPdfUrl, issueText, parseSavedList, pickRandomDate,
  readingIssuesMap, toggleSavedItem,
} from "./helpers.mjs";
import { firstEditorialDate, issueOn, istanbulDate, issues, publishedOn } from "./issues.mjs";
import { quotes } from "./quotes.mjs";
import { readings } from "./readings.mjs";
import { scenes } from "./scenes.mjs";
import {
  createWritingBot, normalizeWritingOptions, reviseWritingEnding, writingEndingMeta,
  writingForms, writingLengths, writingThemes, writingVoices,
} from "./writing-bot.mjs";

const byId = id => document.getElementById(id);
const formatDate = options => new Intl.DateTimeFormat("tr-TR", { timeZone: "UTC", ...options });
const dateFormat = formatDate({ day: "numeric", month: "long", year: "numeric" });
const siteTitle = "Artakalan — Bir edebiyat günlüğü";
const themeStorageKey = "artakalan-theme";
const savedIssuesKey = "artakalan-saved-issues";
const savedQuotesKey = "artakalan-saved-quotes";
const draftsStorageKey = "artakalan-drafts";
const canShare = typeof navigator.share === "function";
const archivePageSize = 20;
const archiveSearchLimit = 1500;
const maxDraftHistory = 8;

const copy = byId("copy-text");
const copyLinkButton = byId("copy-link");
const saveIssueButton = byId("save-issue");
const shareIssueButton = byId("share-issue");
const status = byId("copy-status");
const body = byId("issue-body");
const archiveList = byId("archive-list");
const archiveMore = byId("archive-more");
const archiveSearch = byId("archive-search");
const archiveTheme = byId("archive-theme");
const archiveSavedOnly = byId("archive-saved-only");
const archiveSavedLabel = byId("archive-saved-label");
const archiveRandom = byId("archive-random");
const archiveCount = byId("archive-count");
const archiveReset = byId("archive-reset");
const quoteList = byId("quote-list");
const quoteSearch = byId("quote-search");
const quoteGenre = byId("quote-genre");
const quoteSavedOnly = byId("quote-saved-only");
const quoteSavedLabel = byId("quote-saved-label");
const quoteCount = byId("quote-count");
const quoteReset = byId("quote-reset");
const quoteCopyLive = byId("quote-copy-live");
const saveSelectedQuoteButton = byId("save-selected-quote");
const generate = byId("generate-text");
const generatedText = byId("generated-text");
const generatedStatus = byId("generated-copy-status");
const notes = byId("reading-notes");
const readingSearch = byId("reading-search");
const periodFilter = byId("reading-period");
const genreFilter = byId("reading-genre");
const withIssueFilter = byId("reading-with-issue");
const readingCount = byId("reading-count");
const readingToggleAll = byId("reading-toggle-all");
const readingReset = byId("reading-reset");
const selectedQuoteStatus = byId("selected-quote-status");
const panels = Array.from(document.querySelectorAll(".view"));
const navLinks = Array.from(document.querySelectorAll("[data-view]"));
const notesById = new Map(readings.map(reading => [reading.id, reading]));
const themeLabels = new Map(writingThemes.map(item => [item.id, item.label]));
const voiceLabels = new Map(writingVoices.map(item => [item.id, item.label]));
const formLabels = new Map(writingForms.map(item => [item.id, item.label]));
const lengthLabels = new Map(writingLengths.map(item => [item.id, item.label]));
const noteEntries = new Map();
const quoteEntries = new Map();
const copyRequests = new WeakMap();
const quickWrite = createWritingBot();

function readSavedSet(key) {
  try {
    return new Set(parseSavedList(localStorage.getItem(key)));
  } catch {
    return new Set();
  }
}

function writeSavedSet(key, set) {
  try {
    localStorage.setItem(key, JSON.stringify([...set]));
  } catch {}
}

let activeIssue;
let activeDay;
let activePanel;
let archiveCursor;
let generatedIssue;
let featuredQuoteIndex = 0;
let linkedReadingIds = new Set();
let savedIssues = readSavedSet(savedIssuesKey);
let savedQuotes = readSavedSet(savedQuotesKey);

function element(tag, className, content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content !== undefined && content !== "") node.append(content);
  return node;
}

function formatIssueDate(date) {
  return dateFormat.format(new Date(date));
}

function getRequestedDate() {
  return new URLSearchParams(window.location.search).get("metin");
}

function isArchiveView() {
  const requested = getRequestedDate();
  return requested !== null && requested !== activeDay;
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

function issueUrl(date) {
  return date === activeDay ? "./#metin" : `?metin=${date}#metin`;
}

function externalLinkLabel(label, url) {
  return isPdfUrl(url) ? `${label} (PDF)` : label;
}

function readingLabel(readingId) {
  const reading = notesById.get(readingId);
  return reading ? `${reading.author} ${reading.work}` : "";
}

function resetCopy(feedback) {
  const previous = copyRequests.get(feedback);
  if (previous?.timer) clearTimeout(previous.timer);
  copyRequests.delete(feedback);
  feedback.textContent = "";
}

async function copyPlainText(text, feedback, fallbackNode, successMessage) {
  const previous = copyRequests.get(feedback);
  if (previous?.timer) clearTimeout(previous.timer);
  const request = { timer: null };
  copyRequests.set(feedback, request);

  const announce = message => {
    if (copyRequests.get(feedback) !== request) return;
    feedback.textContent = message;
    request.timer = setTimeout(() => {
      if (copyRequests.get(feedback) === request) feedback.textContent = "";
    }, 4000);
  };

  try {
    if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
    await navigator.clipboard.writeText(text);
    announce(successMessage);
    return;
  } catch {
    if (copyRequests.get(feedback) !== request) return;
  }

  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.append(area);
    area.select();
    const copied = document.execCommand("copy");
    area.remove();
    if (copied) {
      announce(successMessage);
      return;
    }
  } catch {}

  if (fallbackNode) {
    const selection = window.getSelection();
    if (selection) {
      const range = document.createRange();
      range.selectNodeContents(fallbackNode);
      selection.removeAllRanges();
      selection.addRange(range);
      announce("Metin seçildi. Tarayıcınızın kopyalama komutunu kullanabilirsiniz.");
      return;
    }
  }
  announce("Kopyalama başarısız oldu.");
}

function copyIssue(issue, feedback, content) {
  if (!issue) return;
  const formatted = issue.date ? formatIssueDate(issue.date) : "";
  copyPlainText(formatIssueShareText(issue, formatted), feedback, content, "Metin panoya kopyalandı.");
}

function copyIssuePermalink() {
  if (!activeIssue?.date) return;
  const permalink = new URL(`?metin=${activeIssue.date}#metin`, window.location.href).href;
  copyPlainText(permalink, status, null, "Bağlantı panoya kopyalandı.");
}

async function sharePayload(payload, feedback) {
  if (!canShare) return;
  try {
    await navigator.share(payload);
  } catch (error) {
    if (error?.name !== "AbortError") {
      feedback.textContent = "Paylaşım tamamlanamadı.";
    }
  }
}

function setSaveButtonState(button, isSaved) {
  button.textContent = isSaved ? "Kaydedildi" : "Kaydet";
  button.setAttribute("aria-pressed", String(isSaved));
}

function syncSavedCounters() {
  archiveSavedLabel.textContent = savedIssues.size
    ? `Yalnızca kaydedilenler (${savedIssues.size})`
    : "Yalnızca kaydedilenler";
  quoteSavedLabel.textContent = savedQuotes.size
    ? `Yalnızca kaydedilenler (${savedQuotes.size})`
    : "Yalnızca kaydedilenler";
}

function syncIssueSaveButton() {
  const hasDate = Boolean(activeIssue?.date);
  saveIssueButton.hidden = !hasDate;
  if (hasDate) setSaveButtonState(saveIssueButton, savedIssues.has(activeIssue.date));
}

function toggleSavedIssue(date) {
  if (!date) return;
  savedIssues = new Set(toggleSavedItem([...savedIssues], date));
  writeSavedSet(savedIssuesKey, savedIssues);
  const isSaved = savedIssues.has(date);
  syncIssueSaveButton();
  syncSavedCounters();
  renderArchive();
  status.textContent = isSaved ? "Metin kaydedilenlere eklendi." : "Metin kaydedilenlerden çıkarıldı.";
}

function toggleSavedQuote(id, feedbackNode = null) {
  if (!id) return;
  savedQuotes = new Set(toggleSavedItem([...savedQuotes], id));
  writeSavedSet(savedQuotesKey, savedQuotes);
  const isSaved = savedQuotes.has(id);
  const card = quoteEntries.get(`alinti-${id}`);
  if (card?.saveButton) setSaveButtonState(card.saveButton, isSaved);
  const featured = quotes[featuredQuoteIndex];
  if (featured?.id === id) setSaveButtonState(saveSelectedQuoteButton, isSaved);
  syncSavedCounters();
  if (quoteSavedOnly.checked) filterQuotes();
  if (feedbackNode) {
    feedbackNode.textContent = isSaved ? "Alıntı kaydedildi." : "Kaydedilenlerden çıkarıldı.";
  }
}

function archiveEntry(issue) {
  const time = element("time", "", formatIssueDate(issue.date));
  time.dateTime = issue.date;

  const link = element("a", "archive-row", time);
  link.href = issueUrl(issue.date);
  const summary = element("div", "archive-summary");
  const reading = notesById.get(issue.reading);
  const isSaved = savedIssues.has(issue.date);

  if (issue.title || issue.theme || reading || issue.generated || isSaved) {
    const meta = element("div", "archive-meta");
    if (issue.title) meta.append(element("strong", "", issue.title));
    if (issue.theme) meta.append(element("span", "archive-badge", issue.theme));
    if (issue.generated) meta.append(element("span", "archive-badge", "Otomatik üretim"));
    if (reading) {
      const readingName = reading.author === "Anonim" ? reading.work : reading.author;
      meta.append(element("span", "archive-badge archive-badge--reading", `Okuma izi: ${readingName}`));
    }
    if (isSaved) meta.append(element("span", "archive-badge archive-badge--saved", "Kaydedildi"));
    summary.append(meta);
  }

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
  const label = featured ? "Alıntının künyesi" : externalLinkLabel(quote.reference, quote.url);
  const source = element("a", "text-link", label);
  source.href = featured ? `./#alinti-${quote.id}` : quote.url;
  if (!featured) source.rel = "noopener noreferrer";
  caption.append(source);
  figure.append(passage, caption);
  return figure;
}

function quoteEntry(quote) {
  const item = element("li", "quote-entry");
  item.id = `alinti-${quote.id}`;
  item.tabIndex = -1;

  const head = element("div", "quote-entry-head", element("p", "quote-genre", quote.genre));
  item.append(head, quoteFigure(quote));

  const actions = element("div", "quote-card-actions");
  if (quote.reading && notesById.has(quote.reading)) {
    const readingLink = element("a", "text-link", "Okuma izi");
    readingLink.href = `./#okuma-${quote.reading}`;
    actions.append(readingLink);
  }
  const saveButton = element("button", "text-link save-toggle", "Kaydet");
  saveButton.type = "button";
  setSaveButtonState(saveButton, savedQuotes.has(quote.id));
  const copyButton = element("button", "text-link", "Alıntıyı kopyala");
  copyButton.type = "button";
  const copyNote = element("span", "quote-copy-note");
  saveButton.addEventListener("click", () => {
    toggleSavedQuote(quote.id);
    quoteCopyLive.textContent = savedQuotes.has(quote.id)
      ? `${quote.author} alıntısı kaydedildi.`
      : `${quote.author} alıntısı kaydedilenlerden çıkarıldı.`;
  });
  copyButton.addEventListener("click", () => {
    copyPlainText(formatQuoteShareText(quote), copyNote, item.querySelector("blockquote"), "Kopyalandı.");
    quoteCopyLive.textContent = `${quote.author} alıntısı panoya kopyalandı.`;
  });
  actions.append(saveButton, copyButton, copyNote);
  item.append(actions);

  quoteEntries.set(item.id, { quote, item, saveButton });
  return item;
}

function readingEntry(reading) {
  const title = element("span", "note-title", `${reading.author}, `);
  title.append(element("cite", "", reading.work));
  const statusBadge = element("span", "note-status");
  statusBadge.hidden = true;
  const summaryInner = element("span", "note-summary-inner", title);
  summaryInner.append(statusBadge);
  const summary = element("summary", "", summaryInner);
  const entry = element("details", "", summary);
  entry.id = `okuma-${reading.id}`;

  const content = element("div", "note-content");
  const metadata = [reading.period, reading.genre].filter(Boolean).join(" · ");
  if (metadata) content.append(element("p", "note-metadata", metadata));
  content.append(
    element("p", "note-location", reading.passage),
    element("p", "", reading.note),
  );

  const sampleHost = element("div");
  sampleHost.hidden = true;
  content.append(sampleHost);

  const source = element("a", "text-link", externalLinkLabel("Kaynağı aç", reading.url));
  source.href = reading.url;
  source.rel = "noopener noreferrer";
  const links = element("div", "note-links", source);
  content.append(links);
  entry.append(content);

  entry.addEventListener("toggle", syncReadingToggleAll);
  noteEntries.set(entry.id, { reading, entry, statusBadge, links, source, sampleHost, autoOpened: false });
  return entry;
}

function visibleReadingEntries() {
  return Array.from(noteEntries.values(), state => state.entry).filter(entry => !entry.hidden);
}

function syncReadingToggleAll() {
  const visible = visibleReadingEntries();
  readingToggleAll.hidden = visible.length === 0;
  if (readingToggleAll.hidden) return;
  const allOpen = visible.every(entry => entry.open);
  readingToggleAll.textContent = allOpen ? "Tümünü kapat" : "Tümünü aç";
  readingToggleAll.setAttribute("aria-expanded", String(allOpen));
}

function addFilterOptions(select, values) {
  const existing = new Set(Array.from(select.options, opt => opt.value));
  for (const value of new Set(values.filter(Boolean))) {
    if (existing.has(value)) continue;
    const option = element("option", "", value);
    option.value = value;
    select.append(option);
  }
}

function updateDocumentTitle() {
  if (!activePanel) return;
  if (activePanel.id === "metin") {
    if (isArchiveView() && activeIssue) {
      const prefix = activeIssue.title ? `${activeIssue.title} · ` : "";
      document.title = `${prefix}${formatIssueDate(activeIssue.date)} — Artakalan`;
    } else if (isArchiveView()) {
      document.title = "Metin bulunamadı — Artakalan";
    } else {
      document.title = siteTitle;
    }
    return;
  }
  const titles = {
    arsiv: "Arşiv — Artakalan",
    alintilar: "Alıntılar — Artakalan",
    "okuma-defteri": "Okuma defteri — Artakalan",
    "yazi-botu": "Yazı botu — Artakalan",
  };
  document.title = titles[activePanel.id] ?? siteTitle;
}

function syncArchiveThemes(today) {
  const pastThemes = issues
    .filter(issue => issue.date < today && issue.theme)
    .map(issue => issue.theme)
    .sort((first, second) => first.localeCompare(second, "tr"));
  addFilterOptions(archiveTheme, pastThemes);
}

function countPublishedArchive(today) {
  const todayDay = calendarDay(today);
  if (!Number.isFinite(todayDay)) return 0;
  const editorialPast = issues.filter(
    issue => issue.date < today && calendarDay(issue.date) < firstGeneratedDay,
  ).length;
  const generatedPast = Math.max(0, todayDay - firstGeneratedDay);
  return editorialPast + generatedPast;
}

function isArchiveFiltered() {
  return Boolean(archiveSearch.value.trim() || archiveTheme.value || archiveSavedOnly.checked);
}

function renderArchive() {
  const today = activeDay;
  const filtered = isArchiveFiltered();
  archiveReset.hidden = !filtered;
  archiveList.replaceChildren();

  if (!filtered) {
    archiveCursor = calendarDay(today) - 1;
    appendArchivePage();
    const total = countPublishedArchive(today);
    archiveCount.textContent = total ? `${total} yayımlanmış metin` : "";
    byId("archive-empty").textContent = "Metinler yayımlandıkça burada birikecek.";
    return;
  }

  archiveMore.hidden = true;
  const sourceDate = archiveSavedOnly.checked ? today : dateFromDay(calendarDay(today) - 1);
  const allPast = publishedOn(sourceDate, archiveSearchLimit);
  const matches = filterArchiveList(allPast, {
    theme: archiveTheme.value,
    query: archiveSearch.value,
    onlySaved: archiveSavedOnly.checked,
  }, readingLabel, savedIssues);

  archiveList.append(...matches.map(archiveEntry));
  archiveCount.textContent = `${matches.length} / ${allPast.length} metin`;
  const empty = byId("archive-empty");
  empty.textContent = archiveSavedOnly.checked && savedIssues.size === 0
    ? "Henüz kaydedilmiş bir metin yok."
    : "Bu arama veya süzgeç için arşiv metni bulunamadı.";
  empty.hidden = matches.length > 0;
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

function filterQuotes() {
  const query = quoteSearch.value;
  const genre = quoteGenre.value;
  const onlySaved = quoteSavedOnly.checked;
  const filtered = Boolean(query.trim() || genre || onlySaved);
  const matchingIds = new Set(
    filterQuoteList(quotes, { genre, query, onlySaved }, savedQuotes).map(quote => `alinti-${quote.id}`),
  );
  const visible = [];

  for (const [id, { item }] of quoteEntries) {
    const show = matchingIds.has(id);
    item.hidden = !show;
    item.classList.remove("quote-entry--lead", "quote-entry--span");
    if (show) visible.push(item);
  }

  if (visible.length > 0) {
    visible[0].classList.add("quote-entry--lead");
    if (visible.length % 2 === 1) visible.at(-1).classList.add("quote-entry--span");
  }

  quoteReset.hidden = !filtered;
  quoteCount.textContent = filtered
    ? `${visible.length} / ${quotes.length} alıntı`
    : `${quotes.length} alıntı`;

  const empty = byId("quote-empty");
  empty.textContent = onlySaved && savedQuotes.size === 0
    ? "Henüz kaydedilmiş bir alıntı yok."
    : quotes.length
      ? "Bu arama veya süzgeç için alıntı bulunamadı."
      : "Alıntılar yayımlandıkça burada birikecek.";
  empty.hidden = visible.length > 0;
}

function syncReadingEntries(today) {
  const issueMap = readingIssuesMap(issues, today, {
    dailyScenes: scenes,
    firstGeneratedDay,
    issueOn,
  });
  linkedReadingIds = new Set();

  for (const state of noteEntries.values()) {
    const { reading, entry, statusBadge, links, source, sampleHost } = state;
    const related = issueMap.get(reading.id) ?? [];
    const published = related.filter(issue => issue.date <= today);
    const upcoming = related.find(issue => issue.date > today);

    links.replaceChildren(source);
    if (published.length > 0) {
      linkedReadingIds.add(reading.id);
      for (const issue of published) {
        const label = published.length === 1
          ? "Artakalan metnini oku"
          : `Artakalan metni (${formatIssueDate(issue.date)})`;
        const link = element("a", "text-link", label);
        link.href = issueUrl(issue.date);
        links.append(link);
      }
      statusBadge.textContent = published.length === 1 ? "Metni yayımlandı" : `${published.length} metin`;
      statusBadge.className = "note-status";
      statusBadge.hidden = false;
      sampleHost.replaceChildren();
      sampleHost.hidden = true;
      if (state.autoOpened) {
        entry.open = false;
        state.autoOpened = false;
      }
    } else if (reading.preview && upcoming) {
      statusBadge.textContent = "Önizleme";
      statusBadge.className = "note-status note-status--preview";
      statusBadge.hidden = false;
      const sample = element("div", "note-sample", element("p", "", "Yazı denemesi"));
      const passage = element("blockquote");
      passage.append(...issueParagraphs(upcoming));
      sample.append(passage);
      sampleHost.replaceChildren(sample);
      sampleHost.hidden = false;
      if (!state.autoOpened) {
        entry.open = true;
        state.autoOpened = true;
      }
    } else {
      statusBadge.hidden = true;
      sampleHost.replaceChildren();
      sampleHost.hidden = true;
    }
  }
}

function filterReadings() {
  const filters = {
    period: periodFilter.value,
    genre: genreFilter.value,
    query: readingSearch.value,
    onlyWithIssue: withIssueFilter.checked,
  };
  const active = Boolean(filters.period || filters.genre || filters.query.trim() || filters.onlyWithIssue);
  const matchingIds = new Set(filterReadingList(readings, filters, linkedReadingIds).map(reading => `okuma-${reading.id}`));
  const { periods: validPeriods, genres: validGenres } = availableReadingOptions(readings, filters, linkedReadingIds);

  for (const option of periodFilter.options) {
    if (!option.value) continue;
    option.disabled = !validPeriods.has(option.value) && option.value !== filters.period;
  }
  for (const option of genreFilter.options) {
    if (!option.value) continue;
    option.disabled = !validGenres.has(option.value) && option.value !== filters.genre;
  }

  let count = 0;
  for (const [id, { entry }] of noteEntries) {
    const matches = matchingIds.has(id);
    entry.hidden = !matches;
    if (matches) count++;
  }

  readingReset.hidden = !active;
  readingCount.textContent = active
    ? `${count} / ${readings.length} okuma notu`
    : `${readings.length} okuma notu`;
  byId("reading-empty").hidden = count > 0;
  syncReadingToggleAll();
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

  const currentPage = panel.id === "metin" && isArchiveView() ? "arsiv" : panel.id;
  for (const link of navLinks) {
    if (link.dataset.view === currentPage) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }

  if (note) {
    if (note.entry.hidden) {
      readingSearch.value = "";
      periodFilter.value = "";
      genreFilter.value = "";
      withIssueFilter.checked = false;
      filterReadings();
    }
    note.entry.open = true;
  }
  if (quote && quote.item.hidden) {
    quoteSearch.value = "";
    quoteGenre.value = "";
    quoteSavedOnly.checked = false;
    filterQuotes();
  }

  updateDocumentTitle();

  if (moveFocus || note || quote) {
    requestAnimationFrame(() => {
      if (activePanel !== panel) return;
      if (note) {
        note.entry.querySelector("summary").focus({ preventScroll: true });
        note.entry.scrollIntoView({ block: "start" });
      } else if (quote) {
        quote.item.focus({ preventScroll: true });
        quote.item.scrollIntoView({ block: "start" });
      } else {
        panel.querySelector("h1").focus({ preventScroll: true });
        window.scrollTo(0, 0);
      }
    });
  } else if (fragment) {
    requestAnimationFrame(() => {
      if (activePanel === panel) window.scrollTo(0, 0);
    });
  }
}

function renderFeaturedQuote(resetToToday = false) {
  const selected = byId("selected-quote");
  selected.hidden = isArchiveView() || quotes.length === 0;
  if (selected.hidden) return;
  if (resetToToday) {
    featuredQuoteIndex = ((calendarDay(activeDay) % quotes.length) + quotes.length) % quotes.length;
  }
  resetCopy(selectedQuoteStatus);
  const current = quotes[featuredQuoteIndex];
  setSaveButtonState(saveSelectedQuoteButton, savedQuotes.has(current.id));
  byId("next-quote").hidden = quotes.length < 2;
  byId("selected-quote-content").replaceChildren(quoteFigure(current, true));
}

function renderIssue() {
  const today = activeDay;
  const requestedDate = getRequestedDate();
  const archiveRequest = isArchiveView();

  activeIssue = archiveRequest
    ? (requestedDate <= today ? issueOn(requestedDate) : undefined)
    : publishedOn(today, 1)[0];

  const label = byId("feature-label");
  const date = byId("issue-date");
  const themeTag = byId("issue-theme");
  const title = byId("issue-title");
  const source = byId("issue-source");
  const back = byId("archive-back");
  const pager = byId("issue-pager");
  const prevLink = byId("issue-prev");
  const nextLink = byId("issue-next");
  const reading = notesById.get(activeIssue?.reading);

  resetCopy(status);
  date.hidden = !activeIssue;
  themeTag.textContent = activeIssue?.theme ?? "";
  themeTag.hidden = !themeTag.textContent;
  source.hidden = !reading;
  copy.hidden = !activeIssue;
  copyLinkButton.hidden = !activeIssue?.date;
  shareIssueButton.hidden = !canShare || !activeIssue;
  syncIssueSaveButton();
  back.hidden = !archiveRequest;
  byId("issue-generated").hidden = !activeIssue?.generated;
  byId("generate-panel").hidden = archiveRequest;
  byId("issue-actions").hidden = !activeIssue && !archiveRequest;
  title.textContent = activeIssue?.title ?? "";
  title.hidden = !title.textContent;
  body.classList.toggle("issue-body--generated", Boolean(activeIssue?.generated));
  body.classList.toggle("issue-body--long", Boolean(activeIssue && (
    activeIssue.text.includes("\n") || issueText(activeIssue).length > 280
  )));

  if (activeIssue) {
    if (archiveRequest) label.textContent = "Arşivden";
    else label.textContent = activeIssue.date === today ? "Bugünün metni" : "Son yayımlanan metin";
    date.dateTime = activeIssue.date;
    date.textContent = formatIssueDate(activeIssue.date);
    body.replaceChildren(...issueParagraphs(activeIssue));
    if (reading) source.href = `./#okuma-${reading.id}`;

    const { prev, next } = adjacentIssueDates(
      activeIssue.date,
      today,
      firstEditorialDate,
      candidate => Boolean(issueOn(candidate)),
    );
    prevLink.hidden = !prev;
    if (prev) {
      prevLink.href = issueUrl(prev);
      prevLink.textContent = `← Önceki (${formatIssueDate(prev)})`;
      prevLink.title = "Önceki metin (Klavye: ←)";
    }
    nextLink.hidden = !next;
    if (next) {
      nextLink.href = issueUrl(next);
      nextLink.textContent = next === today
        ? "Bugünün metni →"
        : `Sonraki (${formatIssueDate(next)}) →`;
      nextLink.title = "Sonraki metin (Klavye: →)";
    }
    pager.hidden = !prev && !next;
  } else {
    label.textContent = archiveRequest ? "Metin bulunamadı" : "Yakında";
    body.replaceChildren(element("p", "", archiveRequest
      ? "Bu tarihe ait yayımlanmış bir metin yok."
      : "İlk metin yakında burada."));
    prevLink.hidden = true;
    nextLink.hidden = true;
    pager.hidden = true;
  }

  renderFeaturedQuote(false);
  updateDocumentTitle();
}

function render(force = false) {
  const today = istanbulDate();
  const dayChanged = today !== activeDay;
  if (!dayChanged && !force) return;
  activeDay = today;
  if (dayChanged && quotes.length > 0) {
    featuredQuoteIndex = ((calendarDay(today) % quotes.length) + quotes.length) % quotes.length;
  }

  syncArchiveThemes(today);
  syncReadingEntries(today);
  filterReadings();
  renderIssue();
  renderArchive();
}

function navigate(url, push = true) {
  const next = new URL(url, window.location.href);
  const current = window.location;
  const searchChanged = next.search !== current.search;
  const targetUrl = `${next.pathname}${next.search}${next.hash}`;
  if (push && targetUrl !== `${current.pathname}${current.search}${current.hash}`) {
    history.pushState(null, "", targetUrl);
  }
  if (searchChanged) renderIssue();
  showView(true);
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
  if (reading) source.href = `./#okuma-${reading.id}`;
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
  const historyPanel = byId("writing-history");
  const historyList = byId("writing-history-list");
  const clearHistory = byId("clear-history");
  const shareWritingButton = byId("share-writing");

  function loadDraftHistory() {
    try {
      const parsed = JSON.parse(localStorage.getItem(draftsStorageKey) || "[]");
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter(item => item && typeof item.title === "string" && typeof item.text === "string" && typeof item.form === "string")
        .slice(0, maxDraftHistory);
    } catch {
      return [];
    }
  }

  function saveDraftHistory() {
    try {
      localStorage.setItem(draftsStorageKey, JSON.stringify(draftHistory));
    } catch {}
  }

  let draft;
  let preferredLength = "orta";
  let draftHistory = loadDraftHistory();

  for (const [select, choices] of [[theme, writingThemes], [voice, writingVoices],
    [kind, writingForms], [length, writingLengths]]) {
    for (const { id, label } of choices) {
      const item = element("option", "", label);
      item.value = id;
      select.append(item);
    }
  }

  function draftMetaText(item) {
    return [
      themeLabels.get(item.theme),
      voiceLabels.get(item.voice),
      formLabels.get(item.form),
      lengthLabels.get(item.length),
    ].filter(Boolean).join(" · ");
  }

  function updateRewriteButton() {
    if (!draft?.ending) {
      rewrite.hidden = true;
      return;
    }
    const { index, total } = writingEndingMeta(draft);
    rewrite.hidden = total < 2;
    rewrite.textContent = total >= 2 && index > 0
      ? `Finali değiştir (${index}/${total})`
      : "Finali değiştir";
  }

  function renderHistory() {
    historyPanel.hidden = draftHistory.length === 0 || (draftHistory.length === 1 && draftHistory[0] === draft);
    if (historyPanel.hidden) return;
    historyList.replaceChildren(...draftHistory.map(entry => {
      const button = element("button", "writing-history-item");
      button.type = "button";
      if (entry === draft) button.setAttribute("aria-current", "true");
      button.append(
        element("span", "writing-history-title", entry.title),
        element("span", "writing-history-meta", draftMetaText(entry)),
      );
      button.addEventListener("click", () => {
        draft = entry;
        displayDraft(true);
      });
      return element("li", "", button);
    }));
  }

  function updateLength() {
    const supported = normalizeWritingOptions({ form: kind.value, length: "uzun" }).length === "uzun";
    length.disabled = !supported;
    length.value = supported ? preferredLength : "kisa";
  }

  function displayDraft(moveFocus) {
    const meta = element("p", "writing-output-meta", draftMetaText(draft));
    const title = element("h2", "", draft.title);
    title.tabIndex = -1;
    output.dataset.form = draft.form;
    output.replaceChildren(meta, title, ...issueParagraphs(draft));
    output.hidden = false;
    controls.hidden = false;
    const reading = notesById.get(draft.reading);
    readingLink.hidden = !reading;
    if (reading) readingLink.href = `./#okuma-${reading.id}`;
    updateRewriteButton();
    renderHistory();
    resetCopy(feedback);
    if (moveFocus) title.focus();
  }

  function downloadDraft() {
    if (!draft) return;
    const text = formatIssueShareText(draft);
    const slug = (draft.scene || "artakalan-taslak").replace(/[^a-z0-9-]+/gi, "-");
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `artakalan-${slug}.txt`;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    feedback.textContent = "Metin dosyası indirildi.";
  }

  kind.value = "oyku";
  updateLength();
  shareWritingButton.hidden = !canShare;
  renderHistory();
  kind.addEventListener("change", updateLength);
  length.addEventListener("change", () => { preferredLength = length.value; });
  form.addEventListener("submit", event => {
    event.preventDefault();
    draft = write({ theme: theme.value, voice: voice.value, form: kind.value, length: length.value });
    draftHistory = [draft, ...draftHistory].slice(0, maxDraftHistory);
    saveDraftHistory();
    displayDraft(true);
  });
  byId("writing-random").addEventListener("click", () => {
    const pick = list => list[Math.floor(Math.random() * list.length)].id;
    theme.value = pick(writingThemes);
    voice.value = pick(writingVoices);
    kind.value = pick(writingForms);
    preferredLength = pick(writingLengths);
    updateLength();
    draft = write({ theme: theme.value, voice: voice.value, form: kind.value, length: length.value });
    draftHistory = [draft, ...draftHistory].slice(0, maxDraftHistory);
    saveDraftHistory();
    displayDraft(true);
  });
  rewrite.addEventListener("click", () => {
    const revised = reviseWritingEnding(draft);
    const historyIndex = draftHistory.indexOf(draft);
    draft = revised;
    if (historyIndex >= 0) draftHistory[historyIndex] = revised;
    saveDraftHistory();
    displayDraft(false);
    const { index, total } = writingEndingMeta(draft);
    feedback.textContent = total >= 2 && index > 0
      ? `Final yenilendi (${index}/${total}).`
      : "Final yenilendi.";
  });
  shareWritingButton.addEventListener("click", () => {
    if (!draft) return;
    sharePayload({ title: `${draft.title} — Artakalan`, text: formatIssueShareText(draft) }, feedback);
  });
  byId("download-writing").addEventListener("click", downloadDraft);
  byId("copy-writing").addEventListener("click", () => copyIssue(draft, feedback, output));
  clearHistory.addEventListener("click", () => {
    draftHistory = draft ? [draft] : [];
    saveDraftHistory();
    renderHistory();
  });
  form.hidden = false;
}

function setupTheme() {
  const toggle = byId("theme-toggle");
  const metaTheme = byId("theme-color");
  const media = window.matchMedia?.("(prefers-color-scheme: dark)");

  function effectiveTheme() {
    const explicit = document.documentElement.dataset.theme;
    if (explicit === "dark" || explicit === "light") return explicit;
    return media?.matches ? "dark" : "light";
  }

  function syncThemeUi() {
    const dark = effectiveTheme() === "dark";
    toggle.textContent = dark ? "Açık" : "Koyu";
    toggle.setAttribute("aria-label", dark ? "Açık temaya geç" : "Koyu temaya geç");
    toggle.setAttribute("aria-pressed", String(dark));
    if (metaTheme) metaTheme.setAttribute("content", dark ? "#191518" : "#f8f3ea");
  }

  toggle.hidden = false;
  syncThemeUi();
  toggle.addEventListener("click", () => {
    const next = effectiveTheme() === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem(themeStorageKey, next); } catch {}
    syncThemeUi();
  });
  media?.addEventListener?.("change", syncThemeUi);
}

notes.append(...readings.map(readingEntry));
const periods = ["Erken dönem", "Klasik dönem", "19. yüzyıl", "20. yüzyıl", "21. yüzyıl", "Sözlü gelenek"];
const availablePeriods = new Set(readings.map(reading => reading.period));
addFilterOptions(periodFilter, [...periods, ...availablePeriods].filter(period => availablePeriods.has(period)));
addFilterOptions(genreFilter, readings.map(reading => reading.genre).filter(Boolean)
  .sort((first, second) => first.localeCompare(second, "tr")));
byId("reading-filters").hidden = false;
readingSearch.addEventListener("input", filterReadings);
periodFilter.addEventListener("change", filterReadings);
genreFilter.addEventListener("change", filterReadings);
withIssueFilter.addEventListener("change", filterReadings);
readingReset.addEventListener("click", () => {
  readingSearch.value = "";
  periodFilter.value = "";
  genreFilter.value = "";
  withIssueFilter.checked = false;
  filterReadings();
});
readingToggleAll.addEventListener("click", () => {
  const visible = visibleReadingEntries();
  const shouldOpen = !visible.every(entry => entry.open);
  for (const entry of visible) entry.open = shouldOpen;
  syncReadingToggleAll();
});

quoteList.append(...quotes.map(quoteEntry));
addFilterOptions(quoteGenre, quotes.map(quote => quote.genre).filter(Boolean)
  .sort((first, second) => first.localeCompare(second, "tr")));
byId("quote-filters").hidden = quotes.length === 0;
quoteSearch.addEventListener("input", filterQuotes);
quoteGenre.addEventListener("change", filterQuotes);
quoteSavedOnly.addEventListener("change", filterQuotes);
quoteReset.addEventListener("click", () => {
  quoteSearch.value = "";
  quoteGenre.value = "";
  quoteSavedOnly.checked = false;
  filterQuotes();
});
filterQuotes();

byId("archive-filters").hidden = false;
archiveSearch.addEventListener("input", renderArchive);
archiveTheme.addEventListener("change", renderArchive);
archiveSavedOnly.addEventListener("change", renderArchive);
archiveRandom.addEventListener("click", () => {
  const picked = pickRandomDate(firstEditorialDate, activeDay, activeIssue?.date);
  if (picked) navigate(issueUrl(picked), true);
});
archiveReset.addEventListener("click", () => {
  archiveSearch.value = "";
  archiveTheme.value = "";
  archiveSavedOnly.checked = false;
  renderArchive();
});

syncSavedCounters();
setupTheme();
setupWritingBot();
render(true);
showView();

saveIssueButton.addEventListener("click", () => toggleSavedIssue(activeIssue?.date));
shareIssueButton.addEventListener("click", () => {
  if (!activeIssue) return;
  const formatted = activeIssue.date ? formatIssueDate(activeIssue.date) : "";
  const url = new URL(`?metin=${activeIssue.date}#metin`, window.location.href).href;
  sharePayload({
    title: activeIssue.title ? `${activeIssue.title} — Artakalan` : siteTitle,
    text: formatIssueShareText(activeIssue, formatted),
    url,
  }, status);
});
copy.addEventListener("click", () => copyIssue(activeIssue, status, byId("issue-article")));
copyLinkButton.addEventListener("click", copyIssuePermalink);
generate.addEventListener("click", generateText);
byId("copy-generated").addEventListener("click", () => copyIssue(generatedIssue, generatedStatus, generatedText));
byId("next-quote").addEventListener("click", () => {
  if (quotes.length < 2) return;
  featuredQuoteIndex = (featuredQuoteIndex + 1) % quotes.length;
  renderFeaturedQuote(false);
});
saveSelectedQuoteButton.addEventListener("click", () => {
  const current = quotes[featuredQuoteIndex];
  if (current) toggleSavedQuote(current.id, selectedQuoteStatus);
});
byId("copy-selected-quote").addEventListener("click", () => {
  const current = quotes[featuredQuoteIndex];
  if (!current) return;
  copyPlainText(
    formatQuoteShareText(current),
    selectedQuoteStatus,
    byId("selected-quote-content"),
    "Alıntı panoya kopyalandı.",
  );
});
for (const [input, handler] of [[archiveSearch, renderArchive], [quoteSearch, filterQuotes], [readingSearch, filterReadings]]) {
  input.addEventListener("keydown", event => {
    if (event.key === "Escape" && input.value) {
      event.preventDefault();
      input.value = "";
      handler();
    }
  });
}
archiveMore.addEventListener("click", () => appendArchivePage(true));

document.addEventListener("click", event => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
    return;
  }
  const link = event.target.closest?.("a[href]");
  if (!link || link.target || link.hasAttribute("download")) return;
  const href = link.getAttribute("href");
  if (!href || href.endsWith(".xml")) return;
  const url = new URL(link.href, window.location.href);
  const normalizePath = path => path.replace(/\/index\.html$/, "/");
  if (url.origin !== window.location.origin || normalizePath(url.pathname) !== normalizePath(window.location.pathname)) {
    return;
  }
  if (url.hash === "#icerik") return;
  event.preventDefault();
  navigate(url, true);
});

document.addEventListener("keydown", event => {
  if (activePanel?.id !== "metin" || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  const target = event.target;
  if (target?.closest?.("input, textarea, select, button, [contenteditable]")) return;
  const navLink = event.key === "ArrowLeft" ? byId("issue-prev") : byId("issue-next");
  if (!navLink || navLink.hidden || !navLink.href) return;
  event.preventDefault();
  navigate(navLink.href, true);
});

window.addEventListener("load", () => {
  const fragment = location.hash.slice(1);
  if (fragment && fragment !== "icerik" && !noteEntries.has(fragment) && !quoteEntries.has(fragment)) {
    window.scrollTo(0, 0);
  }
}, { once: true });
window.addEventListener("popstate", () => {
  renderIssue();
  showView(false);
});
window.addEventListener("hashchange", () => showView(true));
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) render();
});
setInterval(() => render(), 30_000);

if ("serviceWorker" in navigator
  && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }, { once: true });
}
