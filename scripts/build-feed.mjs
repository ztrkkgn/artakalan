import { writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { issueText } from "../dist/helpers.mjs";
import { DIST_DIR, loadData } from "./lib/data-io.mjs";

const DEFAULT_SITE_URL = "https://ztrkkgn.github.io/artakalan/";

function escapeXml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function paragraphHtml(issue) {
  const paragraphs = issue.text.split("\n\n").map(part => `<p>${escapeXml(part)}</p>`);
  if (issue.ending) {
    const last = paragraphs.at(-1);
    paragraphs[paragraphs.length - 1] = `${last.slice(0, -4)} <em>${escapeXml(issue.ending)}</em></p>`;
  }
  return paragraphs.join("");
}

/**
 * Yayımlanmış metinlerden Atom 1.0 XML belgesi üretir.
 */
export function generateAtomFeed(issues, today, siteUrl = DEFAULT_SITE_URL) {
  const baseUrl = siteUrl.endsWith("/") ? siteUrl : `${siteUrl}/`;
  const published = issues
    .filter(issue => issue.date <= today)
    .sort((first, second) => second.date.localeCompare(first.date));

  const updated = published.length ? `${published[0].date}T00:00:00+03:00` : `${today}T00:00:00+03:00`;
  const entries = published.map(issue => {
    const url = `${baseUrl}?metin=${issue.date}#metin`;
    const title = issue.title ? `${issue.title} (${issue.date})` : `${issue.date} — ${issue.theme}`;
    const content = paragraphHtml(issue);
    const summary = issueText(issue).replace(/\s+/g, " ");
    return `  <entry>
    <id>${escapeXml(url)}</id>
    <title>${escapeXml(title)}</title>
    <link href="${escapeXml(url)}"/>
    <updated>${issue.date}T00:00:00+03:00</updated>
    <category term="${escapeXml(issue.theme)}"/>
    <summary>${escapeXml(summary)}</summary>
    <content type="html">${escapeXml(content)}</content>
  </entry>`;
  }).join("\n");

  return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="tr">
  <id>${escapeXml(baseUrl)}</id>
  <title>Artakalan — Bir edebiyat günlüğü</title>
  <subtitle>Türk edebiyatından beslenen bir günlük. Her gün özgün bir kısa metin ve edebiyat alıntıları.</subtitle>
  <link href="${escapeXml(baseUrl)}"/>
  <link rel="self" href="${escapeXml(`${baseUrl}feed.xml`)}"/>
  <updated>${updated}</updated>
  <author>
    <name>Artakalan</name>
  </author>
${entries}
</feed>
`;
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  const args = process.argv.slice(2);
  const siteArgIndex = args.indexOf("--site-url");
  const siteUrl = siteArgIndex >= 0 ? args[siteArgIndex + 1] : (process.env.SITE_URL || DEFAULT_SITE_URL);
  const data = await loadData(DIST_DIR);
  const today = data.istanbulDate();
  const xml = generateAtomFeed(data.issues, today, siteUrl);
  const outPath = path.join(DIST_DIR, "feed.xml");
  await writeFile(outPath, xml, "utf8");
  const count = data.issues.filter(issue => issue.date <= today).length;
  console.log(`Atom akışı üretildi: ${outPath} (${count} yayımlanmış metin, tarih=${today})`);
}
