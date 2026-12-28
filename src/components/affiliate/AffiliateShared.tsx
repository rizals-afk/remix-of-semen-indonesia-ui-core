import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { AffiliateStatus } from "@/lib/affiliate-demo";
import { STATUS_LABELS } from "@/lib/affiliate-demo";

const STATUS_STYLES: Record<AffiliateStatus, string> = {
  unregistered: "border-border bg-muted text-muted-foreground",
  pending: "border-warning/30 bg-warning/15 text-foreground",
  approved: "border-success/30 bg-success/10 text-success",
  rejected: "border-destructive/20 bg-destructive/10 text-destructive",
  revision: "border-accent/25 bg-accent-soft text-accent",
};

export function AffiliateStatusBadge({ status, label }: { status: AffiliateStatus; label?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${STATUS_STYLES[status]}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
      {label ?? STATUS_LABELS[status]}
    </span>
  );
}

export function AffiliatePanel({
  title,
  subtitle,
  action,
  children,
  className = "",
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`overflow-hidden rounded-xl border border-border bg-card shadow-sm ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border bg-muted/30 px-4 py-4 sm:px-5">
        <div>
          <h2 className="text-sm font-bold text-foreground">{title}</h2>
          {subtitle ? <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p> : null}
        </div>
        {action}
      </div>
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  );
}

export function AffiliatePagination({
  page,
  totalPages,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;
  return (
    <nav aria-label="Navigasi halaman" className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
      <p className="text-xs text-muted-foreground">Halaman {page} dari {totalPages}</p>
      <div className="flex items-center gap-1">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="inline-flex h-8 items-center gap-1 rounded-md border border-border px-2.5 text-xs font-medium text-foreground hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" /> Sebelumnya
        </button>
        {Array.from({ length: totalPages }, (_, index) => index + 1).map((pageNumber) => (
          <button
            key={pageNumber}
            type="button"
            aria-current={pageNumber === page ? "page" : undefined}
            onClick={() => onPageChange(pageNumber)}
            className={`h-8 min-w-8 rounded-md px-2 text-xs font-bold ${pageNumber === page ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"}`}
          >
            {pageNumber}
          </button>
        ))}
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="inline-flex h-8 items-center gap-1 rounded-md border border-border px-2.5 text-xs font-medium text-foreground hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
        >
          Berikutnya <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </nav>
  );
}

export function AffiliateEmptyState({ message }: { message: string }) {
  return <div className="rounded-lg border border-dashed border-border px-4 py-12 text-center text-sm text-muted-foreground">{message}</div>;
}