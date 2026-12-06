import { execFileSync } from "node:child_process";
import { appendFile, mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { issueOn, istanbulDate } from "../dist/issues.mjs";
import { defaultSiteUrl } from "./feed-xml.mjs";
import {
  formatIssueTweets,
  postTweetThread,
  readXAuth,
  refreshOAuth2Token,
  tweetWeightedLength,
  X_HANDLE,
} from "./x-tweet.mjs";

function parseBool(value, fallback = false) {
  if (value === undefined || value === null || value === "") return fallback;
  const normalized = String(value).trim().toLowerCase();
  if (["1", "true", "yes", "evet", "on"].includes(normalized)) return true;
  if (["0", "false", "no", "hayir", "hayır", "off"].includes(normalized)) return false;
  return fallback;
}

function parseArgs(argv = []) {
  const readValue = flag => {
    const index = argv.indexOf(flag);
    if (index < 0) return undefined;
    const value = argv[index + 1];
    return typeof value === "string" && value.trim() && !value.startsWith("--") ? value.trim() : undefined;
  };
  const hasFlag = flag => argv.includes(flag);

  const includeLinkFlag = hasFlag("--include-link")
    ? true
    : hasFlag("--no-link")
      ? false
      : parseBool(process.env.X_INCLUDE_LINK, false);

  return {
    date: readValue("--date") || istanbulDate(),
    siteUrl: readValue("--base-url") || process.env.ARTAKALAN_SITE_URL || defaultSiteUrl,
    handle: (readValue("--handle") || process.env.X_HANDLE || X_HANDLE).replace(/^@/, ""),
    stateFile: readValue("--state-file") || "",
    refreshTokenFile: readValue("--refresh-token-file") || "",
    includeLink: includeLinkFlag,
    dryRun: hasFlag("--dry-run") || parseBool(process.env.X_DRY_RUN, false),
    skipIfUnconfigured: hasFlag("--skip-if-unconfigured"),
    requireRotationSink: hasFlag("--require-rotation-sink"),
  };
}

function buildSummaryMarkdown({ date, issue, tweets, handle, mode, posted = [], missing = [], note = "" }) {
  const lines = [
    `## Artakalan — Günlük X Paylaşımı (@${handle})`,
    `- Tarih (İstanbul): **${date}**`,
    `- Kaynak: **${issue.generated ? "Otomatik günlük üretim" : "Editoryal takvim"}**${issue.title ? ` — *${issue.title}*` : ""}`,
    `- Tweet sayısı: **${tweets.length}**${tweets.length > 1 ? " (zincir)" : ""}`,
    `- Durum: **${mode}**`,
  ];

  if (missing.length > 0) {
    lines.push(`- Eksik GitHub Secrets: \`${missing.join("`, `")}\``);
  }
  if (note) {
    lines.push(`- Not: ${note}`);
  }

  if (posted.length > 0) {
    lines.push("", "### Yayımlanan Gönderiler");
    for (let index = 0; index < posted.length; index++) {
      lines.push(`${index + 1}. ${posted[index].url}`);
    }
  }

  lines.push("", "### Metin Önizlemesi");
  for (let index = 0; index < tweets.length; index++) {
    const weight = tweetWeightedLength(tweets[index]);
    lines.push(`#### Tweet ${index + 1}/${tweets.length} (${weight}/280)`, "```text", tweets[index], "```");
  }

  return `${lines.join("\n")}\n`;
}

async function writeGithubOutput(key, value) {
  if (process.env.GITHUB_OUTPUT) {
    await appendFile(process.env.GITHUB_OUTPUT, `${key}=${value}\n`, "utf8");
  }
}

async function writeSummary(markdown) {
  if (process.env.GITHUB_STEP_SUMMARY) {
    await appendFile(process.env.GITHUB_STEP_SUMMARY, markdown, "utf8");
  }
}

async function persistRotatedRefreshToken(newRefreshToken, { ghSecretsToken, repository, refreshTokenFile }) {
  if (!newRefreshToken) return;

  if (ghSecretsToken && repository) {
    execFileSync("gh", ["secret", "set", "X_REFRESH_TOKEN", "--repo", repository], {
      input: newRefreshToken,
      env: { ...process.env, GH_TOKEN: ghSecretsToken },
      stdio: ["pipe", "pipe", "pipe"],
    });
    console.log("Yeni X_REFRESH_TOKEN GitHub Secrets üzerinde güvenle güncellendi.");
    return;
  }

  if (refreshTokenFile) {
    await mkdir(dirname(refreshTokenFile), { recursive: true });
    await writeFile(refreshTokenFile, `${newRefreshToken}\n`, { encoding: "utf8", mode: 0o600 });
    console.log(`Yeni X_REFRESH_TOKEN yerel dosyaya yazıldı: ${refreshTokenFile}`);
    return;
  }

  console.warn("Uyarı: Yeni X_REFRESH_TOKEN döndürüldü ancak kalıcı saklama hedefi (GH_SECRETS_TOKEN veya --refresh-token-file) tanımlı değil.");
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const issue = issueOn(options.date);
  if (!issue) {
    throw new Error(`Bu tarih için yayımlanacak Artakalan metni bulunamadı: ${options.date}`);
  }

  const tweets = formatIssueTweets(issue, {
    includeLink: options.includeLink,
    siteUrl: options.siteUrl,
  });

  console.log(`Artakalan X paylaşımı hazırlandı (@${options.handle}, tarih: ${options.date}, ${tweets.length} tweet).`);
  for (let index = 0; index < tweets.length; index++) {
    const weight = tweetWeightedLength(tweets[index]);
    console.log(`\n--- Tweet ${index + 1}/${tweets.length} (${weight}/280) ---\n${tweets[index]}`);
  }

  if (options.dryRun) {
    console.log("\n[dry-run] X API isteği gönderilmedi.");
    await writeGithubOutput("posted", "false");
    await writeSummary(buildSummaryMarkdown({
      date: options.date,
      issue,
      tweets,
      handle: options.handle,
      mode: "Önizleme (dry-run — gönderilmedi)",
    }));
    return;
  }

  const auth = readXAuth(process.env);
  if (!auth.mode) {
    const message = `Eksik X API sırları: ${auth.missing.join(", ")}. GitHub Repository Settings → Secrets and variables → Actions bölümünden ekleyin.`;
    await writeGithubOutput("posted", "false");
    await writeSummary(buildSummaryMarkdown({
      date: options.date,
      issue,
      tweets,
      handle: options.handle,
      mode: "Atlandı (X API sırları henüz tanımlı değil)",
      missing: auth.missing,
    }));

    if (options.skipIfUnconfigured) {
      console.log(`\n::notice::${message}`);
      return;
    }
    throw new Error(message);
  }

  const ghSecretsToken = String(process.env.GH_SECRETS_TOKEN ?? "").trim();
  const repository = String(process.env.GITHUB_REPOSITORY ?? "").trim();
  const hasRotationSink = Boolean((ghSecretsToken && repository) || options.refreshTokenFile);

  let postOptions;
  if (auth.mode === "oauth2-refresh") {
    if (options.requireRotationSink && !hasRotationSink) {
      const message = "OAuth 2.0 refresh_token tek kullanımlıktır; mevcut X_REFRESH_TOKEN'ı kaybetmemek için Secrets: Read and write izinli GH_SECRETS_TOKEN sırrı eklenene kadar paylaşım durduruldu.";
      await writeGithubOutput("posted", "false");
      await writeSummary(buildSummaryMarkdown({
        date: options.date,
        issue,
        tweets,
        handle: options.handle,
        mode: "Atlandı (GH_SECRETS_TOKEN tanımlı değil)",
        missing: ["GH_SECRETS_TOKEN"],
        note: message,
      }));
      if (options.skipIfUnconfigured) {
        console.log(`\n::notice::${message}`);
        return;
      }
      throw new Error(message);
    }

    const tokenSet = await refreshOAuth2Token(auth.credentials);
    await persistRotatedRefreshToken(tokenSet.refreshToken, {
      ghSecretsToken,
      repository,
      refreshTokenFile: options.refreshTokenFile,
    });
    postOptions = { bearerToken: tokenSet.accessToken, handle: options.handle };
  } else if (auth.mode === "oauth2-token") {
    postOptions = { bearerToken: auth.credentials.accessToken, handle: options.handle };
  } else {
    postOptions = { credentials: auth.credentials, handle: options.handle };
  }

  const result = await postTweetThread(tweets, postOptions);

  console.log("\nX üzerinde paylaşıldı:");
  for (const item of result.tweets) {
    console.log(`- ${item.url}`);
  }

  if (options.stateFile) {
    await mkdir(dirname(options.stateFile), { recursive: true });
    await writeFile(
      options.stateFile,
      JSON.stringify({
        date: options.date,
        handle: result.handle,
        postedAt: new Date().toISOString(),
        tweets: result.tweets,
      }, null, 2),
      "utf8",
    );
  }

  await writeGithubOutput("posted", "true");
  await writeSummary(buildSummaryMarkdown({
    date: options.date,
    issue,
    tweets,
    handle: result.handle,
    mode: "Yayımlandı",
    posted: result.tweets,
  }));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  await main();
}
