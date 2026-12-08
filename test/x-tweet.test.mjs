import assert from "node:assert/strict";
import test from "node:test";
import { dateFromDay, firstGeneratedDay } from "../dist/generator.mjs";
import { issueText } from "../dist/helpers.mjs";
import { issueOn, issues } from "../dist/issues.mjs";
import {
  buildOAuth1Header,
  DAILY_POST_EARLY_WAIT_MINUTES,
  DAILY_POST_TARGET_HOUR_TRT,
  evaluateIstanbulPostWindow,
  formatIssueTweets,
  formatTurkishDate,
  issuePermalink,
  istanbulClock,
  MAX_TWEET_LENGTH,
  percentEncode,
  postTweetThread,
  readXAuth,
  readXCredentials,
  refreshOAuth2Token,
  tweetWeightedLength,
  X_HANDLE,
  X_OAUTH2_TOKEN_ENDPOINT,
  X_TWEETS_ENDPOINT,
  X_URL_WEIGHT,
} from "../scripts/x-tweet.mjs";

function stripTweetSuffix(tweet, index, total, issue, includeLink) {
  const formattedDate = formatTurkishDate(issue.date);
  const credit = formattedDate ? `— Artakalan, ${formattedDate}` : "— Artakalan";
  const link = includeLink && issue.date ? issuePermalink(issue.date) : "";

  if (total === 1) {
    const suffixWithGap = link ? `\n\n${credit}\n${link}` : `\n\n${credit}`;
    const suffixCompact = link ? `\n${credit}\n${link}` : `\n${credit}`;
    if (tweet.endsWith(suffixWithGap)) return tweet.slice(0, -suffixWithGap.length);
    if (tweet.endsWith(suffixCompact)) return tweet.slice(0, -suffixCompact.length);
    assert.fail(`Tek tweet alt bilgisi eşleşmedi: ${tweet}`);
  }

  if (index < total - 1) {
    const suffix = `\n\n${index + 1}/${total}`;
    assert.ok(tweet.endsWith(suffix), `Zincir numarası eşleşmedi (${index + 1}/${total}): ${tweet}`);
    return tweet.slice(0, -suffix.length);
  }

  const finalSuffix = link
    ? `\n\n${credit} · ${total}/${total}\n${link}`
    : `\n\n${credit} · ${total}/${total}`;
  assert.ok(tweet.endsWith(finalSuffix), `Son tweet alt bilgisi eşleşmedi: ${tweet}`);
  return tweet.slice(0, -finalSuffix.length);
}

test("tweetWeightedLength Türkçe karakterleri, üç noktayı ve URL ağırlığını doğru hesaplar", () => {
  assert.equal(tweetWeightedLength("Çığırtkan İstanbul — “öykü”"), 27);
  assert.equal(tweetWeightedLength("devam…"), 7);
  assert.equal(tweetWeightedLength("📚"), 2);
  assert.equal(
    tweetWeightedLength("https://ztrkkgn.github.io/artakalan/?metin=2026-12-06#metin"),
    X_URL_WEIGHT,
  );
  assert.equal(
    tweetWeightedLength("Artakalan https://ztrkkgn.github.io/artakalan/?metin=2026-12-06#metin"),
    10 + X_URL_WEIGHT,
  );
});

test("formatTurkishDate ve issuePermalink tarih ve kalıcı adresleri doğru biçimlendirir", () => {
  assert.equal(formatTurkishDate("2026-12-06"), "6 Aralık 2026");
  assert.equal(formatTurkishDate("2026-11-15"), "15 Kasım 2026");
  assert.equal(formatTurkishDate("gecersiz"), "");
  assert.equal(
    issuePermalink("2026-12-06", "https://ztrkkgn.github.io/artakalan"),
    "https://ztrkkgn.github.io/artakalan/?metin=2026-12-06#metin",
  );
});

test("kısa metinler varsayılan olarak bağlantısız tek tweet olarak biçimlenir", () => {
  const issue = issueOn("2026-12-06");
  const tweets = formatIssueTweets(issue);
  assert.equal(tweets.length, 1);
  assert.ok(tweetWeightedLength(tweets[0]) <= MAX_TWEET_LENGTH);
  assert.ok(tweets[0].includes(issueText(issue)));
  assert.ok(tweets[0].endsWith("— Artakalan, 6 Aralık 2026"));
  assert.ok(!tweets[0].includes("https://"));

  const withLink = formatIssueTweets(issue, { includeLink: true });
  assert.equal(withLink.length, 1);
  assert.ok(tweetWeightedLength(withLink[0]) <= MAX_TWEET_LENGTH);
  assert.ok(withLink[0].endsWith("https://ztrkkgn.github.io/artakalan/?metin=2026-12-06#metin"));
});

test("uzun öykü ve diyalog metinleri tam metni koruyan zincirlere bölünür", () => {
  for (const date of ["2026-11-27", "2026-12-11", "2026-12-12", "2026-12-13", "2026-12-14"]) {
    const issue = issueOn(date);
    const tweets = formatIssueTweets(issue);
    assert.ok(tweets.length >= 2, `${date} zincir olmalıydı`);
    for (const tweet of tweets) {
      assert.ok(tweetWeightedLength(tweet) <= MAX_TWEET_LENGTH, `${date}: ${tweet}`);
    }
    const bodyParts = tweets.map((tweet, index) => stripTweetSuffix(tweet, index, tweets.length, issue, false));
    const reconstructed = bodyParts.join(" ").replace(/\s+/g, " ").trim();
    const expected = [issue.title, issueText(issue)].filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
    assert.equal(reconstructed, expected, `${date} metin bütünlüğü bozuldu`);
  }
});

test("tüm editoryal kayıtlar ve ilk yılın 365 günlük üretimi 280 karakter sınırına uyar", () => {
  const generatedYear = Array.from({ length: 365 }, (_, offset) => issueOn(dateFromDay(firstGeneratedDay + offset)));
  const allIssues = [...issues, ...generatedYear];

  for (const includeLink of [false, true]) {
    for (const issue of allIssues) {
      const tweets = formatIssueTweets(issue, { includeLink });
      assert.ok(tweets.length >= 1, issue.date);

      for (let index = 0; index < tweets.length; index++) {
        const tweet = tweets[index];
        const weight = tweetWeightedLength(tweet);
        assert.ok(weight > 0 && weight <= MAX_TWEET_LENGTH, `${issue.date} (link=${includeLink}) #${index + 1}: ${weight}`);
        if (!includeLink) {
          assert.ok(!tweet.includes("https://"), `${issue.date} beklenmeyen URL içeriyor`);
        } else if (index < tweets.length - 1) {
          assert.ok(!tweet.includes("https://"), `${issue.date} URL yalnızca son tweette olmalı`);
        } else {
          assert.ok(tweet.includes(issuePermalink(issue.date)), `${issue.date} son tweette URL eksik`);
        }
      }

      const stripped = tweets.map((tweet, index) => stripTweetSuffix(tweet, index, tweets.length, issue, includeLink));
      if (issue.title) {
        assert.notEqual(stripped[0].trim(), issue.title.trim(), `${issue.date}: başlık yalnız kalmamalı`);
      }
      const reconstructed = stripped.join(" ").replace(/\s+/g, " ").trim();
      const expected = [issue.title, issueText(issue)].filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
      assert.equal(reconstructed, expected, `${issue.date} (link=${includeLink}) metin bütünlüğü`);
    }
  }
});

test("percentEncode ve buildOAuth1Header RFC 5849 test vektörüyle birebir eşleşir", () => {
  assert.equal(percentEncode("a!b'c(d)e*f "), "a%21b%27c%28d%29e%2Af%20");

  const header = buildOAuth1Header({
    method: "GET",
    url: "http://photos.example.net/photos?file=vacation.jpg&size=original",
    credentials: {
      apiKey: "dpf43f3p2l4k3l03",
      apiSecret: "kd94hf93k423kf44",
      accessToken: "nnch734d00sl2jdk",
      accessTokenSecret: "pfkkdhi9sl3r4s00",
    },
    timestamp: "1191242096",
    nonce: "kllo9940pd9333jh",
  });

  assert.ok(header.startsWith("OAuth "));
  assert.ok(header.includes('oauth_signature="tR3%2BTy81lMeYAr%2FFid0kMTYa%2FWM%3D"'));
  assert.ok(header.includes('oauth_consumer_key="dpf43f3p2l4k3l03"'));
  assert.ok(header.includes('oauth_token="nnch734d00sl2jdk"'));
});

test("readXCredentials eksik ortam değişkenlerini raporlar", () => {
  const empty = readXCredentials({});
  assert.equal(empty.credentials, null);
  assert.deepEqual(empty.missing, [
    "X_API_KEY",
    "X_API_SECRET",
    "X_ACCESS_TOKEN",
    "X_ACCESS_TOKEN_SECRET",
  ]);

  const partial = readXCredentials({ X_API_KEY: " k1 ", X_ACCESS_TOKEN: "t1" });
  assert.equal(partial.credentials, null);
  assert.deepEqual(partial.missing, ["X_API_SECRET", "X_ACCESS_TOKEN_SECRET"]);

  const complete = readXCredentials({
    X_API_KEY: " k1 ",
    X_API_SECRET: " s1 ",
    X_ACCESS_TOKEN: " t1 ",
    X_ACCESS_TOKEN_SECRET: " ts1 ",
  });
  assert.deepEqual(complete.missing, []);
  assert.deepEqual(complete.credentials, {
    apiKey: "k1",
    apiSecret: "s1",
    accessToken: "t1",
    accessTokenSecret: "ts1",
  });
});

test("postTweetThread zincir yanıtlarını sırayla bağlar ve hatalarda sırları sızdırmaz", async () => {
  const credentials = {
    apiKey: "super-secret-api-key",
    apiSecret: "super-secret-api-secret",
    accessToken: "super-secret-access-token",
    accessTokenSecret: "super-secret-access-token-secret",
  };
  const calls = [];
  let counter = 100;

  const mockFetch = async (url, init) => {
    const id = String(++counter);
    const parsedBody = JSON.parse(init.body);
    calls.push({ url, method: init.method, headers: init.headers, body: parsedBody });
    return new Response(JSON.stringify({ data: { id, text: parsedBody.text } }), {
      status: 201,
      headers: { "content-type": "application/json" },
    });
  };

  const result = await postTweetThread(["Birinci parça\n\n1/3", "İkinci parça\n\n2/3", "Son parça\n\n— Artakalan · 3/3"], {
    credentials,
    handle: `@${X_HANDLE}`,
    fetchImpl: mockFetch,
    delayMs: 0,
  });

  assert.equal(result.handle, X_HANDLE);
  assert.equal(result.tweets.length, 3);
  assert.equal(result.tweets[0].url, `https://x.com/${X_HANDLE}/status/101`);
  assert.equal(result.tweets[2].url, `https://x.com/${X_HANDLE}/status/103`);

  assert.equal(calls.length, 3);
  assert.equal(calls[0].url, X_TWEETS_ENDPOINT);
  assert.equal(calls[0].body.reply, undefined);
  assert.deepEqual(calls[1].body.reply, { in_reply_to_tweet_id: "101" });
  assert.deepEqual(calls[2].body.reply, { in_reply_to_tweet_id: "102" });
  for (const call of calls) {
    assert.ok(call.headers.Authorization.startsWith("OAuth "));
  }

  const failingFetch = async () => new Response(
    JSON.stringify({ title: "Forbidden", detail: "You are not allowed to create a Tweet with duplicate content." }),
    { status: 403, headers: { "content-type": "application/json" } },
  );

  await assert.rejects(
    () => postTweetThread(["Yinelenen metin"], { credentials, fetchImpl: failingFetch, delayMs: 0 }),
    error => {
      assert.equal(error.status, 403);
      assert.equal(error.isDuplicate, true);
      for (const secret of Object.values(credentials)) {
        assert.ok(!error.message.includes(secret), "Hata mesajı gizli anahtar içermemeli");
      }
      return true;
    },
  );
});

test("readXAuth OAuth 2.0 yenileme, OAuth 1.0a ve eksik değişkenleri doğru sınıflandırır", () => {
  const empty = readXAuth({});
  assert.equal(empty.mode, null);
  assert.deepEqual(empty.missing, ["X_CLIENT_ID", "X_CLIENT_SECRET", "X_REFRESH_TOKEN"]);

  const oauth2 = readXAuth({
    X_CLIENT_ID: " cid ",
    X_CLIENT_SECRET: " csec ",
    X_REFRESH_TOKEN: " rtok ",
  });
  assert.equal(oauth2.mode, "oauth2-refresh");
  assert.deepEqual(oauth2.credentials, {
    clientId: "cid",
    clientSecret: "csec",
    refreshToken: "rtok",
  });

  const oauth1 = readXAuth({
    X_API_KEY: "k",
    X_API_SECRET: "s",
    X_ACCESS_TOKEN: "t",
    X_ACCESS_TOKEN_SECRET: "ts",
  });
  assert.equal(oauth1.mode, "oauth1");

  const direct = readXAuth({ X_OAUTH2_ACCESS_TOKEN: " bearer-tok " });
  assert.equal(direct.mode, "oauth2-token");
  assert.deepEqual(direct.credentials, { accessToken: "bearer-tok" });
});

test("refreshOAuth2Token Basic Auth ile yeni erişim ve yenileme jetonu alır", async () => {
  let captured = null;
  const mockFetch = async (url, init) => {
    captured = { url, method: init.method, headers: init.headers, body: init.body };
    return new Response(JSON.stringify({
      token_type: "bearer",
      expires_in: 7200,
      access_token: "new-access-token",
      refresh_token: "rotated-refresh-token",
      scope: "tweet.write tweet.read users.read offline.access",
    }), { status: 200, headers: { "content-type": "application/json" } });
  };

  const result = await refreshOAuth2Token({
    clientId: "client-id",
    clientSecret: "client-secret",
    refreshToken: "old-refresh-token",
    fetchImpl: mockFetch,
  });

  assert.equal(captured.url, X_OAUTH2_TOKEN_ENDPOINT);
  assert.equal(captured.method, "POST");
  assert.equal(
    captured.headers.Authorization,
    `Basic ${Buffer.from("client-id:client-secret").toString("base64")}`,
  );
  assert.equal(captured.body, "grant_type=refresh_token&refresh_token=old-refresh-token");
  assert.equal(result.accessToken, "new-access-token");
  assert.equal(result.refreshToken, "rotated-refresh-token");
  assert.equal(result.expiresIn, 7200);
});

test("postTweetThread OAuth 2.0 Bearer jetonuyla zincir paylaşır ve kredi hatasını tanır", async () => {
  const calls = [];
  let seq = 500;
  const mockFetch = async (url, init) => {
    const id = String(++seq);
    const body = JSON.parse(init.body);
    calls.push({ url, headers: init.headers, body });
    return new Response(JSON.stringify({ data: { id, text: body.text } }), {
      status: 201,
      headers: { "content-type": "application/json" },
    });
  };

  const result = await postTweetThread(["İlk parça\n\n1/2", "İkinci parça\n\n— Artakalan · 2/2"], {
    bearerToken: "oauth2-user-token",
    fetchImpl: mockFetch,
    delayMs: 0,
  });

  assert.equal(result.tweets.length, 2);
  assert.equal(calls[0].headers.Authorization, "Bearer oauth2-user-token");
  assert.deepEqual(calls[1].body.reply, { in_reply_to_tweet_id: "501" });

  const depletedFetch = async () => new Response(
    JSON.stringify({ title: "Payment Required", detail: "Insufficient credits balance" }),
    { status: 402, headers: { "content-type": "application/json" } },
  );
  await assert.rejects(
    () => postTweetThread(["Deneme"], { bearerToken: "oauth2-user-token", fetchImpl: depletedFetch, delayMs: 0 }),
    error => error.status === 402 && error.isCreditsDepleted === true,
  );
});

test("evaluateIstanbulPostWindow gece ve sabah saatlerini atlar, 20:00 TRT akşam penceresini korur", () => {
  assert.equal(DAILY_POST_TARGET_HOUR_TRT, 20);
  assert.equal(DAILY_POST_EARLY_WAIT_MINUTES, 30);

  // Gece yarısı 00:00:00 TRT (21:00:00 UTC) -> atla
  const midnight = evaluateIstanbulPostWindow(new Date("2026-12-08T21:00:00Z"));
  assert.equal(midnight.date, "2026-12-09");
  assert.equal(midnight.time, "00:00:00");
  assert.equal(midnight.action, "skip");
  assert.equal(midnight.waitSeconds, 0);

  // Gece 02:02:23 TRT -> atla
  const lateNight = evaluateIstanbulPostWindow(new Date("2026-12-06T23:02:23Z"));
  assert.equal(lateNight.date, "2026-12-07");
  assert.equal(lateNight.time, "02:02:23");
  assert.equal(lateNight.action, "skip");

  // Sabah 08:31:33 TRT -> atla (sabah paylaşımı engellenir)
  const morning = evaluateIstanbulPostWindow(new Date("2026-12-08T05:31:33Z"));
  assert.equal(morning.date, "2026-12-08");
  assert.equal(morning.time, "08:31:33");
  assert.equal(morning.action, "skip");

  // Pencere öncesi 19:29:59 TRT -> atla
  const beforeWindow = evaluateIstanbulPostWindow(new Date("2026-12-08T16:29:59Z"));
  assert.equal(beforeWindow.action, "skip");

  // Erken geliş 19:30:00 TRT -> 30 dakika bekle
  const earlyEdge = evaluateIstanbulPostWindow(new Date("2026-12-08T16:30:00Z"));
  assert.equal(earlyEdge.action, "wait");
  assert.equal(earlyEdge.waitSeconds, 1800);

  // 19:53:00 TRT -> 7 dakika bekleyip tam 20:00:00 TRT'de paylaş
  const preTarget = evaluateIstanbulPostWindow(new Date("2026-12-08T16:53:00Z"));
  assert.equal(preTarget.action, "wait");
  assert.equal(preTarget.waitSeconds, 420);

  // Tam 20:00:00 TRT (17:00:00 UTC) -> hemen paylaş
  const exactTarget = evaluateIstanbulPostWindow(new Date("2026-12-08T17:00:00Z"));
  assert.equal(exactTarget.date, "2026-12-08");
  assert.equal(exactTarget.time, "20:00:00");
  assert.equal(exactTarget.action, "post");
  assert.equal(exactTarget.waitSeconds, 0);

  // Akşam 21:13:00 TRT ve 23:59:59 TRT -> hemen paylaş
  const evening = evaluateIstanbulPostWindow(new Date("2026-12-08T18:13:00Z"));
  assert.equal(evening.action, "post");
  const endOfDay = evaluateIstanbulPostWindow(new Date("2026-12-08T20:59:59Z"));
  assert.equal(endOfDay.date, "2026-12-08");
  assert.equal(endOfDay.action, "post");

  assert.equal(istanbulClock(new Date("2026-12-08T17:00:00Z")).hour, 20);
});
