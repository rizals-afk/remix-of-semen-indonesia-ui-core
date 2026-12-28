import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, BadgeCheck, Check, CircleHelp, Clock3, FileCheck2, Info, ShieldCheck, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AffiliateCommissionsTab } from "@/components/affiliate/AffiliateCommissionsTab";
import { AffiliateProductsTab } from "@/components/affiliate/AffiliateProductsTab";
import { AffiliateProfileTab } from "@/components/affiliate/AffiliateProfileTab";
import { AffiliateRegistrationDialog } from "@/components/affiliate/AffiliateRegistrationDialog";
import { AffiliateStatusBadge } from "@/components/affiliate/AffiliateShared";
import { AffiliateWithdrawalsTab } from "@/components/affiliate/AffiliateWithdrawalsTab";
import {
  DEMO_APPLICANT,
  DEMO_DOCUMENTS,
  STATUS_LABELS,
  type AffiliateApplicant,
  type AffiliateBankAccount,
  type AffiliateDocuments,
  type AffiliateStatus,
  type AffiliateTab,
} from "@/lib/affiliate-demo";

const TABS: Array<{ id: AffiliateTab; label: string }> = [
  { id: "profile", label: "Profil Affiliate" },
  { id: "products", label: "Produk Affiliate" },
  { id: "commissions", label: "Komisi" },
  { id: "withdrawals", label: "Pencairan Dana" },
];

function DemoStatusControl({ status, onChange }: { status: AffiliateStatus; onChange: (value: AffiliateStatus) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-border bg-muted/20 p-2.5">
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-bold text-foreground">Pratinjau status <span className="font-normal text-muted-foreground">· demo UI</span></p>
        <p className="text-[10px] text-muted-foreground">Ganti status untuk melihat setiap tampilan.</p>
      </div>
      <Select value={status} onValueChange={(value) => onChange(value as AffiliateStatus)}>
        <SelectTrigger aria-label="Pratinjau status affiliate" className="h-9 w-full bg-card sm:w-52"><SelectValue /></SelectTrigger>
        <SelectContent>
          {(Object.keys(STATUS_LABELS) as AffiliateStatus[]).map((value) => <SelectItem key={value} value={value}>{STATUS_LABELS[value]}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}

function AffiliateDashboardHeader({ applicant, activeTab, onTabChange }: { applicant: AffiliateApplicant; activeTab: AffiliateTab; onTabChange: (tab: AffiliateTab) => void }) {
  return (
    <>
      <div className="px-5 pb-5 pt-4 sm:px-7">
        <Link to="/akun" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary"><ArrowLeft className="h-3.5 w-3.5" /> Kembali ke Akun Saya</Link>
        <h1 className="mt-2 text-xl font-extrabold text-foreground">Affiliate</h1>
        <div className="mt-4 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 sm:gap-5">
          <div className="grid h-14 w-14 place-items-center rounded-full bg-primary text-primary-foreground sm:h-20 sm:w-20"><UserRound className="h-8 w-8 sm:h-11 sm:w-11" /></div>
          <div className="min-w-0"><p className="truncate text-base font-bold text-foreground sm:text-lg">{applicant.name}</p><p className="mt-1 text-xs text-muted-foreground sm:text-sm">Affiliator BahanMaterial.com</p></div>
          <AffiliateStatusBadge status="approved" label="ACTIVE" />
        </div>
      </div>
      <div className="border-y border-border px-2 sm:px-5">
        <div role="tablist" aria-label="Menu affiliate" className="flex overflow-x-auto">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              id={`affiliate-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              aria-controls="affiliate-tab-panel"
              onClick={() => onTabChange(tab.id)}
              className={`relative shrink-0 px-3 py-4 text-xs font-bold transition-colors after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 sm:px-4 sm:text-sm ${activeTab === tab.id ? "text-accent after:bg-accent" : "text-muted-foreground after:bg-transparent hover:text-foreground"}`}
            >{tab.label}</button>
          ))}
        </div>
      </div>
    </>
  );
}

function JoinLanding({ onApply }: { onApply: () => void }) {
  const steps = [
    { number: "01", title: "Daftar dan verifikasi", description: "Ajukan dokumen dari akun ini.", icon: FileCheck2 },
    { number: "02", title: "Bagikan link produk", description: "Pilih produk setelah akun disetujui.", icon: ArrowRight },
    { number: "03", title: "Dapatkan komisi", description: "Pantau komisi dari pesanan yang memenuhi syarat.", icon: BadgeCheck },
  ];
  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-7">
      <div className="mb-6 flex items-center justify-between gap-3">
        <div><p className="text-xs font-bold uppercase tracking-[0.12em] text-primary">Program Partner</p><h1 className="mt-1 text-xl font-extrabold text-foreground sm:text-2xl">Affiliate</h1></div>
        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary"><BadgeCheck className="h-6 w-6" /></div>
      </div>
      <div className="grid gap-5 rounded-2xl border border-primary/15 bg-primary-soft/40 p-5 sm:p-7 lg:grid-cols-[1.45fr_0.85fr] lg:items-center">
        <div>
          <h2 className="text-xl font-extrabold text-primary sm:text-2xl">Gabung Program Affiliate</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-foreground/80">Bagikan link produk BahanMaterial dan dapatkan komisi dari pesanan yang memenuhi syarat.</p>
          <Button className="mt-5 h-11 px-6 font-bold" onClick={onApply}>Daftar Affiliate <ArrowRight className="h-4 w-4" /></Button>
        </div>
        <div className="flex items-start gap-3 border-t border-primary/15 pt-4 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
          <div><p className="text-sm font-bold text-foreground">Sebelum mendaftar</p><p className="mt-1 text-sm leading-relaxed text-muted-foreground">Siapkan foto KTP dan NPWP untuk proses verifikasi.</p></div>
        </div>
      </div>
      <section className="mt-8" aria-labelledby="affiliate-steps-heading">
        <h2 id="affiliate-steps-heading" className="text-base font-extrabold text-foreground sm:text-lg">Cara Kerja Affiliate</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {steps.map((step) => {
            const Icon = step.icon;
            return <article key={step.number} className="rounded-xl border border-border bg-card p-4 sm:p-5">
              <div className="flex items-center justify-between"><span className="grid h-8 w-8 place-items-center rounded-full bg-primary-soft text-xs font-extrabold text-primary">{step.number}</span><Icon className="h-5 w-5 text-primary" /></div>
              <h3 className="mt-4 text-sm font-bold text-foreground">{step.title}</h3><p className="mt-1 text-xs leading-relaxed text-muted-foreground">{step.description}</p>
            </article>;
          })}
        </div>
      </section>
      <div className="mt-5 flex items-start gap-2 rounded-lg bg-muted/40 p-3 text-xs leading-relaxed text-muted-foreground"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><p>Setelah mendaftar, tim kami akan memeriksa informasi dan dokumen Anda. Fitur komisi dan pencairan tersedia setelah akun disetujui.</p></div>
    </section>
  );
}

function ApplicationStatusPage({ status, applicant, documents, submittedAt, onApply, onEdit }: {
  status: Exclude<AffiliateStatus, "unregistered" | "approved">;
  applicant: AffiliateApplicant;
  documents: AffiliateDocuments;
  submittedAt: string;
  onApply: () => void;
  onEdit: () => void;
}) {
  const content = {
    pending: {
      title: "Pendaftaran Anda Sedang Ditinjau",
      description: "Pendaftaran affiliate Anda sedang ditinjau oleh tim kami. Kami akan mengirimkan pemberitahuan setelah proses verifikasi selesai.",
      icon: Clock3,
      iconClass: "bg-warning/15 text-warning",
      action: null,
    },
    rejected: {
      title: "Pendaftaran Belum Dapat Disetujui",
      description: "Tim kami belum dapat menyetujui pendaftaran affiliate ini. Anda dapat memperbarui dokumen lalu mengajukan ulang.",
      icon: CircleHelp,
      iconClass: "bg-destructive/10 text-destructive",
      action: "Ajukan Ulang",
    },
    revision: {
      title: "Perlu Perbaikan Data",
      description: "Ada informasi yang perlu dilengkapi sebelum verifikasi dapat dilanjutkan.",
      icon: Info,
      iconClass: "bg-accent-soft text-accent",
      action: "Perbaiki Data",
    },
  }[status];
  const Icon = content.icon;

  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4 sm:px-7">
        <div><Link to="/akun" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary"><ArrowLeft className="h-3.5 w-3.5" /> Kembali ke Akun Saya</Link><h1 className="mt-2 text-xl font-extrabold text-foreground">Affiliate</h1></div>
        <AffiliateStatusBadge status={status} />
      </div>
      <div className="space-y-5 p-5 sm:p-7">
        <div className={`flex items-start gap-4 rounded-xl p-4 sm:p-5 ${status === "pending" ? "bg-warning/10" : status === "rejected" ? "bg-destructive/5" : "bg-accent-soft/50"}`}>
          <div className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${content.iconClass}`}><Icon className="h-5 w-5" /></div>
          <div className="min-w-0"><h2 className="text-base font-extrabold text-foreground">{content.title}</h2><p className="mt-1 text-sm leading-relaxed text-muted-foreground">{content.description}</p></div>
        </div>
        {status === "rejected" ? <div className="rounded-lg border border-destructive/20 bg-destructive/5 p-4"><p className="text-xs font-bold text-destructive">Catatan verifikasi</p><p className="mt-1 text-sm text-foreground">Foto KTP belum terbaca dengan jelas. Silakan unggah foto yang lebih tajam dan pastikan seluruh informasi terlihat.</p></div> : null}
        {status === "revision" ? <div className="rounded-lg border border-accent/20 bg-accent-soft/40 p-4"><p className="text-xs font-bold text-accent">Catatan revisi dari tim verifikasi</p><p className="mt-1 text-sm text-foreground">Nomor NPWP pada dokumen kurang jelas. Mohon unggah kembali dokumen dengan resolusi yang lebih baik.</p></div> : null}
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="rounded-xl border border-border p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3"><h2 className="text-sm font-bold text-foreground">Informasi Pendaftaran</h2><span className="text-xs text-muted-foreground">{submittedAt}</span></div>
            <dl className="mt-3 divide-y divide-border">
              {(["Nama Lengkap", "Email", "No. Telp", "Alamat"] as const).map((label, index) => {
                const values = [applicant.name, applicant.email, applicant.phone, applicant.address];
                return <div key={label} className="grid gap-1 py-2.5 sm:grid-cols-[105px_1fr] sm:gap-3"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="break-words text-sm font-medium text-foreground">{values[index]}</dd></div>;
              })}
            </dl>
          </section>
          <section className="rounded-xl border border-border p-4 sm:p-5">
            <h2 className="text-sm font-bold text-foreground">Dokumen yang Dikirim</h2>
            {[{ label: "KTP", name: documents.ktp }, { label: "NPWP", name: documents.npwp }].map((document) => <div key={document.label} className="mt-3 flex min-w-0 items-center gap-3 rounded-lg bg-muted/30 p-3"><FileCheck2 className="h-5 w-5 shrink-0 text-primary" /><div className="min-w-0"><p className="text-[10px] font-bold uppercase text-muted-foreground">{document.label}</p><p className="truncate text-sm font-medium text-foreground">{document.name}</p></div></div>)}
            {status === "pending" ? <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-muted-foreground"><Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />Kami akan memberi kabar melalui email setelah verifikasi selesai. Anda belum dapat mengakses link produk, komisi, atau pencairan dana.</p> : null}
          </section>
        </div>
        {content.action ? <div className="flex flex-col-reverse justify-between gap-3 border-t border-border pt-5 sm:flex-row sm:items-center"><p className="text-xs text-muted-foreground">Setelah data diperbarui, pengajuan akan ditinjau kembali.</p><Button onClick={status === "revision" ? onEdit : onApply}>{content.action}<ArrowRight className="h-4 w-4" /></Button></div> : null}
        {status === "pending" ? <div className="flex items-start gap-2 rounded-lg bg-muted/40 p-3 text-xs text-muted-foreground"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />Data dan dokumen di halaman ini merupakan pratinjau lokal. Tidak ada informasi yang dikirim ke layanan lain.</div> : null}
      </div>
    </section>
  );
}

export function AffiliatePage() {
  const [status, setStatus] = useState<AffiliateStatus>("unregistered");
  const [applicant, setApplicant] = useState<AffiliateApplicant>(DEMO_APPLICANT);
  const [documents, setDocuments] = useState<AffiliateDocuments>(DEMO_DOCUMENTS);
  const [submittedAt, setSubmittedAt] = useState("18 Desember 2026");
  const [activeTab, setActiveTab] = useState<AffiliateTab>("profile");
  const [bankAccount, setBankAccount] = useState<AffiliateBankAccount | null>(null);
  const [registrationOpen, setRegistrationOpen] = useState(false);
  const [isProfileEdit, setIsProfileEdit] = useState(false);

  const openRegistration = (editing = false) => {
    setIsProfileEdit(editing);
    setRegistrationOpen(true);
  };

  const submitApplication = (nextApplicant: AffiliateApplicant, nextDocuments: AffiliateDocuments) => {
    setApplicant(nextApplicant);
    setDocuments(nextDocuments);
    setSubmittedAt(new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric" }).format(new Date()));
    setStatus((current) => current === "approved" && isProfileEdit ? "approved" : "pending");
  };

  return (
    <div className="space-y-4">
      <DemoStatusControl status={status} onChange={setStatus} />
      {status === "unregistered" ? <JoinLanding onApply={() => openRegistration(false)} /> : null}
      {status === "pending" || status === "rejected" || status === "revision" ? <ApplicationStatusPage
        status={status}
        applicant={applicant}
        documents={documents}
        submittedAt={submittedAt}
        onApply={() => openRegistration(false)}
        onEdit={() => openRegistration(true)}
      /> : null}
      {status === "approved" ? <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <AffiliateDashboardHeader applicant={applicant} activeTab={activeTab} onTabChange={setActiveTab} />
        <div id="affiliate-tab-panel" role="tabpanel" aria-labelledby={`affiliate-tab-${activeTab}`} className="p-4 sm:p-5">
          {activeTab === "profile" ? <AffiliateProfileTab
            applicant={applicant}
            documents={documents}
            registrationDate={submittedAt}
            onEditProfile={() => openRegistration(true)}
            bankAccount={bankAccount}
            onSaveBankAccount={setBankAccount}
          /> : null}
          {activeTab === "products" ? <AffiliateProductsTab /> : null}
          {activeTab === "commissions" ? <AffiliateCommissionsTab /> : null}
          {activeTab === "withdrawals" ? <AffiliateWithdrawalsTab bankAccount={bankAccount} onOpenProfile={() => setActiveTab("profile")} /> : null}
        </div>
      </section> : null}
      <AffiliateRegistrationDialog
        open={registrationOpen}
        onOpenChange={setRegistrationOpen}
        initialApplicant={applicant}
        existingDocuments={documents}
        isEditing={isProfileEdit}
        onSubmit={submitApplication}
      />
    </div>
  );
}