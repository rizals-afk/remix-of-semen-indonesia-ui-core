import { useMemo, useState, type FormEvent } from "react";
import { z } from "zod";
import { AlertCircle, Building2, FileImage, Info, LockKeyhole, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AffiliateEmptyState, AffiliatePagination, AffiliatePanel } from "@/components/affiliate/AffiliateShared";
import { MOCK_WITHDRAWALS, formatAffiliateCurrency, type AffiliateBankAccount, type AffiliateWithdrawal } from "@/lib/affiliate-demo";

const PAGE_SIZE = 5;
const requestSchema = z.object({ amount: z.number().int("Masukkan nominal dalam rupiah.").positive("Nominal pencairan harus lebih dari Rp0.").max(350000, "Nominal melebihi saldo yang tersedia.") });
const TRANSFER_FEE = 2500;

function statusStyle(status: AffiliateWithdrawal["status"]) {
  if (status === "Selesai") return "bg-success/10 text-success";
  if (status === "Ditolak") return "bg-destructive/10 text-destructive";
  return "bg-warning/20 text-foreground";
}

function WithdrawalDetail({
  withdrawal,
  open,
  onOpenChange,
}: {
  withdrawal: AffiliateWithdrawal | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [receiptOpen, setReceiptOpen] = useState(false);
  if (!withdrawal) return null;
  const transferred = withdrawal.transferred || Math.max(0, withdrawal.amount - withdrawal.fee - withdrawal.tax);

  return <>
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] gap-0 overflow-y-auto p-0 sm:max-w-xl">
        <DialogHeader className="border-b border-border px-5 py-4 text-left sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2 pr-7">
            <DialogTitle className="text-lg font-extrabold text-primary">Detail Pencairan Dana</DialogTitle>
            <span className={`rounded-full px-3 py-1 text-xs font-bold ${statusStyle(withdrawal.status)}`}>{withdrawal.status}</span>
          </div>
          <DialogDescription>Riwayat permintaan pencairan Anda.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 p-5 sm:p-6">
          <dl className="grid gap-2 text-xs sm:grid-cols-2">
            <div><dt className="text-muted-foreground">ID Pencairan</dt><dd className="mt-1 font-semibold text-foreground">{withdrawal.id}</dd></div>
            <div className="sm:text-right"><dt className="text-muted-foreground">Tanggal Pengajuan</dt><dd className="mt-1 font-semibold text-foreground">{withdrawal.date}</dd></div>
          </dl>
          <section className="rounded-lg border border-border p-4">
            <h3 className="text-sm font-bold text-foreground">Rincian Dana</h3>
            <div className="mt-3 rounded-md bg-muted/40 p-3">
              <p className="text-xs text-muted-foreground">Nominal Ditransfer</p>
              <p className="mt-0.5 text-xl font-extrabold text-primary">{formatAffiliateCurrency(transferred)}</p>
            </div>
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Nominal Pengajuan</dt><dd className="font-medium text-foreground">{formatAffiliateCurrency(withdrawal.amount)}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Biaya Transfer</dt><dd className="font-medium text-foreground">−{formatAffiliateCurrency(withdrawal.fee)}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">PPh 21</dt><dd className="font-medium text-foreground">{withdrawal.tax ? `−${formatAffiliateCurrency(withdrawal.tax)}` : formatAffiliateCurrency(0)}</dd></div>
            </dl>
            {withdrawal.rejectionReason ? <p className="mt-3 rounded-md bg-destructive/10 p-3 text-xs leading-relaxed text-destructive">Alasan penolakan: {withdrawal.rejectionReason}</p> : null}
          </section>
          <section className="rounded-lg border border-border p-4">
            <h3 className="text-sm font-bold text-foreground">Informasi Transfer</h3>
            <div className="mt-3 flex justify-between gap-3 text-xs"><span className="text-muted-foreground">Tanggal transfer</span><span className="text-right font-medium text-foreground">{withdrawal.transferDate ?? (withdrawal.status === "Diproses" ? "Menunggu proses" : "—")}</span></div>
            {withdrawal.status === "Selesai" ? <div className="mt-3 max-w-xs rounded-lg border border-border bg-muted/20 p-3">
              <div className="flex h-24 items-center justify-center rounded-md border border-dashed border-primary/30 bg-primary-soft/30 text-primary">
                <div className="text-center"><FileImage className="mx-auto h-6 w-6" /><p className="mt-1 text-xs font-bold">Bukti transfer contoh</p><p className="text-[10px]">Lampiran simulasi</p></div>
              </div>
              <Button variant="link" className="mt-1 h-auto p-0 text-xs" onClick={() => setReceiptOpen(true)}>Perbesar gambar</Button>
              <p className="mt-1 text-[10px] text-muted-foreground">Bukti transfer · Lampiran contoh</p>
            </div> : <p className="mt-3 text-xs text-muted-foreground">{withdrawal.status === "Diproses" ? "Bukti transfer tersedia setelah pencairan selesai." : "Tidak ada bukti transfer untuk permintaan yang ditolak."}</p>}
          </section>
          <section className="rounded-lg border border-border p-4">
            <h3 className="text-sm font-bold text-foreground">Rekening Saat Pengajuan</h3>
            <div className="mt-3 rounded-md border border-border p-3 text-xs">
              <p className="font-bold text-foreground">{withdrawal.bank} · {withdrawal.accountNumber}</p>
              <p className="mt-1 text-muted-foreground">{withdrawal.accountHolder}</p>
            </div>
          </section>
        </div>
        <DialogFooter className="border-t border-border bg-muted/20 px-5 py-4 sm:px-6"><Button variant="outline" onClick={() => onOpenChange(false)}>Tutup</Button></DialogFooter>
      </DialogContent>
    </Dialog>
    <Dialog open={receiptOpen} onOpenChange={setReceiptOpen}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Bukti Transfer Contoh</DialogTitle><DialogDescription>Gambar ini hanya simulasi tampilan pratinjau.</DialogDescription></DialogHeader>
        <div className="rounded-lg border border-border bg-muted/30 p-6 text-center">
          <div className="mx-auto max-w-xs rounded-md border border-primary/20 bg-card p-5 text-left shadow-sm">
            <p className="text-sm font-extrabold text-primary">BCA · m-Transfer</p><p className="mt-4 text-xs leading-relaxed text-muted-foreground">BERHASIL<br />{withdrawal.transferDate ?? withdrawal.date}<br />Penerima: {withdrawal.accountHolder}<br />{withdrawal.bank} {withdrawal.accountNumber}<br />Nominal: {formatAffiliateCurrency(transferred)}</p>
            <p className="mt-4 border-t border-border pt-3 text-center text-xs font-bold text-success">TRANSAKSI BERHASIL · CONTOH</p>
          </div>
        </div>
        <DialogFooter><Button variant="outline" onClick={() => setReceiptOpen(false)}>Tutup</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  </>;
}

export function AffiliateWithdrawalsTab({ bankAccount, onOpenProfile }: { bankAccount: AffiliateBankAccount | null; onOpenProfile: () => void }) {
  const [withdrawals, setWithdrawals] = useState<AffiliateWithdrawal[]>(() => MOCK_WITHDRAWALS.map((item) => ({ ...item })));
  const [availableBalance, setAvailableBalance] = useState(350000);
  const [page, setPage] = useState(1);
  const [requestOpen, setRequestOpen] = useState(false);
  const [detail, setDetail] = useState<AffiliateWithdrawal | null>(null);
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const totalPages = Math.ceil(withdrawals.length / PAGE_SIZE);
  const rows = useMemo(() => withdrawals.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), [withdrawals, page]);
  const parsedAmount = Number(amount);
  const estimatedNet = Math.max(0, parsedAmount - TRANSFER_FEE);

  const requestWithdrawal = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!bankAccount) return;
    const parsed = requestSchema.safeParse({ amount: parsedAmount });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Nominal tidak valid.");
      return;
    }
    if (parsed.data.amount > availableBalance) {
      setError("Nominal melebihi saldo yang tersedia.");
      return;
    }
    setIsSubmitting(true);
    const nextNumber = withdrawals.reduce((max, item) => Math.max(max, Number(item.id.replace("WD-", "")) || 0), 0) + 1;
    const created: AffiliateWithdrawal = {
      id: `WD-${String(nextNumber).padStart(4, "0")}`,
      date: new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric" }).format(new Date()),
      amount: parsed.data.amount,
      fee: TRANSFER_FEE,
      tax: 0,
      transferred: Math.max(0, parsed.data.amount - TRANSFER_FEE),
      status: "Diproses",
      bank: bankAccount.bank,
      accountNumber: `•••• ${bankAccount.accountNumber.slice(-4)}`,
      accountHolder: bankAccount.accountHolder,
    };
    setWithdrawals((current) => [created, ...current]);
    setAvailableBalance((current) => current - parsed.data.amount);
    setPage(1);
    setAmount("");
    setError("");
    setRequestOpen(false);
    setIsSubmitting(false);
    toast.success("Pengajuan pencairan berhasil dibuat pada pratinjau ini.");
  };

  return <>
    <div className="space-y-5">
      <AffiliatePanel
        title="Riwayat Pencairan Komisi"
        subtitle="Lihat perkembangan permintaan pencairan dana Anda."
        action={<Button onClick={() => setRequestOpen(true)}>Ajukan Pencairan</Button>}
      >
        <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-center">
          <div className="rounded-lg border border-primary/15 bg-primary-soft/40 p-4">
            <p className="text-xs text-muted-foreground">Saldo tersedia</p>
            <p className="mt-1 text-xl font-extrabold text-primary">{formatAffiliateCurrency(availableBalance)}</p>
          </div>
          {bankAccount ? <p className="flex items-center gap-2 text-xs text-muted-foreground"><Building2 className="h-4 w-4 text-primary" />{bankAccount.bank} · •••• {bankAccount.accountNumber.slice(-4)}</p> : <p className="flex items-center gap-2 text-xs text-warning"><AlertCircle className="h-4 w-4" />Rekening bank belum ditambahkan.</p>}
        </div>
        {rows.length === 0 ? <AffiliateEmptyState message="Belum ada riwayat pencairan dana." /> : (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full min-w-[620px] text-left text-xs">
              <thead className="bg-muted/50 text-[10px] uppercase tracking-wide text-muted-foreground"><tr><th className="px-3 py-3">ID Pencairan</th><th className="px-3 py-3">Tanggal Pengajuan</th><th className="px-3 py-3 text-right">Nominal</th><th className="px-3 py-3 text-center">Status</th><th className="px-3 py-3 text-right">Aksi</th></tr></thead>
              <tbody className="divide-y divide-border">{rows.map((item) => <tr key={item.id} className="hover:bg-muted/20"><td className="px-3 py-3 font-bold text-accent">{item.id}</td><td className="px-3 py-3 text-foreground">{item.date}</td><td className="px-3 py-3 text-right font-semibold">{formatAffiliateCurrency(item.amount)}</td><td className="px-3 py-3 text-center"><span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${statusStyle(item.status)}`}>{item.status}</span></td><td className="px-3 py-3 text-right"><Button size="sm" variant="outline" onClick={() => setDetail(item)}>Detail</Button></td></tr>)}</tbody>
            </table>
          </div>
        )}
        <div className="mt-4 flex justify-end"><AffiliatePagination page={page} totalPages={totalPages} onPageChange={setPage} /></div>
      </AffiliatePanel>
    </div>

    <Dialog open={requestOpen} onOpenChange={(open) => { setRequestOpen(open); if (!open) { setError(""); setAmount(""); } }}>
      <DialogContent className="max-h-[90dvh] gap-0 overflow-y-auto p-0 sm:max-w-lg">
        <DialogHeader className="border-b border-border px-5 py-4 text-left sm:px-6"><DialogTitle className="text-lg font-extrabold text-primary">Ajukan Pencairan</DialogTitle><DialogDescription>Ajukan transfer saldo komisi ke rekening bank Anda.</DialogDescription></DialogHeader>
        {!bankAccount ? <div className="space-y-4 p-5 sm:p-6">
          <div className="flex items-start gap-3 rounded-lg border border-warning/30 bg-warning/10 p-4 text-foreground"><AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-warning" /><div><p className="text-sm font-bold">Rekening bank belum terdaftar</p><p className="mt-1 text-xs leading-relaxed text-muted-foreground">Tambahkan rekening tujuan terlebih dahulu sebelum mengajukan pencairan komisi.</p></div></div>
          <DialogFooter className="gap-2"><Button variant="outline" onClick={() => setRequestOpen(false)}>Tutup</Button><Button onClick={() => { setRequestOpen(false); onOpenProfile(); }}>Atur Rekening di Profil</Button></DialogFooter>
        </div> : <form onSubmit={requestWithdrawal} className="space-y-4 p-5 sm:p-6">
          <div className="rounded-lg bg-primary-soft/40 p-4"><p className="text-xs text-muted-foreground">Saldo tersedia</p><p className="mt-1 text-xl font-extrabold text-primary">{formatAffiliateCurrency(availableBalance)}</p></div>
          <div className="space-y-2"><Label htmlFor="withdrawal-amount">Nominal Pencairan</Label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">Rp</span><Input id="withdrawal-amount" inputMode="numeric" type="number" min="1" max={availableBalance} step="1000" value={amount} onChange={(event) => { setAmount(event.target.value); setError(""); }} className="pl-9" placeholder="Masukkan nominal" /></div>{error ? <p className="text-xs text-destructive">{error}</p> : null}</div>
          <div className="rounded-lg border border-border p-4"><p className="mb-3 text-xs font-bold text-foreground">Rekening Tujuan</p><p className="text-sm font-semibold text-foreground">{bankAccount.bank} · •••• {bankAccount.accountNumber.slice(-4)}</p><p className="mt-1 text-xs text-muted-foreground">{bankAccount.accountHolder}</p></div>
          <dl className="space-y-2 rounded-lg bg-muted/30 p-4 text-xs"><div className="flex justify-between gap-3"><dt className="text-muted-foreground">Biaya transfer (simulasi)</dt><dd className="font-medium text-foreground">{formatAffiliateCurrency(TRANSFER_FEE)}</dd></div><div className="flex justify-between gap-3 border-t border-border pt-2"><dt className="font-semibold text-foreground">Estimasi nominal diterima</dt><dd className="font-bold text-primary">{formatAffiliateCurrency(estimatedNet)}</dd></div></dl>
          <div className="flex items-start gap-2 text-xs text-muted-foreground"><Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><span>Biaya dan estimasi pada layar ini hanya contoh untuk prototipe, bukan perhitungan pembayaran aktual.</span></div>
          <DialogFooter className="gap-2"><Button type="button" variant="outline" onClick={() => setRequestOpen(false)}>Batal</Button><Button type="submit" disabled={isSubmitting}>Konfirmasi Pencairan</Button></DialogFooter>
        </form>}
      </DialogContent>
    </Dialog>

    <WithdrawalDetail withdrawal={detail} open={!!detail} onOpenChange={(open) => { if (!open) setDetail(null); }} />
  </>;
}