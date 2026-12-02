const test = require("node:test");
const assert = require("node:assert/strict");
const E = require("../question-engine.js");

const records = [
  {
    id: "v12", category: "Yedek Parça ve Aksesuar",
    group: "SV20/SV26/SV30/SV34/SV35/SV46",
    title: "V12 Parça Listesi ve Açıklamaları",
    content: "V12 (SV20/SV26/SV30/SV34/SV35/SV46)\n- Filtre | 971517-01 | Kirleticileri hapseder\n- Filtre | 972126-02 | Mavi renkli HEPA filtre\n- Hazne | 965272-01 | Şeffaf toz haznesi\n- Lazer Slim Fluffy | 972522-02 | Başlık\n- Motorbar | 972182-02 | Motorlu başlık\n- Submarine Başlık | 974690-02 | Yalnızca (SV46 modeli için uyumludur)"
  },
  {
    id: "v8", category: "Parça Kodları", group: "V8 Cyclone (SV55)",
    title: "V8 Cyclone (SV55) Parça Kodları",
    content: "Motorbar | 975289-01 | Motorlu başlık\nFiltre (Gri) | 975288-01 | Arka filtre\nFiltre (Mavi) | 975288-02 | Arka filtre\nÖn Filtre (Mor) | 975286-01 | Ön filtre\nÖn Filtre (Mavi) | 975286-02 | Ön filtre\nHazne | 975440-01 | Hazne"
  },
  {
    id: "v10", category: "Parça Kodları", group: "V10 Konical (SV55)",
    title: "V10 Konical (SV55) Parça Kodları",
    content: "Konik Motorhead | 975813-01 | Başlık\nFiltre | 975288-02 | Arka filtre\nHazne | 975440-02 | Hazne"
  },
  {
    id: "history", category: "SoruCevapGecmisi", group: "Soru-Cevap",
    title: "Mavi mor filtre farkı",
    content: "{\"question\":\"Mavi mor filtre farkı\",\"answer\":\"FS Desteği Alınması Gerekli. Bilgi bankasında bu soruyu doğrulayacak yeterli kayıt bulunamadı.\"}"
  },
  {
    id: "ocr", category: "Genel", group: "Geneli", title: "image-crop",
    content: "{\"title\":\"Kablosuz Süpürge Ana Gövde Servis Süreci ve SKU Rehberi\",\"category\":\"Süreçler\",\"group\":\"Ana Gövde Servis Süreci\",\"content\":\"Ana gövde gönderim karar matrisi. Garanti var ise ücretsiz gönderim; garanti yeni bitmişse SPV; garanti yoksa ücretli RTB.\"}"
  }
];

test("Turkish text normalization preserves searchable words", () => {
  assert.equal(E.normalizeText("Çalışmıyor, Şeffaf Hazne"), "calismiyor seffaf hazne");
});
test("compact model code is recognized", () => {
  assert.equal(E.extractModels("SV55HAZNE")[0], "SV55");
});
test("V12 part table parses exact hazne code", () => {
  assert.ok(E.parsePartCodeRows(records[0]).some(r => r.name === "Hazne" && r.code === "965272-01"));
});
test("V12 head list retains SV46-only restriction", () => {
  const result = E.resolvePartCodes(records, "V12", "başlık", false);
  assert.ok(result.rows.some(r => r.code === "974690-02" && r.compatibilityNote === "yalnızca SV46 uyumlu"));
});
test("V12 blue HEPA filter resolves its own code", () => {
  const result = E.resolvePartCodes(records, "V12", "mavi HEPA filtre", false);
  assert.deepEqual(result.rows.map(r => r.code), ["972126-02"]);
});
test("V12 non-blue filter resolves separately", () => {
  const result = E.resolvePartCodes(records, "V12", "standart filtre", false);
  assert.deepEqual(result.rows.map(r => r.code), ["971517-01"]);
});
test("V15s model token is preserved", () => {
  assert.equal(E.extractModels("V15s Submarine (SV47)")[0], "V15S");
});
test("V12 hazne lookup returns 965272-01", () => {
  const result = E.resolvePartCodes(records, "V12", "hazne", false);
  assert.equal(result.status, "found");
  assert.deepEqual(result.rows.map(r => r.code), ["965272-01"]);
});
test("explicit V8 model does not match V10 despite shared SV55 code", () => {
  assert.equal(E.modelMatches(records[2], "V8", true), false);
  assert.equal(E.modelMatches(records[1], "V10", true), false);
});
test("separate SV22 records resolve to the same V15 product identity", () => {
  const a = { id:"v15a", category:"Parça Kodları", group:"V15 (SV22)", title:"V15 (SV22) Yedek Parça Listesi", content:"Hazne | 965443-01 | Toz haznesi" };
  const b = { id:"v15b", category:"Parça Kodları", group:"Geneli", title:"Dyson SV22 Aksesuar ve Yedek Parça Listesi", content:"Hazne | 965443-01 | Toz haznesi" };
  const result = E.resolvePartCodes([a,b], "SV22", "hazne", false);
  assert.equal(result.status, "found");
  assert.deepEqual(result.rows.map(r => r.code), ["965443-01"]);
});
test("SV55 hazne lookup asks which product variant", () => {
  const result = E.resolvePartCodes(records, "SV55", "hazne", false);
  assert.equal(result.status, "clarify");
  assert.match(result.question, /V8 Cyclone/);
  assert.match(result.question, /V10 Konical/);
});
test("part-code intent is distinct from normal maintenance questions", () => {
  assert.equal(E.isPartCodeIntent("V12 filtre kodu"), true);
  assert.equal(E.isPartCodeIntent("SV55 parça kodları"), true);
  assert.equal(E.isPartCodeIntent("V12 filtresi nasıl temizlenir"), false);
  assert.equal(E.isPartCodeIntent("Mavi ve mor filtre arasındaki fark nedir"), false);
  assert.equal(E.isPartCodeIntent("V12 hazne stok var mı"), false);
});
test("generic mavi/mor comparison does not inherit an earlier V12 model", () => {
  assert.equal(E.resolveConversationModel("Mavi ve mor filtre arasındaki fark nedir", [
    { q: "V12 filtresi nasıl temizlenir?", model: "V12" }
  ]), "");
});
test("explicit short stock follow-up inherits the active model", () => {
  assert.equal(E.resolveConversationModel("Stok?", [
    { q: "V12 hazne kodu", model: "V12" }
  ]), "V12");
});
test("uploaded FS Q&A in Sorulan Sorular remains factual knowledge", () => {
  const fs = { id:"rec_fs_1", category:"Sorulan Sorular", group:"Soru-Cevap", title:"FS V12 hazne contası", content:"SORU: V12 hazne contası çıktı. YANIT: Garanti sürecini kontrol edin." };
  const generated = { id:"nova_q_1", category:"Sorulan Sorular", group:"Soru-Cevap", title:"V12 hazne kodu", content:"SORU: V12 hazne kodu? YANIT: 965272-01" };
  assert.equal(E.isHistoryRecord(fs), false);
  assert.equal(E.isHistoryRecord(generated), true);
  assert.ok(E.searchRecords([fs], "V12 hazne contası", "V12", {}).some(x => x.record.id === "rec_fs_1"));
});
test("negative generated Q&A history is recognized and excluded from evidence", () => {
  assert.equal(E.isNegativeHistory(records[3]), true);
  const evidence = E.buildEvidenceContext(E.searchRecords(records, "mavi mor filtre", "", {}), 5000);
  assert.doesNotMatch(evidence, /FS Desteği/);
});
test("the V8 record containing both colors outranks the V12 blue-only record", () => {
  assert.equal(E.searchRecords(records, "mavi ve mor filtre farkı", "", {})[0].record.id, "v8");
});
test("nested OCR JSON metadata is unwrapped", () => {
  const r = E.unwrapRecord(records[4]);
  assert.equal(r.title, "Kablosuz Süpürge Ana Gövde Servis Süreci ve SKU Rehberi");
  assert.equal(r.category, "Süreçler");
  assert.equal(r.group, "Ana Gövde Servis Süreci");
});
test("nested OCR record is searchable by its real subject", () => {
  assert.equal(E.searchRecords(records, "ana gövde gönderim süreci", "", {})[0].record.id, "ocr");
});
test("parser reads multi-line FS table rows", () => {
  const r = { id:"pencil", category:"Parça Kodları", group:"PencilVac (SV50)", title:"PencilVac (SV50) Parça Kodları Listesi", content:
    "Tablo Başlığı: PencilVac (SV50)\n1. Parça Adı: Hazne\n   Parça Kodu: 974280-01\n   Açıklama: Tozların tutulduğu bölüm\n\n2. Parça Adı: Filtre\n   Parça Kodu: 974281-01\n   Açıklama: Tozları içine hapseder"
  };
  const rows = E.parsePartCodeRows(r);
  assert.deepEqual(rows.map(x => x.code), ["974280-01","974281-01"]);
  assert.equal(rows[0].name, "Hazne");
});
test("parser ignores a code explicitly marked as not to be used", () => {
  const r = { id:"warning", category:"Parça Kodları", title:"SV47 Parça Listesi", content:
    "- Dijital Motorbar | 974950-01 | 974714-01 parça kodlarıyla ilerlenmemelidir."
  };
  assert.deepEqual(E.parsePartCodeRows(r).map(x => x.code), ["974950-01"]);
});
test("multi-part list preserves valid rows while flagging conflicting rows", () => {
  const a = { id:"sv47a", category:"Parça Kodları", group:"V15s (SV47)", title:"V15s (SV47) Parça Listesi", content:"Hazne | 965443-01 | Toz haznesi\nDijital Motorbar | 974950-01 | Motorlu başlık" };
  const b = { id:"sv47b", category:"Parça Kodları", group:"SV47", title:"SV47 Parça Kodları", content:"Hazne | 965443-01 | Toz haznesi\nDijital Motorbar | 974714-01 | Uyarı" };
  const result = E.resolvePartCodes([a,b], "V15S", "", true, true);
  assert.equal(result.status, "found_with_conflicts");
  assert.ok(result.rows.some(x => x.name === "Hazne" && x.code === "965443-01"));
  assert.ok(result.conflicts.some(x => x.name.toLowerCase() === "dijital motorbar"));
  assert.equal(result.rows.some(x => x.name === "Dijital Motorbar"), false);
});
test("general motor query does not return Motorbar-only records", () => {
  const r = [
    { id:"motorbar", category:"Süreçler", group:"Geneli", title:"Garanti Süresi Biten Motorbar Başlık İçin Ücretli Destek Süreci", content:"Motorbar başlık arızası." },
    { id:"motor", category:"Süreçler", group:"Geneli", title:"Garanti Süresi Dolan Cihaz İçin Ücretli Destek Süreci", content:"Motor arızası olan cihazın ücretli servis süreci." }
  ];
  assert.equal(E.searchRecords(r, "motor arızası ücretli tamir", "", {})[0].record.id, "motor");
});
test("parser supports code-first two-column FS tables", () => {
  const r = { id:"v16", category:"Parça Kodları", group:"V16 Piston", title:"V16 Piston Animal Parça Kodları", content:
    "Parça Kodu | Parça Adı\n974560-01 | Derin Temizlik Kiti\n974561-01 | Araç Temizlik Kiti"
  };
  assert.deepEqual(E.parsePartCodeRows(r).map(x => x.name+" "+x.code), ["Derin Temizlik Kiti 974560-01","Araç Temizlik Kiti 974561-01"]);
});
test("label-prefixed code cells are parsed", () => {
  const r = { id:"v7", category:"Parça Kodları", group:"V7 (SV11)", title:"V7 Parça Listesi", content:
    "- Batarya | Parça Kodu: 968670-02 | Uyumlu Cihazlar: SV11 | Açıklama: Şarj edilebilir batarya"
  };
  assert.deepEqual(E.parsePartCodeRows(r).map(x => x.code), ["968670-02"]);
});
test("standard and blue HEPA filters are distinct, not conflicting codes", () => {
  const a = { id:"v12a", category:"Parça Kodları", group:"V12", title:"V12 Filtre Parça Listesi", content:"Filtre | 971517-01 | Kirleticileri hapseder" };
  const b = { id:"v12b", category:"Parça Kodları", group:"V12", title:"V12 Filtre Parça Listesi Ek", content:"Filtre | 972126-02 | Mavi renkli HEPA filtre" };
  const result = E.resolvePartCodes([a,b], "V12", "filtre", false, false);
  assert.equal(result.status, "found");
  assert.deepEqual(result.rows.map(x => x.code).sort(), ["971517-01","972126-02"]);
});
test("V8 family lookup asks for product generation and explicit Cyclone narrows it", () => {
  const a = { id:"old", category:"Parça Kodları", group:"V8 (SV10/SV25)", title:"V8 (SV10/SV25) Parça Listesi", content:"Hazne | 967699-01 | Toz haznesi" };
  const b = { id:"new", category:"Parça Kodları", group:"V8 Cyclone (SV55)", title:"V8 Cyclone (SV55) Parça Listesi", content:"Hazne | 975440-01 | Toz haznesi" };
  assert.equal(E.resolvePartCodes([a,b], "V8", "hazne", false, false, "").status, "clarify");
  const narrowed = E.resolvePartCodes([a,b], "V8", "hazne", false, false, "cyclone");
  assert.equal(narrowed.status, "found");
  assert.deepEqual(narrowed.rows.map(x => x.code), ["975440-01"]);
});
test("SV55 service code does not match older V8 SV10/SV25 records", () => {
  const old = { id:"old", category:"Parça Kodları", group:"V8 (SV10/SV25)", title:"V8 (SV10/SV25) Parça Listesi", content:"Hazne | 967699-01 | Toz haznesi" };
  assert.equal(E.modelMatches(old, "SV55", true), false);
});
test("evidence builder removes duplicate records without hiding later unique FS guidance", () => {
  const repeated = Array.from({length:6}, (_,i) => ({record:{id:"dup"+i,title:"Repeated V12 Care Note "+i,category:"Bakım",group:"V12",content:"Aynı filtre bakım adımları. Filtreyi soğuk suyla yıkayın ve 24 saat kurutun."}}));
  const unique = {record:{id:"unique",title:"Unique FS Service Process",category:"Süreçler",group:"Geneli",content:"FS özel süreç: cihazın hasarlı gövdesi için fotoğraf alın ve ücretli servis değerlendirmesi başlatın."}};
  const evidence = E.buildEvidenceContext([...repeated,unique],7600);
  assert.match(evidence,/Unique FS Service Process/);
  assert.equal((evidence.match(/\[KAYNAK /g)||[]).length,2);
});
test("maintenance search prioritizes procedures over a part list", () => {
  const r = [
    { id:"parts", category:"Parça Kodları", group:"V12", title:"V12 Parça Listesi", content:"Filtre | 971517-01 | Filtre" },
    { id:"care", category:"Bakım", group:"V12", title:"V12 Filtre Bakım Rehberi", content:"Filtre ayda bir duru soğuk su ile yıkanmalıdır. En az 24 saat kurutulmalıdır." }
  ];
  const results = E.searchRecords(r, "V12 filtresi nasıl temizlenir", "V12", {});
  assert.equal(results[0].record.id, "care");
  assert.equal(E.hasProceduralEvidence(results, "V12 filtresi nasıl temizlenir"), true);
});
test("MyDyson pairing questions require actual connection evidence", () => {
  assert.equal(E.isMyDysonConnectIntent("MyDyson uygulamasını cihazıma nasıl bağlayabilirim"), true);
  assert.equal(E.hasSetupEvidence([{title:"MyDyson Care Bakım Programı",content:"Uygulama üzerinden bakım programı."}], "MyDyson uygulamasını cihazıma nasıl bağlayabilirim"), false);
  assert.equal(E.hasSetupEvidence([{title:"MyDyson bağlantı rehberi",content:"Bluetooth ve Wi-Fi açıkken cihazı MyDyson uygulamasıyla eşleştirin."}], "MyDyson uygulamasını cihazıma nasıl bağlayabilirim"), true);
  const deviceSpecific = [{title:"Dyson Spot+Scrub AI Robot",content:"MyDyson bağlantısı için Bluetooth izni verin ve cihazı eşleştirin."}];
  assert.equal(E.hasSetupEvidence(deviceSpecific, "MyDyson uygulamasını cihazıma nasıl bağlayabilirim"), false);
  assert.equal(E.hasSetupEvidence(deviceSpecific, "Spot+Scrub AI cihazımı MyDyson uygulamasına nasıl bağlarım"), true);
});
test("third-party brand documents cannot contaminate Dyson model searches", () => {
  const nurovi = { id:"nurovi", category:"Geneli", group:"Geneli", title:"Nurovi R2 Wash+Dry Teknik Özellikler", content:"MyDyson and filter cleaning notes." };
  const v12 = { id:"v12-care", category:"Bakım", group:"V12", title:"Dyson V12 Filtre Bakım Rehberi", content:"V12 filtresini soğuk suyla yıkayın ve 24 saat kurutun." };
  assert.equal(E.modelMatches(nurovi, "V12", false), false);
  assert.deepEqual(E.searchRecords([nurovi,v12], "V12 filtresi nasıl temizlenir", "V12", {}).map(x => x.record.id), ["v12-care"]);
  assert.deepEqual(E.searchRecords([nurovi,v12], "filtre temizliği", "", {}).map(x => x.record.id), ["v12-care"]);
});
test("general main-body process ranks above a region-specific record", () => {
  const r = [
    { id:"region", category:"Süreçler", group:"Gaziantep Bölgesi", title:"Gaziantep Bölgesi Garanti Kapsamında Parça Gönderim Süreci", content:"Ana gövde gönderim işlemleri." },
    { id:"general", category:"Süreçler", group:"Geneli", title:"Ana Gövde Gönderimlerinde Dikkat Edilecek Hususlar", content:"Ana gövde gönderim süreci." }
  ];
  assert.equal(E.searchRecords(r, "ana gövde gönderim süreci", "", {})[0].record.id, "general");
});
test("OCR nonbreaking hyphens are normalized in Dyson part codes", () => {
  const r = { id:"ocr-hyphen", category:"Parça Kodları", group:"V12", title:"V12 Parça Listesi", content:"Hazne | 965272‑01 | Toz haznesi" };
  assert.deepEqual(E.parsePartCodeRows(r).map(x => x.code), ["965272-01"]);
});
test("general warranty process is not treated as a part-code list", () => {
  const r = { id:"process", category:"Garanti ve Yedek Parça Süreçleri", title:"Dyson Garanti ve Yedek Parça Süreçleri Bilgilendirmesi", content:"Garanti sonrası destek ve servis süreçleri." };
  assert.equal(E.isPartRecord(r), false);
});
test("parser supports label-first, code-first and inline code formats", () => {
  const r = { category: "Parça Listesi", title: "Format test", content:
    "- Parça Adı: Hazne | Parça Kodu: 967363-01 | Şeffaf hazne\n" +
    "- 975374-01: Kapak Beyaz\n" +
    "- Hazne (Parça Kodu: 968778-01): Toz haznesi"
  };
  const parsed = E.parsePartCodeRows(r);
  assert.ok(parsed.some(x => x.name === "Hazne" && x.code === "967363-01"));
  assert.ok(parsed.some(x => x.name === "Kapak Beyaz" && x.code === "975374-01"));
  assert.ok(parsed.some(x => x.name === "Hazne" && x.code === "968778-01"));
});
test("evidence prompt stays within the configured context budget", () => {
  const long = Array.from({length: 30}, (_,i) => ({
    id: "r"+i, category: "Teknik Özellikler", group: "Geneli",
    title: "Teknik kayıt "+i, content: "Teknik açıklama ".repeat(800)
  }));
  const evidence = E.buildEvidenceContext(E.searchRecords(long, "teknik açıklama", "", {}), 7000);
  assert.ok(evidence.length <= 7000);
});

test("app routes missing part codes into research instead of returning early", () => {
  const fs = require("node:fs");
  const app = fs.readFileSync(require("node:path").join(__dirname, "../app.js"), "utf8");
  assert.match(app, /if\s*\(details\.code\)\s*\{/);
  assert.match(app, /const semanticFollowup=/);
  assert.match(app, /buildEvidenceContext\(factual,7600\)/);
  assert.match(app, /resolvePartCodes\(state\.records/);
});


test("OCR-prefixed and truncated JSON is unwrapped with a warning", () => {
  const r = {
    id:"ocr-truncated", category:"Genel", group:"Geneli", title:"image-crop",
    content:'BİRLİKTE ANALİZ EDİLEN FOTOĞRAFLAR: image-crop.jpg\n{\n "title":"Ana Gövede Servis Süreci",\n "category":"Süreçler",\n "group":"Ana Gövede Servis Süreci",\n "content":"Ana Gövede gönderim matrisi. Garanti varsa ücretsiz gönderim; garanti yeni bittiyse SPV.'
  };
  const unwrapped = E.unwrapRecord(r);
  assert.equal(unwrapped.title,"Ana Gövede Servis Süreci");
  assert.equal(unwrapped.category,"Süreçler");
  assert.equal(unwrapped.group,"Ana Gövede Servis Süreci");
  assert.match(unwrapped.content,/ücretsiz gönderim/);
  assert.equal(unwrapped.contentTruncated,true);
  assert.equal(E.normalizeText("Ana Gövede"),"ana govde");
  const evidence = E.buildEvidenceContext([{record:unwrapped,score:90}],3000);
  assert.match(evidence,/OCR metni kesilmiş/i);
});

test("maintenance evidence must come from one matching model record", () => {
  const actionOnly = {id:"v12-action",category:"Bakım",group:"V12",title:"V12 Filtre Temizliği",content:"Filtreyi yıkayın."};
  const unrelatedDetail = {id:"nurovi-detail",category:"Kullanım",group:"Geneli",title:"Nurovi Kurutma Talimatı",content:"Parçayı 24 saat oda sıcaklığında kurutun."};
  assert.equal(E.hasProceduralEvidence([actionOnly,unrelatedDetail],"V12 filtresi nasıl temizlenir"),false);
  assert.equal(E.hasProceduralEvidence([unrelatedDetail],"V12 filtresi nasıl temizlenir"),false);
  const complete = {id:"v12-complete",category:"Bakım",group:"V12",title:"V12 Filtre Bakım Rehberi",content:"Filtreyi ayda bir duru soğuk suyla yıkayın. 24 saat oda sıcaklığında kurutun."};
  assert.equal(E.hasProceduralEvidence([complete],"V12 filtresi nasıl temizlenir"),true);
});

test("model-specific maintenance retrieval excludes model-less third-party records", () => {
  const nurovi = {id:"nurovi",category:"Kullanım Kılavuzu",group:"Geneli",title:"Nurovi R2 Wash+Dry",content:"Filtreyi soğuk suyla yıkayın ve 24 saat kurutun."};
  const v12 = {id:"v12-care",category:"Bakım",group:"V12",title:"V12 Filtre Bakım Rehberi",content:"V12 filtresini soğuk suyla yıkayın ve 24 saat kurutun."};
  const results = E.searchRecords([nurovi,v12],"V12 filtresi nasıl temizlenir","V12",{});
  assert.deepEqual(results.map(x=>x.record.id),["v12-care"]);
});

test("repeated V8 source records with the same valid code set are not marked conflicting", () => {
  const a = {id:"v8a",category:"Parça Kodları",group:"V8 Cyclone (SV55)",title:"V8 Cyclone (SV55) Parça Kodları",content:"Hazne | 975440-01 | Toz haznesi\nHazne | 975440-03 | Toz haznesi"};
  const b = {id:"v8b",category:"Parça Kodları",group:"V8 Cyclone (SV55)",title:"V8 Cyclone (SV55) Parça Listesi",content:"Hazne | 975440-01 | Toz haznesi\nHazne | 975440-03 | Toz haznesi"};
  const result = E.resolvePartCodes([a,b],"SV55","hazne",false,false,"cyclone");
  assert.equal(result.status,"found");
  assert.deepEqual(result.rows.map(x=>x.code).sort(),["975440-01","975440-03"]);
});


test("V16 hazne lookup excludes the runner, inlet valve and mini-motorhead bin component", () => {
  const v16 = {
    id:"v16-piston",category:"Parça Kodları",group:"V16 Piston (SV53)",title:"V16 Piston Parça Listesi",
    content:"Hazne Kızağı | 965766-01 | Alt kızak\n"+
      "Hazne | 965670-01 | Şeffaf toz haznesi\n"+
      "Hazne Giriş Vanası | 965740-01 | Otomatik boşaltma aparatı\n"+
      "Mini Motorhead Şeffaf Hazne Parçası | 966218-01 | Mini Motorhead parça grubu"
  };
  const bin = E.resolvePartCodes([v16],"V16","hazne",false,false,"");
  assert.equal(bin.status,"found");
  assert.deepEqual(bin.rows.map(x=>x.code),["965670-01"]);
  const runner = E.resolvePartCodes([v16],"V16","hazne kızağı",false,false,"");
  assert.deepEqual(runner.rows.map(x=>x.code),["965766-01"]);
  const valve = E.resolvePartCodes([v16],"V16","hazne giriş vanası",false,false,"");
  assert.deepEqual(valve.rows.map(x=>x.code),["965740-01"]);
});

test("V15 service fee phrasing retrieves the specific paid-pipe service record", () => {
  const service = {
    id: "v15-service",
    category: "Arıza",
    group: "Geneli",
    title: "V15 Cihaz Borusu Esneme ve Servis Süreci",
    content: "V15 cihazın borusunda esneme olduğu, cihaz V12 olmadığı için ücretsiz gönderilemediği belirtilmiştir. Serviste bu boru hususunda ücretsiz destek sunulamayacağı ve ücretli boru alımına yönlendirilmesi gerektiği ifade edilmiştir."
  };
  const results = E.searchRecords([service], "V15 servis süreci ücreti", "V15", {});
  assert.equal(results[0]?.record.id, "v15-service");
  assert.ok(E.tokens("ücreti").includes("ucret"));
});


test("Turkish case suffixes and verb forms normalize to the same technical terms", () => {
  const tokens = E.tokens("Borusunda pim kırığı var, filtreyi yıkayıp kurutmalıyım");
  assert.ok(tokens.includes("boru"));
  assert.ok(tokens.includes("pim"));
  assert.ok(tokens.includes("kirik"));
  assert.ok(tokens.includes("filtre"));
  assert.ok(tokens.includes("yika"));
  assert.ok(tokens.includes("kurut"));
});

test("strict model matching accepts a model written inside an FS body", () => {
  const fs = {
    id:"fs-body-model",category:"Süreçler",group:"Geneli",title:"Ürün Garanti ve Destek Kapsamı Kuralları",
    content:"V12 cihazların borusunda yaşanan pim kırılması için garanti kapsamında order girebiliriz."
  };
  assert.equal(E.modelMatches(fs,"V12",true),true);
  assert.ok(E.searchRecords([fs],"V12 boruda pim kırığı","V12",{}).some(x=>x.record.id==="fs-body-model"));
});

test("SV20 resolves through its V12 family alias even when the title only says V12", () => {
  const v12 = {
    id:"v12-alias",category:"Parça Kodları",group:"Geneli",title:"V12 Parça Listesi",
    content:"V12 (SV20/SV26/SV30) uyumlu cihazlar. Lazer başlık | 972522-02 | SV20."
  };
  assert.equal(E.modelMatches(v12,"SV20",true),true);
  assert.ok(E.searchRecords([v12],"SV20 başlık kodu","SV20",{}).some(x=>x.record.id==="v12-alias"));
});

test("a specific boru-pim FS record outranks a generic V15 boru-esneme record", () => {
  const fs = {
    id:"fs-pipe-pin",category:"Garanti Süreci",group:"Geneli",title:"Ürün Garanti ve Destek Kapsamı Kuralları",
    content:"V12 cihazların borusunda yaşanan pim kırılması ve kullanıma engel sallanma, esneme durumu için garanti kapsamında order girebiliriz. ÜRÜN MODELİ: V12."
  };
  const unrelated = {
    id:"v15-pipe-flex",category:"Arıza",group:"Geneli",title:"V15 Cihaz Borusu Esneme ve Servis Süreci",
    content:"V15 cihazın borusunda esneme olduğu, siklon bölgesi değiştirilmiş ancak boru kısmı sallanmaya devam etmektedir."
  };
  const results = E.searchRecords([unrelated,fs],"Boruda pim kırığı var ne yapmalıyım","",{});
  assert.equal(results[0].record.id,"fs-pipe-pin");
  assert.equal(results.some(x=>x.record.id==="v15-pipe-flex"),false);
});

test("escaped FS question-answer records are parsed for historical phrasing examples", () => {
  const qa = {
    id:"nova_q_escaped",category:"Sorulan Sorular",group:"Soru-Cevap",title:"SV47 motorbar başlık kodları",
    content:"SORU:\\\\nSv47 motorbar başlık kodları nedir\\\\n\\\\nYANIT:\\\\nSV47 motorbar başlık kodu 974950-01'dir."
  };
  assert.equal(E.isHistoryRecord(qa),true);
  const parsed = E.parseQuestionAnswer(qa);
  assert.equal(parsed.question,"Sv47 motorbar başlık kodları nedir");
  assert.match(parsed.answer,/974950-01/);
});

test("filter comparison scoring prefers records that contain both front-filter colors", () => {
  const unrelated = {
    id:"generic-blue",category:"Teknik Özellikler",group:"Geneli",title:"Clean Wash Hygiene Ürün Özellikleri",
    content:"Mavi gövde ve mor temizlik haznesi. Filtre bakımı için su kullanın."
  };
  const parts = {
    id:"v8-filter-parts",category:"Parça Kodları",group:"V8 Cyclone (SV55)",title:"V8 Cyclone (SV55) Parça Kodları",
    content:"Ön Filtre (Mor) | 975286-01 | SV55\nÖn Filtre (Mavi) | 975286-02 | SV55"
  };
  const results = E.searchRecords([unrelated,parts],"Mavi ve mor filtre arasındaki fark nedir","",{});
  assert.equal(results[0].record.id,"v8-filter-parts");
});

test("maintenance evidence must match the component named in the question", () => {
  const wrongComponent = {
    id:"v12-head-clean",category:"Bakım",group:"V12",title:"V12 Başlık Temizliği",
    content:"Başlık içindeki rollerı çıkarın, temizleyin ve 24 saat kurutun."
  };
  assert.equal(E.hasProceduralEvidence([wrongComponent],"V12 filtresi nasıl temizlenir"),false);
  const rightComponent = {
    id:"v12-filter-clean",category:"Bakım",group:"V12",title:"V12 Filtre Bakım Rehberi",
    content:"Filtreyi ayda bir duru soğuk suyla yıkayın. 24 saat oda sıcaklığında kurutun."
  };
  assert.equal(E.hasProceduralEvidence([rightComponent],"V12 filtresi nasıl temizlenir"),true);
});


test("SV20 part lookup excludes the SV46-only Submarine head", () => {
  const family = {
    id:"v12-family-parts",category:"Parça Kodları",group:"V12",
    title:"V12 (SV20/SV46) Uyumlu Parça Kodları",
    content:"V12 (SV20/SV46)\nLazer Slim Fluffy | 972522-02 | SV20/SV46\nMotorbar | 972182-02 | SV20/SV46\nSubmarine Başlık | 974690-02 | Yalnızca SV46 modeli için uyumludur."
  };
  const sv20 = E.resolvePartCodes([family],"SV20","başlık",false,false,"");
  const sv46 = E.resolvePartCodes([family],"SV46","başlık",false,false,"");
  assert.equal(sv20.status,"found");
  assert.equal(sv20.rows.some(row=>/submarine/i.test(row.name)),false);
  assert.equal(sv46.rows.some(row=>/submarine/i.test(row.name)),true);
});

test("V12 family can include a variant-only part with its explicit compatibility warning", () => {
  const family = {
    id:"v12-family-parts",category:"Parça Kodları",group:"V12",
    title:"V12 (SV20/SV46) Uyumlu Parça Kodları",
    content:"V12 (SV20/SV46)\nLazer Slim Fluffy | 972522-02 | SV20/SV46\nSubmarine Başlık | 974690-02 | Yalnızca SV46 modeli için uyumludur."
  };
  const result = E.resolvePartCodes([family],"V12","başlık",false,false,"");
  const submarine = result.rows.find(row=>/submarine/i.test(row.name));
  assert.ok(submarine);
  assert.match(submarine.compatibilityNote,/SV46/);
});

test("a model-specific title blocks stray model mentions in an unrelated product document", () => {
  const carBoat = {
    id:"hh15-parts",category:"Parça Kodları",group:"Car+Boat (HH15)",
    title:"Car+Boat (HH15) Yedek Parça Listesi",
    content:"Dyson V8 Cyclone and V10 Konical SV55 are other products.\nHazne | 972296-01 | HH15."
  };
  assert.equal(E.modelMatches(carBoat,"V8",true),false);
  assert.equal(E.modelMatches(carBoat,"SV55",true),false);
});

test("same V12 hazne code across multiple V12 records does not trigger a false clarification", () => {
  const records = [
    {id:"v12-base",category:"Parça Kodları",group:"V12",title:"V12 Parça Listesi",content:"Hazne | 965272-01 | V12"},
    {id:"v12-sv20",category:"Parça Kodları",group:"V12",title:"V12 Detect Slim (SV20) Parça Listesi",content:"Hazne | 965272-01 | SV20"}
  ];
  const result = E.resolvePartCodes(records,"V12","hazne",false,false,"");
  assert.equal(result.status,"found");
  assert.deepEqual([...new Set(result.rows.map(row=>row.code))],["965272-01"]);
});

test("V8 Cyclone hint resolves its hazne codes while broad V8 asks for the variant", () => {
  const records = [
    {id:"v8-old",category:"Parça Kodları",group:"V8 (SV10/SV25)",title:"V8 (SV10/SV25) Yedek Parça Listesi",content:"Hazne | 967699-01 | SV10/SV25"},
    {id:"v8-cyclone",category:"Parça Kodları",group:"V8 Cyclone (SV55)",title:"V8 Cyclone (SV55) Parça Listesi",content:"Hazne | 975440-01 | SV55\nHazne | 975440-03 | SV55"}
  ];
  const broad = E.resolvePartCodes(records,"V8","hazne",false,false,"");
  const cyclone = E.resolvePartCodes(records,"V8","hazne",false,false,"cyclone");
  assert.equal(broad.status,"clarify");
  assert.equal(cyclone.status,"found");
  assert.deepEqual([...new Set(cyclone.rows.map(row=>row.code))].sort(),["975440-01","975440-03"]);
});


test("V12 boru esneme and sallanma complaint resolves the warranty FS record deterministically", () => {
  const fs = {
    id:"fs-v12-pipe-warranty",category:"Garanti Süreci",group:"Geneli",
    title:"Ürün Garanti ve Destek Kapsamı Kuralları",
    content:"V12 cihazların borusunda yaşanan pim kırılması ve kullanıma engel sallanma, esneme durumu için GARANTİ KAPSAMINDA order girebiliriz. 13.08.2026 ÜRÜN MODELİ: V12."
  };
  const v15 = {
    id:"v15-pipe-paid",category:"Arıza",group:"Geneli",
    title:"V15 Cihaz Borusu Esneme ve Servis Süreci",
    content:"V15 cihazın borusunda esneme vardır. Ücretli boru alımına yönlendirilmelidir."
  };
  const result = E.resolvePipeSwayWarranty([v15,fs],"V12 boruda esneme sallanma var","V12");
  assert.equal(result.id,"fs-v12-pipe-warranty");
  assert.equal(E.resolvePipeSwayWarranty([v15,fs],"V12 boruda sallanıyor","V12").id,"fs-v12-pipe-warranty");
  assert.equal(E.resolvePipeSwayWarranty([v15,fs],"SV20 borusu esniyor","SV20").id,"fs-v12-pipe-warranty");
  assert.equal(E.resolvePipeSwayWarranty([v15,fs],"V15 boruda esneme sallanma var","V15"),null);
  assert.equal(E.resolvePipeSwayWarranty([v15,fs],"boruda esneme sallanma var",""),null);
});

// Regression suite includes V12/SV20 pipe-sway warranty matching.

// Latest Turkish inflection normalization included in the regression run.

// Validate borusu Turkish inflection regression.

// Include the final natural-language matcher revision.
