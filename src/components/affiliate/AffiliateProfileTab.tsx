import { useState, type FormEvent } from "react";
import { z } from "zod";
import { BadgeCheck, Building2, FileText, Info, LockKeyhole, Pencil, ShieldCheck, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AffiliatePanel } from "@/components/affiliate/AffiliateShared";
import { formatAffiliateCurrency, type AffiliateApplicant, type AffiliateBankAccount, type AffiliateDocuments } from "@/lib/affiliate-demo";

const BANKS = ["BRI", "BCA", "Mandiri", "BNI", "BSI", "CIMB Niaga", "Permata", "BTN", "Danamon", "OCBC", "Maybank", "Bank Jatim", "Bank lainnya"];
const bankSchema = z.object({
  bank: z.string().min(1, "Pilih nama bank."),
  accountNumber: z.string().trim().regex(/^\d{6,20}$/, "Nomor rekening harus 6–20 digit angka."),
  accountHolder: z.string().trim().min(2, "Nama pemilik rekening wajib diisi.").max(100, "Maksimal 100 karakter."),
});

function maskAccount(accountNumber: string) {
  return `•••• ${accountNumber.slice(-4)}`;
}

function InfoRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 border-b border-border py-3 last:border-0 sm:grid-cols-[160px_minmax(0,1fr)] sm:gap-4">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words text-sm font-medium text-foreground">{children}</dd>
    </div>
  );
}

export function AffiliateProfileTab({
  applicant,
  documents,
  registrationDate,
  onEditProfile,
  bankAccount,
  onSaveBankAccount,
}: {
  applicant: AffiliateApplicant;
  documents: AffiliateDocuments;
  registrationDate: string;
  onEditProfile: () => void;
  bankAccount: AffiliateBankAccount | null;
  onSaveBankAccount: (account: AffiliateBankAccount) => void;
}) {
  const [isEditingBank, setIsEditingBank] = useState(!bankAccount);
  const [bank, setBank] = useState(bankAccount?.bank ?? "");
  const [accountNumber, setAccountNumber] = useState(bankAccount?.accountNumber ?? "");
  const [accountHolder, setAccountHolder] = useState(bankAccount?.accountHolder ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const startEditBank = () => {
    setBank(bankAccount?.bank ?? "");
    setAccountNumber(bankAccount?.accountNumber ?? "");
    setAccountHolder(bankAccount?.accountHolder ?? "");
    setErrors({});
    setIsEditingBank(true);
  };

  const saveBank = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = bankSchema.safeParse({ bank, accountNumber, accountHolder });
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (typeof key === "string") nextErrors[key] = issue.message;
      }
      setErrors(nextErrors);
      toast.error("Periksa kembali detail rekening bank.");
      return;
    }
    onSaveBankAccount(parsed.data);
    setIsEditingBank(false);
    toast.success("Rekening bank berhasil disimpan pada pratinjau ini.");
  };

  return (
    <div className="space-y-5">
      <AffiliatePanel
        title="Informasi Profil Affiliate"
        subtitle="Data pendaftaran dan dokumen verifikasi Anda."
        action={<Button variant="outline" size="sm" onClick={onEditProfile}><Pencil className="h-3.5 w-3.5" /> Edit Profil</Button>}
      >
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg bg-muted/40 p-3">
          <div className="grid h-12 w-12 place-items-center rounded-full bg-primary-soft text-primary"><UserRound className="h-6 w-6" /></div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-foreground">{applicant.name}</p>
            <p className="text-xs text-muted-foreground">Affiliator BahanMaterial.com</p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-success/10 px-2.5 py-1 text-xs font-bold text-success"><BadgeCheck className="h-3.5 w-3.5" /> Active</span>
        </div>
        <dl>
          <InfoRow label="Nama Lengkap">{applicant.name}</InfoRow>
          <InfoRow label="Email">{applicant.email}</InfoRow>
          <InfoRow label="No. Telepon">{applicant.phone}</InfoRow>
          <InfoRow label="Alamat">{applicant.address}</InfoRow>
          <InfoRow label="KTP"><span className="inline-flex items-center gap-2"><FileText className="h-4 w-4 text-primary" />{documents.ktp}</span></InfoRow>
          <InfoRow label="NPWP"><span className="inline-flex items-center gap-2"><FileText className="h-4 w-4 text-primary" />{documents.npwp}</span></InfoRow>
          <InfoRow label="Tanggal Pendaftaran">{registrationDate}</InfoRow>
          <InfoRow label="Status"><span className="text-success">Disetujui · Active</span></InfoRow>
        </dl>
      </AffiliatePanel>

      <AffiliatePanel
        title="Rekening Bank"
        subtitle="Kelola rekening untuk menerima pencairan komisi."
        action={bankAccount && !isEditingBank ? <Button variant="outline" size="sm" onClick={startEditBank}><Pencil className="h-3.5 w-3.5" /> Edit</Button> : undefined}
      >
        <div className="mb-5 flex items-start gap-3 rounded-lg border-l-4 border-primary bg-primary-soft/60 p-4 text-primary">
          <Info className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="text-sm font-bold">Informasi Penting</p>
            <p className="mt-1 text-xs leading-relaxed">Pastikan nama pemilik rekening sama persis dengan nama pada buku tabungan. Nama yang berbeda dapat menyebabkan penolakan pencairan oleh pihak bank.</p>
          </div>
        </div>

        {bankAccount && !isEditingBank ? (
          <div className="rounded-lg border border-border bg-muted/20 p-4 sm:p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-foreground"><Building2 className="h-4 w-4 text-primary" /> Rekening Utama</div>
            <p className="mt-4 text-sm font-bold text-foreground">{bankAccount.bank} · {maskAccount(bankAccount.accountNumber)}</p>
            <p className="mt-1 text-sm text-muted-foreground">{bankAccount.accountHolder}</p>
            <p className="mt-4 flex items-center gap-1.5 text-xs text-muted-foreground"><LockKeyhole className="h-3.5 w-3.5" /> Nomor rekening ditampilkan secara tersamar.</p>
          </div>
        ) : (
          <form onSubmit={saveBank} noValidate className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-[170px_minmax(0,1fr)] sm:items-start">
              <Label htmlFor="affiliate-bank" className="pt-2">Nama Bank <span className="text-destructive">*</span></Label>
              <div>
                <Select value={bank} onValueChange={(value) => { setBank(value); setErrors((current) => ({ ...current, bank: "" })); }}>
                  <SelectTrigger id="affiliate-bank" aria-label="Nama Bank"><SelectValue placeholder="Pilih Bank..." /></SelectTrigger>
                  <SelectContent>{BANKS.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}</SelectContent>
                </Select>
                {errors.bank ? <p className="mt-1 text-xs text-destructive">{errors.bank}</p> : null}
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-[170px_minmax(0,1fr)] sm:items-start">
              <Label htmlFor="affiliate-account-number" className="pt-2">Nomor Rekening <span className="text-destructive">*</span></Label>
              <div>
                <Input id="affiliate-account-number" inputMode="numeric" autoComplete="off" value={accountNumber} maxLength={20} placeholder="Contoh: 1234567890" onChange={(event) => { setAccountNumber(event.target.value.replace(/\D/g, "")); setErrors((current) => ({ ...current, accountNumber: "" })); }} />
                <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><LockKeyhole className="h-3 w-3" /> Terenkripsi secara aman</p>
                {errors.accountNumber ? <p className="mt-1 text-xs text-destructive">{errors.accountNumber}</p> : null}
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-[170px_minmax(0,1fr)] sm:items-start">
              <Label htmlFor="affiliate-account-holder" className="pt-2">Nama Pemilik Rekening <span className="text-destructive">*</span></Label>
              <div>
                <Input id="affiliate-account-holder" value={accountHolder} maxLength={100} placeholder="Sesuai buku tabungan" onChange={(event) => { setAccountHolder(event.target.value); setErrors((current) => ({ ...current, accountHolder: "" })); }} />
                <p className="mt-1 text-xs text-muted-foreground">Gunakan nama yang sama persis dengan data di buku tabungan.</p>
                {errors.accountHolder ? <p className="mt-1 text-xs text-destructive">{errors.accountHolder}</p> : null}
              </div>
            </div>
            <div className="flex flex-col-reverse items-start justify-between gap-3 border-t border-border pt-4 sm:flex-row sm:items-center">
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><ShieldCheck className="h-4 w-4 text-success" /> Data rekening dilindungi oleh enkripsi.</p>
              <div className="flex w-full justify-end gap-2 sm:w-auto">
                {bankAccount ? <Button type="button" variant="outline" onClick={() => setIsEditingBank(false)}>Batal</Button> : null}
                <Button type="submit">Simpan Rekening</Button>
              </div>
            </div>
          </form>
        )}
        <p className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground">Contoh komisi yang dapat dicairkan: {formatAffiliateCurrency(350000)}. Data ini hanya untuk demo.</p>
      </AffiliatePanel>
    </div>
  );
}