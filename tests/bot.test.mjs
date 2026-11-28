import test from "node:test";
import assert from "node:assert/strict";
import { DIST_DIR, loadData, nextIssueDate } from "../scripts/lib/data-io.mjs";
import { normalizeTurkishPunctuation, runBotPipeline } from "../scripts/lib/bot-core.mjs";

function makeMockFetch({ quoteUrl = "https://teis.yesevi.edu.tr/madde-detay/test-eser", badReadingUrl = false } = {}) {
  let geminiCallCount = 0;
  return async (url, options = {}) => {
    const target = String(url);

    // Gemini API çağrıları
    if (target.includes("generativelanguage.googleapis.com")) {
      geminiCallCount += 1;
      const body = JSON.parse(options.body);

      if (geminiCallCount === 1) {
        assert.ok(Array.isArray(body.tools) && body.tools[0].google_search);
        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [{ text: "Ahmet Hamdi Tanpınar - Saatleri Ayarlama Enstitüsü incelemesi. Kaynak: https://teis.yesevi.edu.tr/madde-detay/test-eser" }],
                },
                groundingMetadata: {
                  webSearchQueries: ["Saatleri Ayarlama Enstitüsü TEİS"],
                  groundingChunks: [
                    { web: { uri: "https://vertexaisearch.cloud.google.com/grounding-api-redirect/mock-redirect" } },
                  ],
                },
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }

      assert.equal(body.generationConfig.responseMimeType, "application/json");
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      reading: {
                        id: "tanpinar-saat",
                        author: "Ahmet Hamdi Tanpınar",
                        work: "Saatleri Ayarlama Enstitüsü",
                        period: "20. yüzyıl",
                        genre: "Roman",
                        passage: "Hayri İrdal'ın saat tamirciliği bölümü · TEİS maddesi",
                        url: badReadingUrl
                          ? "https://uydurma-alan-adi.example/sahte"
                          : "https://teis.yesevi.edu.tr/madde-detay/test-eser",
                        note: "Anlatıcı, kurumun ciddiyetini gündelik saat tamiri ayrıntılarıyla yan yana koyar. Ölçü aracı bir zaman düzeni değil, kişilerin oyalandığı bir nesneye dönüşür.",
                      },
                      issue: {
                        theme: "Zaman",
                        title: "Duvar saati",
                        text: "Bekleme salonundaki saat beş dakika geriydi. Memur, 'Ayarlısı koridorda,' dedi.",
                        ending: "Kimse koridora bakmadı.",
                      },
                      quote: quoteUrl
                        ? {
                            id: "tanpinar-zaman",
                            author: "Ahmet Hamdi Tanpınar",
                            work: "Saatleri Ayarlama Enstitüsü",
                            genre: "Roman",
                            text: "Mübarek, saatten başka her şeydi.",
                            reference: "TEİS aktarımından",
                            url: quoteUrl,
                          }
                        : null,
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }

    // Redirect çözme ve URL doğrulama mock'u
    if (target.includes("grounding-api-redirect/mock-redirect")) {
      return {
        status: 200,
        url: "https://teis.yesevi.edu.tr/madde-detay/test-eser",
        body: { cancel: async () => {} },
      };
    }

    return {
      status: 404,
      url: target,
      body: { cancel: async () => {} },
    };
  };
}

test("runBotPipeline research modunda yeni reading, issue ve doğrulanmış quote ekler", async () => {
  const data = await loadData(DIST_DIR);
  const expectedDate = nextIssueDate(data.issues, data.istanbulDate());
  const { updatedData, created } = await runBotPipeline({
    apiKey: "test-key",
    mode: "research",
    count: 1,
    includeQuote: true,
    data,
    fetchImpl: makeMockFetch(),
  });

  assert.equal(created.length, 1);
  assert.equal(updatedData.readings.length, data.readings.length + 1);
  assert.equal(updatedData.issues.length, data.issues.length + 1);
  assert.equal(updatedData.quotes.length, data.quotes.length + 1);
  assert.equal(created[0].issue.date, expectedDate);
  assert.equal(created[0].issue.reading, created[0].reading.id);
  assert.equal(created[0].reading.passage, "Hayri İrdal’ın saat tamirciliği bölümü · TEİS maddesi");
});

test("runBotPipeline doğrulanmamış reading URL'sini reddeder", async () => {
  const data = await loadData(DIST_DIR);
  await assert.rejects(
    () => runBotPipeline({
      apiKey: "test-key",
      mode: "research",
      count: 1,
      data,
      fetchImpl: makeMockFetch({ badReadingUrl: true }),
    }),
    /doğrulanmış kaynaklar arasında değil/,
  );
});

test("runBotPipeline doğrulanmamış quote URL'sini güvenli biçimde düşürür", async () => {
  const data = await loadData(DIST_DIR);
  const { updatedData, created } = await runBotPipeline({
    apiKey: "test-key",
    mode: "research",
    count: 1,
    includeQuote: true,
    data,
    fetchImpl: makeMockFetch({ quoteUrl: "https://uydurma.example/alinti" }),
  });

  assert.equal(created[0].quote, null);
  assert.equal(updatedData.quotes.length, data.quotes.length);
});

test("runBotPipeline existing modunda bekleyen okuma notunu yeni metne bağlar", async () => {
  const data = await loadData(DIST_DIR);
  data.readings.push({
    id: "test-bekleyen",
    author: "Test Yazar",
    work: "Test Eser",
    period: "20. yüzyıl",
    genre: "Öykü",
    passage: "Örnek pasaj",
    url: "https://teis.yesevi.edu.tr/madde-detay/test-bekleyen",
    note: "Test okuma notu.",
  });
  const { updatedData, created } = await runBotPipeline({
    apiKey: "test-key",
    mode: "existing",
    count: 1,
    includeQuote: false,
    skipUrlVerify: true,
    data,
    fetchImpl: makeMockFetch({ quoteUrl: null }),
  });

  assert.equal(created[0].isNewReading, false);
  assert.equal(created[0].reading.id, "test-bekleyen");
  assert.equal(created[0].issue.reading, "test-bekleyen");
  assert.equal(updatedData.readings.length, data.readings.length);
  assert.equal(updatedData.issues.length, data.issues.length + 1);
});

test("normalizeTurkishPunctuation düz kesme ve üç noktayı dönüştürür", () => {
  assert.equal(
    normalizeTurkishPunctuation("Ali'nin \"masa\"... -- dedi."),
    "Ali’nin “masa”… — dedi.",
  );
});
