const test = require("node:test");
const assert = require("node:assert/strict");
const E = require("../question-engine.js");

const records = [
  { id:"v12", category:"Yedek Parça ve Aksesuar", group:"SV20/SV26/SV30/SV34/SV35/SV46",
    title:"V12 Parça Listesi ve Açıklamaları",
    content:"BİRLİKTE ANALİZ EDİLEN FOTOĞRAFLAR: image-crop.jpg\nV12 (SV20/SV26/SV30/SV34/SV35/SV46)\n- Filtre | 971517-01 | Standart filtre\n- Filtre | 972126-02 | Mavi renkli HEPA filtre\n- Hazne | 965272-01 | Şeffaf toz haznesi\n- Lazer Slim Fluffy | 972522-02 | Başlık\n- Motorbar | 972182-02 | Motorlu başlık\n- Submarine Başlık | 974690-02 | Yalnızca (SV46 modeli için uyumludur)" },
  { id:"v8", category:"Parça Kodları", group:"V8 Cyclone (SV55)", title:"V8 Cyclone (SV55) Parça Kodları",
    content:"- Parça Adı: Motorbar | Parça Kodu: 975289-01 | Uyumlu Cihazlar: SV55\n- Parça Adı: Filtre (Mavi) | Parça Kodu: 975288-02 | Arka filtre\n- Parça Adı: Ön Filtre (Mor) | Parça Kodu: 975286-01 | Ön filtre\n- Parça Adı: Hazne | Parça Kodu: 975440-01 | Şeffaf hazne" },
  { id:"v10", category:"Parça Kodları", group:"V10 Konical (SV55)", title:"V10 Konical (SV55) Parça Kodları",
    content:"- Konik Motorhead | Parça Kodu: 975813-01 | Başlık\n- Filtre | Parça Kodu: 975288-02 | Arka filtre\n- Hazne | Parça Kodu: 975440-02 | Şeffaf hazne" },
  { id:"process", category:"Süreçler", group:"Geneli", title:"Ana Gövde Gönderimlerinde Dikkat Edilecek Hususlar",
    content:"Garanti devam ediyorsa ana gövde gönderim koşulları ve stok kontrolü değerlendirilir. Garanti bittiyse işlem türü farklılaşır." },
  { id:"ocr", category:"Genel", group:"Geneli", title:"image-crop",
    content:"BİRLİKTE ANALİZ EDİLEN FOTOĞRAFLAR: image-crop.jpg\n{\n \"title\":\"Kablosuz Süpürge Ana Gövde Servis Süreci ve SKU Rehberi\",\n \"category\":\"Süreçler\",\n \"group\":\"Ana Gövde Servis Süreci\",\n \"content\":\"Ana gövde gönderim karar matrisi. Garanti var ise ücretsiz gönderim; garanti yeni bitmişse SPV; garanti yoksa ücretli RTB.\"\n}" },
  { id:"qa_bad", category:"SoruCevapGecmisi", group:"Soru-Cevap", title:"SV55 parça kodları",
    content:'{"question":"SV55 parça kodları","answer":"FS Desteği Alınması Gerekli. Bilgi bankasında bu soruyu doğrulayacak yeterli kayıt bulunamadı."}' },
  { id:"care", category:"Bakım", group:"Geneli", title:"MyDyson Care Bakım Programı İşlem Rehberi",
    content:"MyDyson Care bakım paketi ve Premium Care satış süreci. Bakım programı detayları." },
  { id:"noise1", category:"Genel", group:"Geneli", title:"Rastgele teknik açıklama", content:"Gövde, cihaz, filtre ve genel açıklama." },
  { id:"noise2", category:"Genel", group:"Geneli", title:"Başka rastgele kayıt", content:"Başlık, filtre, model, parça kelimeleri geçen ilgisiz metin." }
];

test("Turkish normalization", () => {
  assert.equal(E.normalizeText("Çalışmıyor, Şeffaf Hazne"), "calismiyor seffaf hazne");
});
test("compact model extraction", () => {
  assert.equal(E.extractModels("SV55HAZNE")[0], "SV55");
});
test("OCR JSON after FS photo preamble is unwrapped", () => {
  const r=E.unwrapRecord(records.find(x=>x.id==="ocr"));
  assert.equal(r.title,"Kablosuz Süpürge Ana Gövde Servis Süreci ve SKU Rehberi");
  assert.equal(r.category,"Süreçler");
  assert.match(r.content,/ücretsiz gönderim/);
});
test("part parser handles pipe, label-first and code-first rows", () => {
  const rows=E.parsePartCodeRows({id:"formats",category:"Parça Listesi",title:"Formatlar",content:
    "- Parça Adı: Hazne | Parça Kodu: 967363-01 | Şeffaf hazne\n"+
    "- Parça Kodu: 975374-01 | Parça Adı: Kapak Beyaz\n"+
    "- 968778-01: Hazne Kapağı\n"+
    "| Motorbar | 972182-02 | Motorlu başlık |"});
  assert.ok(rows.some(x=>x.name==="Hazne"&&x.code==="967363-01"));
  assert.ok(rows.some(x=>x.name==="Kapak Beyaz"&&x.code==="975374-01"));
  assert.ok(rows.some(x=>x.name==="Hazne Kapağı"&&x.code==="968778-01"));
  assert.ok(rows.some(x=>x.name==="Motorbar"&&x.code==="972182-02"));
});
test("V12 hazne lookup finds the exact code", () => {
  const r=E.resolvePartCodes(records,"V12 hazne kodu","V12");
  assert.equal(r.status,"found");
  assert.ok(r.rows.some(x=>x.code==="965272-01"));
});
test("V12 head list retains SV46-only compatibility", () => {
  const r=E.resolvePartCodes(records,"V12 başlık kodları","V12");
  assert.equal(r.status,"found");
  assert.ok(r.rows.some(x=>x.code==="974690-02"&&/SV46/.test(x.compatibilityNote)));
});
test("SV55 ambiguity asks for V8 Cyclone or V10 Konical", () => {
  const r=E.resolvePartCodes(records,"SV55 hazne kodu","SV55");
  assert.equal(r.status,"clarify");
  assert.match(r.question,/v8 cyclone/i);
  assert.match(r.question,/v10 konical/i);
});
test("explicit V8 Cyclone selects only V8 variant", () => {
  const r=E.resolvePartCodes(records,"SV55 V8 Cyclone hazne kodu","SV55");
  assert.equal(r.status,"found");
  assert.deepEqual(r.rows.map(x=>x.code),["975440-01"]);
});
test("negative generated Q&A history never enters retrieval", () => {
  assert.equal(E.isRejectedHistory(records.find(x=>x.id==="qa_bad")),true);
  const r=E.search(records,"SV55 parça kodları",{model:"SV55",limit:20});
  assert.ok(!r.some(x=>x.record.id==="qa_bad"));
});
test("V12 query excludes other model parts", () => {
  const r=E.search(records,"V12 başlık kodları",{model:"V12",limit:20});
  assert.ok(!r.some(x=>x.record.id==="v8"||x.record.id==="v10"));
  assert.ok(r.some(x=>x.record.id==="v12"));
});
test("two-color comparison prioritizes a record containing both colors", () => {
  const r=E.search(records,"mavi ve mor filtre arasındaki fark nedir",{limit:20});
  assert.ok(r.length);
  assert.equal(r[0].record.id,"v8");
});
test("procedure language finds both native and OCR-wrapped records", () => {
  const r=E.search(records,"ana gövde gönderim süreci garanti devam ediyor",{limit:20});
  assert.ok(r.some(x=>x.record.id==="process"));
  assert.ok(r.some(x=>x.record.id==="ocr"));
});
test("MyDyson Care is not treated as MyDyson app connection evidence", () => {
  const r=E.search(records,"MyDyson uygulamasına bağlanamıyorum",{limit:20});
  assert.ok(!r.some(x=>x.record.id==="care"&&x.score>40));
});
test("context builder stays within configured character budget", () => {
  const long=Array.from({length:25},(_,i)=>({record:{id:"x"+i,title:"Teknik kayıt "+i,category:"Teknik",group:"Genel",content:"Açıklama ".repeat(900)},score:20}));
  assert.ok(E.buildContext(long,{maxChars:6000}).length<=6000);
});
