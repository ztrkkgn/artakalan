import { defaultSiteUrl, escapeXml } from "./feed-xml.mjs";

export function buildSitemapXml({ items = [], siteUrl = defaultSiteUrl } = {}) {
  const base = siteUrl.endsWith("/") ? siteUrl : `${siteUrl}/`;
  const latestDate = items[0]?.date ?? "";

  const entries = [
    { loc: base, lastmod: latestDate, changefreq: "daily", priority: "1.0" },
    ...items.map(issue => ({
      loc: `${base}?metin=${issue.date}`,
      lastmod: issue.date,
      changefreq: "never",
      priority: "0.7",
    })),
  ];

  const urlXml = entries.map(entry => {
    const lastmod = entry.lastmod ? `\n    <lastmod>${escapeXml(entry.lastmod)}</lastmod>` : "";
    return `  <url>
    <loc>${escapeXml(entry.loc)}</loc>${lastmod}
    <changefreq>${entry.changefreq}</changefreq>
    <priority>${entry.priority}</priority>
  </url>`;
  }).join("\n");

  return `<?xml version="1.0" encoding="utf-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlXml}
</urlset>
`;
}
