import "./lib/error-capture";

import { API_BASE_URL } from "./lib/api";
import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!body.includes('"unhandled":true') || !body.includes('"message":"HTTPError"')) {
    return response;
  }

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

const SITE_URL = "https://bahanmaterial.com";

const SITEMAP_STATIC_PATHS = [
  "/",
  "/produk",
  "/kategori",
  "/blog",
  "/flashsale",
  "/promo",
  "/gudang",
  "/tentang",
  "/panduan/belanja",
  "/panduan/pembayaran",
  "/panduan/pengiriman",
  "/panduan/pengembalian",
  "/privasi",
  "/syarat",
];

const ROBOTS_TXT = `User-agent: *
Allow: /
Disallow: /akun
Disallow: /checkout
Disallow: /keranjang
Disallow: /masuk
Disallow: /daftar
Disallow: /lupa-password
Disallow: /reset-password
Disallow: /api/

Sitemap: ${SITE_URL}/sitemap.xml
`;

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function toIsoDate(value: unknown): string | null {
  if (typeof value !== "string" && !(value instanceof Date)) return null;
  const date = new Date(value as string);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

async function fetchAllApiPages(path: string, maxPages = 50): Promise<Array<Record<string, unknown>>> {
  const items: Array<Record<string, unknown>> = [];
  const separator = path.includes("?") ? "&" : "?";
  for (let page = 1; page <= maxPages; page++) {
    const res = await fetch(`${API_BASE_URL}${path}${separator}page=${page}&per_page=100`, {
      headers: { Accept: "application/json", "ngrok-skip-browser-warning": "true" },
    });
    if (!res.ok) break;
    const json = (await res.json()) as { data?: Array<Record<string, unknown>>; total?: number };
    const data = Array.isArray(json.data) ? json.data : [];
    items.push(...data);
    const total = typeof json.total === "number" ? json.total : items.length;
    if (data.length === 0 || items.length >= total) break;
  }
  return items;
}

function urlEntry(loc: string, lastmod?: string | null, changefreq?: string, priority?: string): string {
  return [
    "  <url>",
    `    <loc>${escapeXml(loc)}</loc>`,
    lastmod ? `    <lastmod>${lastmod}</lastmod>` : null,
    changefreq ? `    <changefreq>${changefreq}</changefreq>` : null,
    priority ? `    <priority>${priority}</priority>` : null,
    "  </url>",
  ]
    .filter(Boolean)
    .join("\n");
}

async function buildSitemapXml(): Promise<string> {
  const [products, blogs] = await Promise.all([
    fetchAllApiPages("/products"),
    fetchAllApiPages("/blogs?is_active=true"),
  ]);

  const entries: string[] = [];

  for (const path of SITEMAP_STATIC_PATHS) {
    entries.push(urlEntry(`${SITE_URL}${path}`, null, path === "/" ? "daily" : "weekly", path === "/" ? "1.0" : "0.8"));
  }

  for (const product of products) {
    const id = product.id ?? product.slug;
    if (id === undefined || id === null) continue;
    entries.push(
      urlEntry(
        `${SITE_URL}/produk/${encodeURIComponent(String(id))}`,
        toIsoDate(product.updated_at ?? product.created_at),
        "weekly",
        "0.7",
      ),
    );
  }

  for (const blog of blogs) {
    const id = blog.id ?? blog.slug;
    if (id === undefined || id === null) continue;
    entries.push(
      urlEntry(
        `${SITE_URL}/blog/${encodeURIComponent(String(id))}`,
        toIsoDate(blog.updated_at ?? blog.created_at),
        "monthly",
        "0.6",
      ),
    );
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.join("\n")}
</urlset>`;
}

function staticSitemapXml(): string {
  const entries = SITEMAP_STATIC_PATHS.map((path) =>
    urlEntry(`${SITE_URL}${path}`, null, path === "/" ? "daily" : "weekly", path === "/" ? "1.0" : "0.8"),
  );
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.join("\n")}
</urlset>`;
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    const { pathname } = new URL(request.url);

    if (pathname === "/robots.txt") {
      return new Response(ROBOTS_TXT, {
        headers: { "content-type": "text/plain; charset=utf-8" },
      });
    }

    if (pathname === "/sitemap.xml") {
      try {
        const xml = await buildSitemapXml();
        return new Response(xml, {
          headers: { "content-type": "application/xml; charset=utf-8" },
        });
      } catch (error) {
        console.error("Failed to build dynamic sitemap, serving static fallback:", error);
        return new Response(staticSitemapXml(), {
          headers: { "content-type": "application/xml; charset=utf-8" },
        });
      }
    }

    try {
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      return await normalizeCatastrophicSsrResponse(response);
    } catch (error) {
      console.error(error);
      return new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
  },
};
