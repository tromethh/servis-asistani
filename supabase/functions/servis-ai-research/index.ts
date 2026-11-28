const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function decodeHtml(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)));
}

function stripHtml(value: string): string {
  return decodeHtml(value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ")).trim();
}

function isAllowedDysonUrl(rawUrl: string): boolean {
  try {
    const url = new URL(rawUrl);
    const host = url.hostname.toLowerCase();
    return url.protocol === "https:" && (host === "dyson.com.tr" || host.endsWith(".dyson.com.tr"));
  } catch {
    return false;
  }
}

function unwrapUrl(raw: string): string {
  const decoded = decodeHtml(raw);
  try {
    const url = new URL(decoded.startsWith("//") ? "https:" + decoded : decoded);
    // URLSearchParams.get() zaten percent-encoding'i çözer; ikinci kez decode etmek URL'yi bozabilir.
    const redirect = url.searchParams.get("uddg");
    const candidate = redirect || url.href;
    const finalUrl = new URL(candidate);
    return isAllowedDysonUrl(finalUrl.href) ? finalUrl.href : "";
  } catch {
    return "";
  }
}

async function fetchPageText(rawUrl: string): Promise<string> {
  try {
    let currentUrl = rawUrl;
    for (let hop = 0; hop < 6; hop++) {
      if (!isAllowedDysonUrl(currentUrl)) return "";
      const response = await fetch(currentUrl, {
        redirect: "manual",
        headers: { "User-Agent": "Mozilla/5.0 (compatible; DysonTechnicalAssistant/1.0)", "Accept": "text/html" },
        signal: AbortSignal.timeout(8000),
      });
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const location = response.headers.get("location");
        if (!location) return "";
        currentUrl = new URL(location, currentUrl).href;
        continue;
      }
      if (!response.ok) return "";
      const type = response.headers.get("content-type") || "";
      if (!type.toLowerCase().includes("text/html")) return "";
      const html = (await response.text()).slice(0, 700000);
      const body = html
        .replace(/<(script|style|nav|footer|header|noscript|svg)[^>]*>[\s\S]*?<\/\1>/gi, " ")
        .replace(/<br\s*\/?>|<\/p>|<\/li>|<\/h[1-6]>/gi, "\n");
      return stripHtml(body).slice(0, 5200);
    }
    return "";
  } catch {
    return "";
  }
}

const requestBuckets = new Map<string, { count: number; resetAt: number }>();

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Yalnızca POST desteklenir." }), {
      status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const ip = (req.headers.get("x-forwarded-for") || "unknown").split(",")[0].trim();
    const now = Date.now();
    const bucket = requestBuckets.get(ip);
    if (bucket && bucket.resetAt > now && bucket.count >= 12) {
      return new Response(JSON.stringify({ error: "Çok sık araştırma isteği gönderildi. Bir dakika sonra tekrar deneyin." }), {
        status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!bucket || bucket.resetAt <= now) requestBuckets.set(ip, { count: 1, resetAt: now + 60000 });
    else bucket.count += 1;

    const body = await req.json();
    const query = String(body?.query || "").trim().slice(0, 500);
    if (!query) {
      return new Response(JSON.stringify({ error: "Araştırma sorgusu boş olamaz." }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Arama sorgusu daima Dyson Türkiye alan adıyla sınırlandırılır.
    const searchUrl = "https://html.duckduckgo.com/html/?q=" + encodeURIComponent("site:dyson.com.tr " + query);
    const upstream = await fetch(searchUrl, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; DysonTechnicalAssistant/1.0)",
        "Accept": "text/html,application/xhtml+xml",
      },
      signal: AbortSignal.timeout(18000),
    });
    if (!upstream.ok) throw new Error("Arama sağlayıcısı HTTP " + upstream.status);

    const html = await upstream.text();
    const results: Array<{ title: string; url: string; snippet: string }> = [];
    // DuckDuckGo HTML yapısında href ve class sırası değişebildiğinden
    // tüm bağlantıları tarayıp result__a sınıfını ayrıca kontrol et.
    const anchors = html.matchAll(/<a\\b([^>]*)>([\\s\\S]*?)<\\/a>/gi);
    for (const anchor of anchors) {
      if (results.length >= 8) break;
      const attributes = anchor[1] || "";
      const classMatch = attributes.match(/\\bclass=["']([^"']*)["']/i);
      if (!classMatch || !classMatch[1].split(/\\s+/).includes("result__a")) continue;
      const hrefMatch = attributes.match(/\\bhref=["']([^"']+)["']/i);
      if (!hrefMatch) continue;
      const url = unwrapUrl(hrefMatch[1]);
      if (!url || !isAllowedDysonUrl(url)) continue;
      const title = stripHtml(anchor[2]);
      if (!title || results.some((item) => item.url === url)) continue;
      results.push({ title, url, snippet: "" });
    }

    // Yalnızca dyson.com.tr ve alt alan adları kabul edilir; başka alan adları hiçbir aşamada modele aktarılmaz.
    const enriched = await Promise.all(results.slice(0, 6).map(async (item) => ({
      ...item,
      content: await fetchPageText(item.url),
    })));

    const verified = enriched.filter((item) => isAllowedDysonUrl(item.url) && item.content.length > 0);
    return new Response(JSON.stringify({ results: verified, provider: "Dyson.com.tr only" }), {
      headers: { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" },
    });
  } catch (error) {
    return new Response(JSON.stringify({
      error: error instanceof Error ? error.message : "İnternet araştırması başarısız oldu.",
    }), {
      status: 502, headers: { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" },
    });
  }
});
