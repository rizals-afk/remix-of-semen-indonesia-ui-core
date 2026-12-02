import { createFileRoute, Link } from "@tanstack/react-router";
import { Calendar, User, Tag, ArrowLeft } from "lucide-react";
import { useEffect, useState } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Breadcrumbs } from "@/components/common/Breadcrumbs";
import { BlogRelatedItem } from "@/components/blog/BlogListCard";
import { ProductCard } from "@/components/product/ProductCard";
import { fetchBlogById, fetchBlogs, type Blog } from "@/lib/api/blog";
import { useWarehouse } from "@/store/warehouse";

export const Route = createFileRoute("/blog/$id")({
  component: BlogDetailPage,
});

function BlogDetailPage() {
  const { id } = Route.useParams();
  const { selectedWarehouse, isResolving } = useWarehouse();
  const [blog, setBlog] = useState<Blog | null>(null);
  const [relatedBlogs, setRelatedBlogs] = useState<Blog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isResolving) return;
    const loadBlog = async () => {
      try {
        const data = await fetchBlogById(id, selectedWarehouse?.id);
        setBlog(data);
      } catch (error) {
        console.error("Failed to load blog:", error);
      } finally {
        setLoading(false);
      }
    };

    loadBlog();
  }, [id, selectedWarehouse?.id, isResolving]);

  // Fetch related blogs (per_page: 4, page: 1)
  useEffect(() => {
    if (isResolving) return;
    const loadRelatedBlogs = async () => {
      try {
        const response = await fetchBlogs({ per_page: 4, page: 1, is_active: true, branch_id: selectedWarehouse?.id });
        console.log("Related blogs API response:", response);
        setRelatedBlogs(response.data);
      } catch (error) {
        console.error("Failed to load related blogs:", error);
      }
    };
    loadRelatedBlogs();
  }, [selectedWarehouse?.id, isResolving]);

  // Map blog_products to product card format, grouped by product ID
  const mappedProducts = (() => {
    if (!blog?.blog_products) return [];

    const productMap = new Map<number, any>();

    blog.blog_products.forEach((item) => {
      const variant = item.product_variant;
      const product = item.product;
      const pricelist = variant.pricelists?.[0];
      const media = variant.media?.[0] || product.media?.[0];

      const productData = {
        id: String(product.id),
        name: product.name,
        price: pricelist ? parseFloat(String(pricelist.branch_price_max)) : 0,
        image: media?.url || product.photo || '',
        warehouse: pricelist?.branch?.name || 'Gudang Utama',
        rating: undefined,
        categorySlug: product.category?.name?.toLowerCase().replace(/\s+/g, '-'),
        variantName: variant.variant_name,
      };

      // Only add if this product ID hasn't been added yet
      if (!productMap.has(product.id)) {
        productMap.set(product.id, productData);
      }
    });

    return Array.from(productMap.values());
  })();

  if (loading) {
    return (
      <MainLayout user={null}>
        <div className="container mx-auto max-w-4xl px-4 py-12">
          <div className="animate-pulse space-y-6">
            <div className="h-8 w-1/3 rounded bg-muted" />
            <div className="aspect-[16/9] rounded-xl bg-muted" />
            <div className="space-y-3">
              <div className="h-4 w-full rounded bg-muted" />
              <div className="h-4 w-full rounded bg-muted" />
              <div className="h-4 w-3/4 rounded bg-muted" />
            </div>
          </div>
        </div>
      </MainLayout>
    );
  }

  if (!blog) {
    return (
      <MainLayout user={null}>
        <div className="container mx-auto max-w-4xl px-4 py-12">
          <p className="text-center text-muted-foreground">Blog tidak ditemukan.</p>
        </div>
      </MainLayout>
    );
  }

  const formattedDate = new Date(blog.created_at).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <MainLayout user={null}>
      <div className="container mx-auto max-w-7xl px-4 py-12">
        <Breadcrumbs items={[
          { label: "Home", to: "/" },
          { label: "Blog", to: "/blog" },
          { label: blog.title },
        ]} />

        <Link
          to="/blog"
          search={{
            q: undefined,
            tag: undefined,
            page: 1,
          }}
          className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:text-primary/80"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Blog
        </Link>

        <article className="mt-8">
          <h1 className="text-3xl font-bold text-primary md:text-4xl">{blog.title}</h1>

          <div className="mt-4 flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
            <span className="flex items-center gap-1">
              <User className="h-4 w-4" />
              {blog.author}
            </span>
            <span className="flex items-center gap-1">
              <Calendar className="h-4 w-4" />
              {formattedDate}
            </span>
          </div>

          {blog.tags && blog.tags.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {blog.tags.map((tag) => (
                <Link
                  key={tag}
                  to="/blog"
                  search={{ q: undefined, tag, page: 1 }}
                  className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary hover:bg-primary hover:text-primary-foreground transition-colors cursor-pointer"
                >
                  <Tag className="h-3 w-3" />
                  {tag}
                </Link>
              ))}
            </div>
          )}

          {blog.banner_photo && (
            <div className="mt-6 aspect-[16/9] overflow-hidden rounded-xl border border-border bg-muted">
              <img
                src={blog.banner_photo}
                alt={blog.title}
                className="h-full w-full object-cover"
              />
            </div>
          )}
        </article>

        {/* CONTENT + ARTIKEL TERKAIT */}
        <div className="mt-12 grid gap-10 lg:grid-cols-[1fr_320px]">
          {/* Article Content */}
          <div className="space-y-5 text-sm leading-7 text-foreground">
            <div className="prose prose-sm max-w-none text-foreground md:prose-base
              [&_a]:text-blue-600 [&_a]:underline [&_a]:underline-offset-2 [&_a]:hover:text-blue-800
              [&_ul]:list-disc [&_ul]:ml-6 [&_ul]:space-y-2 [&_ul_li]:ml-2
              [&_ol]:list-decimal [&_ol]:ml-6 [&_ol]:space-y-2 [&_ol_li]:ml-2
              [&_blockquote]:border-l-4 [&_blockquote]:border-primary [&_blockquote]:pl-4 [&_blockquote]:py-2 [&_blockquote]:my-4 [&_blockquote]:bg-primary-soft/30 [&_blockquote]:italic [&_blockquote]:text-muted-foreground
              [&_h2]:text-xl [&_h2]:font-bold [&_h2]:mt-8 [&_h2]:mb-4 [&_h2]:text-foreground
              [&_h3]:text-lg [&_h3]:font-bold [&_h3]:mt-6 [&_h3]:mb-3 [&_h3]:text-foreground
              [&_h4]:text-base [&_h4]:font-bold [&_h4]:mt-4 [&_h4]:mb-2 [&_h4]:text-foreground
              [&_p]:mb-4
              [&_strong]:font-bold [&_strong]:text-foreground
              [&_em]:italic
              [&_code]:bg-muted [&_code]:px-1 [&_code]:py-0.5 [&_code]:rounded [&_code]:text-sm [&_code]:font-mono
              [&_pre]:bg-muted [&_pre]:p-4 [&_pre]:rounded-lg [&_pre]:overflow-x-auto
              [&_table]:w-full [&_table]:border-collapse [&_table]:my-4
              [&_th]:border [&_th]:border-border [&_th]:px-4 [&_th]:py-2 [&_th]:bg-muted [&_th]:text-left [&_th]:font-bold
              [&_td]:border [&_td]:border-border [&_td]:px-4 [&_td]:py-2
              [&_img]:rounded-lg [&_img]:my-4 [&_img]:max-w-full [&_img]:h-auto
            ">
              <div dangerouslySetInnerHTML={{ __html: blog.content }} />
            </div>
          </div>

          {/* Artikel Terkait Sidebar */}
          <aside className="space-y-3 lg:sticky lg:top-24 lg:self-start">
            <h2 className="text-base font-bold text-foreground">Artikel Terkait</h2>
            <div className="space-y-3">
              {relatedBlogs.length > 0 ? (
                relatedBlogs.map((p: Blog) => (
                  <BlogRelatedItem key={p.id} post={p} />
                ))
              ) : (
                <p className="text-sm text-muted-foreground">Tidak ada artikel terkait</p>
              )}
            </div>
          </aside>
        </div>

        {/* REKOMENDASI PRODUK */}
        <section className="mt-12">
          <h2 className="text-lg font-bold text-foreground">Rekomendasi Produk</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {mappedProducts.length > 0 ? (
              mappedProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))
            ) : (
              <p className="col-span-full text-sm text-muted-foreground">Tidak ada produk rekomendasi</p>
            )}
          </div>
        </section>
      </div>
    </MainLayout>
  );
}
