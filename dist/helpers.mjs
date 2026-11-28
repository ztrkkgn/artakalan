/**
 * Saf yardımcı fonksiyonlar; tarayıcı ve Node.js ortamlarında paylaşılır.
 */

const SLUG_MAP = new Map([
  ["ç", "c"], ["Ç", "c"],
  ["ğ", "g"], ["Ğ", "g"],
  ["ı", "i"], ["I", "i"],
  ["i", "i"], ["İ", "i"],
  ["ö", "o"], ["Ö", "o"],
  ["ş", "s"], ["Ş", "s"],
  ["ü", "u"], ["Ü", "u"],
  ["â", "a"], ["Â", "a"],
  ["î", "i"], ["Î", "i"],
  ["û", "u"], ["Û", "u"],
]);

/**
 * Bir günlük metnin tam gövdesini döndürür.
 * @param {{ text: string, ending?: string }} issue
 */
export function issueText(issue) {
  return issue.ending ? `${issue.text} ${issue.ending}` : issue.text;
}

/**
 * Arşiv listesi için çift noktalama üretmeyen kısa kesit döndürür.
 * @param {{ text: string, ending?: string }} issue
 * @param {number} [limit=185]
 */
export function archiveExcerpt(issue, limit = 185) {
  const [first, second] = issueText(issue).split("\n\n", 2);
  const opening = first.replace(/\s+/g, " ").trim();
  if (opening.length > limit) {
    const sliced = opening.slice(0, limit).replace(/\s+\S*$/, "");
    const clean = (sliced || opening.slice(0, limit)).replace(/[,.;:!?…\s]+$/, "");
    return `${clean}…`;
  }
  if (second === undefined) return opening;
  const clean = opening.replace(/[,.;:!?…\s]+$/, "");
  return `${clean}…`;
}

/**
 * Metnin uzunluğuna ve satır yapısına göre tipografi kademesini belirler.
 * @param {{ text: string, ending?: string }} issue
 * @returns {"short" | "medium" | "long"}
 */
export function issueLengthTier(issue) {
  const full = issueText(issue);
  if (full.length > 280 || issue.text.includes("\n\n") || issue.text.split("\n").length >= 4) {
    return "long";
  }
  if (full.length > 160 || issue.text.includes("\n")) {
    return "medium";
  }
  return "short";
}

/**
 * YYYY-MM-DD tarihinden deterministik bir günlük alıntı indeksi üretir.
 * @param {string} dateStr
 * @param {number} totalQuotes
 */
export function dailyQuoteIndex(dateStr, totalQuotes) {
  if (!Number.isInteger(totalQuotes) || totalQuotes <= 0) return -1;
  let hash = 0;
  for (let i = 0; i < dateStr.length; i += 1) {
    hash = (hash * 31 + dateStr.charCodeAt(i)) >>> 0;
  }
  return hash % totalQuotes;
}

/**
 * URL'nin doğrudan PDF veya indirme bağlantısı olup olmadığını kontrol eder.
 * @param {string} url
 */
export function isPdfOrDownloadUrl(url) {
  return /\.pdf($|[?#])|\/download($|[?#])/i.test(String(url ?? ""));
}

/**
 * Türkçe karakterleri ASCII karşılıklarına dönüştürerek kebab-case slug üretir.
 * @param {string} text
 */
export function normalizeSlug(text) {
  return String(text ?? "")
    .split("")
    .map(ch => SLUG_MAP.get(ch) ?? ch)
    .join("")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Kopyalanacak günlük metni ve kaynağını biçimlendirir.
 * @param {{ title?: string, text: string, ending?: string }} issue
 * @param {string} formattedDate
 */
export function formatIssueCopyText(issue, formattedDate) {
  const body = [issue.title, issueText(issue)].filter(Boolean).join("\n\n");
  const separator = issue.text.includes("\n") ? "\n\n" : "\n";
  return `${body}${separator}— Artakalan, ${formattedDate}`;
}
