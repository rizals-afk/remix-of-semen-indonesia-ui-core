import { useEffect, useState, type FormEvent } from "react";
import { z } from "zod";
import { FileCheck2, FileText, Info, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { AffiliateApplicant, AffiliateDocuments } from "@/lib/affiliate-demo";

const applicantSchema = z.object({
  name: z.string().trim().min(1, "Nama lengkap wajib diisi.").max(100, "Nama maksimal 100 karakter."),
  email: z.string().trim().email("Masukkan email yang valid.").max(255, "Email maksimal 255 karakter."),
  phone: z.string().trim().min(8, "Nomor telepon minimal 8 karakter.").max(20, "Nomor telepon maksimal 20 karakter.").regex(/^[0-9+()\-\s]+$/, "Gunakan angka dan karakter telepon yang valid."),
  address: z.string().trim().min(5, "Alamat lengkap wajib diisi.").max(500, "Alamat maksimal 500 karakter."),
});

type DocumentKey = "ktp" | "npwp";
type DocumentFiles = Record<DocumentKey, File | null>;
type FieldErrors = Partial<Record<keyof AffiliateApplicant | DocumentKey, string>>;

export function AffiliateRegistrationDialog({
  open,
  onOpenChange,
  initialApplicant,
  existingDocuments,
  isEditing = false,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialApplicant: AffiliateApplicant;
  existingDocuments?: AffiliateDocuments;
  isEditing?: boolean;
  onSubmit: (applicant: AffiliateApplicant, documents: AffiliateDocuments) => void;
}) {
  const [form, setForm] = useState<AffiliateApplicant>(initialApplicant);
  const [files, setFiles] = useState<DocumentFiles>({ ktp: null, npwp: null });
  const [removed, setRemoved] = useState<Record<DocumentKey, boolean>>({ ktp: false, npwp: false });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(initialApplicant);
    setFiles({ ktp: null, npwp: null });
    setRemoved({ ktp: false, npwp: false });
    setErrors({});
    setIsSubmitting(false);
  }, [open, initialApplicant]);

  const updateField = (field: keyof AffiliateApplicant, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const chooseFile = (key: DocumentKey, file: File | undefined) => {
    if (!file) return;
    const validMimeTypes = ["image/jpeg", "image/png", "application/pdf"];
    if (!validMimeTypes.includes(file.type)) {
      setErrors((current) => ({ ...current, [key]: "Gunakan file JPG, PNG, atau PDF." }));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrors((current) => ({ ...current, [key]: "Ukuran file maksimal 5 MB." }));
      return;
    }
    setFiles((current) => ({ ...current, [key]: file }));
    setRemoved((current) => ({ ...current, [key]: false }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = applicantSchema.safeParse(form);
    const nextErrors: FieldErrors = {};
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (typeof key === "string" && ["name", "email", "phone", "address"].includes(key)) {
          nextErrors[key as keyof AffiliateApplicant] = issue.message;
        }
      }
    }
    const ktp = files.ktp?.name ?? (!removed.ktp ? existingDocuments?.ktp : undefined);
    const npwp = files.npwp?.name ?? (!removed.npwp ? existingDocuments?.npwp : undefined);
    if (!ktp) nextErrors.ktp = "Foto atau dokumen KTP wajib dipilih.";
    if (!npwp) nextErrors.npwp = "Foto atau dokumen NPWP wajib dipilih.";
    setErrors(nextErrors);
    if (!parsed.success || !ktp || !npwp) {
      toast.error("Periksa kembali data dan dokumen yang wajib diisi.");
      return;
    }

    setIsSubmitting(true);
    onSubmit(parsed.data, { ktp, npwp });
    toast.success(isEditing ? "Data affiliate berhasil diperbarui." : "Pendaftaran affiliate berhasil dikirim.");
    setIsSubmitting(false);
    onOpenChange(false);
  };

  const documentField = (key: DocumentKey, title: string) => {
    const currentName = files[key]?.name ?? (removed[key] ? "" : existingDocuments?.[key] ?? "");
    return (
      <div className="space-y-2">
        <Label htmlFor={`affiliate-${key}`} className="text-sm font-semibold">{title} <span className="text-destructive">*</span></Label>
        <div className="rounded-lg border border-input bg-background p-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              {currentName ? <FileCheck2 className="h-5 w-5 shrink-0 text-success" /> : <FileText className="h-5 w-5 shrink-0 text-muted-foreground" />}
              <span className="truncate text-sm text-foreground">{currentName || "Belum ada dokumen dipilih"}</span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {currentName ? (
                <button
                  type="button"
                  aria-label={`Hapus ${title}`}
                  onClick={() => {
                    setFiles((current) => ({ ...current, [key]: null }));
                    setRemoved((current) => ({ ...current, [key]: true }));
                  }}
                  className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive"
                >
                  <X className="h-4 w-4" />
                </button>
              ) : null}
              <Label htmlFor={`affiliate-${key}`} className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border px-3 py-2 text-xs font-semibold text-primary hover:bg-primary-soft">
                <Upload className="h-3.5 w-3.5" /> {currentName ? "Ganti file" : "Pilih file"}
              </Label>
              <Input
                id={`affiliate-${key}`}
                type="file"
                accept="image/jpeg,image/png,application/pdf"
                className="sr-only"
                onChange={(event) => chooseFile(key, event.currentTarget.files?.[0])}
              />
            </div>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Format JPG, PNG, atau PDF. Ukuran maksimal 5 MB.</p>
        </div>
        {errors[key] ? <p className="text-xs font-medium text-destructive">{errors[key]}</p> : null}
      </div>
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] gap-0 overflow-y-auto p-0 sm:max-w-2xl">
        <DialogHeader className="sticky top-0 z-10 border-b border-border bg-card px-5 py-4 text-left sm:px-6">
          <DialogTitle className="text-xl font-extrabold text-primary">{isEditing ? "Ubah Profil Affiliate" : "Daftar Affiliator"}</DialogTitle>
          <DialogDescription>Lengkapi data diri dan dokumen untuk proses verifikasi affiliate.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} noValidate className="space-y-5 p-5 sm:p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="affiliate-name">Nama Lengkap <span className="text-destructive">*</span></Label>
              <Input id="affiliate-name" value={form.name} maxLength={100} onChange={(event) => updateField("name", event.target.value)} aria-invalid={!!errors.name} />
              {errors.name ? <p className="text-xs text-destructive">{errors.name}</p> : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="affiliate-email">Email <span className="text-destructive">*</span></Label>
              <Input id="affiliate-email" type="email" value={form.email} maxLength={255} onChange={(event) => updateField("email", event.target.value)} aria-invalid={!!errors.email} />
              {errors.email ? <p className="text-xs text-destructive">{errors.email}</p> : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="affiliate-phone">No. Telp <span className="text-destructive">*</span></Label>
              <Input id="affiliate-phone" type="tel" value={form.phone} maxLength={20} onChange={(event) => updateField("phone", event.target.value)} aria-invalid={!!errors.phone} />
              {errors.phone ? <p className="text-xs text-destructive">{errors.phone}</p> : null}
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="affiliate-address">Alamat <span className="text-destructive">*</span></Label>
              <Textarea id="affiliate-address" value={form.address} rows={3} maxLength={500} onChange={(event) => updateField("address", event.target.value)} aria-invalid={!!errors.address} />
              {errors.address ? <p className="text-xs text-destructive">{errors.address}</p> : null}
            </div>
            {documentField("ktp", "KTP")}
            {documentField("npwp", "NPWP")}
          </div>
          <div className="flex items-start gap-2 rounded-lg bg-primary-soft/60 p-3 text-xs leading-relaxed text-primary">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <p>Dokumen dipakai untuk pratinjau verifikasi pada prototipe ini. Belum ada berkas yang dikirim ke server.</p>
          </div>
          <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Batal</Button>
            <Button type="submit" disabled={isSubmitting}>{isEditing ? "Simpan Perubahan" : "Simpan Pendaftaran"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}