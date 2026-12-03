import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { istanbulDate, publishedOn } from "../dist/issues.mjs";
import { defaultSiteUrl } from "./feed-xml.mjs";
import { buildSitemapXml } from "./sitemap-xml.mjs";

async function main() {
  const args = process.argv.slice(2);
  const readArg = flag => {
    const index = args.indexOf(flag);
    return index >= 0 ? args[index + 1] : undefined;
  };
  const date = readArg("--date") ?? istanbulDate();
  const siteUrl = readArg("--base-url") ?? defaultSiteUrl;
  const items = publishedOn(date, 500);
  const xml = buildSitemapXml({ items, siteUrl });
  const outputPath = new URL("../dist/sitemap.xml", import.meta.url);
  await writeFile(outputPath, xml, "utf8");
  console.log(`dist/sitemap.xml güncellendi (${items.length + 1} adres, tarih: ${date}).`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  await main();
}
