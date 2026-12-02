const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const engineSource = fs.readFileSync(path.join(__dirname, "..", "question-engine.js"), "utf8");
const appSource = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
const E = new Function(engineSource + ";return globalThis.DysonQuestionEngine;")();

function appFunction(name, endMarker, parameters, values) {
  const start = appSource.indexOf(name);
  const end = appSource.indexOf(endMarker, start);
  assert.ok(start >= 0 && end > start, "Could not locate " + name);
  const identifier = name.slice(name.lastIndexOf("function ") + 9);
  return new Function(...parameters, appSource.slice(start, end) + ";return " + identifier + ";")(...values);
}

test("AI query interpretation returns bounded semantic search phrases", async () => {
  const callParts = [];
  const interpret = appFunction(
    "async function interpretCustomerQuery",
    "function searchRecords",
    ["callAI", "parseJSON", "window"],
    [
      async parts => {
        callParts.push(parts);
        return JSON.stringify({
          search_queries: [
            "üst gövde kapağı çatlağı garanti sonrası ücretli onarım",
            "main body housing cracked out of warranty repair",
            "üst gövde kapağı çatlağı garanti sonrası ücretli onarım"
          ],
          component: "üst gövde kapağı",
          issue: "çatlak",
          intent: "warranty_repair"
        });
      },
      JSON.parse,
      { DysonQuestionEngine: E }
    ]
  );
  const imagePart = { inline_data: { mime_type: "image/jpeg", data: "test" } };
  const result = await interpret("Üst taraftaki plastik parça çatladı, garanti bitti.", "Önceki konuşmada V12 modeli açıkça belirtilmişti.", [imagePart]);
  assert.deepEqual(result.search_queries, [
    "üst gövde kapağı çatlağı garanti sonrası ücretli onarım",
    "main body housing cracked out of warranty repair"
  ]);
  assert.equal(result.component, "üst gövde kapağı");
  assert.equal(result.issue, "çatlak");
  assert.equal(callParts[0][0], imagePart);
  assert.match(callParts[0][1].text, /ÖNCEKİ KONUŞMA BAĞLAMI/i);
});

test("semantic query interpretation failure safely falls back to original search", async () => {
  const interpret = appFunction(
    "async function interpretCustomerQuery",
    "function searchRecords",
    ["callAI", "parseJSON", "window"],
    [async () => { throw new Error("provider unavailable"); }, JSON.parse, { DysonQuestionEngine: E }]
  );
  const result = await interpret("Motor arızası için ücretli servis", "", []);
  assert.deepEqual(result.search_queries, []);
  assert.equal(result.intent, "general");
  assert.match(result.interpretationError, /provider unavailable/);
});

test("expanded search fuses AI paraphrases so matching FS records outrank generic records", () => {
  const records = [
    { id: "generic", category: "Süreçler", group: "Geneli", title: "Garanti Süresi Dolan Cihaz İçin Ücretli Destek Süreci", content: "Garanti süresi sona eren cihazlarda ücretli servis değerlendirmesi yapılır." },
    { id: "fs", category: "Süreçler", group: "Geneli", title: "Üst Gövde Kapağı Çatlağı ve Ücretli Onarım Süreci", content: "FS: Müşteri cihazının üst gövde kapağının çatladığını ve garantisinin bittiğini bildirdi. Fotoğrafla hasar değerlendirilir; ücretli onarım süreci hakkında bilgi verilir." }
  ];
  const expanded = appFunction(
    "function expandedRecordSearch",
    "function showNoResult",
    ["window", "state"],
    [{ DysonQuestionEngine: E }, { records }]
  );
  const result = expanded(
    "Üst tarafındaki plastik parça çatladı, garanti bitti. Ne yapmalıyım?",
    "",
    {
      search_queries: [
        "üst gövde kapağı çatlağı garanti süresi bitmiş ücretli onarım süreci",
        "main body housing cracked out of warranty paid repair",
        "üst gövde plastik kapak hasarı servis değerlendirmesi"
      ]
    }
  );
  assert.equal(result[0].id, "fs");
});


test("V12 filter-care evidence reaches AI assessment instead of forced web research", async () => {
  let called = false;
  const assess = appFunction(
    "async function assessKnowledge",
    "function detectPartType",
    ["callAI","parseJSON","recordContext","window"],
    [
      async () => { called=true; return JSON.stringify({decision:"answer",reason:"V12 bakım kaydı yeterli.",selected_record_ids:["v12-care"]}); },
      JSON.parse,
      () => "[KAYNAK 1] V12 Filtre Bakım Rehberi | Kayıt ID: v12-care\nFiltre ayda bir duru soğuk suyla yıkanmalıdır. 24 saat kurutulmalıdır.",
      { DysonQuestionEngine:E }
    ]
  );
  const record = {
    id:"v12-care",category:"Bakım",group:"V12",title:"V12 Filtre Bakım Rehberi",
    content:"Filtre ayda bir duru soğuk suyla yıkanmalıdır. Yıkanan parça 24 saat oda sıcaklığında kurutulmalıdır."
  };
  const result = await assess("V12 filtresi nasıl temizlenir","V12",[record],"",[]);
  assert.equal(result.decision,"answer");
  assert.equal(called,true);
});

test("incomplete V12 maintenance evidence routes to research without calling the model", async () => {
  let called = false;
  const assess = appFunction(
    "async function assessKnowledge",
    "function detectPartType",
    ["callAI","parseJSON","recordContext","window"],
    [
      async () => { called=true; return JSON.stringify({decision:"answer"}); },
      JSON.parse,
      () => "yetersiz kayıt",
      { DysonQuestionEngine:E }
    ]
  );
  const record = {id:"v12-weak",category:"Bakım",group:"V12",title:"V12 Filtre",content:"Filtreyi kontrol edin."};
  const result = await assess("V12 filtresi nasıl temizlenir","V12",[record],"",[]);
  assert.equal(result.decision,"research");
  assert.equal(called,false);
});

test("answer routing no longer overrides KB evidence for repair, V12 care or robot mapping", () => {
  assert.doesNotMatch(appSource,/const\s+v12FilterCareQuestion\s*=/);
  assert.doesNotMatch(appSource,/const\s+paidRepairQuestion\s*=/);
  assert.doesNotMatch(appSource,/const\s+robotMappingQuestion\s*=/);
  assert.doesNotMatch(appSource,/const\s+warrantyRepairQuestion\s*=/);
  assert.match(appSource,/await assessKnowledge\(context\.effectiveQuestion,model,matches,context\.historyText,photoParts\)/);
});


test("blue and purple filter comparison is grounded in the matching Dyson part record", () => {
  const records = [
    {
      id:"v8-filters",category:"Parça Kodları",group:"V8 Cyclone (SV55)",
      title:"V8 Cyclone (SV55) Filtre Parça Listesi",
      content:"- Parça Adı: Ön Filtre (Mor) | Parça Kodu: 975286-01 | Uyumlu Cihazlar: SV55\n"+
        "- Parça Adı: Ön Filtre (Mavi) | Parça Kodu: 975286-02 | Uyumlu Cihazlar: SV55\n"+
        "- Parça Adı: Filtre (Mavi) | Parça Kodu: 975288-02 | Arka filtre"
    },
    {
      id:"unrelated-color",category:"Ürün Bilgileri",group:"Geneli",
      title:"Mavi ve Mor Temizlik Aksesuarları",content:"Mavi ve mor renkli temizlik aksesuarları."
    }
  ];
  const compare = appFunction(
    "function resolveFilterComparison",
    "function resolvePartVariantHint",
    ["window","state","extractDysonModel"],
    [{ DysonQuestionEngine:E }, { records }, () => ""]
  );
  const answer = compare([]);
  assert.match(answer,/975286-01/);
  assert.match(answer,/975286-02/);
  assert.match(answer,/V8 Cyclone/);
  assert.doesNotMatch(answer,/unrelated-color/);
});

test("generic V15 service fee assessment distinguishes paid/free guidance from an exact price", async () => {
  let prompt = "";
  const assess = appFunction(
    "async function assessKnowledge",
    "function detectPartType",
    ["callAI","parseJSON","recordContext","window"],
    [
      async parts => { prompt = parts[0].text; return JSON.stringify({decision:"answer",reason:"FS kaydı ücretli yönlendirmeyi açıkça belirtiyor.",selected_record_ids:["v15-service","not-in-evidence"]}); },
      JSON.parse,
      () => "[KAYNAK 1] V15 Cihaz Borusu Esneme ve Servis Süreci | Kayıt ID: v15-service\nÜcretsiz destek sunulamayacağı ve ücretli boru alımına yönlendirilmesi gerektiği belirtilmiş. Net tutar yok.",
      { DysonQuestionEngine:E }
    ]
  );
  const result = await assess("V15 servis süreci ücreti","V15",[{id:"v15-service",title:"V15 Cihaz Borusu Esneme ve Servis Süreci",content:"Ücretli boru alımına yönlendirilmelidir."}],"",[]);
  assert.equal(result.decision,"answer");
  assert.deepEqual(result.selectedRecordIds,["v15-service"]);
  assert.match(prompt,/selected_record_ids/);
  assert.match(prompt,/ücretin uygulanıp uygulanmadığını/);
  assert.match(prompt,/Kesin tutar soruluyorsa/);
});

test("natural-language queries are interpreted; only exact part-number lookups skip AI", () => {
  assert.match(appSource,/const quickLookup=!photo&&\/\\b\\d\{5,\}-\\d\{2,\}\\b\/\.test\(q\)/);
  assert.doesNotMatch(appSource,/isMyDysonConnectIntent\(q\).*quickLookup/);
  assert.doesNotMatch(appSource,/isRobotMappingIntent\(q\).*quickLookup/);
});

test("filter comparison asks for a model when the knowledge base contains multiple variants", () => {
  const records = [
    {id:"v8",category:"Parça Kodları",group:"V8 Cyclone (SV55)",title:"V8 Cyclone (SV55) Filtre Parça Listesi",content:"Ön Filtre (Mor) | 975286-01 | SV55\nÖn Filtre (Mavi) | 975286-02 | SV55"},
    {id:"v12",category:"Parça Kodları",group:"V12 (SV20)",title:"V12 (SV20) Filtre Parça Listesi",content:"Ön Filtre (Mor) | 971500-01 | SV20\nÖn Filtre (Mavi) | 971501-01 | SV20"}
  ];
  const compare = appFunction(
    "function resolveFilterComparison",
    "function resolvePartVariantHint",
    ["window","state","extractDysonModel"],
    [{DysonQuestionEngine:E},{records},()=>""]
  );
  const answer = compare([], "Mavi ve mor filtre arasındaki fark nedir");
  assert.match(answer,/model kodunu/);
  assert.match(answer,/V8 Cyclone/);
  assert.match(answer,/V12/);
});
test("general research strips phone numbers and prices absent from its sources", () => {
  const sanitize = appFunction(
    "function sanitizeGeneralResearchAnswer",
    "async function runGeneralResearch",
    [],
    []
  );
  const unsafe = sanitize("Dyson'u 444 444 444 numarasından arayın. Ücret 1.500 TL. Kod 123456-78.", "Kaynakta telefon, fiyat ve kod bilgisi bulunmuyor.");
  assert.equal(unsafe.includes("444 444 444"), false);
  assert.equal(unsafe.includes("1.500 TL"), false);
  assert.equal(unsafe.includes("123456-78"), false);
  assert.ok(unsafe.includes("doğrulanmış telefon numarası bulunmuyor"));
  assert.ok(unsafe.includes("doğrulanmış fiyat bulunmuyor"));
  const grounded = sanitize("Dyson'u 444 444 444 numarasından arayın. Ücret 1.500 TL. Kod 123456-78.", "İletişim: 444 444 444. Servis ücreti: 1.500 TL. Kod 123456-78.");
  assert.ok(grounded.includes("444 444 444"));
  assert.ok(grounded.includes("1.500 TL"));
  const knownCode = sanitize("Parça kodu 965272-01.", "Dyson sayfasında fiyat bilgisi yok.", "965272-01");
  assert.equal(knownCode.includes("965272-01"),true);
});


test("FS OCR escaped newlines are normalized before indexing and storage", () => {
  const normalize = appFunction(
    "function normalizeStoredText",
    "function normalize(",
    [],
    []
  );
  const input = "SORU:\\\\nV12 filtresi nasıl temizlenir\\\\n\\\\nYANIT:\\\\nAyda bir soğuk suyla yıkayın.";
  const result = normalize(input);
  assert.equal(result.includes("\\\\n"),false);
  assert.match(result,/SORU:\nV12 filtresi nasıl temizlenir\n\nYANIT:/);
});

test("grounded knowledge answers cannot invent a phone, price or part code", () => {
  const sanitizeBase = appFunction(
    "function sanitizeGeneralResearchAnswer",
    "function sanitizeGroundedAnswer",
    [],
    []
  );
  const sanitize = appFunction(
    "function sanitizeGroundedAnswer",
    "async function runGeneralResearch",
    ["sanitizeGeneralResearchAnswer"],
    [sanitizeBase]
  );
  const answer = sanitize(
    "Dyson'u 444 444 444 numarasından arayın. Ücret 1.500 TL. Parça kodu 123456-78.",
    "V15 boru esneme süreci ücretli boru alımına yönlendirilmelidir; tutar ve telefon numarası kayıtlı değil."
  );
  assert.equal(answer.includes("444 444 444"),false);
  assert.equal(answer.includes("1.500 TL"),false);
  assert.equal(answer.includes("123456-78"),false);
});

test("grounded answer and assessment prompts prohibit mixing model-specific FS sections", async () => {
  let prompt = "";
  const assess = appFunction(
    "async function assessKnowledge",
    "function detectPartType",
    ["callAI","parseJSON","recordContext","window"],
    [
      async parts => { prompt=parts[0].text; return JSON.stringify({decision:"clarify",reason:"Model-specific sections differ.",clarifying_question:"Cihazınızın model kodu nedir?"}); },
      JSON.parse,
      () => "[KAYNAK] Çok modelli FS kaydı",
      {DysonQuestionEngine:E}
    ]
  );
  const result = await assess("Boru pim kırığı için destek var mı?","",[{id:"multi",title:"Çok modelli FS",content:"V12 ... GEN5 ..."}],"",[]);
  assert.equal(result.decision,"clarify");
  assert.match(prompt,/yalnızca aktif modelle aynı satır\/bölümü kullan/);
  assert.match(appSource,/Bir kaynakta birden fazla model varsa yalnızca aktif modele ait satırları kullan/);
});

test("HH and CY model codes are accepted as model-only follow-up replies", () => {
  assert.match(appSource,/hh\|cy\|ab\|er\|rb/);
});


test("LLM-selected evidence IDs restrict the final answer context to the chosen records", () => {
  const select = appFunction(
    "function selectAnswerRecords",
    "function resolvePartDetails",
    [],
    []
  );
  const matches = [{id:"a",title:"A"},{id:"b",title:"B"},{id:"c",title:"C"}];
  assert.deepEqual(select(matches,["c","a"]),[matches[0],matches[2]]);
});
