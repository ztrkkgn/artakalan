import { createHmac, randomBytes } from "node:crypto";
import { issueText } from "../dist/helpers.mjs";
import { defaultSiteUrl } from "./feed-xml.mjs";

export const X_HANDLE = "edebiyatartakal";
export const X_PROFILE_URL = `https://x.com/${X_HANDLE}`;
export const X_TWEETS_ENDPOINT = "https://api.x.com/2/tweets";
export const MAX_TWEET_LENGTH = 280;
export const X_URL_WEIGHT = 23;
export const REQUIRED_X_ENV_VARS = [
  "X_API_KEY",
  "X_API_SECRET",
  "X_ACCESS_TOKEN",
  "X_ACCESS_TOKEN_SECRET",
];

const turkishDateFormat = new Intl.DateTimeFormat("tr-TR", {
  timeZone: "UTC",
  day: "numeric",
  month: "long",
  year: "numeric",
});

const urlPattern = /https?:\/\/[^\s]+/giu;

export function formatTurkishDate(date = "") {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return "";
  const parsed = new Date(`${date}T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) ? "" : turkishDateFormat.format(parsed);
}

export function issuePermalink(date, siteUrl = defaultSiteUrl) {
  const base = siteUrl.endsWith("/") ? siteUrl : `${siteUrl}/`;
  return date ? `${base}?metin=${date}#metin` : base;
}

function codePointWeight(codePoint) {
  if (
    codePoint <= 0x10ff
    || (codePoint >= 0x2000 && codePoint <= 0x200d)
    || (codePoint >= 0x2010 && codePoint <= 0x201f)
    || (codePoint >= 0x2032 && codePoint <= 0x2037)
  ) {
    return 1;
  }
  return 2;
}

export function tweetWeightedLength(text = "") {
  const normalized = String(text).normalize("NFC");
  let weight = 0;
  let lastIndex = 0;
  urlPattern.lastIndex = 0;

  for (const match of normalized.matchAll(urlPattern)) {
    const start = match.index ?? 0;
    const before = normalized.slice(lastIndex, start);
    for (const char of before) weight += codePointWeight(char.codePointAt(0));
    weight += X_URL_WEIGHT;
    lastIndex = start + match[0].length;
  }

  const tail = normalized.slice(lastIndex);
  for (const char of tail) weight += codePointWeight(char.codePointAt(0));
  return weight;
}

function splitUnitsByCodePoints(text, limit) {
  const chunks = [];
  let current = "";
  for (const char of Array.from(text)) {
    const candidate = current + char;
    if (tweetWeightedLength(candidate) <= limit) {
      current = candidate;
    } else {
      if (current) chunks.push(current);
      current = char;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

function refineText(text, level) {
  if (level === 0 && text.includes("\n")) {
    const lines = text.split("\n").map(line => line.trim()).filter(Boolean);
    if (lines.length > 1) return { pieces: lines, innerJoiner: "\n", nextLevel: 1 };
  }
  if (level <= 1) {
    const sentences = text.split(/(?<=[.!?…][”"’')]*)[ \t]+/u).map(part => part.trim()).filter(Boolean);
    if (sentences.length > 1) return { pieces: sentences, innerJoiner: " ", nextLevel: 2 };
  }
  if (level <= 2) {
    const words = text.split(/[ \t]+/).filter(Boolean);
    if (words.length > 1) return { pieces: words, innerJoiner: " ", nextLevel: 3 };
  }
  return null;
}

function packParagraphs(title, paragraphs, limit) {
  const chunks = [];
  let current = title || "";

  const pushPiece = (piece, joiner, level) => {
    if (!piece) return;
    if (!current) {
      if (tweetWeightedLength(piece) <= limit) {
        current = piece;
        return;
      }
      const refined = refineText(piece, level);
      if (refined) {
        for (let index = 0; index < refined.pieces.length; index++) {
          pushPiece(refined.pieces[index], index === 0 ? "" : refined.innerJoiner, refined.nextLevel);
        }
        return;
      }
      const hardPieces = splitUnitsByCodePoints(piece, limit);
      for (const part of hardPieces) {
        if (current) chunks.push(current);
        current = part;
      }
      return;
    }

    const candidate = current + joiner + piece;
    if (tweetWeightedLength(candidate) <= limit) {
      current = candidate;
      return;
    }

    const mustKeepWithTitle = Boolean(title) && chunks.length === 0 && current === title;
    if (!mustKeepWithTitle && tweetWeightedLength(piece) <= limit) {
      chunks.push(current);
      current = piece;
      return;
    }

    const refined = refineText(piece, level);
    if (refined) {
      for (let index = 0; index < refined.pieces.length; index++) {
        pushPiece(
          refined.pieces[index],
          index === 0 ? joiner : refined.innerJoiner,
          refined.nextLevel,
        );
      }
      return;
    }

    if (!mustKeepWithTitle) {
      chunks.push(current);
      current = "";
      pushPiece(piece, "", 3);
      return;
    }

    const remainingBudget = Math.max(1, limit - tweetWeightedLength(current + joiner));
    const headParts = splitUnitsByCodePoints(piece, remainingBudget);
    current = current + joiner + headParts[0];
    chunks.push(current);
    current = "";
    const rest = piece.slice(headParts[0].length);
    if (rest) pushPiece(rest, "", 3);
  };

  for (let index = 0; index < paragraphs.length; index++) {
    const joiner = index === 0 ? (title ? "\n\n" : "") : "\n\n";
    pushPiece(paragraphs[index], joiner, 0);
  }
  if (current) chunks.push(current);
  return chunks;
}

function splitBalanced(text, headLimit, tailLimit, forbiddenHead = "") {
  const splitters = [
    /(\n{2,})/,
    /(\n+)/,
    /((?<=[.!?…][”"’')]*)\s+)/u,
    /(\s+)/,
  ];

  for (const splitter of splitters) {
    const tokens = text.split(splitter);
    if (tokens.length < 3) continue;

    let best = null;
    for (let index = 1; index < tokens.length; index += 2) {
      const head = tokens.slice(0, index).join("").trimEnd();
      const tail = tokens.slice(index + 1).join("").trimStart();
      if (!head || !tail) continue;
      if (forbiddenHead && head === forbiddenHead) continue;

      const headLen = tweetWeightedLength(head);
      const tailLen = tweetWeightedLength(tail);
      if (headLen <= headLimit && tailLen <= tailLimit) {
        const imbalance = Math.abs(headLen - tailLen);
        if (!best || imbalance < best.imbalance) {
          best = { head, tail, imbalance };
        }
      }
    }
    if (best) return [best.head, best.tail];
  }

  const chars = Array.from(text);
  let best = null;
  for (let index = 1; index < chars.length; index++) {
    const head = chars.slice(0, index).join("");
    const tail = chars.slice(index).join("");
    if (forbiddenHead && head === forbiddenHead) continue;
    const headLen = tweetWeightedLength(head);
    const tailLen = tweetWeightedLength(tail);
    if (headLen <= headLimit && tailLen <= tailLimit) {
      const imbalance = Math.abs(headLen - tailLen);
      if (!best || imbalance < best.imbalance) {
        best = { head, tail, imbalance };
      }
    }
  }
  if (best) return [best.head, best.tail];
  throw new Error("Metin verilen karakter sınırına bölünemedi.");
}

export function formatIssueTweets(issue, options = {}) {
  const {
    includeLink = false,
    siteUrl = defaultSiteUrl,
    maxLength = MAX_TWEET_LENGTH,
  } = options;

  const body = issueText(issue ?? {}).trim();
  if (!body) throw new Error("Paylaşılacak metin bulunamadı.");

  const title = issue?.title?.trim() ?? "";
  const formattedDate = formatTurkishDate(issue?.date);
  const credit = formattedDate ? `— Artakalan, ${formattedDate}` : "— Artakalan";
  const link = includeLink && issue?.date ? issuePermalink(issue.date, siteUrl) : "";
  const fullContent = title ? `${title}\n\n${body}` : body;

  const singleSuffixWithGap = link ? `\n\n${credit}\n${link}` : `\n\n${credit}`;
  const singleWithGap = `${fullContent}${singleSuffixWithGap}`;
  if (tweetWeightedLength(singleWithGap) <= maxLength) {
    return [singleWithGap];
  }

  const singleSuffixCompact = link ? `\n${credit}\n${link}` : `\n${credit}`;
  const singleCompact = `${fullContent}${singleSuffixCompact}`;
  if (tweetWeightedLength(singleCompact) <= maxLength) {
    return [singleCompact];
  }

  const paragraphs = body.split(/\n{2,}/).map(paragraph => paragraph.trim()).filter(Boolean);
  const nonFinalSuffix = (index, total) => `\n\n${index}/${total}`;
  const finalSuffix = total => (
    link ? `\n\n${credit} · ${total}/${total}\n${link}` : `\n\n${credit} · ${total}/${total}`
  );

  let estimatedTotal = 2;
  for (let attempt = 0; attempt < 6; attempt++) {
    const nonFinalLimit = maxLength - tweetWeightedLength(nonFinalSuffix(estimatedTotal, estimatedTotal));
    const finalLimit = maxLength - tweetWeightedLength(finalSuffix(estimatedTotal));
    if (nonFinalLimit < 10 || finalLimit < 10) {
      throw new Error("Tweet karakter sınırı alt bilgi için yetersiz.");
    }

    const chunks = packParagraphs(title, paragraphs, nonFinalLimit);
    if (chunks.length === 1 || tweetWeightedLength(chunks.at(-1)) > finalLimit) {
      const last = chunks.pop();
      const forbiddenHead = chunks.length === 0 ? title : "";
      const [head, tail] = splitBalanced(last, nonFinalLimit, finalLimit, forbiddenHead);
      chunks.push(head, tail);
    }

    const total = chunks.length;
    const rendered = chunks.map((chunk, index) => (
      index === total - 1
        ? `${chunk}${finalSuffix(total)}`
        : `${chunk}${nonFinalSuffix(index + 1, total)}`
    ));

    if (rendered.every(tweet => tweetWeightedLength(tweet) <= maxLength)) {
      return rendered;
    }
    estimatedTotal = Math.max(total + 1, estimatedTotal + 1);
  }

  throw new Error("Zincir tweetleri karakter sınırına sığdırılamadı.");
}

export function percentEncode(value = "") {
  return encodeURIComponent(String(value)).replace(
    /[!'()*]/g,
    char => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

export function readXCredentials(env = process.env) {
  const missing = REQUIRED_X_ENV_VARS.filter(name => !String(env?.[name] ?? "").trim());
  if (missing.length > 0) {
    return { credentials: null, missing };
  }
  return {
    credentials: {
      apiKey: String(env.X_API_KEY).trim(),
      apiSecret: String(env.X_API_SECRET).trim(),
      accessToken: String(env.X_ACCESS_TOKEN).trim(),
      accessTokenSecret: String(env.X_ACCESS_TOKEN_SECRET).trim(),
    },
    missing: [],
  };
}

export function buildOAuth1Header({
  method = "POST",
  url,
  credentials,
  timestamp = String(Math.floor(Date.now() / 1000)),
  nonce = randomBytes(16).toString("hex"),
}) {
  const parsed = new URL(url);
  const baseUrl = `${parsed.origin}${parsed.pathname}`;
  const oauthParams = {
    oauth_consumer_key: credentials.apiKey,
    oauth_nonce: String(nonce),
    oauth_signature_method: "HMAC-SHA1",
    oauth_timestamp: String(timestamp),
    oauth_token: credentials.accessToken,
    oauth_version: "1.0",
  };

  const signaturePairs = [];
  for (const [key, value] of parsed.searchParams.entries()) {
    signaturePairs.push([percentEncode(key), percentEncode(value)]);
  }
  for (const [key, value] of Object.entries(oauthParams)) {
    signaturePairs.push([percentEncode(key), percentEncode(value)]);
  }

  signaturePairs.sort((first, second) => {
    if (first[0] !== second[0]) return first[0] < second[0] ? -1 : 1;
    if (first[1] !== second[1]) return first[1] < second[1] ? -1 : 1;
    return 0;
  });

  const parameterString = signaturePairs.map(([key, value]) => `${key}=${value}`).join("&");
  const signatureBaseString = [
    method.toUpperCase(),
    percentEncode(baseUrl),
    percentEncode(parameterString),
  ].join("&");

  const signingKey = `${percentEncode(credentials.apiSecret)}&${percentEncode(credentials.accessTokenSecret)}`;
  const signature = createHmac("sha1", signingKey).update(signatureBaseString).digest("base64");

  const headerEntries = Object.entries({ ...oauthParams, oauth_signature: signature })
    .sort(([first], [second]) => (first < second ? -1 : first > second ? 1 : 0))
    .map(([key, value]) => `${percentEncode(key)}="${percentEncode(value)}"`);

  return `OAuth ${headerEntries.join(", ")}`;
}

function summarizeXError(status, payload, rawBody) {
  const detail = payload?.detail || payload?.title || payload?.errors?.[0]?.message || rawBody || "Bilinmeyen hata";
  return `X API isteği başarısız oldu (HTTP ${status}): ${detail}`;
}

export async function postTweet({
  text,
  replyToId = "",
  credentials,
  endpoint = X_TWEETS_ENDPOINT,
  fetchImpl = fetch,
  timestamp,
  nonce,
}) {
  const body = replyToId
    ? { text, reply: { in_reply_to_tweet_id: String(replyToId) } }
    : { text };

  const authorization = buildOAuth1Header({
    method: "POST",
    url: endpoint,
    credentials,
    timestamp,
    nonce,
  });

  const response = await fetchImpl(endpoint, {
    method: "POST",
    headers: {
      Authorization: authorization,
      "Content-Type": "application/json",
      "User-Agent": "ArtakalanXBot/1.0 (+https://ztrkkgn.github.io/artakalan/)",
    },
    body: JSON.stringify(body),
  });

  const rawBody = await response.text();
  let payload = null;
  try {
    payload = rawBody ? JSON.parse(rawBody) : null;
  } catch {}

  if (!response.ok) {
    const error = new Error(summarizeXError(response.status, payload, rawBody));
    error.status = response.status;
    error.isDuplicate = response.status === 403 && /duplicate/i.test(`${payload?.detail ?? ""} ${rawBody}`);
    throw error;
  }

  const id = payload?.data?.id;
  if (!id) {
    throw new Error("X API yanıtında gönderi kimliği (data.id) bulunamadı.");
  }

  return { id: String(id), text: payload?.data?.text ?? text };
}

export async function postTweetThread(tweets, options = {}) {
  const {
    credentials,
    handle = X_HANDLE,
    endpoint = X_TWEETS_ENDPOINT,
    fetchImpl = fetch,
    delayMs = 1000,
    sleepImpl = ms => new Promise(resolve => setTimeout(resolve, ms)),
  } = options;

  if (!Array.isArray(tweets) || tweets.length === 0) {
    throw new Error("Gönderilecek tweet listesi boş.");
  }

  const cleanHandle = String(handle || X_HANDLE).replace(/^@/, "");
  const posted = [];

  for (let index = 0; index < tweets.length; index++) {
    const replyToId = index > 0 ? posted[index - 1].id : "";
    try {
      const result = await postTweet({
        text: tweets[index],
        replyToId,
        credentials,
        endpoint,
        fetchImpl,
      });
      posted.push({
        id: result.id,
        text: result.text,
        url: `https://x.com/${cleanHandle}/status/${result.id}`,
      });
    } catch (error) {
      error.posted = posted;
      throw error;
    }

    if (index < tweets.length - 1 && delayMs > 0) {
      await sleepImpl(delayMs);
    }
  }

  return { handle: cleanHandle, tweets: posted };
}
