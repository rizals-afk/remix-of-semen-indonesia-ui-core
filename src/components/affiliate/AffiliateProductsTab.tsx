import { useMemo, useState } from "react";
import { Check, Copy, Link2, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AffiliateEmptyState, AffiliatePagination, AffiliatePanel } from "@/components/affiliate/AffiliateShared";
import { MOCK_AFFILIATE_PRODUCTS, formatAffiliateCurrency, type AffiliateProduct } from "@/lib/affiliate-demo";

const PAGE_SIZE = 5;

function copyText(text: string) {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text);
  const field = document.createElement("textarea");
  field.value = text;
  field.style.position = "fixed";
  field.style.opacity = "0";
  document.body.appendChild(field);
  field.select();
  const copied = document.execCommand("copy");
  field.remove();
  return copied ? Promise.resolve() : Promise.reject(new Error("Salin tautan gagal"));
}

export function AffiliateProductsTab() {
  const [products, setProducts] = useState<AffiliateProduct[]>(() => MOCK_AFFILIATE_PRODUCTS.map((item) => ({ ...item })));
  const [query, setQuery] = useState("");
  const [linkStatus, setLinkStatus] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => products.filter((product) => {
    const matchesText = `${product.name} ${product.category} ${product.sku}`.toLowerCase().includes(query.trim().toLowerCase());
    const matchesStatus = linkStatus === "all" || (linkStatus === "active" ? !!product.link && product.active : !product.link || !product.active);
    const matchesStart = !startDate || product.addedAt >= startDate;
    const matchesEnd = !endDate || product.addedAt <= endDate;
    return matchesText && matchesStatus && matchesStart && matchesEnd;
  }), [products, query, linkStatus, startDate, endDate]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const rows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const createLink = (product: AffiliateProduct) => {
    const link = `https://bahanmaterial.com/produk/${encodeURIComponent(product.slug)}?ref=Aff-Cd-1226-0001-Hibur`;
    setProducts((current) => current.map((item) => item.id === product.id ? { ...item, link, active: true } : item));
    toast.success("Link affiliate berhasil dibuat.");
  };

  const copyLink = async (link: string) => {
    try {
      await copyText(link);
      toast.success("Link affiliate berhasil disalin.");
    } catch {
      toast.error("Link belum dapat disalin. Silakan coba lagi.");
    }
  };

  return (
    <AffiliatePanel title="Produk Affiliate" subtitle="Buat dan kelola link produk untuk dibagikan ke pelanggan.">
      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-[1.35fr_0.8fr_1fr]">
        <div className="relative">
          <label htmlFor="affiliate-product-search" className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Cari SKU / Varian</label>
          <Input id="affiliate-product-search" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="Nama produk atau SKU" className="pr-9" />
          <Search className="pointer-events-none absolute right-3 top-9 h-4 w-4 text-muted-foreground" />
        </div>
        <div>
          <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-muted-foreground" htmlFor="affiliate-link-status">Status Link</label>
          <Select value={linkStatus} onValueChange={(value) => { setLinkStatus(value); setPage(1); }}>
            <SelectTrigger id="affiliate-link-status"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive / belum dibuat</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div><label htmlFor="affiliate-start-date" className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Dari Tanggal</label><Input id="affiliate-start-date" type="date" value={startDate} onChange={(event) => { setStartDate(event.target.value); setPage(1); }} /></div>
          <div><label htmlFor="affiliate-end-date" className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Sampai Tanggal</label><Input id="affiliate-end-date" type="date" value={endDate} onChange={(event) => { setEndDate(event.target.value); setPage(1); }} /></div>
        </div>
      </div>

      {rows.length === 0 ? <AffiliateEmptyState message="Tidak ada produk yang sesuai dengan pencarian atau filter." /> : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[980px] text-left text-xs">
            <thead className="bg-muted/50 text-[10px] uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-3 py-3">Kategori / Produk</th><th className="px-3 py-3">SKU / Varian</th><th className="px-3 py-3">Status Program</th><th className="px-3 py-3">Link</th><th className="px-3 py-3">Komisi</th><th className="px-3 py-3">Klik</th><th className="px-3 py-3">Pesanan</th><th className="px-3 py-3">Total Komisi</th><th className="px-3 py-3">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((product) => (
                <tr key={product.id} className="align-top hover:bg-muted/20">
                  <td className="px-3 py-3"><p className="font-bold text-foreground">{product.category}</p><p className="mt-1 max-w-48 text-muted-foreground">{product.name}</p></td>
                  <td className="px-3 py-3 font-medium text-foreground">{product.sku}</td>
                  <td className="px-3 py-3"><span className={`rounded-full px-2 py-1 text-[10px] font-bold ${product.active ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"}`}>{product.active ? "Active" : "Inactive"}</span></td>
                  <td className="max-w-56 px-3 py-3">
                    {product.link ? <a href={product.link} target="_blank" rel="noreferrer" className="block break-all text-primary underline-offset-2 hover:underline">{product.link}</a> : <span className="text-muted-foreground">Belum dibuat</span>}
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap">{product.commissionRate}%</td><td className="px-3 py-3">{product.clicks}</td><td className="px-3 py-3">{product.orders}</td><td className="px-3 py-3 whitespace-nowrap font-semibold">{formatAffiliateCurrency(product.commission)}</td>
                  <td className="px-3 py-3">
                    {product.link ? <Button size="sm" variant="outline" aria-label={`Salin link ${product.name}`} onClick={() => void copyLink(product.link ?? "")}><Copy className="h-3.5 w-3.5" /> Salin</Button> : <Button size="sm" variant="outline" onClick={() => createLink(product)}><Link2 className="h-3.5 w-3.5" /> Buat Link</Button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground"><Check className="mr-1 inline h-3.5 w-3.5 text-success" />Menampilkan {filtered.length ? (page - 1) * PAGE_SIZE + 1 : 0}–{Math.min(page * PAGE_SIZE, filtered.length)} dari {filtered.length} produk</p>
        <AffiliatePagination page={page} totalPages={totalPages} onPageChange={setPage} />
      </div>
    </AffiliatePanel>
  );
}