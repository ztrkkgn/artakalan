import { writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { generateAtomFeed } from "./build-feed.mjs";
import { runBotPipeline } from "./lib/bot-core.mjs";
import { DIST_DIR, loadData, writeData } from "./lib/data-io.mjs";

function parseArgs(argv) {
  const options = {
    mode: "research",
    count: 1,
    date: "",
    topic: "",
    includeQuote: true,
    model: process.env.GEMINI_MODEL || "gemini-2.5-flash",
    dryRun: false,
    skipUrlVerify: false,
    summaryFile: "",
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--mode") options.mode = argv[++i];
    else if (arg === "--count") options.count = Number.parseInt(argv[++i], 10);
    else if (arg === "--date") options.date = argv[++i];
    else if (arg === "--topic") options.topic = argv[++i];
    else if (arg === "--no-quote") options.includeQuote = false;
    else if (arg === "--model") options.model = argv[++i];
    else if (arg === "--dry-run") options.dryRun = true;
    else if (arg === "--skip-url-verify") options.skipUrlVerify = true;
    else if (arg === "--summary-file") options.summaryFile = argv[++i];
    else if (arg === "--help" || arg === "-h") {
      console.log(`Kullanım: node scripts/generate-entry.mjs [seçenekler]
  --mode <research|existing>  Yeni eser araştır veya bekleyen okuma notundan üret (varsayılan: research)
  --count <1..7>              Üretilecek gün sayısı (varsayılan: 1)
  --date <YYYY-MM-DD>         Başlangıç yayın tarihi (varsayılan: son tarihin ertesi günü)
  --topic <metin>             İsteğe bağlı dönem, yazar veya tema yönlendirmesi
  --no-quote                  Alıntı üretimini kapatır
  --model <id>                Gemini model kimliği (varsayılan: gemini-2.5-flash)
  --dry-run                   Dosyaları değiştirmeden sonucu ekrana basar
  --skip-url-verify           Kaynak URL canlı HTTP denetimini atlar
  --summary-file <yol>        PR açıklaması için Markdown özet dosyası yazar`);
      process.exit(0);
    } else {
      throw new Error(`Bilinmeyen argüman: ${arg}`);
    }
  }

  if (options.mode !== "research" && options.mode !== "existing") {
    throw new Error(`--mode yalnızca 'research' veya 'existing' olabilir (verilen: ${options.mode}).`);
  }
  if (!Number.isInteger(options.count) || options.count < 1 || options.count > 7) {
    throw new Error(`--count 1 ile 7 arasında bir tamsayı olmalıdır (verilen: ${options.count}).`);
  }
  return options;
}

function buildMarkdownSummary(created, model, dryRun) {
  const lines = [
    `### Artakalan Bot Özeti (${dryRun ? "Dry Run" : "Yeni İçerik"})`,
    `- **Model:** \`${model}\``,
    `- **Üretilen gün sayısı:** ${created.length}`,
    "",
  ];
  for (const item of created) {
    lines.push(`#### ${item.issue.date} — ${item.issue.theme}${item.issue.title ? ` (${item.issue.title})` : ""}`);
    lines.push(`- **Okuma izi:** ${item.reading.author}, *${item.reading.work}* (${item.reading.period} · ${item.reading.genre})`);
    lines.push(`- **Kaynak:** ${item.reading.url}`);
    lines.push(`- **Metin:** ${item.issue.text}${item.issue.ending ? ` *${item.issue.ending}*` : ""}`);
    if (item.quote) {
      lines.push(`- **Alıntı:** ${item.quote.author}, *${item.quote.work}* — "${item.quote.text}"`);
    }
    lines.push("");
  }
  return lines.join("\n");
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  const options = parseArgs(process.argv.slice(2));
  const data = await loadData(DIST_DIR);
  const { updatedData, created } = await runBotPipeline({
    apiKey: process.env.GEMINI_API_KEY,
    model: options.model,
    mode: options.mode,
    count: options.count,
    startDate: options.date || undefined,
    topic: options.topic,
    includeQuote: options.includeQuote,
    skipUrlVerify: options.skipUrlVerify,
    data,
  });

  const summary = buildMarkdownSummary(created, options.model, options.dryRun);
  console.log(summary);

  if (options.summaryFile) {
    await writeFile(options.summaryFile, `${summary}\n`, "utf8");
  }

  if (!options.dryRun) {
    await writeData(updatedData, DIST_DIR);
    const feedXml = generateAtomFeed(updatedData.issues, data.istanbulDate());
    await writeFile(path.join(DIST_DIR, "feed.xml"), feedXml, "utf8");
    console.log("dist/readings.mjs, dist/issues.mjs, dist/quotes.mjs ve dist/feed.xml güncellendi.");
  }
}
