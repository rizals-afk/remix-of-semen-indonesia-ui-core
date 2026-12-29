import { createFileRoute } from "@tanstack/react-router";
import { fetchProducts } from "@/lib/api/product";
import { fetchCategories } from "@/lib/api/product-category";
import { fetchBlogs } from "@/lib/api/blog";

const SITE_URL = "https://bahanmaterial.com";

export const Route = createFileRoute("/sitemap/xml")({
  loader: async () => {
    const urls: string[] = [];

    // Static pages
    urls.push(SITE_URL);
    urls.push(`${SITE_URL}/produk`);
    urls.push(`${SITE_URL}/blog`);
    urls.push(`${SITE_URL}/flashsale`);

    try {
      // Fetch categories
      const categoriesResponse = await fetchCategories({ per_page: 999, page: 1 });
      categoriesResponse.data.forEach((cat) => {
        urls.push(`${SITE_URL}/produk?category=${cat.id}`);
      });
    } catch (error) {
      console.error("Failed to fetch categories for sitemap:", error);
    }

    try {
      // Fetch products (last 100)
      const productsResponse = await fetchProducts({ per_page: 100, page: 1 });
      productsResponse.data.forEach((product) => {
        // The product detail route resolves its path segment with fetchProductById.
        urls.push(`${SITE_URL}/produk/${product.id}`);
      });
    } catch (error) {
      console.error("Failed to fetch products for sitemap:", error);
    }

    try {
      // Fetch blogs (last 50)
      const blogsResponse = await fetchBlogs({ page: 1, per_page: 50, is_active: true });
      blogsResponse.data.forEach((blog) => {
        urls.push(`${SITE_URL}/blog/${blog.id}`);
      });
    } catch (error) {
      console.error("Failed to fetch blogs for sitemap:", error);
    }

    // Generate XML sitemap
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((url) => `  <url>
    <loc>${url}</loc>
    <lastmod>${new Date().toISOString().split('T')[0]}</lastmod>
    <changefreq>daily</changefreq>
    <priority>0.8</priority>
  </url>`).join('\n')}
</urlset>`;

    return new Response(xml, {
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": "public, max-age=3600", // Cache for 1 hour
      },
    });
  },
});
