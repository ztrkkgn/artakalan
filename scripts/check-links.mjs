import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DIST_DIR, loadData } from "./lib/data-io.mjs";

const USER_AGENT = "Artakalan-LinkChecker/1.0 (+https://github.com/ztrkkgn/artakalan)";

/**
 * Tek bir URL'yi HEAD (ve gerekirse GET fallback) ile denetler.
 */
export async function checkSingleUrl(url, fetchImpl = fetch, timeoutMs = 12_000) {
  const attempt = async method => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchImpl(url, {
        method,
        redirect: "follow",
        signal: controller.signal,
        headers: {
          "user-agent": USER_AGENT,
          accept: "text/html,application/pdf,*/*;q=0.8",
        },
      });
      return response;
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    let response = await attempt("HEAD");
    if (response.status === 403 || response.status === 405 || response.status === 501) {
      response = await attempt("GET");
    }
    // Bağlantı gövdesini kapat
    await response.body?.cancel().catch(() => {});
    return {
      url,
      ok: response.status >= 200 && response.status < 400,
      status: response.status,
      finalUrl: response.url || url,
    };
  } catch (error) {
    return {
      url,
      ok: false,
      status: 0,
      error: error.name === "AbortError" ? "Zaman aşımı" : error.message,
    };
  }
}

async function collectAllUrls(distDir = DIST_DIR) {
  const { readings, quotes } = await loadData(distDir);
  const html = await readFile(path.join(distDir, "index.html"), "utf8");
  const urls = new Map();

  const register = (url, label) => {
    if (!url || !url.startsWith("https://")) return;
    const list = urls.get(url) ?? [];
    list.push(label);
    urls.set(url, list);
  };

  for (const reading of readings) register(reading.url, `reading:${reading.id}`);
  for (const quote of quotes) register(quote.url, `quote:${quote.id}`);
  for (const match of html.matchAll(/href="(https:\/\/[^"]+)"/g)) {
    register(match[1], "index.html");
  }
  return urls;
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  const urlMap = await collectAllUrls(DIST_DIR);
  const entries = Array.from(urlMap.entries());
  const results = [];
  const concurrency = 4;

  for (let i = 0; i < entries.length; i += concurrency) {
    const batch = entries.slice(i, i + concurrency);
    const batchResults = await Promise.all(
      batch.map(async ([url, sources]) => ({ ...(await checkSingleUrl(url)), sources })),
    );
    results.push(...batchResults);
  }

  const broken = results.filter(result => !result.ok);
  console.log(`Denetlenen benzersiz URL: ${results.length}, Çalışan: ${results.length - broken.length}, Sorunlu: ${broken.length}`);

  if (broken.length) {
    console.error("\nErişilemeyen bağlantılar:");
    for (const item of broken) {
      console.error(`- [${item.status || "ERR"}] ${item.url} (${item.sources.join(", ")}) ${item.error ?? ""}`);
    }
    process.exitCode = 1;
  }
}
