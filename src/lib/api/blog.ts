import { apiFetch } from "../api";

export interface Blog {
  id: string;
  title: string;
  author: string;
  banner_photo: string | null;
  tags: string[];
  content: string;
  created_at: string;
  updated_at: string;
  uuid: string;
  is_active: boolean;
  blog_products: BlogProductItem[];
}

export interface BlogProductItem {
  id: number;
  blog_id: number;
  product_id: number;
  product_variant_id: number;
  product: Product;
  product_variant: ProductVariant;
}

export interface Product {
  id: number;
  name: string;
  sku: string;
  description: string;
  photo: string | null;
  category: Category;
  brand: Brand;
  variants: ProductVariant[];
  media: Media[];
}

export interface ProductVariant {
  id: number;
  product_id: number;
  variant_sku: string;
  variant_name: string;
  weight: string | null;
  volume: string | null;
  division: string | null;
  pricelists: Pricelist[];
  media: Media[];
  stocks: Stock[];
}

export interface Category {
  id: number;
  name: string;
  photo: string | null;
}

export interface Brand {
  id: number;
  name: string;
}

export interface Pricelist {
  id: number;
  branch_id: number;
  branch_code: string;
  branch_price: string;
  default_price: string;
  product_variant_id: number;
  ratio_min: string;
  ratio_max: string;
  branch_price_min: number;
  branch_price_max: number;
  branch: Branch;
}

export interface Branch {
  id: number;
  name: string;
  code: string;
}

export interface Media {
  id: number;
  url: string;
}

export interface Stock {
  id: number;
  branch_id: number;
  available_stock: number;
  branch: Branch;
}

export interface BlogListResponse {
  data: Blog[];
  current_page: number;
  per_page: number;
  total: number;
}

export interface FetchBlogsParams {
  page?: number;
  per_page?: number;
  search?: string;
  tag?: string;
  is_active?: boolean;
  sort_by?: string;
  sort_order?: string;
  branch_id?: string | number;
}

export async function fetchBlogs(params: FetchBlogsParams = {}): Promise<BlogListResponse> {
  const { page = 1, per_page = 10, search, tag, is_active, sort_by = 'created_at', sort_order = 'desc', branch_id } = params;
  const queryParams = new URLSearchParams({
    page: page.toString(),
    per_page: per_page.toString(),
    sort_by,
    sort_order,
  });

  if (search) {
    queryParams.append("search", search);
  }

  if (tag) {
    queryParams.append("tag", tag);
  }

  if (is_active !== undefined) {
    queryParams.append("is_active", is_active.toString());
  }

  if (branch_id) {
    queryParams.append("branch_id", String(branch_id));
  }

  return apiFetch<BlogListResponse>(`/blogs?${queryParams.toString()}`);
}

export async function fetchBlogById(id: string, branchId?: string | number): Promise<Blog> {
  const queryParams = new URLSearchParams();
  if (branchId) {
    queryParams.append("branch_id", String(branchId));
  }
  const qs = queryParams.toString();
  return apiFetch<Blog>(`/blogs/${id}${qs ? `?${qs}` : ""}`);
}

export interface BlogProduct {
  id: string;
  name: string;
  price: number;
  image: string;
  warehouse: string;
  rating?: number;
  categorySlug?: string;
  originalPrice?: number;
  discountPercent?: number;
}

export interface BlogProductsResponse {
  data: BlogProduct[];
  current_page: number;
  per_page: number;
  total: number;
}

export interface FetchBlogProductsParams {
  page?: number;
  per_page?: number;
  blog_id: string;
  branch_id?: string | number;
}

export async function fetchBlogProducts(params: FetchBlogProductsParams): Promise<BlogProductsResponse> {
  const { page = 1, per_page = 15, blog_id, branch_id } = params;
  const queryParams = new URLSearchParams({
    page: page.toString(),
    per_page: per_page.toString(),
    blog_id: blog_id,
  });

  if (branch_id) {
    queryParams.append("branch_id", String(branch_id));
  }

  return apiFetch<BlogProductsResponse>(`/blog-products?${queryParams.toString()}`);
}
