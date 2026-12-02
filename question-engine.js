(function(root,factory){const api=factory();if(typeof module!=="undefined"&&module.exports)module.exports=api;if(root)root.DysonQuestionEngine=api;})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
const ALIASES={SV20:["SV20","V12"],V12:["V12","SV20","SV26","SV30","SV34","SV35","SV46"],SV22:["SV22","V15"],V15:["V15","SV22"],SV47:["SV47","V15S"],V15S:["V15S","SV47"],SV53:["SV53","V16"],V16:["V16","SV53"],SV55:["SV55","V8","V8 CYCLONE"],V8:["V8","SV55","V8 CYCLONE"],SV58:["SV58","V10"],V10:["V10","SV58"],SV23:["SV23","GEN5","GEN 5"],GEN5:["GEN5","GEN 5","SV23"],SV51:["SV51","V11 ADVANCED"],V11:["V11","SV51","SV14","SV15","SV17","SV28"]};
const STOP=new Set(["ve","ile","bir","bu","şu","o","ne","nasıl","nasil","nedir","mi","mı","mu","mü","için","icin","bana","benim","dyson","cihaz","cihazım","cihazim","model","fark","farkı","farki","hakkında","hakkinda","lütfen","lutfen","acaba","var","yap","yapmalıyım","yapmaliyim","yapmalıyım","yapacağım","yapacagim","yapabilirim","edebilirim","olur","olmalı","olmali","istiyorum","isterim","gerekiyor","gerekir"]);
const SYN={
 filtre:["filter","hepa","ön filtre","arka filtre","pre filter","filter cleaning","filter wash","temizlik","wash","clean"],
 hazne:["toz haznesi","şeffaf hazne","dust bin","dustbin"],
 boru:["uzatma borusu","wand","tube","pipe"],
 başlık:["motorhead","motorbar","fluffy","submarine","floor head"],
 motorbar:["motorhead","başlık","fırça başlığı"],
 motorhead:["motorbar","başlık","fırça başlığı"],
 pim:["pin"],
 kırık:["kırıldı","kırılmış","kırılma","çatlak","hasar","broken"],
 batarya:["pil","battery"],
 mavi:["blue"],
 mor:["purple"],
 çatlak:["kırık","kırıldı","çatladı","hasar"],
 esneme:["gevşek","oynuyor","sallanıyor","boşluk"],
 ücret:["ücretli","fiyat","bedel","tarife"],
 servis:["onarım","tamir","repair"],
 "ana gövde":["gövde","motor gövde","main body"],
 gövde:["ana gövde","motor gövde","main body"],
 haritalandırma:["haritalama","harita","mapping"],
 bağlanma:["eşleştirme","bağlama","connect","pair"],
 temizlik:["temizle","clean","cleaning","wash","yıka","rinse","dry"],
 temizle:["temizlik","clean","cleaning","wash","yıka"]
};
function norm(v){return String(v||"").replace(/\b(SV\s?\d{2,3}|V\s?\d{1,2}[A-Z]?|GEN\s?5)(?=[A-ZÇĞİÖŞÜ])/gi,"$1 ").toLocaleLowerCase("tr-TR").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/ı/g,"i").replace(/\bgovede\b/g,"govde").replace(/\bstoktu\b/g,"stokta").replace(/\blaser\b/g,"lazer").replace(/\bfilters?\b/g,"filtre").replace(/[^a-z0-9]+/g," ").replace(/\s+/g," ").trim();}
const STEM={filtresi:"filtre",filtreyi:"filtre",filtrenin:"filtre",filtreler:"filtre",filtreleri:"filtre",haznesi:"hazne",hazneyi:"hazne",haznenin:"hazne",boruda:"boru",boruya:"boru",boruyu:"boru",borudan:"boru",borusuna:"boru",borusunu:"boru",borusunda:"boru",borusu:"boru",borusunun:"boru",borusundaki:"boru",pimde:"pim",pimin:"pim",pimini:"pim",piminde:"pim",piminden:"pim",piminin:"pim",basliginda:"baslik",basligina:"baslik",basligini:"baslik",basliginin:"baslik",filtrede:"filtre",saatte:"saat",kirigi:"kirik",kiriklari:"kirik",kirikta:"kirik",kirilmis:"kirik",kirilmislar:"kirik",kirilirdi:"kirik",kurutulmaliyim:"kurut",kurutmaliyim:"kurut",sallanma:"sallan",sallanmasi:"sallan",sallaniyor:"sallan",kiriklari:"kirik",kiriklarinda:"kirik",kirilmasi:"kirik",kirilma:"kirik",basligi:"baslik",basligini:"baslik",basliklari:"baslik",bataryasi:"batarya",bataryayi:"batarya",parcasi:"parca",parcanin:"parca",kodlari:"kod",kodunu:"kod",kodu:"kod",temizlenir:"temizlik",temizlenmelidir:"temizlik",temizlenmeli:"temizlik",temizlenmesi:"temizlik",temizligi:"temizlik",temizligini:"temizlik",temizleme:"temizlik",temizlemek:"temizlik",yikanir:"yika",yikanmali:"yika",yikanmalidir:"yika",yikanarak:"yika",yikanip:"yika",yikama:"yika",yikayin:"yika",garantisi:"garanti",garantinin:"garanti",ucreti:"ucret",ucretini:"ucret",ucretler:"ucret",ucretleri:"ucret",ucretli:"ucret",ucretsiz:"ucret",fiyati:"fiyat",fiyatini:"fiyat",bedeli:"bedel",bedelini:"bedel",motorunda:"motor",motoru:"motor",ucretli:"ucret",tamiri:"tamir",tamirini:"tamir",uygulamasini:"uygulama",uygulamasi:"uygulama",baglayabilirim:"bagla",baglanir:"bagla",baglanmiyor:"bagla",kurutulmalidir:"kurut",kurutulmali:"kurut",kurutulmasi:"kurut",kurutun:"kurut",kurutulup:"kurut",gonderimlerinde:"gonderim",gonderiminde:"gonderim",gonderimleri:"gonderim",gonderimi:"gonderim",gonderilmesi:"gonderim",gonderilir:"gonderim",sureci:"surec",surecleri:"surec",haritalandirilir:"haritalandirma",haritalama:"haritalandirma",haritalandirmak:"haritalandirma"};
function stemToken(token){
 const t=String(token||"");
 if(STEM[t])return STEM[t];
 const suffixes=["sundaki","sunda","sunun","unun","inin","inde","inda","ina","ini","lari","leri","larin","lerin","larimizdan","lerimizden","larinizdan","lerinizden","larimiz","lerimiz","lariniz","leriniz","larindan","lerinden","larinda","lerinde","larinin","lerinin","larina","lerine","lardan","lerden","larda","lerde","larini","lerini","siniz","sınız","sunuz","sünüz","imiz","ımız","umuz","ümüz","iniz","ınız","unuz","ünüz","indan","inden","unda","ünde","suna","sine","sini","sunu","sünü","daki","deki","taki","teki","dan","den","tan","ten","nin","nın","nun","nün","yla","yle","lar","ler","dır","dir","dur","dür","tır","tir","tur","tür","mış","miş","muş","müş","yor","ıyor","iyor","uyor","üyor","acak","ecek","malı","meli","arak","erek","ınca","ince","unca","ünce","yıp","yip","yup","yüp","ıp","ip","up","üp","mak","mek","nda","nde","nı","ni","nu","nü"];
 for(const suffix of suffixes){
  if(t.endsWith(suffix)&&t.length-suffix.length>=3){
   let root=t.slice(0,-suffix.length);
   if(root.endsWith("g"))root=root.slice(0,-1)+"k";
   return root;
  }
 }
 return t;
}
function tok(v){return [...new Set(norm(v).split(" ").map(t=>stemToken(t)).filter(t=>t.length>1&&!STOP.has(t)))];}
function models(v){const s=String(v||"").toLocaleUpperCase("tr-TR"),out=[],re=/(?:^|[^A-Z0-9])(SV\s?\d{2,3}|V\s?\d{1,2}[A-Z]?|GEN\s?5|(?:WP|HP|PH|BP|TP|AM|DP|HD|HS|HH|CY|AB|ER|RB)\s?\d{2,3}[A-Z]?)(?=$|[^A-Z0-9])/g;let m;while((m=re.exec(s))!==null){const x=m[1].replace(/\s+/g,"");if(!out.includes(x))out.push(x);} (s.match(/(?:SV\d{2,3}|V\d{1,2}[A-Z]?|GEN5)(?=[A-ZÇĞİÖŞÜ])/g)||[]).forEach(x=>{if(!out.includes(x))out.push(x);});return out;}
function aliases(m){const k=String(m||"").toUpperCase().replace(/\s+/g,"");return [...new Set((ALIASES[k]||[k]).concat([k]).map(norm).filter(Boolean))];}
function extractEmbeddedJson(text){
 const source=String(text||""),start=source.indexOf("{");
 if(start<0)return null;
 const lastBrace=source.lastIndexOf("}"),truncated=lastBrace<start;
 const block=source.slice(start,truncated?source.length:lastBrace+1);
 const field=name=>{
  const match=block.match(new RegExp('"'+name+'"\\s*:\\s*"([^"]*)"'));
  return match?match[1]:"";
 };
 const key=block.indexOf('"content"');
 if(key<0)return null;
 const colon=block.indexOf(":",key),valueStart=block.indexOf('"',colon+1);
 if(valueStart<0)return null;
 let body="";
 if(truncated)body=block.slice(valueStart+1);
 else{
  const close=block.lastIndexOf('"',block.length-2);
  body=close>valueStart?block.slice(valueStart+1,close):block.slice(valueStart+1);
 }
 body=body.replace(/\\n/g,"\n").replace(/\\"/g,'"').replace(/\\\\/g,"\\");
 return {title:field("title"),category:field("category"),group:field("group"),content:body,_truncated:truncated};
}
function unwrap(r){
 const o=Object.assign({},r||{}),raw=String(o.content||"");
 let c=raw;
 for(let i=0;i<3;i++){
  let p=null;
  try{p=JSON.parse(c);}catch{p=extractEmbeddedJson(c);}
  if(typeof p==="string"){c=p;continue;}
  if(p&&typeof p==="object"&&typeof p.content==="string"){
   if(p.title&&(!o.title||/^image[-_ ]?crop|^img[_-]/i.test(o.title)))o.title=String(p.title);
   if(p.category&&(!o.category||o.category==="Genel"))o.category=String(p.category);
   if(p.group&&(!o.group||o.group==="Geneli"))o.group=String(p.group);
   if(p._truncated)o.contentTruncated=true;
   c=p.content;
   continue;
  }
  break;
 }
 o.rawContent=raw;
 o.content=c;
 return o;
}
function modelMatch(r,m,strict){
 const x=unwrap(r),identity=norm(String(x.title||"")+" "+String(x.group||""));
 if(/\b(nurovi|roborock|dreame|ecovacs|shark|irobot|roomba|xiaomi|eufy|tineco)\b/.test(identity)&&!identity.includes("dyson"))return false;
 if(!m)return true;
 const p=models(String(x.title||"")+" "+String(x.group||"")),c=models(x.content);
 const requested=String(m).toUpperCase().replace(/\s+/g,"");
 const requestAliases=new Set(aliases(requested).map(norm));
 if(/^SV\d/.test(requested)){
  if(p.includes(requested))return true;
  const familyInTitle=p.some(token=>requestAliases.has(norm(token)));
  if(p.length&&!familyInTitle)return false;
  if(c.includes(requested))return true;
  if(strict)return false;
  return p.length+c.length===0;
 }
 const hit=list=>list.some(token=>{
  const key=norm(token);
  if(requestAliases.has(key))return true;
  return aliases(token).some(alias=>requestAliases.has(norm(alias)));
 });
 const primaryConsumers=p.filter(z=>/^(V\d|GEN5)/.test(z));
 if(/^(V\d|GEN5)/.test(requested)&&primaryConsumers.length&&!primaryConsumers.includes(requested))return false;
 if(hit(p))return true;
 if(p.length)return false;
 if(hit(c))return true;
 if(strict)return false;
 return c.length===0;
}
function history(r){const x=unwrap(r),s=norm(x.category)+" "+norm(x.group),id=String(x.id||"");if(/soru.?cevap.?gecmisi|sorucevapgecmisi|cozum.?takibi|history/.test(s))return true;return /sorulan sorular/.test(norm(x.category))&&/^(?:nova_q_|qa_)/i.test(id);}
function negativeHistory(r){if(!history(r))return false;const x=unwrap(r),s=norm(x.content)+" "+norm(x.title);return /fs destegi|sonuc yok|yeterli kayit bulunamadi|dogrulayacak yeterli/.test(s);}
function qa(r){
 let v=String((r||{}).content||"").trim();
 for(let i=0;i<3;i++){
  try{
   const p=JSON.parse(v);
   if(p&&typeof p==="object"){
    if(p.question||p.answer)return {question:String(p.question||""),answer:String(p.answer||"")};
    if(typeof p.content==="string"){v=p.content;continue;}
   }else if(typeof p==="string"){v=p;continue;}
  }catch{}
  break;
 }
 // OCR and earlier upload flows sometimes persisted escaped line breaks literally.
 v=v.replace(/\\{1,2}r/g,"\r").replace(/\\{1,2}n/g,"\n");
 const m=v.match(/(?:^|\n)\s*SORU\s*:\s*([\s\S]*?)\n+\s*(?:YANIT|CEVAP)\s*:\s*([\s\S]*)$/i);
 return m?{question:m[1].trim(),answer:m[2].trim()}:null;
}
function partRecord(r){const x=unwrap(r),c=norm(x.category),t=norm(x.title),body=String(x.content||"").replace(/[‐‑‒–—−]/g,"-");if(history(x))return false;const listTitle=/parca listesi|parca kodlari|yedek parca listesi|yedek parca kodlari|aksesuar listesi|part list|part codes/.test(t);return listTitle||(/parca|yedek|aksesuar|part/.test(c)&&/\b\d{5,}-\d{2,}\b/.test(body));}
function cleanName(s){return String(s||"").replace(/^\s*[-*•\d.)]+\s*/,"").replace(/^[|:;,–-]+\s*/,"").replace(/^parça\s*adı\s*:\s*/i,"").replace(/\s*(?:\||;)?\s*(?:parça\s*kodu|part\s*number)\s*:.*/i,"").replace(/\s+/g," ").trim().replace(/[|:;,–-]+$/,"").trim();}
function parseRows(r){
 const x=unwrap(r),c=String(x.content||"").replace(/[‐‑‒–—−]/g,"-"),out=[],codeRx=/\b\d{5,}-\d{2,}\b/g;
 const cleanDescription=s=>String(s||"").replace(/^\s*[|:;,–-]+\s*/,"").replace(/^\s*(?:açıklama|description)\s*:\s*/i,"").replace(/[|]+$/,"").trim();
 const add=(n,k,d)=>{n=cleanName(n);d=cleanDescription(d);if(n&&k&&!/^(model|parça adı|parça kodu|uyumlu cihazlar|açıklama|tablo başlığı)$/i.test(n))out.push({name:n,code:k,description:d,recordId:x.id||"",recordTitle:x.title||""});};
 const lines=c.replace(/\r\n/g,"\n").replace(/\\n/g,"\n").replace(/\r/g,"\n").split(/\n/);
 const isHeader=s=>/^(model|parça adı|parça kodu|uyumlu cihazlar|açıklama|tablo başlığı)$/i.test(norm(s).trim());
 const isService=s=>/^(?:uyumlu cihazlar\s*:\s*)?sv\d+(?:\s*\/\s*sv\d+)*$/i.test(String(s||"").trim());
 const exactCodes=s=>{
  const value=String(s||""),codes=[...value.matchAll(codeRx)].map(m=>m[0]);
  if(!codes.length)return [];
  const residual=value.replace(codeRx,"").replace(/\b(?:ve|and)\b/gi,"").replace(/[\/,;()\s]/g,"").trim();
  return residual?[]:codes;
 };
 const codesInCell=s=>{
  const exact=exactCodes(s);
  if(exact.length)return exact;
  return /(?:parça\s*kodu|part\s*number)\s*:/i.test(String(s||""))?[...String(s).matchAll(codeRx)].map(m=>m[0]):[];
 };
 const parsePipeCells=cells=>{
  const codeIndexes=[];
  cells.forEach((cell,i)=>{if(codesInCell(cell).length)codeIndexes.push(i);});
  const codeFirstTable=codeIndexes.includes(0)&&!codeIndexes.includes(1);
  for(const i of codeIndexes){
   let nameIndex=codeFirstTable?i+1:i-1;
   while(nameIndex>=0&&isHeader(cells[nameIndex]))nameIndex+=codeFirstTable?1:-1;
   const name=String(cells[nameIndex]||"").trim();
   if(!name||isHeader(name))continue;
   const codes=codesInCell(cells[i]);
   let descIndex=codeFirstTable?i+2:i+1;
   if(isService(cells[descIndex]))descIndex++;
   if(norm(cells[descIndex])===norm(name))descIndex++;
   const desc=codeIndexes.includes(descIndex)||(!codeFirstTable&&codeIndexes.includes(descIndex+1))?"":String(cells[descIndex]||"");
   codes.forEach(code=>add(name,code,desc));
  }
  // #N/A satırlarında kod, açıklama hücresinde "bu kodlarla ilerlenmelidir" notuyla verilebiliyor.
  cells.forEach((cell,i)=>{
   if(!/^#?\s*n\s*\/?\s*a$/i.test(String(cell||"").trim()))return;
   let nameIndex=i-1;
   while(nameIndex>=0&&(isHeader(cells[nameIndex])||isService(cells[nameIndex])))nameIndex--;
   const name=String(cells[nameIndex]||"").trim();
   if(!name)return;
   const nextCode=codeIndexes.find(index=>index>i);
   const end=nextCode===undefined?cells.length:nextCode;
   for(let j=i+1;j<end;j++){
    const segment=String(cells[j]||"");
    if(!/parça kodlarıyla ilerlenmelidir|part numbers? to use/i.test(segment))continue;
    const codes=[...segment.matchAll(codeRx)].map(m=>m[0]);
    codes.forEach(code=>add(name,code,segment));
   }
  });
 };
 let pendingName="",pendingCode="",pendingDesc="";
 const flush=()=>{if(pendingName&&pendingCode)add(pendingName,pendingCode,pendingDesc);pendingName="";pendingCode="";pendingDesc="";};
 for(const line of lines){
  const d=line.replace(/^\s*[-*•]\s*/,"").trim();
  if(!d)continue;
  const nameMatch=d.match(/(?:parça\s*adı|part\s*name)\s*:\s*([^|;]+)/i);
  const codeMatch=d.match(/(?:parça\s*kodu|part\s*number)\s*:\s*(\d{5,}-\d{2,})/i);
  const descMatch=d.match(/(?:açıklama|description)\s*:\s*(.*)$/i);
  if(nameMatch){if(pendingName&&pendingCode)flush();pendingName=nameMatch[1].replace(/^\d+\.\s*/,"").trim();}
  if(codeMatch)pendingCode=codeMatch[1];
  if(descMatch){pendingDesc=descMatch[1].trim();if(pendingName&&pendingCode)flush();}
  if(d.includes("|")){
   parsePipeCells(d.split("|").map(s=>s.trim()));
   continue;
  }
  const codes=[...d.matchAll(codeRx)].map(m=>m[0]);
  if(!codes.length)continue;
  const valid=codes.filter((code,index)=>{
   const pos=d.indexOf(code),next=index+1<codes.length?d.indexOf(codes[index+1],pos+code.length):-1;
   const tail=d.slice(pos+code.length,next>=0?next:pos+code.length+120);
   return !/ilerlenmemelidir|kullanılmamalıdır|kullanilmamalidir|geçersiz kod|gecersiz kod|yanlış kod|yanlis kod|kullanmayın|kullanmayin|kullanılmaz|kullanilmaz/i.test(tail);
  });
  const first=codes[0],i=d.indexOf(first);
  const before=d.slice(0,i).replace(/^\s*\d+\.\s*/,"").replace(/(?:parça\s*kodu|part\s*number)\s*:?\s*$/i,"").replace(/[|:;(]+$/,"").trim();
  const after=d.slice(i+first.length).replace(/^\s*[|:–-]\s*/,"").replace(/^\s*(?:uyumlu cihazlar|açıklama|özellikler|description)\s*:\s*/i,"").trim();
  const name=nameMatch?.[1]||before||after||pendingName;
  const desc=after;
  valid.forEach(code=>add(name,code,desc));
 }
 flush();
 const map=new Map();out.forEach(row=>{const key=norm(row.name)+"|"+row.code;if(!map.has(key))map.set(key,row);});
 return [...map.values()];
}
function detectPartType(q){const s=norm(q);if(/ana govde|motor govde|main body/.test(s))return "ana gövde";if(/mavi.*hepa|hepa.*mavi/.test(s))return "mavi HEPA filtre";if(/standart filtre|standard filter/.test(s))return "standart filtre";if(/hazne giris vanasi|bin inlet valve/.test(s))return "hazne giriş vanası";if(/hazne kapagi|dust bin lid/.test(s))return "hazne kapağı";if(/hazne.*kizak|kizak.*hazne|bin runner/.test(s))return "hazne kızağı";if(/toz haznesi|hazne|dust bin|dustbin/.test(s))return "hazne";if(/filtre|filter|hepa/.test(s))return "filtre";if(/batarya|pil|battery/.test(s))return "batarya";if(/sarj aleti|sarj adaptoru|charger/.test(s))return "şarj adaptörü";if(/motorhead|motorbar|fluffy|submarine|baslik|floor head/.test(s))return "başlık";if(/uzatma borusu|boru|wand|tube/.test(s))return "boru";if(/rulo|brush bar/.test(s))return "rulo";if(/kapak|lid/.test(s))return "kapak";return "";}
const TYPE={"ana gövde":["ana gövde","main body"],"hazne kızağı":["hazne kızağı","bin runner"],"hazne giriş vanası":["hazne giriş vanası","bin inlet valve"],"hazne kapağı":["hazne kapağı","dust bin lid"],hazne:["hazne","toz haznesi","şeffaf toz haznesi","şeffaf hazne","dust bin","dustbin","bin"],"mavi HEPA filtre":["mavi hepa filtre","mavi hepa","blue hepa filter"],"standart filtre":["standart filtre","standard filter"],filtre:["filtre","filter","hepa","ön filtre","arka filtre"],batarya:["batarya","pil","battery"],"şarj adaptörü":["şarj adaptörü","şarj aleti","charger"],başlık:["başlık","motorhead","motorbar","fluffy","submarine","soft roller","floor head"],boru:["boru","uzatma borusu","wand"],rulo:["rulo","brush bar"],kapak:["kapak","lid"]};
function rowsFor(rows,type){if(!type)return rows;if(type==="hazne")return rows.filter(r=>/^(?:seffaf )?(?:toz )?hazne(?: assembly)?$|^dust ?bin(?: assembly)?$|^dustbin$|^bin$/.test(norm(r.name)));if(type==="hazne kızağı")return rows.filter(r=>/^(?:hazne kizagi|bin runner)$/.test(norm(r.name)));if(type==="hazne giriş vanası")return rows.filter(r=>/^(?:hazne giris vanasi|bin inlet valve)$/.test(norm(r.name)));if(type==="hazne kapağı")return rows.filter(r=>/^(?:hazne kapagi|dust bin lid)$/.test(norm(r.name)));if(type==="mavi HEPA filtre")return rows.filter(r=>/filtre|filter/i.test(r.name)&&/mavi|blue|hepa/i.test(r.name+" "+r.description));if(type==="standart filtre")return rows.filter(r=>/filtre|filter/i.test(r.name)&&!/mavi|blue|hepa/i.test(r.name+" "+r.description));const terms=(TYPE[type]||[type]).map(norm);return rows.filter(r=>terms.some(t=>norm(r.name)===t||norm(r.name).startsWith(t+" ")||norm(r.name).includes(t)));}
function variant(r){const x=unwrap(r),s=String(x.title||"")+" "+String(x.group||""),ms=models(s);const consumer=ms.find(m=>/^V\d/.test(m)||m==="GEN5");const services=ms.filter(m=>/^SV\d/.test(m)).sort();if(consumer)return norm(consumer+(services.length?" "+services.join(" "):""));const service=ms.find(m=>/^SV/.test(m));if(service){const alias=aliases(service).find(a=>/^v\d/.test(a)||a==="gen5");return norm((alias||service)+" "+service);}return norm(s.replace(/\b(parça|yedek|aksesuar|liste|kodları|açıklamaları|dyson)\b/gi," "));}
function rowMatchesModel(row,model,record){
 if(!model)return true;
 const requested=String(model).toUpperCase().replace(/\s+/g,"");
 const rowModels=models(String(row.compatibilityNote||"")+" "+String(row.description||""));
 if(!rowModels.length)return true;
 const recordModels=models(String(record?.title||"")+" "+String(record?.group||""));
 const requestAliases=new Set(aliases(requested).map(norm));
 if(/^SV\d/.test(requested)){
  if(rowModels.includes(requested))return true;
  if(!recordModels.includes(requested))return false;
  const rowSV=rowModels.filter(code=>/^SV\d/.test(code));
  if(rowSV.length)return false;
  return rowModels.some(code=>requestAliases.has(norm(code)));
 }
 return rowModels.some(code=>requestAliases.has(norm(code))||aliases(code).some(alias=>requestAliases.has(norm(alias))));
}
function resolveParts(records,model,type,all,allowConflicts,variantHint){
 const c=(records||[]).map(unwrap).filter(r=>!history(r)&&partRecord(r)&&modelMatch(r,model,true)&&(!variantHint||norm(String(r.title||"")+" "+String(r.group||"")).includes(norm(variantHint)))).map(r=>({r,rows:rowsFor(parseRows(r),all?"":type).filter(row=>rowMatchesModel(row,model,r))})).filter(x=>x.rows.length);
 if(!c.length)return {status:"missing",rows:[],question:"",conflicts:[]};
 const variants=new Set(c.map(x=>variant(x.r)));
 const rowIdentity=r=>{
  const name=norm(r.name),desc=norm(r.description);
  if(/filtre|filter/.test(name)){
   if(/mavi|blue|hepa/.test(desc))return name+"|mavi-hepa";
   if(/mor|purple/.test(desc))return name+"|mor";
   if(/on filtre/.test(desc))return name+"|on";
   return name+"|standart";
  }
  return name;
 };
 const byName=new Map();
 for(const x of c)for(const row of x.rows){
  const key=rowIdentity(row);
  const entry=byName.get(key)||{name:row.name,records:new Map(),variants:new Map(),recordVariants:new Map()};
  const recordId=String(x.r.id||x.r.title||"");
  const variantKey=variant(x.r);
  const recordCodes=entry.records.get(recordId)||new Set();
  recordCodes.add(row.code);
  entry.records.set(recordId,recordCodes);
  entry.recordVariants.set(recordId,variantKey);
  const variantCodes=entry.variants.get(variantKey)||new Set();
  variantCodes.add(row.code);
  entry.variants.set(variantKey,variantCodes);
  byName.set(key,entry);
 }
 const conflicts=[];
 const hasIncomparableSets=sets=>{
  for(let i=0;i<sets.length;i++)for(let j=i+1;j<sets.length;j++){
   const a=sets[i],b=sets[j];
   const aSubset=[...a].every(code=>b.has(code));
   const bSubset=[...b].every(code=>a.has(code));
   if(!aSubset&&!bSubset)return true;
  }
  return false;
 };
 for(const [key,entry] of byName.entries()){
  const variantSets=[...entry.variants.values()];
  const variantSignatures=new Set(variantSets.map(codes=>[...codes].sort().join("|")));
  const missingVariant=all&&[...variants].some(v=>!entry.variants.has(v));
  const sameVariantConflict=[...variants].some(v=>{
   const recordSets=[...entry.records.entries()].filter(([id])=>entry.recordVariants.get(id)===v).map(([,codes])=>codes);
   return hasIncomparableSets(recordSets);
  });
  if(variantSignatures.size>1||missingVariant||sameVariantConflict){
   const codes=[...new Set([...entry.records.values()].flatMap(set=>[...set]))];
   conflicts.push({name:entry.name,key,codes});
  }
 }
 if(variants.size>1&&conflicts.length&&!allowConflicts){
  return {status:"clarify",rows:[],question:"Bu model koduyla birden fazla ürün varyantı için farklı parça kayıtları var ("+[...new Set(c.map(x=>x.r.title||x.r.group))].join(" / ")+"). Cihazınızın ürün adı hangisi?",conflicts};
 }
 if(conflicts.length&&!allowConflicts){
  const first=conflicts[0];
  return {status:"conflict",rows:[],question:"Bilgi Hazinesi'nde "+first.name+" için çelişen parça kodları kayıtlı: "+first.codes.join(" / ")+". Hatalı kod vermemek için bu kaydı doğrulamamız gerekiyor.",conflicts};
 }
 const conflictNames=new Set(conflicts.map(x=>x.key||rowIdentity({name:x.name,description:''})));
 const result=[];
 c.forEach(x=>x.rows.forEach(r=>{if(!conflictNames.has(rowIdentity(r))){const m=norm(r.description).match(/yalnizca sv ?\d{2,}/);result.push(Object.assign({},r,{compatibilityNote:m?"yalnızca "+m[0].replace("yalnizca ","").toUpperCase()+" uyumlu":""}));}}));
 const uniq=new Map();result.forEach(r=>uniq.set(rowIdentity(r)+"|"+r.code,r));
 return {status:conflicts.length?"found_with_conflicts":"found",rows:[...uniq.values()],question:"",conflicts};
}

function isMyDysonConnectIntent(q){const s=norm(q);return /(mydyson|uygulama|app)/.test(s)&&/(bagla|baglan|eslestir|connect|pair)/.test(s);}
function isRobotMappingIntent(q){const s=norm(q);return /(robot|360 vis nav|spot scrub)/.test(s)&&/(harita|harital|mapping|map)/.test(s);}
function hasSetupEvidence(records,q){
 const entries=(records||[]).map(item=>unwrap(item.record||item));
 if(isMyDysonConnectIntent(q)){
  const query=norm(q),explicitDevice=/(spot scrub|360 vis nav|airwrap|supersonic|\bv\d{1,2}\b|gen5)/.test(query);
  return entries.some(r=>{
   const identity=norm(String(r.title||"")+" "+String(r.group||""));
   const text=norm(identity+" "+String(r.content||""));
   const specific=/(spot scrub|360 vis nav|airwrap|supersonic|\bv\d{1,2}\b|robot supurge)/.test(identity);
   if(!/dyson|mydyson/.test(identity)&&!explicitDevice)return false;
   if(specific&&!explicitDevice)return false;
   return /(mydyson|uygulama)/.test(text)&&/(pair|eslestir|connect|cihaz ekle|urun ekle|add product|baglan(?!ti)|baglay)/.test(text);
  });
 }
 if(isRobotMappingIntent(q))return entries.some(r=>{
  const identity=norm(String(r.title||"")+" "+String(r.group||""));
  const text=norm(identity+" "+String(r.content||""));
  return /dyson/.test(identity)&&/(harita|mapping|mapped|map)/.test(text)&&/(olustur|baslat|haritalandir|scan|lidar|mapping|map)/.test(text);
 });
 return false;
}
function isMaintenanceIntent(q){return /temiz|yika|wash|clean|bakim|kurut|rinse|replace|degistir|maintenance/.test(norm(q));}
function hasProceduralEvidence(records,q){
 const requested=models(String(q||""))[0]||"";
 const component=detectPartType(q);
 const componentTerms={
  "ana gövde":["ana govde","motor govde","main body"],
  "hazne":["hazne","toz haznesi","dust bin"],
  "filtre":["filtre","filter","hepa"],
  "batarya":["batarya","pil","battery"],
  "şarj adaptörü":["sarj adaptoru","sarj aleti","charger"],
  "başlık":["baslik","motorbar","motorhead","fluffy","submarine"],
  "boru":["boru","uzatma borusu","wand","tube"],
  "rulo":["rulo","brush bar"]
 };
 return (records||[]).some(item=>{
  const r=unwrap(item.record||item);
  if(history(r)||negativeHistory(r))return false;
  if(requested&&!modelMatch(r,requested,true))return false;
  const text=norm(String(r.title||"")+" "+String(r.group||"")+" "+String(r.content||""));
  if(component){
   const terms=componentTerms[component]||[norm(component)];
   if(!terms.some(term=>text.includes(norm(term))))return false;
  }
  const action=/temiz|yika|wash|clean|kurut|dry|rinse|cikar|remove|tak|install|degistir|replace/.test(text);
  const detail=/ayda|hafta|gun|saat|hour|soguk|su|water|oda sicakligi|room temperature|\b24\b|roller|adim|step|deterjan|liquid|sivi/.test(text);
  return action&&detail;
 });
}
function isPartCodeIntent(q){const raw=String(q||"");const s=norm(raw);return /\b(kod|kodu|kodlari|numara|numarasi|sku|part code|part number)\b/.test(s)||/parca listesi|yedek parca|aksesuar listesi/.test(s)||/\b\d{5,}-\d{2,}\b/.test(raw);}
function explicitContinuation(q){const s=norm(q);return /^(peki|ya|bunun|buna|ondan|stok|stokta|mevcut|var mi|hangisi|ikisi|her ikisi)\b/.test(s)||/^(bu cihaz|bu model|bu parca|bu konuda|onceki sorum|az onceki)\b/.test(s);}
function conversationModel(q,h){const e=models(q);if(e.length)return e[0];if(!explicitContinuation(q)||!Array.isArray(h))return "";for(let i=h.length-1;i>=0;i--){const x=h[i]||{},m=models(x.model||x.effectiveQuestion||x.q||"");if(m.length)return m[0];}return "";}
function expand(q){const orig=tok(q),all=new Set(orig);orig.forEach(t=>Object.keys(SYN).forEach(k=>{if(norm(k)===t)SYN[k].forEach(v=>tok(v).forEach(x=>all.add(x)));}));return {orig,all:[...all]};}
function aliasesForScoring(model){return aliases(model);}
function search(records,q,model,opts){
 opts=opts||{};
 const expanded=expand(q),terms=expanded.all,original=expanded.orig,query=original.join(" ");
 const pool=(records||[]).map(unwrap),df=new Map();
 pool.forEach(r=>{
  const hay=new Set(tok([r.title,r.group,r.category,r.content].join(" ")));
  terms.forEach(t=>{if(hay.has(t))df.set(t,(df.get(t)||0)+1);});
 });
 const ranked=[],qnorm=norm(q);
 const strictModelIntent=!!model&&(isPartCodeIntent(q)||isMaintenanceIntent(q));
 const asksMotorGeneral=/\bmotor\b/.test(qnorm)&&!/motorbar|motorhead/.test(qnorm);
 const filterColorComparison=/(?:mavi.*mor|mor.*mavi|blue.*purple|purple.*blue)/.test(qnorm)&&/filtre|filter|hepa/.test(qnorm);
 pool.forEach(r=>{
  const identity=norm(String(r.title||"")+" "+String(r.group||""));
  if(/\b(nurovi|roborock|dreame|ecovacs|shark|irobot|roomba|xiaomi|eufy|tineco)\b/.test(identity)&&!identity.includes("dyson"))return;
  const hist=history(r);
  if(negativeHistory(r)||(hist&&!opts.includeHistory))return;
  const primaryModels=models(String(r.title||"")+" "+String(r.group||""));
  if(model&&!modelMatch(r,model,false))return;
  if(model&&strictModelIntent&&!modelMatch(r,model,true))return;
  if(model&&!strictModelIntent&&primaryModels.length&&!modelMatch(r,model,true))return;
  const titleTokens=new Set(tok(r.title)),groupTokens=new Set(tok(r.group)),contentTokens=new Set(tok(r.content));
  const qdata=hist?qa(r):null,questionTokens=new Set(tok(qdata?.question||""));
  if(asksMotorGeneral&&/motorbar|motorhead/.test(norm(String(r.title||"")+" "+String(r.group||""))))return;
  let score=0,matched=0,originalMatched=0;
  terms.forEach(t=>{
   const idf=1+Math.log((pool.length+1)/((df.get(t)||0)+1));
   let hit=false;
   if(titleTokens.has(t)){score+=10*idf;hit=true;}
   else if(groupTokens.has(t)){score+=6*idf;hit=true;}
   else if(questionTokens.has(t)){score+=4*idf;hit=true;}
   else if(contentTokens.has(t)){score+=4.2*idf;hit=true;}
   if(hit){matched++;if(original.includes(t))originalMatched++;}
  });
  if(original.length)score+=originalMatched*12;
  if(original.length>1&&originalMatched===original.length)score+=24;
  for(let i=0;i<original.length-1;i++){
   const phrase=" "+original[i]+" "+original[i+1]+" ";
   if((" "+tok(r.title).join(" ")+" ").includes(phrase))score+=9;
   else if((" "+tok(r.group).join(" ")+" ").includes(phrase))score+=4;
  }
  if(filterColorComparison){
   const hay=norm(String(r.title||"")+" "+String(r.group||"")+" "+String(r.category||"")+" "+String(r.content||""));
   const hasBlue=/mavi|blue/.test(hay),hasPurple=/mor|purple/.test(hay),hasFilter=/filtre|filter|hepa/.test(hay);
   if(hasBlue&&hasPurple&&hasFilter){
    score+=partRecord(r)?42:16;
    const rows=parseRows(r);
    const hasBlueRow=rows.some(row=>/mavi|blue/.test(norm(row.name+" "+row.description))&&/filtre|filter|hepa/.test(norm(row.name+" "+row.description)));
    const hasPurpleRow=rows.some(row=>/mor|purple/.test(norm(row.name+" "+row.description))&&/filtre|filter|hepa/.test(norm(row.name+" "+row.description)));
    if(hasBlueRow&&hasPurpleRow)score+=32;
   }else score-=18;
  }
  const locationTokens=new Set(tok(String(r.title||"")+" "+String(r.group||"")));const queryLocationTokens=new Set(tok(q));if(["bolgesi","ilcesi","mahalle","semt","district","region"].some(t=>locationTokens.has(t))&&!["bursa","ankara","izmir","gaziantep","istanbul","antalya","adana","konya","eskisehir","samsun","trabzon"].some(t=>queryLocationTokens.has(t)))score-=18;
  const titlePhrase=" "+tok(r.title).join(" ")+" ",groupPhrase=" "+tok(r.group).join(" ")+" ";
  const queryPhrase=" "+query+" ";
  if(query&&titlePhrase.includes(queryPhrase))score+=24;
  if(query&&groupPhrase.includes(queryPhrase))score+=14;
  if(model){
   const identityModels=models(String(r.title||"")+" "+String(r.group||""));
   const modelAliases=aliasesForScoring(model);
   const explicitIdentity=identityModels.some(token=>token===String(model).toUpperCase().replace(/\s+/g,"")||modelAliases.includes(norm(token)));
   const requested=String(model).toUpperCase().replace(/\s+/g,"");
   const contentLineMatch=String(r.content||"").replace(/\\r?\\n/g,"\n").split(/\n+/).some(line=>{
    const lineModels=models(line);
    const hasModel=/^SV\d/.test(requested)?lineModels.includes(requested):lineModels.some(token=>modelAliases.includes(norm(token)));
    if(!hasModel)return false;
    const lineTokens=new Set(tok(line));
    const lineHits=original.filter(token=>lineTokens.has(token)).length;
    return lineHits>=Math.min(2,original.length);
   });
   score+=modelMatch(r,model,true)?(explicitIdentity?50:contentLineMatch?46:12):-18;
  }
  if(opts.partOnly)score+=partRecord(r)?8:-100;
  if(hist)score-=35;
  if(isMaintenanceIntent(q)&&!isPartCodeIntent(q)){
   const careHits=["temizlik","temizle","yika","kurut","wash","clean","cleaning","dry","rinse","ayda","soguk","su","saat","24"].filter(t=>contentTokens.has(t)).length;
   if(partRecord(r))score-=18;
   if(careHits>=2)score+=26;
  }
  // Long natural-language queries must match more than one isolated keyword.
  // This prevents a generic "boru" record from winning a "boruda pim kırığı" question.
  const requiredOriginal=original.length>=3?2:original.length===2?1:0;
  const exactPhrase=query.length>5&&(titlePhrase.includes(queryPhrase)||groupPhrase.includes(queryPhrase));
  if(originalMatched<requiredOriginal&&!exactPhrase)return;
  if(matched||score>0)ranked.push({record:r,score,matched,originalMatched,history:hist});
 });
 return ranked.sort((a,b)=>b.score-a.score||b.originalMatched-a.originalMatched).slice(0,24);
}
function evidence(ranked,max){
 const limit=Math.max(1200,Math.min(Number(max)||9000,9000)),out=[],seen=new Set();let used=0,count=0;
 for(const x of ranked||[]){
  const r=unwrap(x.record||x);if(x.history||negativeHistory(r))continue;
  const body=String(r.content||"").replace(/\\{1,2}r/g,"\r").replace(/\\{1,2}n/g,"\n").trim();
  const signature=norm(body).slice(0,900);
  if(signature&&seen.has(signature))continue;
  if(signature)seen.add(signature);
  const head="[KAYNAK "+(count+1)+"] "+(r.title||"Başlıksız")+" | Kayıt ID: "+String(r.id||"")+"\nKategori: "+(r.category||"")+" / "+(r.group||"")+(r.contentTruncated?"\nKAYNAK UYARISI: OCR metni kesilmiş; eksik kısımlardan çıkarım yapma.":"")+"\n";
  const n=Math.max(0,limit-used-head.length-100);if(!n)break;
  const block=head+(body.length>n?body.slice(0,n)+"…":body);
  if(used+block.length>limit)break;
  out.push(block);used+=block.length+10;count++;if(count>=10)break;
 }
 return out.join("\n\n---\n\n")||"İlgili doğrulanmış kayıt bulunamadı.";
}
function resolvePipeSwayWarranty(records,q,model){
 const requested=String(model||models(q)[0]||"").toUpperCase().replaceAll(" ","");
 const queryTokens=new Set(tok(q));
 if(!requested||!aliases(requested).some(x=>["v12","sv20"].includes(norm(x))))return null;
 if(!queryTokens.has("boru")||!["esneme","esni","sallan","gevsek","oynuyor","bosluk"].some(x=>queryTokens.has(x)))return null;
 const canonicalModel=requested.startsWith("SV")?"V12":requested;
 const candidates=(records||[]).map(unwrap).filter(r=>{
  if(history(r)||negativeHistory(r)||!modelMatch(r,canonicalModel,true))return false;
  const bodyText=String(r.title||"")+" "+String(r.group||"")+" "+String(r.content||"");
  const bodyTokens=new Set(tok(bodyText));
  const body=norm(bodyText);
  return bodyTokens.has("boru")&&["esneme","sallan","gevsek","oynuyor"].some(x=>bodyTokens.has(x))&&/(garanti kapsaminda|garanti kapsam|order girebilir)/.test(body);
 });
 return candidates.sort((a,b)=>Number(/v12 cihazlarin borusunda/.test(norm(a.content)))-Number(/v12 cihazlarin borusunda/.test(norm(b.content)))).pop()||null;
}
return {normalizeText:norm,tokens:tok,extractModels:models,aliasesFor:aliases,unwrapRecord:unwrap,modelMatches:modelMatch,isHistoryRecord:history,isNegativeHistory:negativeHistory,parseQuestionAnswer:qa,isPartRecord:partRecord,parsePartCodeRows:parseRows,detectPartType:detectPartType,partRowsForType:rowsFor,productVariant:variant,resolvePartCodes:resolveParts,isExplicitContinuation:explicitContinuation,isPartCodeIntent:isPartCodeIntent,isMaintenanceIntent:isMaintenanceIntent,hasProceduralEvidence:hasProceduralEvidence,isMyDysonConnectIntent:isMyDysonConnectIntent,isRobotMappingIntent:isRobotMappingIntent,hasSetupEvidence:hasSetupEvidence,resolvePipeSwayWarranty:resolvePipeSwayWarranty,resolveConversationModel:conversationModel,searchRecords:search,buildEvidenceContext:evidence};
});