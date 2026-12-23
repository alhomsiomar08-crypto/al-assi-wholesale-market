// worker.js
const SB = "https://rcxgzguyoidrafruqgji.supabase.co";
const KEY = "sb_publishable_THlifz6D8uE-Pk5wnnFK0g_Dipyj1xg";
const TABLES = { estate: "properties", cars: "cars", clothes: "offers", electronics: "electronics", deals: "deals", services: "services" };

export default {
  async fetch(request, env) {
    const page = await env.ASSETS.fetch(request);
    const url = new URL(request.url);
    const [section, ...rest] = (url.searchParams.get("ad") || "").split("/");
    const code = rest.join("/");
    if (!Object.hasOwn(TABLES, section) || !code) return page;
    try {
      const r = await fetch(
        `${SB}/rest/v1/${TABLES[section]}?select=*&review_status=eq.published&limit=1&code=eq.${encodeURIComponent(code)}`,
        { headers: { apikey: KEY } }
      );
      const [ad] = r.ok ? await r.json() : [];
      if (!ad) return page;
      const image = (ad.images && ad.images[0]) || ad.image_url || `${url.origin}/og-image.jpg`;
      const title = `${ad.title} | AL-ASSI GATE`;
      const text = String(ad.description || "AL-ASSI GATE - العاصي بوابة الفرص").slice(0, 160);
      const set = (value) => ({ element: (e) => e.setAttribute("content", value) });
      const remove = { element: (e) => e.remove() };
      return new HTMLRewriter()
        .on('meta[property="og:title"]', set(title))
        .on('meta[name="twitter:title"]', set(title))
        .on('meta[property="og:description"]', set(text))
        .on('meta[name="twitter:description"]', set(text))
        .on('meta[property="og:image"]', set(image))
        .on('meta[name="twitter:image"]', set(image))
        .on('meta[property="og:url"]', set(url.href))
        .on('meta[property="og:image:width"]', remove)
        .on('meta[property="og:image:height"]', remove)
        .transform(page);
    } catch (e) {
      console.error(e);
      return page;
    }
  }
};
