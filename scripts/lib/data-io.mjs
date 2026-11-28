import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const DIST_DIR = path.join(REPO_ROOT, "dist");

const ISSUES_HEADER = "// Tarihler İstanbul saatine göre yayın günüdür. Her gün için bir kayıt kullanılır.";
const QUOTES_HEADER = "// Alıntılar, belirtilen baskı veya aktarımın yazımıyla verilir.";

const ISSUES_FOOTER = `const istanbulCalendar = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Istanbul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function istanbulDate(now = new Date()) {
  const parts = Object.fromEntries(istanbulCalendar.formatToParts(now).map(({ type, value }) => [type, value]));
  return \`\${parts.year}-\${parts.month}-\${parts.day}\`;
}

export function publishedOn(date) {
  return issues
    .filter(issue => issue.date <= date)
    .sort((first, second) => second.date.localeCompare(first.date));
}`;

function formatObjectEntries(items, fieldOrder) {
  return items.map(item => {
    const lines = ["  {"];
    for (const key of fieldOrder) {
      const value = item[key];
      if (value === undefined || value === null || value === "") continue;
      lines.push(`    ${key}: ${JSON.stringify(value)},`);
    }
    lines.push("  },");
    return lines.join("\n");
  }).join("\n");
}

/**
 * dist/ içindeki veri modüllerini önbelleksiz okur.
 */
export async function loadData(distDir = DIST_DIR) {
  const bust = `?t=${Date.now()}-${Math.random()}`;
  const issuesUrl = pathToFileURL(path.join(distDir, "issues.mjs")).href + bust;
  const readingsUrl = pathToFileURL(path.join(distDir, "readings.mjs")).href + bust;
  const quotesUrl = pathToFileURL(path.join(distDir, "quotes.mjs")).href + bust;

  const [issuesMod, readingsMod, quotesMod] = await Promise.all([
    import(issuesUrl),
    import(readingsUrl),
    import(quotesUrl),
  ]);

  return {
    issues: issuesMod.issues.map(item => ({ ...item })),
    readings: readingsMod.readings.map(item => ({ ...item })),
    quotes: quotesMod.quotes.map(item => ({ ...item })),
    istanbulDate: issuesMod.istanbulDate,
    publishedOn: issuesMod.publishedOn,
  };
}

/**
 * issues dizisini eskiden yeniye sıralayıp modül dosyası metnine dönüştürür.
 */
export function serializeIssues(issues) {
  const sorted = [...issues].sort((first, second) => first.date.localeCompare(second.date));
  const body = formatObjectEntries(sorted, ["date", "theme", "title", "text", "ending", "reading"]);
  return `${ISSUES_HEADER}\nexport const issues = [\n${body}\n];\n\n${ISSUES_FOOTER}\n`;
}

/**
 * readings dizisini modül dosyası metnine dönüştürür.
 */
export function serializeReadings(readings) {
  const body = formatObjectEntries(readings, [
    "id",
    "author",
    "work",
    "period",
    "genre",
    "passage",
    "url",
    "note",
    "preview",
  ]);
  return `export const readings = [\n${body}\n];\n`;
}

/**
 * quotes dizisini modül dosyası metnine dönüştürür.
 */
export function serializeQuotes(quotes) {
  const body = formatObjectEntries(quotes, [
    "id",
    "author",
    "work",
    "genre",
    "text",
    "reference",
    "url",
  ]);
  return `${QUOTES_HEADER}\nexport const quotes = [\n${body}\n];\n`;
}

/**
 * Güncellenmiş veri dizilerini dist/ altına yazar.
 */
export async function writeData({ issues, readings, quotes }, distDir = DIST_DIR) {
  const writes = [];
  if (issues) writes.push(writeFile(path.join(distDir, "issues.mjs"), serializeIssues(issues), "utf8"));
  if (readings) writes.push(writeFile(path.join(distDir, "readings.mjs"), serializeReadings(readings), "utf8"));
  if (quotes) writes.push(writeFile(path.join(distDir, "quotes.mjs"), serializeQuotes(quotes), "utf8"));
  await Promise.all(writes);
}

/**
 * YYYY-MM-DD tarihine gün ekler (UTC takviminde taşma güvenli).
 */
export function addDays(dateStr, days) {
  const [year, month, day] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day + days));
  return dt.toISOString().slice(0, 10);
}

/**
 * Mevcut son issue tarihinden bir sonraki yayın tarihini döndürür.
 */
export function nextIssueDate(issues, fallbackToday) {
  if (!issues.length) return fallbackToday;
  const maxDate = issues.reduce((max, item) => (item.date > max ? item.date : max), issues[0].date);
  return addDays(maxDate, 1);
}

/**
 * dist/style.css dosyasını metin olarak okur.
 */
export async function readStylesheet(distDir = DIST_DIR) {
  return readFile(path.join(distDir, "style.css"), "utf8");
}
