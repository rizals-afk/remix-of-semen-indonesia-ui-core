import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { AffiliateEmptyState, AffiliatePagination, AffiliatePanel } from "@/components/affiliate/AffiliateShared";
import { MOCK_COMMISSIONS, formatAffiliateCurrency, type AffiliateCommission } from "@/lib/affiliate-demo";

const PAGE_SIZE = 5;

function commissionBadge(status: AffiliateCommission["status"]) {
  const classes = status === "Valid" ? "bg-success/10 text-success" : status === "Tertahan" ? "bg-warning/20 text-foreground" : "bg-muted text-muted-foreground";
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold ${classes}`}>{status}</span>;
}

export function AffiliateCommissionsTab() {
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<AffiliateCommission | null>(null);
  const totalPages = Math.ceil(MOCK_COMMISSIONS.length / PAGE_SIZE);
  const rows = MOCK_COMMISSIONS.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const summaries = [
    { label: "Komisi Tertahan", amount: 50000, hint: "Menunggu masa validasi" },
    { label: "Saldo Tersedia", amount: 350000, hint: "Siap diajukan pencairan" },
    { label: "Dalam Pencairan", amount: 50000, hint: "Permintaan sedang diproses" },
    { label: "Total Cair", amount: 850000, hint: "Akumulasi pencairan selesai" },
  ];

  return (
    <div className="space-y-5">
      <AffiliatePanel title="Ringkasan Komisi" subtitle="Ringkasan saldo dan riwayat komisi affiliate Anda.">
        <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
          {summaries.map((item, index) => (
            <article key={item.label} className="rounded-lg border border-border bg-muted/20 p-4">
              <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">{item.label}</p>
              <p className={`mt-2 text-lg font-extrabold ${index === 1 ? "text-primary" : "text-foreground"}`}>{formatAffiliateCurrency(item.amount)}</p>
              <p className="mt-1 text-[11px] text-muted-foreground">{item.hint}</p>
            </article>
          ))}
        </div>
      </AffiliatePanel>

      <AffiliatePanel title="Riwayat Komisi" subtitle="Pilih nomor pesanan untuk melihat rincian komisi per SKU.">
        {rows.length === 0 ? <AffiliateEmptyState message="Belum ada riwayat komisi." /> : (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead className="bg-muted/50 text-[10px] uppercase tracking-wide text-muted-foreground">
                <tr><th className="px-3 py-3">No. Order</th><th className="px-3 py-3">Nama Customer</th><th className="px-3 py-3">Sumber Komisi</th><th className="px-3 py-3 text-right">Komisi Bersih</th><th className="px-3 py-3 text-center">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((commission) => (
                  <tr key={commission.orderId} className="hover:bg-muted/20">
                    <td className="px-3 py-3"><button type="button" className="font-bold text-accent hover:underline" onClick={() => setSelected(commission)}>{commission.orderId}</button></td>
                    <td className="px-3 py-3 text-foreground">{commission.customer}</td>
                    <td className="px-3 py-3 text-muted-foreground">{commission.source}</td>
                    <td className="px-3 py-3 text-right font-semibold text-foreground">{formatAffiliateCurrency(commission.net)}</td>
                    <td className="px-3 py-3 text-center">{commissionBadge(commission.status)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="mt-4 flex justify-end"><AffiliatePagination page={page} totalPages={totalPages} onPageChange={setPage} /></div>
      </AffiliatePanel>

      <Dialog open={!!selected} onOpenChange={(open) => { if (!open) setSelected(null); }}>
        <DialogContent className="max-h-[90dvh] gap-0 overflow-y-auto p-0 sm:max-w-3xl">
          {selected ? <>
            <DialogHeader className="border-b border-border px-5 py-4 text-left sm:px-6">
              <DialogTitle className="text-lg font-extrabold text-primary">Detail Komisi</DialogTitle>
              <DialogDescription>{selected.orderId} · {selected.customer}</DialogDescription>
            </DialogHeader>
            <div className="space-y-5 p-5 sm:p-6">
              <div className="grid gap-3 rounded-lg border border-border bg-primary-soft/40 p-4 sm:grid-cols-3 sm:items-center">
                <div><p className="text-xs text-muted-foreground">Komisi akun ini</p><p className="mt-1 text-xl font-extrabold text-primary">{formatAffiliateCurrency(selected.net)}</p></div>
                <div><p className="text-xs text-muted-foreground">Sumber Komisi</p><p className="mt-1 text-sm font-bold text-foreground">{selected.source}</p></div>
                <div className="sm:text-right">{commissionBadge(selected.status)}</div>
              </div>
              <section>
                <h3 className="text-sm font-bold text-foreground">Rincian per SKU</h3>
                {selected.line.refund > 0 ? <p className="mt-1 text-xs text-muted-foreground">{selected.status === "Batal" ? "Pesanan dibatalkan" : "Refund sebagian"} · {selected.status === "Batal" ? "Komisi dibatalkan" : "Penyesuaian komisi selesai"}</p> : null}
                <div className="mt-3 overflow-x-auto rounded-lg border border-border">
                  <table className="w-full min-w-[700px] text-left text-xs">
                    <thead className="bg-muted/50 text-[10px] uppercase text-muted-foreground"><tr><th className="px-3 py-3">Varian</th><th className="px-3 py-3">Dasar Hitung</th><th className="px-3 py-3 text-right">Komisi Awal</th><th className="px-3 py-3 text-right">Koreksi Refund</th><th className="px-3 py-3 text-right">Komisi Bersih</th></tr></thead>
                    <tbody><tr className="align-top"><td className="px-3 py-3 font-semibold text-foreground">{selected.line.variant}</td><td className="px-3 py-3 text-muted-foreground"><p>{selected.line.basis}</p><p className="mt-1">Subtotal awal {formatAffiliateCurrency(selected.line.originalSubtotal)}</p>{selected.line.refund ? <p>Refund {formatAffiliateCurrency(selected.line.refund)}</p> : null}<p>Persentase {selected.line.rate}</p></td><td className="px-3 py-3 text-right">{formatAffiliateCurrency(selected.line.initial)}</td><td className={`px-3 py-3 text-right ${selected.line.adjustment < 0 ? "text-destructive" : "text-muted-foreground"}`}>{formatAffiliateCurrency(selected.line.adjustment)}</td><td className="px-3 py-3 text-right font-extrabold text-foreground">{formatAffiliateCurrency(selected.line.net)}</td></tr></tbody>
                  </table>
                </div>
              </section>
            </div>
            <DialogFooter className="border-t border-border bg-muted/20 px-5 py-4 sm:px-6"><Button variant="outline" onClick={() => setSelected(null)}>Tutup</Button></DialogFooter>
          </> : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}