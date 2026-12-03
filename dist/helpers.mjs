import { calendarDay, dateFromDay } from "./generator.mjs";

export function normalizeTurkish(text = "") {
  return String(text).trim().toLocaleLowerCase("tr");
}

export function endingSeparator(issue) {
  return issue.endingSeparator ?? (issue.endingBreak ? "\n\n" : " ");
}

export function issueText(issue) {
  return issue.ending ? issue.text + endingSeparator(issue) + issue.ending : issue.text;
}

function appendEllipsis(text) {
  const trimmed = text.trimEnd();
  if (!trimmed) return "";
  if (trimmed.endsWith("…")) return trimmed;
  if (/[!?]$/.test(trimmed)) return trimmed;
  return `${trimmed.replace(/[.,;:—–\-\s]+$/u, "")}…`;
}

export function archiveExcerpt(issue, limit = 185) {
  if (issue.teaser) return issue.teaser.replace(/\s+/g, " ").trim();
  const [first, second] = issueText(issue).split("\n\n", 2);
  const opening = first.replace(/\s+/g, " ").trim();
  if (opening.length > limit) {
    const sliced = opening.slice(0, limit).replace(/\s+\S*$/, "");
    return appendEllipsis(sliced || opening.slice(0, limit));
  }
  return second === undefined ? opening : appendEllipsis(opening);
}

export function isPdfUrl(url = "") {
  try {
    return new URL(url).pathname.toLowerCase().endsWith(".pdf");
  } catch {
    return /\.pdf(?:$|[?#])/i.test(String(url));
  }
}

export function formatIssueShareText(issue, formattedDate = "") {
  const credit = formattedDate ? `Artakalan, ${formattedDate}` : "Artakalan";
  return `${[issue.title, issueText(issue)].filter(Boolean).join("\n\n")}\n— ${credit}`;
}

export function formatQuoteShareText(quote) {
  const credit = [quote.author, quote.work].filter(Boolean).join(", ");
  const ref = quote.reference ? ` (${quote.reference})` : "";
  return `“${quote.text}”\n— ${credit}${ref}`;
}

export function adjacentIssueDates(date, today, firstDate, hasIssue = () => true) {
  const day = calendarDay(date);
  const todayDay = calendarDay(today);
  const firstDay = calendarDay(firstDate);
  if (!Number.isFinite(day) || !Number.isFinite(todayDay) || !Number.isFinite(firstDay)) {
    return { prev: null, next: null };
  }
  if (day < firstDay || day > todayDay) {
    return { prev: null, next: null };
  }

  let prev = null;
  for (let current = day - 1; current >= firstDay; current--) {
    const candidate = dateFromDay(current);
    if (hasIssue(candidate)) {
      prev = candidate;
      break;
    }
  }

  let next = null;
  for (let current = day + 1; current <= todayDay; current++) {
    const candidate = dateFromDay(current);
    if (hasIssue(candidate)) {
      next = candidate;
      break;
    }
  }

  return { prev, next };
}

export function matchesQuery(fields, query = "") {
  const normalized = normalizeTurkish(query);
  if (!normalized) return true;
  const terms = normalized.split(/\s+/).filter(Boolean);
  const haystack = normalizeTurkish(fields.filter(Boolean).join(" "));
  return terms.every(term => haystack.includes(term));
}

export function filterReadingList(readings, filters = {}, linkedIds = new Set()) {
  const { period = "", genre = "", query = "", onlyWithIssue = false } = filters;
  return readings.filter(reading => (
    (!period || reading.period === period)
    && (!genre || reading.genre === genre)
    && (!onlyWithIssue || linkedIds.has(reading.id))
    && matchesQuery([
      reading.author, reading.work, reading.period, reading.genre, reading.passage, reading.note,
    ], query)
  ));
}

export function availableReadingOptions(readings, filters = {}, linkedIds = new Set()) {
  const forPeriods = filterReadingList(readings, { ...filters, period: "" }, linkedIds);
  const forGenres = filterReadingList(readings, { ...filters, genre: "" }, linkedIds);
  return {
    periods: new Set(forPeriods.map(reading => reading.period).filter(Boolean)),
    genres: new Set(forGenres.map(reading => reading.genre).filter(Boolean)),
  };
}

export function filterQuoteList(quotes, filters = {}, savedIds = new Set()) {
  const { genre = "", query = "", onlySaved = false } = filters;
  return quotes.filter(quote => (
    (!genre || quote.genre === genre)
    && (!onlySaved || savedIds.has(quote.id))
    && matchesQuery([quote.text, quote.author, quote.work, quote.genre, quote.reference], query)
  ));
}

export function filterArchiveList(items, filters = {}, readingLabel = () => "", savedDates = new Set()) {
  const { theme = "", query = "", onlySaved = false } = filters;
  return items.filter(issue => (
    (!theme || issue.theme === theme)
    && (!onlySaved || savedDates.has(issue.date))
    && matchesQuery([
      issue.title, issue.theme, issue.text, issue.ending, issue.teaser, issue.date,
      readingLabel(issue.reading),
    ], query)
  ));
}

export function toggleSavedItem(list, id) {
  if (!id) return [...list];
  const unique = Array.from(new Set(list.filter(Boolean)));
  return unique.includes(id)
    ? unique.filter(item => item !== id)
    : [id, ...unique];
}

export function parseSavedList(raw) {
  if (!raw || typeof raw !== "string") return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return Array.from(new Set(parsed.filter(item => typeof item === "string" && item.trim())));
  } catch {
    return [];
  }
}

export function pickRandomDate(firstDate, today, excludeDate = "", random = Math.random) {
  const firstDay = calendarDay(firstDate);
  const todayDay = calendarDay(today);
  if (!Number.isFinite(firstDay) || !Number.isFinite(todayDay) || firstDay > todayDay) return null;
  const total = todayDay - firstDay + 1;
  if (total === 1) return dateFromDay(firstDay);
  const excludeDay = calendarDay(excludeDate);
  const hasExcluded = Number.isFinite(excludeDay) && excludeDay >= firstDay && excludeDay <= todayDay;
  const span = hasExcluded ? total - 1 : total;
  let pick = firstDay + Math.floor(random() * span);
  if (hasExcluded && pick >= excludeDay) pick += 1;
  return dateFromDay(pick);
}

export function readingIssuesMap(editorialIssues, today, { dailyScenes = [], firstGeneratedDay = Infinity, issueOn } = {}) {
  const map = new Map();
  const push = (readingId, issue) => {
    if (!readingId || !issue) return;
    const list = map.get(readingId) ?? [];
    if (!list.some(existing => existing.date === issue.date)) list.push(issue);
    map.set(readingId, list);
  };

  for (const issue of editorialIssues) {
    if (issue.reading) push(issue.reading, issue);
  }

  const todayDay = calendarDay(today);
  if (Number.isFinite(todayDay) && todayDay >= firstGeneratedDay && dailyScenes.length > 0 && issueOn) {
    const publishedReadings = new Set(
      editorialIssues.filter(issue => issue.reading && issue.date <= today).map(issue => issue.reading),
    );
    const maxOffset = Math.min(todayDay - firstGeneratedDay, dailyScenes.length - 1);
    for (let offset = 0; offset <= maxOffset; offset++) {
      const date = dateFromDay(firstGeneratedDay + offset);
      const generated = issueOn(date);
      if (generated?.reading && !publishedReadings.has(generated.reading)) {
        push(generated.reading, generated);
      }
    }
  }

  return map;
}
