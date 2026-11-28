import path from "node:path";
import { fileURLToPath } from "node:url";
import { archiveExcerpt } from "../dist/helpers.mjs";
import { DIST_DIR, loadData, readStylesheet } from "./lib/data-io.mjs";

export const VALID_PERIODS = new Set([
  "Erken dönem",
  "Klasik dönem",
  "19. yüzyıl",
  "20. yüzyıl",
  "21. yüzyıl",
  "Sözlü gelenek",
]);

function isValidIsoDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value ?? ""))) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function isValidHttpsUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function hexToRgb(hex) {
  const normalized = hex.replace("#", "");
  return [0, 2, 4].map(index => Number.parseInt(normalized.slice(index, index + 2), 16) / 255);
}

function relativeLuminance(hex) {
  const [r, g, b] = hexToRgb(hex).map(channel => (
    channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  ));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(foregroundHex, backgroundHex) {
  const lumA = relativeLuminance(foregroundHex);
  const lumB = relativeLuminance(backgroundHex);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

function parseCssVars(blockText) {
  const vars = {};
  for (const match of blockText.matchAll(/--([a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{6})\s*;/g)) {
    vars[match[1]] = match[2].toLowerCase();
  }
  return vars;
}

/**
 * Açık ve koyu tema renk değişkenlerinin WCAG kontrast kurallarını denetler.
 */
export function validateStylesheetContrast(cssText) {
  const errors = [];
  const rootMatch = cssText.match(/:root\s*\{([\s\S]*?)\}/);
  const darkMatch = cssText.match(/@media\s*\(prefers-color-scheme:\s*dark\)\s*\{\s*:root\s*\{([\s\S]*?)\}\s*\}/);

  if (!rootMatch) {
    return ["style.css içinde :root değişken bloğu bulunamadı."];
  }

  const lightVars = parseCssVars(rootMatch[1]);
  const darkVars = darkMatch ? { ...lightVars, ...parseCssVars(darkMatch[1]) } : null;

  const checkPalette = (name, vars) => {
    const textChecks = [
      ["ink", "paper", 4.5],
      ["muted", "paper", 4.5],
      ["accent", "paper", 4.5],
      ["ink", "featured-quote-bg", 4.5],
      ["muted", "featured-quote-bg", 4.5],
      ["accent", "featured-quote-bg", 4.5],
      ["cover-text", "night", 4.5],
      ["cover-accent", "night", 4.5],
      ["input-border", "paper", 3.0],
    ];
    for (const [fg, bg, minRatio] of textChecks) {
      if (!vars[fg] || !vars[bg]) {
        errors.push(`${name} temasında --${fg} veya --${bg} tanımlı değil.`);
        continue;
      }
      const ratio = contrastRatio(vars[fg], vars[bg]);
      if (ratio < minRatio) {
        errors.push(`${name} kontrast hatası: --${fg} (${vars[fg]}) / --${bg} (${vars[bg]}) = ${ratio.toFixed(2)}:1 (< ${minRatio}:1)`);
      }
    }
  };

  checkPalette("Açık", lightVars);
  if (!darkVars) errors.push("style.css içinde koyu tema (@media (prefers-color-scheme: dark)) bloğu bulunamadı.");
  else checkPalette("Koyu", darkVars);

  return errors;
}

/**
 * Tüm veri dosyalarını ve (isteğe bağlı) stil dosyasını doğrular.
 */
export function validateAll({ issues, readings, quotes }, cssText = null) {
  const errors = [];

  // 1. Readings doğrulaması
  const readingIds = new Set();
  for (const [index, reading] of readings.entries()) {
    const tag = `readings[${index}] (${reading.id ?? "adsız"})`;
    if (!reading.id || !/^[a-z0-9-]+$/.test(reading.id)) {
      errors.push(`${tag}: geçersiz veya boş id.`);
    } else if (readingIds.has(reading.id)) {
      errors.push(`${tag}: yinelenen id (${reading.id}).`);
    }
    readingIds.add(reading.id);

    for (const field of ["author", "work", "genre", "passage", "note"]) {
      if (!String(reading[field] ?? "").trim()) {
        errors.push(`${tag}: "${field}" alanı boş.`);
      }
    }
    if (!VALID_PERIODS.has(reading.period)) {
      errors.push(`${tag}: geçersiz period (${reading.period}).`);
    }
    if (!isValidHttpsUrl(reading.url)) {
      errors.push(`${tag}: geçersiz https URL (${reading.url}).`);
    }
  }

  // 2. Quotes doğrulaması
  const quoteIds = new Set();
  for (const [index, quote] of quotes.entries()) {
    const tag = `quotes[${index}] (${quote.id ?? "adsız"})`;
    if (!quote.id || !/^[a-z0-9-]+$/.test(quote.id)) {
      errors.push(`${tag}: geçersiz veya boş id.`);
    } else if (quoteIds.has(quote.id)) {
      errors.push(`${tag}: yinelenen id (${quote.id}).`);
    }
    quoteIds.add(quote.id);

    for (const field of ["author", "work", "genre", "text", "reference"]) {
      if (!String(quote[field] ?? "").trim()) {
        errors.push(`${tag}: "${field}" alanı boş.`);
      }
    }
    if (!isValidHttpsUrl(quote.url)) {
      errors.push(`${tag}: geçersiz https URL (${quote.url}).`);
    }
  }

  // 3. Issues doğrulaması
  const issueDates = new Set();
  let previousDate = "";
  for (const [index, issue] of issues.entries()) {
    const tag = `issues[${index}] (${issue.date ?? "tarihsiz"})`;
    if (!isValidIsoDate(issue.date)) {
      errors.push(`${tag}: geçersiz tarih biçimi.`);
    } else {
      if (issueDates.has(issue.date)) errors.push(`${tag}: yinelenen tarih (${issue.date}).`);
      if (previousDate && issue.date <= previousDate) {
        errors.push(`${tag}: kronolojik sıra bozuk (${previousDate} sonrası ${issue.date}).`);
      }
      issueDates.add(issue.date);
      previousDate = issue.date;
    }

    if (!String(issue.theme ?? "").trim()) errors.push(`${tag}: "theme" alanı boş.`);
    if (!String(issue.text ?? "").trim()) errors.push(`${tag}: "text" alanı boş.`);
    if (issue.reading && !readingIds.has(issue.reading)) {
      errors.push(`${tag}: bilinmeyen reading referansı (${issue.reading}).`);
    }

    const excerpt = archiveExcerpt(issue);
    if (/[.,;:!?…]…$/.test(excerpt)) {
      errors.push(`${tag}: arşiv özeti çift noktalama üretiyor (${excerpt}).`);
    }
  }

  if (cssText !== null) {
    errors.push(...validateStylesheetContrast(cssText));
  }

  return errors;
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  const data = await loadData(DIST_DIR);
  const cssText = await readStylesheet(DIST_DIR);
  const errors = validateAll(data, cssText);

  if (errors.length) {
    console.error(`Doğrulama başarısız (${errors.length} hata):`);
    for (const err of errors) console.error(`- ${err}`);
    process.exitCode = 1;
  } else {
    console.log(
      `Doğrulama başarılı: ${data.issues.length} metin, ${data.readings.length} okuma notu, ${data.quotes.length} alıntı ve açık/koyu tema kontrastları geçerli.`,
    );
  }
}
