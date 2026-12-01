import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { istanbulDate, publishedOn } from "../dist/issues.mjs";
import { buildAtomFeed, defaultSiteUrl } from "./feed-xml.mjs";

async function main() {
  const args = process.argv.slice(2);
  const readArg = flag => {
    const index = args.indexOf(flag);
    return index >= 0 ? args[index + 1] : undefined;
  };
  const date = readArg("--date") ?? istanbulDate();
  const siteUrl = readArg("--base-url") ?? defaultSiteUrl;
  const items = publishedOn(date, 30);
  const xml = buildAtomFeed({ items, siteUrl });
  const outputPath = new URL("../dist/feed.xml", import.meta.url);
  await writeFile(outputPath, xml, "utf8");
  console.log(`dist/feed.xml güncellendi (${items.length} kayıt, tarih: ${date}).`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  await main();
}
