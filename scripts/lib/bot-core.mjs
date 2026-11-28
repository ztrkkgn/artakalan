import { normalizeSlug } from "../../dist/helpers.mjs";
import { checkSingleUrl } from "../check-links.mjs";
import { VALID_PERIODS, validateAll } from "../validate-data.mjs";
import { nextIssueDate } from "./data-io.mjs";

const GEMINI_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";

const PREFERRED_DOMAINS = [
  "tees.yesevi.edu.tr",
  "teis.yesevi.edu.tr",
  "kadineserleri.org",
  "ekitap.ktb.gov.tr",
  "ekitap.yek.gov.tr",
  "islamansiklopedisi.org.tr",
  "dergipark.org.tr",
  "yapikrediyayinlari.com.tr",
  "metiskitap.com",
  "iskultur.com.tr",
  "canyayinlari.com",
  "ogmmateryal.eba.gov.tr",
  "egazete.cumhuriyet.com.tr",
];

const ENTRY_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    reading: {
      type: "OBJECT",
      properties: {
        id: { type: "STRING" },
        author: { type: "STRING" },
        work: { type: "STRING" },
        period: {
          type: "STRING",
          enum: Array.from(VALID_PERIODS),
        },
        genre: { type: "STRING" },
        passage: { type: "STRING" },
        url: { type: "STRING" },
        note: { type: "STRING" },
      },
      required: ["id", "author", "work", "period", "genre", "passage", "url", "note"],
    },
    issue: {
      type: "OBJECT",
      properties: {
        theme: { type: "STRING" },
        title: { type: "STRING", nullable: true },
        text: { type: "STRING" },
        ending: { type: "STRING", nullable: true },
      },
      required: ["theme", "text"],
    },
    quote: {
      type: "OBJECT",
      nullable: true,
      properties: {
        id: { type: "STRING" },
        author: { type: "STRING" },
        work: { type: "STRING" },
        genre: { type: "STRING" },
        text: { type: "STRING" },
        reference: { type: "STRING" },
        url: { type: "STRING" },
      },
      required: ["id", "author", "work", "genre", "text", "reference", "url"],
    },
  },
  required: ["reading", "issue"],
};

/**
 * Düz tırnak ve kesmeleri Türkçe edebi tipografiye yaklaştırır.
 */
export function normalizeTurkishPunctuation(value) {
  if (typeof value !== "string") return value;
  return value
    .replace(/--/g, "—")
    .replace(/\.\.\./g, "…")
    .replace(/(^|[\s(\[—])"([^"\n]+)"/g, "$1“$2”")
    .replace(/([A-Za-zÇĞİÖŞÜçğıöşüÂÎÛâîû0-9])'([a-zçğıöşüâîû]+)/g, "$1’$2");
}

function uniqueId(base, existingIds) {
  const clean = normalizeSlug(base) || "yeni-kayit";
  if (!existingIds.has(clean)) return clean;
  let counter = 2;
  while (existingIds.has(`${clean}-${counter}`)) counter += 1;
  return `${clean}-${counter}`;
}

function summarizeDiversity(data) {
  const periodCounts = new Map(Array.from(VALID_PERIODS, period => [period, 0]));
  for (const reading of data.readings) {
    if (periodCounts.has(reading.period)) {
      periodCounts.set(reading.period, periodCounts.get(reading.period) + 1);
    }
  }
  const leastRepresentedPeriods = Array.from(periodCounts.entries())
    .sort((first, second) => first[1] - second[1])
    .slice(0, 3)
    .map(([period, count]) => `${period} (${count})`);

  const recentIssues = [...data.issues]
    .sort((first, second) => second.date.localeCompare(first.date))
    .slice(0, 5)
    .map(issue => ({
      date: issue.date,
      theme: issue.theme,
      hasTitle: Boolean(issue.title),
      hasDialogue: issue.text.includes("—"),
      length: issue.text.length + (issue.ending?.length ?? 0),
    }));

  return { leastRepresentedPeriods, recentIssues };
}

function buildResearchPrompt({ mode, targetReading, topic, includeQuote, data }) {
  const { leastRepresentedPeriods, recentIssues } = summarizeDiversity(data);
  const existingWorks = data.readings
    .map(reading => `- ${reading.author}: ${reading.work}`)
    .join("\n");

  if (mode === "existing" && targetReading) {
    return [
      "Görev: Artakalan edebiyat günlüğü için aşağıdaki mevcut okuma notunu ve kaynağını Google Search ile incele.",
      `Yazar: ${targetReading.author}`,
      `Eser: ${targetReading.work}`,
      `Dönem / Tür: ${targetReading.period} / ${targetReading.genre}`,
      `Okunan bölüm: ${targetReading.passage}`,
      `Mevcut okuma notu: ${targetReading.note}`,
      `Kaynak URL: ${targetReading.url}`,
      "",
      "Bu eserin üslubu, anlatım tekniği ve seçilen pasaj hakkında doğrulanmış ayrıntıları topla.",
      includeQuote
        ? "Eğer doğrudan kaynakta veya güvenilir dijital arşivde birebir doğrulanabilen kısa bir cümle/beyit varsa tam künyesi ve URL'siyle not et; birebir doğrulayamıyorsan alıntı önerme."
        : "Bu çalıştırmada alıntı gerekmiyor.",
    ].join("\n");
  }

  return [
    "Görev: Artakalan edebiyat günlüğü için Türk edebiyatından yeni bir eser (veya tarihsel metin/şiir/öykü/oyun/mektup) araştır.",
    `Öncelikli kaynak alan adları: ${PREFERRED_DOMAINS.join(", ")}`,
    `Öncelik verilecek az temsil edilen dönemler: ${leastRepresentedPeriods.join(", ")}`,
    topic ? `Kullanıcı konu yönlendirmesi: ${topic}` : "Konu yönlendirmesi yok; edebi çeşitlilik gözet.",
    "",
    "Zaten işlenmiş eserler (bunları tekrar seçme):",
    existingWorks,
    "",
    "Son 5 yayın profili (biçim ve uzunluğu çeşitlendirmek için):",
    JSON.stringify(recentIssues, null, 2),
    "",
    "Araştırma çıktısında şunları netleştir:",
    "1) Yazar, eser adı, dönem, tür ve okunan belirli bölüm/pasaj bilgisi.",
    "2) Eserde gözlemlenen somut bir anlatım tercihi (bakış açısı, ses geçişi, tekrar, nesne kullanımı, mekân kadrajı vb.).",
    "3) Google Search üzerinden doğrudan erişilen geçerli HTTPS kaynak URL'si.",
    includeQuote
      ? "4) Yalnızca kaynakta birebir yer alan kısa bir cümle/beyit ve sayfa/baskı künyesi bulunabiliyorsa bunu da aktar; tahmin yürütme."
      : "4) Bu çalıştırmada alıntı gerekmiyor.",
  ].join("\n");
}

function buildGenerationPrompt({
  mode,
  targetReading,
  researchText,
  verifiedUrls,
  includeQuote,
  data,
}) {
  const { recentIssues } = summarizeDiversity(data);
  const sampleIssues = [...data.issues]
    .filter(issue => issue.reading)
    .slice(-4)
    .map(issue => ({
      theme: issue.theme,
      title: issue.title ?? null,
      text: issue.text,
      ending: issue.ending ?? null,
    }));

  const sampleReadings = data.readings.slice(-3).map(reading => ({
    id: reading.id,
    author: reading.author,
    work: reading.work,
    period: reading.period,
    genre: reading.genre,
    passage: reading.passage,
    url: reading.url,
    note: reading.note,
  }));

  const shouldUseShort = recentIssues[0]?.length > 260;

  return [
    "Sen 'Artakalan' edebiyat günlüğünün yazar ve araştırmacısısın.",
    "Üslup kuralları:",
    "- Özgün metin (issue) günümüz Türkçesinde somut bir sahne kurar: kişilerin ilişkisi, yaptıkları iş ve gündelik nesneler sahneyi biçimlendirir.",
    "- Büyük laflar, didaktik özetler, yapay şiirsellik veya klişe metaforlar kullanma; göster, anlatma.",
    `- Çeşitlilik: Son yayınlar ${JSON.stringify(recentIssues)}. ${shouldUseShort ? "Bu kez 1-3 cümlelik yoğun, başlıksız kısa bir sahne (veya vurucu bir ending cümlesi) yaz." : "Anlatıcıyı, uzunluğu veya diyalog/başlık kullanımını önceki günlerden farklılaştır."}`,
    "- Okuma notu (reading.note): 2-3 cümle, teknik ve gözleme dayalı, 3. tekil anlatım; eserdeki somut anlatım tercihini açıklar.",
    "- URL KURALI: reading.url (ve varsa quote.url) YALNIZCA aşağıdaki doğrulanmış URL listesinden seçilebilir; listede olmayan tek bir URL bile uydurma.",
    includeQuote
      ? "- quote ALANI: Yalnızca araştırma notunda birebir metni, sayfa/baskı bilgisi ve doğrulanmış URL'si kesin olarak bulunan bir pasaj varsa doldur; en ufak şüphede quote: null döndür."
      : "- quote ALANI: Bu çalıştırmada quote kesinlikle null olmalı.",
    mode === "existing" && targetReading
      ? `- MOD=existing: reading alanını mevcut kayda sadık kalarak şu nesneyle aynı tut: ${JSON.stringify(targetReading)}`
      : "",
    "",
    "Örnek Okuma Notları:",
    JSON.stringify(sampleReadings, null, 2),
    "",
    "Örnek Artakalan Metinleri:",
    JSON.stringify(sampleIssues, null, 2),
    "",
    "Doğrulanmış URL Listesi:",
    verifiedUrls.map(url => `- ${url}`).join("\n"),
    "",
    "Araştırma Bulguları:",
    researchText,
  ].filter(Boolean).join("\n");
}

async function callGemini({ apiKey, model, body, fetchImpl }) {
  const url = `${GEMINI_ENDPOINT}/${encodeURIComponent(model)}:generateContent`;
  const response = await fetchImpl(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => "");
    throw new Error(`Gemini API hatası (${response.status}): ${errorText.slice(0, 400)}`);
  }

  return response.json();
}

function extractCandidateText(payload) {
  const parts = payload?.candidates?.[0]?.content?.parts ?? [];
  return parts.map(part => part.text ?? "").join("\n").trim();
}

function extractGroundingUrls(payload) {
  const urls = [];
  const chunks = payload?.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  for (const chunk of chunks) {
    if (chunk?.web?.uri) urls.push(chunk.web.uri);
  }
  const text = extractCandidateText(payload);
  for (const match of text.matchAll(/https:\/\/[^\s)"'<>]+/g)) {
    urls.push(match[0].replace(/[.,;:]+$/, ""));
  }
  return Array.from(new Set(urls));
}

async function resolveAndVerifyUrls(candidateUrls, { skipUrlVerify, fetchImpl }) {
  const resolved = new Set();
  for (const rawUrl of candidateUrls) {
    if (!rawUrl.startsWith("https://")) continue;
    if (skipUrlVerify) {
      if (!rawUrl.includes("vertexaisearch.cloud.google.com/grounding-api-redirect")) {
        resolved.add(rawUrl);
      }
      continue;
    }
    const result = await checkSingleUrl(rawUrl, fetchImpl);
    if (
      result.ok
      && result.finalUrl?.startsWith("https://")
      && !result.finalUrl.includes("vertexaisearch.cloud.google.com/grounding-api-redirect")
    ) {
      resolved.add(result.finalUrl);
    }
  }
  return Array.from(resolved);
}

/**
 * Tek bir yeni içerik paketi (okuma notu + günlük metin + opsiyonel alıntı) üretir.
 */
export async function generateSingleEntry({
  apiKey,
  model = "gemini-2.5-flash",
  mode = "research",
  topic = "",
  includeQuote = true,
  targetDate,
  data,
  skipUrlVerify = false,
  fetchImpl = fetch,
}) {
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY ortam değişkeni tanımlı değil.");
  }

  const usedReadingIds = new Set(data.issues.map(issue => issue.reading).filter(Boolean));
  let targetReading = null;
  if (mode === "existing") {
    targetReading = data.readings.find(reading => !usedReadingIds.has(reading.id));
    if (!targetReading) {
      throw new Error("Metne bağlanmamış bekleyen okuma notu kalmadı; 'research' modunu kullanın.");
    }
  }

  // Aşama 1: Google Search grounding ile araştırma
  const researchPayload = await callGemini({
    apiKey,
    model,
    fetchImpl,
    body: {
      contents: [
        {
          role: "user",
          parts: [{
            text: buildResearchPrompt({ mode, targetReading, topic, includeQuote, data }),
          }],
        },
      ],
      tools: [{ google_search: {} }],
    },
  });

  const researchText = extractCandidateText(researchPayload);
  const rawUrls = extractGroundingUrls(researchPayload);
  if (targetReading?.url) rawUrls.unshift(targetReading.url);

  const verifiedUrls = await resolveAndVerifyUrls(rawUrls, { skipUrlVerify, fetchImpl });
  if (!verifiedUrls.length) {
    throw new Error("Aşama 1 sonucunda erişilebilir ve doğrulanmış bir HTTPS kaynak URL'si bulunamadı.");
  }

  // Aşama 2: Yapısal JSON üretimi
  const generationPayload = await callGemini({
    apiKey,
    model,
    fetchImpl,
    body: {
      contents: [
        {
          role: "user",
          parts: [{
            text: buildGenerationPrompt({
              mode,
              targetReading,
              researchText,
              verifiedUrls,
              includeQuote,
              data,
            }),
          }],
        },
      ],
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: ENTRY_RESPONSE_SCHEMA,
        temperature: 0.75,
      },
    },
  });

  const rawJson = extractCandidateText(generationPayload);
  let parsed;
  try {
    parsed = JSON.parse(rawJson);
  } catch (error) {
    throw new Error(`Gemini JSON çıktısı ayrıştırılamadı: ${error.message}`);
  }

  const verifiedSet = new Set(verifiedUrls);
  const existingReadingIds = new Set(data.readings.map(item => item.id));
  const existingQuoteIds = new Set(data.quotes.map(item => item.id));

  let reading;
  if (mode === "existing" && targetReading) {
    reading = { ...targetReading };
  } else {
    const candidateReading = parsed.reading;
    if (!verifiedSet.has(candidateReading.url)) {
      throw new Error(`Üretilen okuma notu URL'si doğrulanmış kaynaklar arasında değil: ${candidateReading.url}`);
    }
    reading = {
      id: uniqueId(candidateReading.id || `${candidateReading.author}-${candidateReading.work}`, existingReadingIds),
      author: normalizeTurkishPunctuation(candidateReading.author.trim()),
      work: normalizeTurkishPunctuation(candidateReading.work.trim()),
      period: candidateReading.period,
      genre: candidateReading.genre.trim(),
      passage: normalizeTurkishPunctuation(candidateReading.passage.trim()),
      url: candidateReading.url,
      note: normalizeTurkishPunctuation(candidateReading.note.trim()),
    };
  }

  const issue = {
    date: targetDate,
    theme: normalizeTurkishPunctuation(parsed.issue.theme.trim()),
    ...(parsed.issue.title?.trim()
      ? { title: normalizeTurkishPunctuation(parsed.issue.title.trim()) }
      : {}),
    text: normalizeTurkishPunctuation(parsed.issue.text.trim()),
    ...(parsed.issue.ending?.trim()
      ? { ending: normalizeTurkishPunctuation(parsed.issue.ending.trim()) }
      : {}),
    reading: reading.id,
  };

  let quote = null;
  if (includeQuote && parsed.quote && verifiedSet.has(parsed.quote.url)) {
    quote = {
      id: uniqueId(parsed.quote.id || `${parsed.quote.author}-${parsed.quote.work}`, existingQuoteIds),
      author: normalizeTurkishPunctuation(parsed.quote.author.trim()),
      work: normalizeTurkishPunctuation(parsed.quote.work.trim()),
      genre: parsed.quote.genre.trim(),
      text: normalizeTurkishPunctuation(parsed.quote.text.trim()),
      reference: normalizeTurkishPunctuation(parsed.quote.reference.trim()),
      url: parsed.quote.url,
    };
  }

  return {
    mode,
    reading,
    isNewReading: mode !== "existing",
    issue,
    quote,
    verifiedUrls,
    searchQueries: researchPayload?.candidates?.[0]?.groundingMetadata?.webSearchQueries ?? [],
  };
}

/**
 * Birden çok gün için sıralı içerik üretir ve bütünlük doğrulaması yapar.
 */
export async function runBotPipeline({
  apiKey,
  model = "gemini-2.5-flash",
  mode = "research",
  count = 1,
  startDate,
  topic = "",
  includeQuote = true,
  skipUrlVerify = false,
  data,
  fetchImpl = fetch,
}) {
  const working = {
    issues: data.issues.map(item => ({ ...item })),
    readings: data.readings.map(item => ({ ...item })),
    quotes: data.quotes.map(item => ({ ...item })),
  };

  const created = [];
  let cursorDate = startDate || nextIssueDate(working.issues, data.istanbulDate());

  for (let index = 0; index < count; index += 1) {
    while (working.issues.some(item => item.date === cursorDate)) {
      cursorDate = nextIssueDate([{ date: cursorDate }], cursorDate);
    }

    const result = await generateSingleEntry({
      apiKey,
      model,
      mode,
      topic,
      includeQuote,
      targetDate: cursorDate,
      data: { ...working, istanbulDate: data.istanbulDate },
      skipUrlVerify,
      fetchImpl,
    });

    if (result.isNewReading) working.readings.unshift(result.reading);
    working.issues.push(result.issue);
    if (result.quote) working.quotes.unshift(result.quote);
    created.push(result);
    cursorDate = nextIssueDate([{ date: cursorDate }], cursorDate);
  }

  const validationErrors = validateAll(working, null);
  if (validationErrors.length) {
    throw new Error(`Üretilen veriler doğrulamadan geçemedi:\n${validationErrors.join("\n")}`);
  }

  return { updatedData: working, created };
}
