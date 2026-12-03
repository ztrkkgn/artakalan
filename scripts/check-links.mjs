import { appendFile, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { quotes } from "../dist/quotes.mjs";
import { readings } from "../dist/readings.mjs";

const timeoutMs = 10_000;
const userAgent = "Mozilla/5.0 (compatible; ArtakalanLinkCheck/1.0)";

async function collectUrls() {
  const entries = new Map();
  const add = (url, source) => {
    const clean = url.split("#")[0];
    if (!entries.has(clean)) entries.set(clean, new Set());
    entries.get(clean).add(source);
  };

  for (const quote of quotes) add(quote.url, `quotes:${quote.id}`);
  for (const reading of readings) add(reading.url, `readings:${reading.id}`);

  const html = await readFile(new URL("../dist/index.html", import.meta.url), "utf8");
  for (const match of html.matchAll(/href="(https:\/\/[^"]+)"/g)) {
    if (!match[1].startsWith("https://ztrkkgn.github.io/")) add(match[1], "index.html");
  }

  return Array.from(entries, ([url, sources]) => ({ url, sources: [...sources] }));
}

async function probe(url) {
  const attempt = async method => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const headers = { "user-agent": userAgent };
      if (method === "GET") headers.range = "bytes=0-1024";
      const response = await fetch(url, { method, redirect: "follow", signal: controller.signal, headers });
      return { status: response.status, ok: response.ok };
    } catch (error) {
      return { status: 0, ok: false, error: error?.name === "AbortError" ? "timeout" : String(error?.message ?? error) };
    } finally {
      clearTimeout(timer);
    }
  };

  let result = await attempt("HEAD");
  if (!result.ok && (result.status === 0 || result.status === 403 || result.status === 405 || result.status === 501)) {
    result = await attempt("GET");
  }
  return result;
}

async function main() {
  const targets = await collectUrls();
  const broken = [];
  const warnings = [];

  for (const target of targets) {
    const result = await probe(target.url);
    if (result.status === 404 || result.status === 410) {
      broken.push({ ...target, ...result });
    } else if (!result.ok) {
      warnings.push({ ...target, ...result });
    }
  }

  const lines = [
    `## Artakalan Dış Bağlantı Denetimi`,
    `- Taranan benzersiz bağlantı: **${targets.length}**`,
    `- Kesin kırık (404/410): **${broken.length}**`,
    `- Erişim uyarısı (403/timeout/diğer): **${warnings.length}**`,
  ];
  if (broken.length) {
    lines.push("", "### Kırık Bağlantılar (404/410)");
    for (const item of broken) lines.push(`- \`${item.status}\` ${item.url} (${item.sources.join(", ")})`);
  }
  if (warnings.length) {
    lines.push("", "### Uyarılar (WAF / Zaman Aşımı)");
    for (const item of warnings) lines.push(`- \`${item.status || item.error}\` ${item.url} (${item.sources.join(", ")})`);
  }

  const report = `${lines.join("\n")}\n`;
  console.log(report);
  if (process.env.GITHUB_STEP_SUMMARY) {
    await appendFile(process.env.GITHUB_STEP_SUMMARY, report, "utf8");
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  await main();
}
