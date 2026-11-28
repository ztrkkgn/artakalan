import { istanbulDate, issues, publishedOn } from "./issues.mjs";
import { readings } from "./readings.mjs";
import { quotes } from "./quotes.mjs";
import {
  archiveExcerpt,
  dailyQuoteIndex,
  formatIssueCopyText,
  isPdfOrDownloadUrl,
  issueLengthTier,
} from "./helpers.mjs";

const byId = id => document.getElementById(id);
const formatDate = options => new Intl.DateTimeFormat("tr-TR", { timeZone: "UTC", ...options });
const dateFormat = formatDate({ day: "numeric", month: "long", year: "numeric" });
const getRequestedDate = () => new URLSearchParams(window.location.search).get("metin");

const metinSection = byId("metin");
const copyButton = byId("copy-text");
const copyLinkButton = byId("copy-link");
const status = byId("copy-status");
const body = byId("issue-body");
const notes = byId("reading-notes");
const periodFilter = byId("reading-period");
const genreFilter = byId("reading-genre");
const linkedOnlyFilter = byId("reading-linked-only");
const previewOnlyFilter = byId("reading-preview-only");
const readingCount = byId("reading-count");
const readingReset = byId("reading-reset");
const readingEmptyReset = byId("reading-empty-reset");
const archiveThemeFilter = byId("archive-theme");
const archiveCount = byId("archive-count");
const archiveReset = byId("archive-reset");
const quoteGenreFilter = byId("quote-genre");
const quoteCount = byId("quote-count");
const quoteCopyStatus = byId("quote-copy-status");
const prevIssueLink = byId("prev-issue");
const nextIssueLink = byId("next-issue");
const issuePager = byId("issue-pager");
const nextQuoteButton = byId("next-quote");

const panels = Array.from(document.querySelectorAll(".view"));
const navLinks = Array.from(document.querySelectorAll("[data-view]"));
const notesById = new Map(readings.map(reading => [reading.id, reading]));
const issuesByReading = new Map();
for (const issue of issues) {
  if (!issue.reading) continue;
  const list = issuesByReading.get(issue.reading) ?? [];
  list.push(issue);
  issuesByReading.set(issue.reading, list);
}

const noteEntries = new Map();
const quoteEntries = new Map();
const periodOrder = ["Erken dönem", "Klasik dönem", "19. yüzyıl", "20. yüzyıl", "21. yüzyıl", "Sözlü gelenek"];

let activeIssue;
let activeDay;
let activePanel;
let copyReset;
let quoteCopyReset;
let currentQuoteIndex = -1;
let publishedCache = [];

function element(tag, className, content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content !== undefined && content !== null && content !== "") node.append(content);
  return node;
}

function issueParagraphs(issue) {
  const paragraphs = issue.text.split("\n\n").map(text => element("p", "", text));
  if (issue.ending) paragraphs.at(-1).append(" ", element("em", "", issue.ending));
  return paragraphs;
}

function issueUrl(issue, today = activeDay) {
  if (today && issue.date === today) return "#metin";
  return `?metin=${issue.date}#metin`;
}

function decorateExternalLink(anchor, url) {
  anchor.href = url;
  anchor.target = "_blank";
  anchor.rel = "noopener noreferrer";
  if (isPdfOrDownloadUrl(url) && !anchor.textContent.includes("(PDF)")) {
    anchor.textContent = `${anchor.textContent} (PDF)`;
  }
  return anchor;
}

function updateDocumentTitle() {
  const baseTitle = "Artakalan — Bir edebiyat günlüğü";
  if (!activePanel) {
    document.title = baseTitle;
    return;
  }
  if (activePanel.id === "arsiv") {
    document.title = "Arşiv — Artakalan";
    return;
  }
  if (activePanel.id === "alintilar") {
    document.title = "Alıntılar — Artakalan";
    return;
  }
  if (activePanel.id === "okuma-defteri") {
    document.title = "Okuma defteri — Artakalan";
    return;
  }
  if (activeIssue && getRequestedDate() && getRequestedDate() !== activeDay) {
    const label = activeIssue.title || dateFormat.format(new Date(activeIssue.date));
    document.title = `${label} — Artakalan`;
    return;
  }
  document.title = baseTitle;
}

function navigateTo(url, { replace = false, moveFocus = true } = {}) {
  const nextUrl = new URL(url, window.location.href);
  if (!String(url).startsWith("?")) nextUrl.search = "";
  if (replace) history.replaceState(null, "", nextUrl);
  else history.pushState(null, "", nextUrl);
  render(true);
  showView(moveFocus);
}

function archiveEntry(issue) {
  const time = element("time", "", dateFormat.format(new Date(issue.date)));
  time.dateTime = issue.date;
  const meta = element("div", "archive-meta", time);
  const subParts = [issue.theme];
  if (issue.reading && notesById.has(issue.reading)) subParts.push("Okuma izi");
  const subLabel = subParts.filter(Boolean).join(" · ");
  if (subLabel) meta.append(element("span", "archive-theme", subLabel));

  const link = element("a", "archive-row", meta);
  link.href = issueUrl(issue);
  link.dataset.issueDate = issue.date;
  const summary = element("div", "archive-summary");
  if (issue.title) summary.append(element("strong", "", issue.title));
  summary.append(element("p", "", archiveExcerpt(issue)));
  link.append(summary);

  const item = element("li", "", link);
  item.dataset.theme = issue.theme ?? "";
  return item;
}

async function copyTextWithFallback(text, onCopied, onFallback) {
  try {
    await navigator.clipboard.writeText(text);
    onCopied();
  } catch {
    onFallback();
  }
}

function quoteFigure(quote, featured = false) {
  const figure = element("figure", "quote-figure");
  const passage = element("blockquote", "quote-body", quote.text);
  passage.setAttribute("cite", quote.url);
  const credit = element("p", "quote-credit", `${quote.author}, `);
  credit.append(element("cite", "", quote.work));
  const caption = element("figcaption", "", credit);

  const actions = element("div", "quote-actions");
  const source = element("a", "text-link", featured ? "Alıntının künyesi" : quote.reference);
  if (featured) {
    source.href = `#alinti-${quote.id}`;
  } else {
    decorateExternalLink(source, quote.url);
  }
  actions.append(source);

  if (!featured) {
    const copyQuoteBtn = element("button", "text-link", "Kopyala");
    copyQuoteBtn.type = "button";
    copyQuoteBtn.addEventListener("click", () => {
      const text = `${quote.text}\n— ${quote.author}, ${quote.work}`;
      clearTimeout(quoteCopyReset);
      copyTextWithFallback(
        text,
        () => {
          copyQuoteBtn.textContent = "Kopyalandı";
          quoteCopyStatus.textContent = `${quote.author} alıntısı panoya kopyalandı.`;
          quoteCopyReset = setTimeout(() => {
            copyQuoteBtn.textContent = "Kopyala";
            quoteCopyStatus.textContent = "";
          }, 2200);
        },
        () => {
          const selection = window.getSelection();
          const range = document.createRange();
          range.selectNodeContents(passage);
          selection.removeAllRanges();
          selection.addRange(range);
          quoteCopyStatus.textContent = "Alıntı seçildi. Tarayıcınızın kopyalama komutunu kullanabilirsiniz.";
          quoteCopyReset = setTimeout(() => {
            quoteCopyStatus.textContent = "";
          }, 4000);
        },
      );
    });
    actions.append(copyQuoteBtn);
  }

  caption.append(actions);
  figure.append(passage, caption);
  return figure;
}

function quoteEntry(quote) {
  const item = element("li", "quote-entry", element("p", "quote-genre", quote.genre));
  item.id = `alinti-${quote.id}`;
  item.tabIndex = -1;
  item.dataset.genre = quote.genre ?? "";
  item.append(quoteFigure(quote));
  quoteEntries.set(item.id, item);
  return item;
}

function readingEntry(reading) {
  const title = element("span", "note-title", `${reading.author}, `);
  title.append(element("cite", "", reading.work));
  const summaryMeta = element("span", "note-summary-meta");
  const summary = element("summary", "", title);
  summary.append(summaryMeta);

  const entry = element("details", "", summary);
  entry.id = `okuma-${reading.id}`;

  const content = element("div", "note-content");
  const metadata = [reading.period, reading.genre].filter(Boolean).join(" · ");
  if (metadata) content.append(element("p", "note-metadata", metadata));
  content.append(
    element("p", "note-location", reading.passage),
    element("p", "", reading.note),
  );

  const source = decorateExternalLink(element("a", "text-link", "Kaynağı aç"), reading.url);
  const links = element("div", "note-links", source);
  const relatedIssues = issuesByReading.get(reading.id) ?? [];
  const publishedLinks = [];
  let sample = null;

  for (const relatedIssue of relatedIssues) {
    const linkText = relatedIssues.length > 1
      ? `Artakalan metni (${dateFormat.format(new Date(relatedIssue.date))})`
      : "Artakalan metnini oku";
    const publishedLink = element("a", "text-link", linkText);
    publishedLink.href = issueUrl(relatedIssue);
    publishedLink.dataset.issueDate = relatedIssue.date;
    links.append(publishedLink);
    publishedLinks.push({ issue: relatedIssue, anchor: publishedLink });
  }

  const previewIssue = relatedIssues[0];
  if (reading.preview && previewIssue) {
    sample = element("div", "note-sample", element("p", "", "Yazı denemesi"));
    if (previewIssue.title) {
      sample.append(element("p", "note-sample-title", previewIssue.title));
    }
    const passage = element("blockquote");
    passage.append(...issueParagraphs(previewIssue));
    sample.append(passage);
    content.append(sample);
  }

  content.append(links);
  entry.append(content);
  noteEntries.set(entry.id, {
    reading,
    entry,
    summaryMeta,
    relatedIssues,
    publishedLinks,
    sample,
    hasPublishedIssue: false,
    hasPendingPreview: false,
  });
  return entry;
}

function populateSelect(select, defaultLabel, items) {
  const currentValue = select.value;
  const defaultOption = element("option", "", defaultLabel);
  defaultOption.value = "";
  const options = [defaultOption];
  for (const { value, label, disabled = false } of items) {
    const option = element("option", "", label);
    option.value = value;
    option.disabled = disabled;
    options.push(option);
  }
  select.replaceChildren(...options);
  if (currentValue && items.some(item => item.value === currentValue && !item.disabled)) {
    select.value = currentValue;
  } else {
    select.value = "";
  }
}

function updateReadingFilterOptions() {
  const selectedPeriod = periodFilter.value;
  const selectedGenre = genreFilter.value;
  const onlyLinked = linkedOnlyFilter.checked;
  const onlyPreview = previewOnlyFilter.checked;
  const allEntries = Array.from(noteEntries.values());

  const allPeriods = [...new Set([
    ...periodOrder,
    ...readings.map(reading => reading.period).filter(Boolean),
  ])].filter(period => readings.some(reading => reading.period === period));

  const periodItems = allPeriods.map(period => {
    const count = allEntries.filter(item => (
      item.reading.period === period
      && (!selectedGenre || item.reading.genre === selectedGenre)
      && (!onlyLinked || item.hasPublishedIssue)
      && (!onlyPreview || item.hasPendingPreview)
    )).length;
    return {
      value: period,
      label: `${period} (${count})`,
      disabled: count === 0,
    };
  });
  populateSelect(periodFilter, "Tüm dönemler", periodItems);

  const allGenres = [...new Set(readings.map(reading => reading.genre).filter(Boolean))]
    .sort((first, second) => first.localeCompare(second, "tr"));

  const genreItems = allGenres.map(genre => {
    const count = allEntries.filter(item => (
      item.reading.genre === genre
      && (!selectedPeriod || item.reading.period === selectedPeriod)
      && (!onlyLinked || item.hasPublishedIssue)
      && (!onlyPreview || item.hasPendingPreview)
    )).length;
    return {
      value: genre,
      label: `${genre} (${count})`,
      disabled: count === 0,
    };
  });
  populateSelect(genreFilter, "Tüm türler", genreItems);
}

function filterReadings() {
  updateReadingFilterOptions();
  const selectedPeriod = periodFilter.value;
  const selectedGenre = genreFilter.value;
  const onlyLinked = linkedOnlyFilter.checked;
  const onlyPreview = previewOnlyFilter.checked;

  let visibleCount = 0;
  for (const item of noteEntries.values()) {
    const matches = (!selectedPeriod || item.reading.period === selectedPeriod)
      && (!selectedGenre || item.reading.genre === selectedGenre)
      && (!onlyLinked || item.hasPublishedIssue)
      && (!onlyPreview || item.hasPendingPreview);
    item.entry.hidden = !matches;
    if (matches) visibleCount += 1;
  }

  byId("reading-empty").hidden = visibleCount > 0;
  const hasFilter = Boolean(selectedPeriod || selectedGenre || onlyLinked || onlyPreview);
  readingReset.hidden = !hasFilter;
  readingCount.textContent = hasFilter
    ? `${visibleCount} / ${noteEntries.size} not`
    : `${noteEntries.size} okuma notu`;
}

function resetReadingFilters() {
  periodFilter.value = "";
  genreFilter.value = "";
  linkedOnlyFilter.checked = false;
  previewOnlyFilter.checked = false;
  filterReadings();
}

function updateArchiveFilterOptions(archiveIssues) {
  const counts = new Map();
  for (const issue of archiveIssues) {
    if (!issue.theme) continue;
    counts.set(issue.theme, (counts.get(issue.theme) ?? 0) + 1);
  }
  const items = Array.from(counts.entries())
    .sort((first, second) => first[0].localeCompare(second[0], "tr"))
    .map(([theme, count]) => ({ value: theme, label: `${theme} (${count})` }));
  populateSelect(archiveThemeFilter, "Tüm temalar", items);
  byId("archive-filters").hidden = items.length === 0;
}

function filterArchive() {
  const selectedTheme = archiveThemeFilter.value;
  const items = Array.from(byId("archive-list").children);
  let visibleCount = 0;
  for (const item of items) {
    const matches = !selectedTheme || item.dataset.theme === selectedTheme;
    item.hidden = !matches;
    if (matches) visibleCount += 1;
  }
  archiveReset.hidden = !selectedTheme;
  if (items.length === 0) {
    archiveCount.textContent = "";
    byId("archive-empty").hidden = false;
  } else {
    byId("archive-empty").hidden = visibleCount > 0;
    archiveCount.textContent = selectedTheme
      ? `${visibleCount} / ${items.length} metin`
      : `${items.length} metin`;
  }
}

function updateQuoteFilterOptions() {
  const counts = new Map();
  for (const quote of quotes) {
    if (!quote.genre) continue;
    counts.set(quote.genre, (counts.get(quote.genre) ?? 0) + 1);
  }
  const items = Array.from(counts.entries())
    .sort((first, second) => first[0].localeCompare(second[0], "tr"))
    .map(([genre, count]) => ({ value: genre, label: `${genre} (${count})` }));
  populateSelect(quoteGenreFilter, "Tüm türler", items);
  byId("quote-filters").hidden = items.length === 0;
}

function filterQuotes() {
  const selectedGenre = quoteGenreFilter.value;
  let visibleCount = 0;
  let lastVisible = null;
  for (const item of quoteEntries.values()) {
    item.classList.remove("quote-entry--span");
    const matches = !selectedGenre || item.dataset.genre === selectedGenre;
    item.hidden = !matches;
    if (matches) {
      visibleCount += 1;
      lastVisible = item;
    }
  }
  if (visibleCount % 2 === 1 && lastVisible) {
    lastVisible.classList.add("quote-entry--span");
  }
  quoteCount.textContent = selectedGenre
    ? `${visibleCount} / ${quoteEntries.size} alıntı`
    : `${quoteEntries.size} alıntı`;
}

function renderFeaturedQuote(index) {
  const section = byId("selected-quote");
  const container = byId("selected-quote-content");
  if (!quotes.length) {
    section.hidden = true;
    container.replaceChildren();
    return;
  }
  currentQuoteIndex = ((index % quotes.length) + quotes.length) % quotes.length;
  container.replaceChildren(quoteFigure(quotes[currentQuoteIndex], true));
  nextQuoteButton.hidden = quotes.length <= 1;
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

  const requestedDate = getRequestedDate();
  const isArchiveView = panel.id === "metin" && Boolean(requestedDate && requestedDate !== activeDay);
  const currentPage = isArchiveView ? "arsiv" : panel.id;
  for (const link of navLinks) {
    if (link.dataset.view === currentPage) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }

  if (note) {
    if (note.entry.hidden) {
      resetReadingFilters();
    }
    note.entry.open = true;
  }
  if (quote && quote.hidden) {
    quoteGenreFilter.value = "";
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
        quote.focus({ preventScroll: true });
        quote.scrollIntoView({ block: "start" });
      } else {
        panel.querySelector("h1").focus({ preventScroll: true });
        window.scrollTo(0, 0);
      }
    });
  }
}

function render(force = false) {
  const today = istanbulDate();
  if (!force && today === activeDay) return;
  const dayChanged = today !== activeDay;
  activeDay = today;

  const requestedDate = getRequestedDate();
  const isArchiveRequest = Boolean(requestedDate && requestedDate !== today);

  publishedCache = publishedOn(today);
  activeIssue = requestedDate ? publishedCache.find(issue => issue.date === requestedDate) : publishedCache[0];

  const label = byId("feature-label");
  const date = byId("issue-date");
  const title = byId("issue-title");
  const source = byId("issue-source");
  const back = byId("archive-back");
  const reading = notesById.get(activeIssue?.reading);

  date.hidden = !activeIssue;
  source.hidden = !reading;
  copyButton.hidden = !activeIssue;
  copyLinkButton.hidden = !activeIssue;
  back.hidden = !isArchiveRequest;
  byId("issue-actions").hidden = !activeIssue && !requestedDate;
  title.textContent = activeIssue?.title ?? "";
  title.hidden = !title.textContent;

  const tier = activeIssue ? issueLengthTier(activeIssue) : "short";
  body.classList.toggle("issue-body--medium", tier === "medium");
  body.classList.toggle("issue-body--long", tier === "long");

  if (activeIssue) {
    if (isArchiveRequest) label.textContent = "Arşivden";
    else label.textContent = activeIssue.date === today ? "Bugünün metni" : "Son yayımlanan metin";
    const issueDate = new Date(activeIssue.date);
    date.dateTime = activeIssue.date;
    date.textContent = dateFormat.format(issueDate);
    body.replaceChildren(...issueParagraphs(activeIssue));
    if (reading) source.href = `#okuma-${reading.id}`;
  } else {
    label.textContent = requestedDate ? "Metin bulunamadı" : "Yakında";
    body.replaceChildren(element("p", "", requestedDate
      ? "Bu tarihe ait yayımlanmış bir metin yok."
      : "İlk metin yakında burada."));
  }

  const activeIndex = activeIssue ? publishedCache.indexOf(activeIssue) : -1;
  const prevIssue = activeIndex >= 0 ? publishedCache[activeIndex + 1] : null;
  const nextIssue = activeIndex > 0 ? publishedCache[activeIndex - 1] : null;
  prevIssueLink.hidden = !prevIssue;
  nextIssueLink.hidden = !nextIssue;
  if (prevIssue) {
    prevIssueLink.href = issueUrl(prevIssue, today);
    prevIssueLink.dataset.issueDate = prevIssue.date;
  }
  if (nextIssue) {
    nextIssueLink.href = issueUrl(nextIssue, today);
    nextIssueLink.dataset.issueDate = nextIssue.date;
  }
  issuePager.hidden = !prevIssue && !nextIssue;

  byId("selected-quote").hidden = isArchiveRequest || quotes.length === 0;
  if (dayChanged || currentQuoteIndex < 0) {
    renderFeaturedQuote(dailyQuoteIndex(today, quotes.length));
  }

  const archive = publishedCache.filter(issue => issue.date !== today);
  byId("archive-list").replaceChildren(...archive.map(archiveEntry));
  updateArchiveFilterOptions(archive);
  filterArchive();

  for (const item of noteEntries.values()) {
    let publishedCount = 0;
    for (const { issue, anchor } of item.publishedLinks) {
      const isPublished = issue.date <= today;
      anchor.hidden = !isPublished;
      anchor.href = issueUrl(issue, today);
      if (isPublished) publishedCount += 1;
    }
    item.hasPublishedIssue = publishedCount > 0;

    const primaryIssue = item.relatedIssues[0];
    const hasPendingPreview = Boolean(item.sample && primaryIssue && primaryIssue.date > today);
    item.hasPendingPreview = hasPendingPreview;
    if (item.sample) item.sample.hidden = !hasPendingPreview;
    if (dayChanged && hasPendingPreview) item.entry.open = true;
    else if (dayChanged && item.sample && !hasPendingPreview) item.entry.open = false;

    const metaParts = [item.reading.period, item.reading.genre].filter(Boolean);
    item.summaryMeta.replaceChildren(metaParts.join(" · "));
    if (publishedCount > 0) {
      item.summaryMeta.append(" · ", element("span", "note-has-issue", "Metin var"));
    } else if (hasPendingPreview) {
      item.summaryMeta.append(" · ", element("span", "note-has-issue", "Yazı denemesi"));
    }
  }
  filterReadings();
  updateDocumentTitle();
  metinSection.classList.add("is-rendered");
}

function resetCopyState() {
  copyButton.textContent = "Metni kopyala";
  copyLinkButton.textContent = "Bağlantıyı kopyala";
  status.textContent = "";
}

async function copyIssue() {
  if (!activeIssue) return;
  const text = formatIssueCopyText(activeIssue, dateFormat.format(new Date(activeIssue.date)));
  clearTimeout(copyReset);
  await copyTextWithFallback(
    text,
    () => {
      copyLinkButton.textContent = "Bağlantıyı kopyala";
      copyButton.textContent = "Kopyalandı";
      status.textContent = "Metin panoya kopyalandı.";
      copyReset = setTimeout(resetCopyState, 2200);
    },
    () => {
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(metinSection.querySelector("article"));
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = "Metin seçildi. Tarayıcınızın kopyalama komutunu kullanabilirsiniz.";
      copyReset = setTimeout(resetCopyState, 4000);
    },
  );
}

async function copyPermalink() {
  if (!activeIssue) return;
  const permalink = new URL(`?metin=${activeIssue.date}#metin`, window.location.href).href;
  clearTimeout(copyReset);
  await copyTextWithFallback(
    permalink,
    () => {
      copyButton.textContent = "Metni kopyala";
      copyLinkButton.textContent = "Bağlantı kopyalandı";
      status.textContent = "Metnin kalıcı bağlantısı panoya kopyalandı.";
      copyReset = setTimeout(resetCopyState, 2200);
    },
    () => {
      status.textContent = permalink;
      copyReset = setTimeout(resetCopyState, 5000);
    },
  );
}

document.addEventListener("click", event => {
  if (event.defaultPrevented || event.button !== 0) return;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

  const link = event.target.closest("a");
  if (!link || link.target === "_blank") return;

  if (link.classList.contains("skip-link")) {
    event.preventDefault();
    byId("icerik").focus();
    return;
  }

  const href = link.getAttribute("href");
  if (!href) return;

  if (link.closest(".masthead") || link.id === "archive-back" || link.id === "prev-issue" || link.id === "next-issue" || link.dataset.issueDate) {
    event.preventDefault();
    navigateTo(href);
  }
});

document.addEventListener("keydown", event => {
  if (activePanel?.id !== "metin") return;
  if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
  const tag = event.target?.tagName;
  if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA" || event.target?.isContentEditable) return;

  if (event.key === "ArrowLeft" && !prevIssueLink.hidden) {
    event.preventDefault();
    navigateTo(prevIssueLink.getAttribute("href"));
  } else if (event.key === "ArrowRight" && !nextIssueLink.hidden) {
    event.preventDefault();
    navigateTo(nextIssueLink.getAttribute("href"));
  }
});

notes.append(...readings.map(readingEntry));
byId("reading-filters").hidden = false;
periodFilter.addEventListener("change", filterReadings);
genreFilter.addEventListener("change", filterReadings);
linkedOnlyFilter.addEventListener("change", () => {
  if (linkedOnlyFilter.checked) previewOnlyFilter.checked = false;
  filterReadings();
});
previewOnlyFilter.addEventListener("change", () => {
  if (previewOnlyFilter.checked) linkedOnlyFilter.checked = false;
  filterReadings();
});
readingReset.addEventListener("click", resetReadingFilters);
readingEmptyReset.addEventListener("click", resetReadingFilters);

archiveThemeFilter.addEventListener("change", filterArchive);
archiveReset.addEventListener("click", () => {
  archiveThemeFilter.value = "";
  filterArchive();
});

byId("quote-list").append(...quotes.map(quoteEntry));
updateQuoteFilterOptions();
filterQuotes();
quoteGenreFilter.addEventListener("change", filterQuotes);
nextQuoteButton.addEventListener("click", () => {
  renderFeaturedQuote(currentQuoteIndex + 1);
});

render();
showView();

copyButton.addEventListener("click", copyIssue);
copyLinkButton.addEventListener("click", copyPermalink);
window.addEventListener("popstate", () => {
  render(true);
  showView(true);
});
window.addEventListener("hashchange", () => {
  render(true);
  showView(true);
});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) render();
});
setInterval(render, 30_000);
