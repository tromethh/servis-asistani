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

    // DuckDuckGo yönlendirmesi.
    const ddgTarget = url.searchParams.get("uddg");
    if (ddgTarget) {
      const candidate = new URL(ddgTarget);
      return isAllowedDysonUrl(candidate.href) ? candidate.href : "";
    }

    // Bing sonuçları /ck/a?u=a1<base64url> biçiminde hedef URL taşır.
    const bingTarget = url.searchParams.get("u");
    if (bingTarget) {
      let candidateText = bingTarget;
      if (candidateText.startsWith("a1")) {
        const encoded = candidateText.slice(2).replace(/-/g, "+").replace(/_/g, "/");
        const padded = encoded + "=".repeat((4 - encoded.length % 4) % 4);
        try {
          candidateText = atob(padded);
        } catch {
          return "";
        }
      }
      if (candidateText.startsWith("http://") || candidateText.startsWith("https://")) {
        const candidate = new URL(candidateText);
        return isAllowedDysonUrl(candidate.href) ? candidate.href : "";
      }
    }

    // Yalnızca doğrudan Dyson Türkiye bağlantıları kabul edilir.
    return isAllowedDysonUrl(url.href) ? url.href : "";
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

    // Arama motorları yalnızca Dyson Türkiye sayfalarını keşfetmek için kullanılır.
    // Arama motorlarının kendi sayfaları veya başka alan adları AI bağlamına aktarılmaz.
    const searchQuery = "site:dyson.com.tr " + query;
    const searchEndpoints = [
      "https://www.bing.com/search?format=rss&q=" + encodeURIComponent(searchQuery),
      "https://html.duckduckgo.com/html/?q=" + encodeURIComponent(searchQuery),
      "https://www.bing.com/search?q=" + encodeURIComponent(searchQuery),
    ];

    const diagnostics = { endpoints: [] as Array<Record<string, unknown>>, parsedCandidates: 0, allowedDysonLinks: 0, fetchedPages: 0, usablePages: 0 };\n    const results: Array<{ title: string; url: string; snippet: string }> = [];
    const addSearchResult = (rawHref: string, rawTitle: string) => {
      diagnostics.parsedCandidates++;\n      const url = unwrapUrl(rawHref);
      const title = stripHtml(rawTitle);
      if (!url || !isAllowedDysonUrl(url) || !title) return;\n      diagnostics.allowedDysonLinks++;
      if (results.some((item) => item.url === url)) return;
      results.push({ title, url, snippet: "" });
    };

    for (const endpoint of searchEndpoints) {
      if (results.length >= 8) break;
      try {
        const upstream = await fetch(endpoint, {
          headers: {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0 Safari/537.36",
            "Accept": "text/html,application/xhtml+xml",
            "Accept-Language": "tr-TR,tr;q=0.9,en;q=0.8",
          },
          signal: AbortSignal.timeout(12000),
        });
        if (!upstream.ok) continue;
        const html = await upstream.text();

        // Bing RSS sonuçları, HTML sayfa sınıflarından bağımsız olarak okunur.
        if (endpoint.includes("format=rss")) {
          const items = html.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi);
          for (const item of items) {
            const block = item[1] || "";
            const titleMatch = block.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
            const linkMatch = block.match(/<link[^>]*>([\s\S]*?)<\/link>/i);
            if (titleMatch && linkMatch) addSearchResult(stripHtml(linkMatch[1]), titleMatch[1]);
            if (results.length >= 8) break;
          }
        }

        // DuckDuckGo sonuç bağlantıları.
        const anchors = html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi);
        for (const anchor of anchors) {
          const attributes = anchor[1] || "";
          const classMatch = attributes.match(/\bclass=["']([^"']*)["']/i);
          if (!classMatch || !classMatch[1].split(/\s+/).includes("result__a")) continue;
          const hrefMatch = attributes.match(/\bhref=["']([^"']+)["']/i);
          if (hrefMatch) addSearchResult(hrefMatch[1], anchor[2]);
          if (results.length >= 8) break;
        }

        // Bing sonuçları: Dyson alan adına giden başlık bağlantıları.
        if (results.length < 8) {
          const headings = html.matchAll(/<h2\b[^>]*>\s*<a\b([^>]*)>([\s\S]*?)<\/a>\s*<\/h2>/gi);
          for (const heading of headings) {
            const hrefMatch = (heading[1] || "").match(/\bhref=["']([^"']+)["']/i);
            if (hrefMatch) addSearchResult(hrefMatch[1], heading[2]);
            if (results.length >= 8) break;
          }
        }
      } catch {
        // İlk arama motoru başarısızsa ikinci motor denenir.
      }
    }

    // Yalnızca dyson.com.tr ve alt alan adları kabul edilir; başka alan adları hiçbir aşamada modele aktarılmaz.
    const enriched = await Promise.all(results.slice(0, 6).map(async (item) => ({
      ...item,
      content: await fetchPageText(item.url),
    })));

    const verified = enriched.filter((item) => isAllowedDysonUrl(item.url) && item.content.length > 0);\n    diagnostics.usablePages = verified.length;\n    console.log("DYSON_RESEARCH_SUMMARY", JSON.stringify({ ...diagnostics, finalResults: verified.length }));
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
