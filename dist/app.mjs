import { istanbulDate, issues, publishedOn } from "./issues.mjs";
import { readings } from "./readings.mjs";
import { quotes } from "./quotes.mjs";

const byId = id => document.getElementById(id);
const formatDate = options => new Intl.DateTimeFormat("tr-TR", { timeZone: "UTC", ...options });
const dateFormat = formatDate({ day: "numeric", month: "long", year: "numeric" });
const requestedDate = new URLSearchParams(window.location.search).get("metin");

const copy = byId("copy-text");
const status = byId("copy-status");
const body = byId("issue-body");
const notes = byId("reading-notes");
const panels = Array.from(document.querySelectorAll(".view"));
const navLinks = Array.from(document.querySelectorAll("[data-view]"));
const notesById = new Map(readings.map(reading => [reading.id, reading]));
const issuesByReading = new Map(issues.filter(issue => issue.reading).map(issue => [issue.reading, issue]));
const noteEntries = new Map();
const quoteEntries = new Map();

let activeIssue;
let activeDay;
let activePanel;
let copyReset;

function element(tag, className, content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content) node.append(content);
  return node;
}

function issueText(issue) {
  return issue.ending ? `${issue.text} ${issue.ending}` : issue.text;
}

function issueUrl(issue) {
  return `?metin=${issue.date}#metin`;
}

function archiveEntry(issue) {
  const time = element("time", "", dateFormat.format(new Date(issue.date)));
  time.dateTime = issue.date;

  const link = element("a", "archive-row", time);
  link.href = issueUrl(issue);
  link.append(element("p", "", issueText(issue)));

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
      sample.append(element("blockquote", "", issueText(relatedIssue)));
      content.append(sample);
    }
  }

  content.append(links);
  entry.append(content);
  noteEntries.set(entry.id, { entry, relatedIssue, publishedLink, sample });
  return entry;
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

  const currentPage = panel.id === "metin" && requestedDate ? "arsiv" : panel.id;
  for (const link of navLinks) {
    if (link.dataset.view === currentPage) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }

  if (note) note.entry.open = true;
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

function render() {
  const today = istanbulDate();
  if (today === activeDay) return;
  activeDay = today;

  const published = publishedOn(today);
  activeIssue = requestedDate ? published.find(issue => issue.date === requestedDate) : published[0];

  const label = byId("feature-label");
  const date = byId("issue-date");
  const source = byId("issue-source");
  const back = byId("archive-back");
  const reading = notesById.get(activeIssue?.reading);

  date.hidden = !activeIssue;
  source.hidden = !reading;
  copy.hidden = !activeIssue;
  back.hidden = !requestedDate;
  byId("issue-actions").hidden = !activeIssue && !requestedDate;

  if (activeIssue) {
    if (requestedDate) label.textContent = "Arşivden";
    else label.textContent = activeIssue.date === today ? "Bugünün metni" : "Son yayımlanan metin";
    const issueDate = new Date(activeIssue.date);
    date.dateTime = activeIssue.date;
    date.textContent = dateFormat.format(issueDate);
    body.textContent = activeIssue.text;
    if (activeIssue.ending) body.append(" ", element("em", "", activeIssue.ending));
    if (reading) source.href = `#okuma-${reading.id}`;
  } else {
    label.textContent = requestedDate ? "Metin bulunamadı" : "Yakında";
    body.textContent = requestedDate
      ? "Bu tarihe ait yayımlanmış bir metin yok."
      : "İlk metin yakında burada.";
  }

  const archive = published.filter(issue => issue.date !== today);
  byId("archive-list").replaceChildren(...archive.map(archiveEntry));
  byId("archive-empty").hidden = Boolean(archive.length);
  for (const { relatedIssue, publishedLink, sample } of noteEntries.values()) {
    if (!relatedIssue) continue;
    const isPublished = relatedIssue.date <= today;
    publishedLink.hidden = !isPublished;
    if (sample) sample.hidden = isPublished;
  }
}

async function copyIssue() {
  if (!activeIssue) return;
  const text = `${issueText(activeIssue)}\n— Artakalan, ${dateFormat.format(new Date(activeIssue.date))}`;
  clearTimeout(copyReset);
  try {
    await navigator.clipboard.writeText(text);
    copy.textContent = "Kopyalandı";
    status.textContent = "Metin panoya kopyalandı.";
    copyReset = setTimeout(() => {
      copy.textContent = "Metni kopyala";
      status.textContent = "";
    }, 2200);
  } catch {
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(body);
    selection.removeAllRanges();
    selection.addRange(range);
    status.textContent = "Metin seçildi. Tarayıcınızın kopyalama komutunu kullanabilirsiniz.";
  }
}

notes.append(...readings.map(readingEntry));
byId("quote-list").append(...quotes.map(quoteEntry));
byId("selected-quote-content").append(quoteFigure(quotes[0], true));
byId("selected-quote").hidden = Boolean(requestedDate);
render();
showView();
copy.addEventListener("click", copyIssue);
window.addEventListener("hashchange", () => showView(true));
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) render();
});
setInterval(render, 30_000);
