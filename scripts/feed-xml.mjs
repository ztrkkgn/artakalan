import { archiveExcerpt, issueText } from "../dist/helpers.mjs";
import { istanbulDate } from "../dist/issues.mjs";

export const defaultSiteUrl = "https://ztrkkgn.github.io/artakalan/";

export function escapeXml(text = "") {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export function buildAtomFeed({ items = [], siteUrl = defaultSiteUrl, maxEntries = 30 } = {}) {
  const base = siteUrl.endsWith("/") ? siteUrl : `${siteUrl}/`;
  const entries = items.slice(0, maxEntries);
  const updatedDate = entries[0]?.date ?? istanbulDate();
  const updatedIso = `${updatedDate}T00:00:00+03:00`;

  const entryXml = entries.map(issue => {
    const title = issue.title ? `${issue.title} (${issue.date})` : `Artakalan — ${issue.date}`;
    const link = `${base}?metin=${issue.date}#metin`;
    const summary = archiveExcerpt(issue);
    const content = issueText(issue);
    const category = issue.theme
      ? `\n    <category term="${escapeXml(issue.theme)}"/>`
      : "";
    return `  <entry>
    <id>tag:artakalan,${issue.date}:metin</id>
    <title>${escapeXml(title)}</title>
    <link rel="alternate" type="text/html" href="${escapeXml(link)}"/>
    <updated>${issue.date}T00:00:00+03:00</updated>${category}
    <summary>${escapeXml(summary)}</summary>
    <content type="text">${escapeXml(content)}</content>
  </entry>`;
  }).join("\n");

  return `<?xml version="1.0" encoding="utf-8"?>
<?xml-stylesheet type="text/css" href="feed.css"?>
<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="tr">
  <id>${escapeXml(base)}</id>
  <title>Artakalan — Bir edebiyat günlüğü</title>
  <subtitle>Türk edebiyatından beslenen dijital edebiyat günlüğü.</subtitle>
  <link rel="self" type="application/atom+xml" href="${escapeXml(`${base}feed.xml`)}"/>
  <link rel="alternate" type="text/html" href="${escapeXml(base)}"/>
  <updated>${updatedIso}</updated>
  <author>
    <name>Artakalan</name>
  </author>
${entryXml}
</feed>
`;
}
