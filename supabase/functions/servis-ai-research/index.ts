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

function unwrapUrl(raw: string): string {
  const decoded = decodeHtml(raw);
  try {
    const url = new URL(decoded.startsWith("//") ? "https:" + decoded : decoded);
    const redirect = url.searchParams.get("uddg");
    const candidate = redirect ? decodeURIComponent(redirect) : url.href;
    const finalUrl = new URL(candidate);
    return ["http:", "https:"].includes(finalUrl.protocol) ? finalUrl.href : "";
  } catch {
    return "";
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Yalnızca POST desteklenir." }), {
      status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const body = await req.json();
    const query = String(body?.query || "").trim().slice(0, 500);
    if (!query) {
      return new Response(JSON.stringify({ error: "Araştırma sorgusu boş olamaz." }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const searchUrl = "https://html.duckduckgo.com/html/?q=" + encodeURIComponent(query + " Dyson");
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
    const blocks = html.match(/<div[^>]*class="[^"]*result[^"]*"[^>]*>[\s\S]*?(?=<div[^>]*class="[^"]*result[^"]*"|$)/gi) || [];

    for (const block of blocks) {
      if (results.length >= 8) break;
      const anchor = block.match(/<a[^>]*class="[^"]*result__a[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
      if (!anchor) continue;
      const url = unwrapUrl(anchor[1]);
      if (!url) continue;
      const title = stripHtml(anchor[2]);
      const snippetMatch = block.match(/<(?:a|div)[^>]*class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/(?:a|div)>/i);
      const snippet = snippetMatch ? stripHtml(snippetMatch[1]) : "";
      if (!title || results.some((item) => item.url === url)) continue;
      results.push({ title, url, snippet });
    }

    return new Response(JSON.stringify({ results, provider: "DuckDuckGo HTML" }), {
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
