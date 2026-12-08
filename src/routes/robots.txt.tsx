import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/robots/txt")({
  loader: async () => {
    const robotsTxt = `User-agent: *
Allow: /
Disallow: /akun
Disallow: /checkout
Disallow: /keranjang
Disallow: /masuk
Disallow: /daftar
Disallow: /reset-password
Disallow: /checkout/
Disallow: /akun/
Disallow: /reset-password/

Sitemap: https://bahanmaterial.com/sitemap.xml`;

    return new Response(robotsTxt, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "public, max-age=86400",
      },
    });
  },
});
