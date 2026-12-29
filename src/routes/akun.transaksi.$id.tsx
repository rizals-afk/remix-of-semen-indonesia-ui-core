import { useState, useRef, useEffect } from "react";
import { createFileRoute, Link, useNavigate, useParams } from "@tanstack/react-router";
import {
  Hourglass, Wallet, Truck, CheckCircle2, XCircle, RotateCcw, Info, Loader2, Store, ShoppingCart,
} from "lucide-react";
import { OrderStatusStepper } from "@/components/account/OrderStatusStepper";
import { formatRupiah } from "@/lib/format";
import { fetchTrxById, cancelTrx, markTrxDone, generateSnapToken, type Trx } from "@/lib/api/trx";
import { createPayment } from "@/lib/api/payment";
import { toast } from "sonner";
import { loadMidtransSnap } from "@/lib/midtrans";
import { trackAddPaymentInfo, trackPurchase, type GA4Item } from "@/lib/gtm";
import alamatPengirimanIcon from "@/assets/transaksi/Alamat_Pengiriman.png";
import { CancelOrderDialog } from "@/components/account/CancelOrderDialog";
import { ConfirmReceivedDialog } from "@/components/account/ConfirmReceivedDialog";
import { ReviewDialog } from "@/components/account/ReviewDialog";
import { ReturnRequestDialog } from "@/components/account/ReturnRequestDialog";
import { useCart } from "@/store/cart";
import { useCheckout } from "@/store/checkout";
import { ADDRESSES, WAREHOUSES, type Address, type Warehouse } from "@/data/shopping";

export const Route = createFileRoute("/akun/transaksi/$id")({
  head: () => ({ meta: [{ title: "Detail Pesanan — BahanMaterial.com" }] }),
  component: OrderDetailPage,
});

interface BannerCopy {
  icon: typeof Hourglass;
  title: string;
  subtitle: string;
  tone: "primary" | "success" | "destructive" | "accent";
  invoice?: boolean;
}

function formatDate(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatTimestamp(dateString: string): string {
  const date = new Date(dateString);
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');
  return `${day}-${month}-${year} ${hours}:${minutes}:${seconds}`;
}

function bannerFor(trx: Trx): BannerCopy {
  const isReturType = trx.trx_type === "retur";

  switch (trx.status) {
    case "pending":
      return {
        icon: Hourglass,
        title: "Menunggu Verifikasi",
        subtitle: isReturType ? "Pengajuan pengembalian Anda sedang diproses oleh Admin." : "Pesanan anda sedang dalam proses peninjauan oleh tim admin pusat kami.",
        tone: "primary",
      };
    case "approve":
      return {
        icon: Wallet,
        title: isReturType ? "Pengembalian Diproses" : "Menunggu Pembayaran",
        subtitle: isReturType ? "Harap tunggu, proses pengembalian sedang dilakukan." : "Silahkan lakukan pembayaran untuk melanjutkan pesanan.",
        tone: "primary",
      };
    case "process":
      return {
        icon: Hourglass,
        title: "Pesanan Diproses",
        subtitle: "Gudang sedang menyiapkan pesanan anda untuk pengiriman.",
        tone: "primary",
      };
    case "delivery":
      return {
        icon: Truck,
        title: isReturType ? "Pengembalian Dikirim" : "Pesanan Dikirim",
        subtitle: isReturType ? "Permintaan retur Anda telah diproses dan akan segera dikirimkan." : "Pesanan sedang dalam perjalanan menuju lokasi Anda.",
        tone: "primary",
      };
    case "done":
      return {
        icon: CheckCircle2,
        title: isReturType ? "Pengembalian Selesai" : "Pesanan Selesai",
        subtitle: isReturType ? "Barang pengembalian telah diterima." : `Pesanan Diterima pada ${formatDate(trx.updated_at)}`,
        tone: "success",
        invoice: true,
      };
    case "cancel":
      return {
        icon: XCircle,
        title: "Pesanan Dibatalkan",
        subtitle: "Pesanan ini telah dibatalkan.",
        tone: "destructive",
      };
    case "retur":
      return {
        icon: RotateCcw,
        title: "Pesanan Dikembalikan",
        subtitle: "Pesanan ini sedang dalam proses pengembalian.",
        tone: "accent",
      };
    case "reject":
      return {
        icon: XCircle,
        title: "Pesanan Ditolak",
        subtitle: "Pesanan ini telah ditolak oleh admin.",
        tone: "destructive",
      };
  }
}

/** Map trx lines to GA4 items using the same discounted unit price shown on the page. */
function trxToGA4Items(trx: Trx): GA4Item[] {
  return trx.lines.map((line) => {
    const qty = typeof line.qty === 'string' ? parseFloat(line.qty) : line.qty;
    const price = typeof line.price === 'string' ? parseFloat(line.price) : line.price;
    const lineVoucher = trx.voucher_lines?.find(
      (vl) => vl.trx_line_id === line.id || vl.trx_line_id === line.trx_line_id
    );
    const unitDiscount = lineVoucher
      ? (typeof lineVoucher.amount === 'string' ? parseFloat(lineVoucher.amount) : lineVoucher.amount) / qty
      : 0;
    return {
      item_id: line.product?.sku || String(line.product_id),
      item_name: line.product?.name || "Produk",
      item_variant: line.product_variant?.variant_name,
      price: price - unitDiscount,
      quantity: qty,
    };
  });
}

function OrderDetailPage() {
  const params = useParams({ from: "/akun/transaksi/$id" });
  const id = params.id as string;
  const [currentTrx, setCurrentTrx] = useState<Trx | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const banner = currentTrx ? bannerFor(currentTrx) : null;
  const BannerIcon = banner?.icon || Hourglass;
  const toneText =
    banner?.tone === "success" ? "text-success"
    : banner?.tone === "destructive" ? "text-destructive"
    : banner?.tone === "accent" ? "text-accent"
    : "text-primary";
  const toneBg =
    banner?.tone === "success" ? "bg-success/10 border-success/30"
    : banner?.tone === "destructive" ? "bg-destructive/10 border-destructive/30"
    : banner?.tone === "accent" ? "bg-accent/10 border-accent/30"
    : "bg-primary-soft border-primary/20";

  // Always fetch on client side
  useEffect(() => {
    if (id) {
      const idNum = parseInt(id, 10);
      if (!isNaN(idNum)) {
        setIsLoading(true);
        fetchTrxById(idNum)
          .then(setCurrentTrx)
          .catch((error) => {
            console.error("Failed to fetch transaction:", error);
          })
          .finally(() => setIsLoading(false));
      } else {
        setIsLoading(false);
      }
    }
  }, [id]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-border bg-card p-10">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!currentTrx) {
    return (
      <div className="rounded-2xl border border-border bg-card p-10 text-center">
        <h2 className="text-lg font-bold text-foreground">Pesanan tidak ditemukan</h2>
        <p className="mt-2 text-sm text-muted-foreground">Periksa kembali ID pesanan anda.</p>
        <Link to="/akun/transaksi" className="mt-5 inline-block rounded-md bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground">
          Kembali ke Riwayat
        </Link>
      </div>
    );
  }

  // At this point, currentTrx and banner are guaranteed to be non-null
  const safeBanner = banner!;

  return (
    <div className="space-y-4">
      {/* Status banner */}
      <section className={`flex flex-wrap items-start justify-between gap-4 rounded-2xl border p-5 ${toneBg}`}>
        <div className="flex items-start gap-4">
          <span className={`grid h-12 w-12 place-items-center rounded-md bg-card ${toneText}`}>
            <BannerIcon className="h-6 w-6" />
          </span>
          <div>
            <p className={`text-base font-bold ${toneText}`}>{safeBanner.title}</p>
            <p className="mt-1 text-sm text-muted-foreground">{safeBanner.subtitle}</p>
          </div>
        </div>
        {currentTrx.status === "process" && currentTrx.shipping_method === "LOC" && currentTrx.est_date_picking ? (
          <div className="text-right text-sm">
            <p className="text-muted-foreground">Estimasi Pengambilan Pesanan</p>
            <p className="mt-0.5 font-bold text-foreground">{formatDate(currentTrx.est_date_picking)}</p>
          </div>
        ) : currentTrx.status === "process" && currentTrx.shipping_method === "FRC" && currentTrx.est_date_delivery ? (
          <div className="text-right text-sm">
            <p className="text-muted-foreground">Estimasi Tiba</p>
            <p className="mt-0.5 font-bold text-foreground">{formatDate(currentTrx.est_date_delivery)}</p>
          </div>
        ) : currentTrx.status === "delivery" && currentTrx.shipping_method === "LOC" && currentTrx.est_date_picking ? (
          <div className="text-right text-sm">
            <p className="text-muted-foreground">Estimasi Pengambilan Pesanan</p>
            <p className="mt-0.5 font-bold text-foreground">{formatDate(currentTrx.est_date_picking)}</p>
          </div>
        ) : currentTrx.status === "delivery" && currentTrx.shipping_method === "FRC" && currentTrx.est_date_delivery ? (
          <div className="text-right text-sm">
            <p className="text-muted-foreground">Estimasi Tiba</p>
            <p className="mt-0.5 font-bold text-foreground">{formatDate(currentTrx.est_date_delivery)}</p>
          </div>
        ) : currentTrx.status === "delivery" ? (
          <div className="text-right text-sm">
            <p className="text-muted-foreground">Estimasi Tiba</p>
            <p className="mt-0.5 font-bold text-foreground">Sedang dalam perjalanan</p>
          </div>
        ) : safeBanner.invoice ? (
          <div className="text-right text-sm">
            <p className="text-muted-foreground">No. Pesanan</p>
            <p className="mt-0.5 font-mono font-bold text-foreground">{currentTrx.code}</p>
          </div>
        ) : null}
      </section>

      {currentTrx.retur_trx_id != null && (
        <section className="rounded-2xl border border-accent/30 bg-accent/10 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-foreground">Nomor Retur</p>
              <Link
                to="/akun/transaksi/$id"
                params={{ id: currentTrx.retur_trx_id.toString() }}
                className="mt-1 inline-block font-mono text-lg font-extrabold text-primary underline decoration-primary/40 underline-offset-4 hover:text-primary/80 hover:decoration-primary"
              >
                {currentTrx.retur_trx?.code || currentTrx.retur_trx_id}
              </Link>
            </div>
          </div>
        </section>
      )}

      {currentTrx.status === "delivery" ? (
        <section className="flex items-start gap-3 rounded-2xl border border-primary/20 bg-primary-soft p-4">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
          <div className="text-sm">
            <p className="font-bold text-foreground">Informasi Penting</p>
            <p className="mt-0.5 text-muted-foreground">
              Pastikan terdapat tim bongkar di lokasi saat pesanan tiba untuk proses bongkar muat barang.
            </p>
          </div>
        </section>
      ) : null}

      {/* Address */}
      <section className="rounded-2xl border border-border bg-card p-5">
        <div className="flex items-start gap-4">
          <span className="grid h-16 w-16 place-items-center rounded-md bg-primary-soft">
            <img src={alamatPengirimanIcon} alt="Alamat Pengiriman" className="h-10 w-10" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-bold text-foreground">Alamat Pengiriman</p>
            {currentTrx.customer_location_name || currentTrx.customer_location_address ? (
              <>
                <p className="mt-1 text-sm font-semibold text-foreground">
                  {currentTrx.customer_location_name || "-"} {currentTrx.customer_location_phone ? <span className="text-muted-foreground">({currentTrx.customer_location_phone})</span> : null}
                </p>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {currentTrx.customer_location_address || "-"}{currentTrx.customer_location_city ? `, ${currentTrx.customer_location_city}` : ""}{currentTrx.customer_location_postal_code ? ` ${currentTrx.customer_location_postal_code}` : ""}
                </p>
              </>
            ) : (
              <p className="mt-1 text-sm text-muted-foreground">Alamat tidak tersedia</p>
            )}
          </div>
        </div>
      </section>

      {/* Warehouse/Branch Info */}
      {currentTrx.branch && (
        <section className="rounded-2xl border border-border bg-card p-5">
          <div className="flex items-start gap-4">
            <span className="grid h-16 w-16 place-items-center rounded-md bg-primary-soft">
              <Store className="h-10 w-10 text-primary" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-foreground">Gudang / Cabang</p>
              <p className="mt-1 text-sm font-semibold text-foreground">{currentTrx.branch.name}</p>
              <a
                href={
                  currentTrx.branch.lat && currentTrx.branch.long
                    ? `https://www.google.com/maps/dir/?api=1&destination=${currentTrx.branch.lat},${currentTrx.branch.long}`
                    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(currentTrx.branch.name)}`
                }
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex items-center gap-1 text-sm text-primary hover:underline"
              >
                Lihat di Google Maps
              </a>
            </div>
          </div>
        </section>
      )}

      {/* Stepper */}
      <OrderStatusStepper
        isRetur={currentTrx.trx_type === "retur"}
        status={currentTrx.status === "pending" ? "menunggu-verifikasi" :
               currentTrx.status === "approve" ? "menunggu-pembayaran" :
               currentTrx.status === "process" ? "diproses" :
               currentTrx.status === "delivery" ? "dikirim" :
               currentTrx.status === "done" ? "selesai" :
               currentTrx.status === "reject" ? "dibatalkan" : "dibatalkan"}
        timestamps={{
          dibuat: formatTimestamp(currentTrx.created_at),
          verifikasi: currentTrx.verification_date ? formatTimestamp(currentTrx.verification_date) : undefined,
          pembayaran: ["process", "delivery", "done"].includes(currentTrx.status) ? formatTimestamp(currentTrx.created_at) : undefined,
          dikirim: currentTrx.est_date_delivery ? formatTimestamp(currentTrx.est_date_delivery) : undefined,
          selesai: currentTrx.date_done ? formatTimestamp(currentTrx.date_done) : undefined,
        }}
      />

      {/* Alasan Pengembalian - only for retur type */}
      {currentTrx.trx_type === "retur" && (currentTrx.retur_reason || currentTrx.retur_additional_reason) && (
        <section className="rounded-2xl border border-border bg-card p-5">
          <h3 className="text-base font-bold text-foreground">Alasan Pengembalian</h3>
          <dl className="mt-4 space-y-3 text-sm">
            {currentTrx.retur_reason && (
              <Row label="Alasan Utama" value={currentTrx.retur_reason} />
            )}
            {currentTrx.retur_additional_reason && (
              <Row label="Alasan Tambahan" value={currentTrx.retur_additional_reason} />
            )}
          </dl>
        </section>
      )}

      {/* Products */}
      <section className="rounded-2xl border border-border bg-card">
        <div className="flex items-center justify-between gap-3 px-5 pt-5">
          <p className="text-sm font-bold text-foreground">Produk Dipesan</p>
        </div>
        <ul className="px-5 py-4">
          {currentTrx.lines.map((line, idx) => {
            // Find voucher discount for this line
            const lineVoucher = currentTrx.voucher_lines?.find(
              (vl) => vl.trx_line_id === line.id || vl.trx_line_id === line.trx_line_id
            );
            const lineId = line.id || line.trx_line_id;
            const qty = typeof line.qty === 'string' ? parseFloat(line.qty) : line.qty;
            const price = typeof line.price === 'string' ? parseFloat(line.price) : line.price;

            // Calculate unit discount from total voucher amount
            const unitDiscount = lineVoucher ? (typeof lineVoucher.amount === 'string' ? parseFloat(lineVoucher.amount) : lineVoucher.amount) / qty : 0;
            const discountedPrice = price - unitDiscount;

            return (
              <li key={`${line.product_id}-${line.product_variant_id}-${idx}`} className="flex items-center gap-4 py-2">
                <div className="h-20 w-20 shrink-0 overflow-hidden rounded-md border border-border bg-muted">
                  <img
                    src={line.product_variant?.media?.[0]?.url || line.product?.photo || "/placeholder.png"}
                    alt={line.product?.name || "Produk"}
                    className="h-full w-full object-contain p-1"
                    loading="lazy"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-1 text-sm font-bold text-foreground">{line.product?.name || "Produk"}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{line.product_variant?.variant_name || ""}</p>
                  {unitDiscount > 0 ? (
                    <div className="mt-1">
                      <p className="text-xs text-muted-foreground line-through">{formatRupiah(price)}</p>
                      <p className="text-sm font-bold text-accent">{formatRupiah(discountedPrice)}</p>
                    </div>
                  ) : (
                    <p className="mt-1 text-sm font-bold text-foreground">{formatRupiah(price)}</p>
                  )}
                </div>
                <p className="text-right text-sm text-muted-foreground">x{qty.toLocaleString('id-ID')}</p>
              </li>
            );
          })}
        </ul>
        <div className="grid gap-2 border-t border-border px-5 py-3 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Total Pesanan:</span>
            <span className="font-bold text-accent">
              {formatRupiah(
                currentTrx.lines.reduce((sum, line) => {
                  const lineVoucher = currentTrx.voucher_lines?.find(
                    (vl) => vl.trx_line_id === line.id || vl.trx_line_id === line.trx_line_id
                  );
                  const qty = typeof line.qty === 'string' ? parseFloat(line.qty) : line.qty;
                  const price = typeof line.price === 'string' ? parseFloat(line.price) : line.price;
                  const unitDiscount = lineVoucher ? (typeof lineVoucher.amount === 'string' ? parseFloat(lineVoucher.amount) : lineVoucher.amount) / qty : 0;
                  const discountedPrice = price - unitDiscount;
                  return sum + (discountedPrice * qty);
                }, 0)
              )}
            </span>
          </div>
        </div>
      </section>

      {/* Metode Pengembalian Dana - only for retur type with retur_type=dana */}
      {currentTrx.trx_type === "retur" && currentTrx.retur_type === "dana" && (
        <section className="rounded-2xl border border-border bg-card p-5">
          <h3 className="text-base font-bold text-foreground">Rincian Pengembalian Dana</h3>
          <dl className="mt-4 space-y-3 text-sm">
            <Row label="No. Retur" value={currentTrx.code} />
            <SourceOrderRow trx={currentTrx} />
            <Row label="Metode Pengembalian Dana" value="Transfer" />
            <Row label="Jumlah Pengembalian Dana" value={formatRupiah(typeof currentTrx.total === 'string' ? parseFloat(currentTrx.total) : currentTrx.total)} />
          </dl>
        </section>
      )}

      {/* Rincian Pengembalian Barang - only for retur type with retur_type=barang */}
      {currentTrx.trx_type === "retur" && currentTrx.retur_type === "barang" && (
        <section className="rounded-2xl border border-border bg-card p-5">
          <h3 className="text-base font-bold text-foreground">Rincian Pengembalian Barang</h3>
          <dl className="mt-4 space-y-3 text-sm">
            <Row label="No. Retur" value={currentTrx.code} />
            <SourceOrderRow trx={currentTrx} />
            {currentTrx.shipping_method && (
              <Row label="Metode Pengiriman" value={currentTrx.shipping_method} />
            )}
            {currentTrx.est_date_delivery && (
              <Row label="Estimasi Tiba" value={formatDate(currentTrx.est_date_delivery)} />
            )}
          </dl>
        </section>
      )}

      {/* Rincian Pembayaran - hide for retur type */}
      {currentTrx.trx_type !== "retur" && (
        <section className="rounded-2xl border border-border bg-card p-5">
          <h3 className="text-base font-bold text-foreground">Rincian Pembayaran</h3>
          <dl className="mt-4 space-y-3 text-sm">
            <Row label="No. Pesanan" value={currentTrx.code} />
            <Row label="Tipe Transaksi" value={currentTrx.trx_type} />
            <Row label="Subtotal Pesanan" value={formatRupiah(typeof currentTrx.subtotal === 'string' ? parseFloat(currentTrx.subtotal) : currentTrx.subtotal)} />
            <Row label="Biaya Pengiriman" value={formatRupiah(typeof currentTrx.shipping_cost === 'string' ? parseFloat(currentTrx.shipping_cost) : currentTrx.shipping_cost)} />
            {currentTrx.voucher_lines && currentTrx.voucher_lines.length > 0 && (
              <Row
                label={`Voucher ${currentTrx.voucher_lines[0].voucher?.name || ""}`}
                value={`- ${formatRupiah(currentTrx.voucher_lines.reduce((sum, vl) => sum + (typeof vl.amount === 'string' ? parseFloat(vl.amount) : vl.amount), 0))}`}
                accent="success"
              />
            )}
            {currentTrx.payments && currentTrx.payments.length > 0 && (
              <>
                <Row label="Metode Pembayaran" value={currentTrx.payments[0].payment_method} />
                {currentTrx.payments[0].bank && <Row label="Bank" value={currentTrx.payments[0].bank} />}
                {currentTrx.payments[0].va_number && <Row label="Nomor VA" value={currentTrx.payments[0].va_number} />}
              </>
            )}
          </dl>
          <div className="mt-4 flex items-baseline justify-between border-t border-border pt-4">
            <span className="text-base font-bold text-foreground">Total Pembayaran</span>
            <span className="text-xl font-bold text-accent">{formatRupiah(typeof currentTrx.total === 'string' ? parseFloat(currentTrx.total) : currentTrx.total)}</span>
          </div>

          <DetailActions trx={currentTrx} onRefresh={async () => {
            const updatedTrx = await fetchTrxById(currentTrx.id);
            setCurrentTrx(updatedTrx);
          }} />
        </section>
      )}

      {/* DetailActions for retur type */}
      {currentTrx.trx_type === "retur" && (
        <DetailActions trx={currentTrx} onRefresh={async () => {
          const updatedTrx = await fetchTrxById(currentTrx.id);
          setCurrentTrx(updatedTrx);
        }} />
      )}
    </div>
  );
}

function DetailActions({ trx, onRefresh }: { trx: Trx; onRefresh: () => Promise<void> }) {
  const navigate = useNavigate();
  const { addItem, toggleSelect } = useCart();
  const { setAddress, setWarehouse, setMode, clearSelectedCartIds, setSelectedCartIds } = useCheckout();
  const [isCancelDialogOpen, setIsCancelDialogOpen] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [isSavingPayment, setIsSavingPayment] = useState(false);
  const [isMarkingDone, setIsMarkingDone] = useState(false);
  const [isReturnOpen, setIsReturnOpen] = useState(false);
  const [isConfirmDoneOpen, setIsConfirmDoneOpen] = useState(false);
  const [isReviewOpen, setIsReviewOpen] = useState(false);
  const [isBuyingAgain, setIsBuyingAgain] = useState(false);
  const paymentCreatedRef = useRef(false);
  const paymentInfoSentRef = useRef(false);

  const handleCancel = async (reason: string) => {
    if (!reason) {
      toast.error("Silakan pilih alasan pembatalan");
      return;
    }

    setIsCancelling(true);
    try {
      await cancelTrx(trx.id, reason);
      toast.success("Pesanan berhasil dibatalkan");
      setIsCancelDialogOpen(false);
      navigate({ to: "/akun/transaksi" });
    } catch (error) {
      console.error("Failed to cancel transaction:", error);
      toast.error("Gagal membatalkan pesanan");
    } finally {
      setIsCancelling(false);
    }
  };

  const handleMarkDone = async () => {
    setIsMarkingDone(true);
    try {
      await markTrxDone(trx.id);
      toast.success("Pesanan berhasil diselesaikan");
      await onRefresh();
    } catch (error) {
      console.error("Failed to mark transaction as done:", error);
      toast.error("Gagal menyelesaikan pesanan");
    } finally {
      setIsMarkingDone(false);
    }
  };

  const handleBuyAgain = async () => {
    setIsBuyingAgain(true);
    try {
      // Add all items from the previous order to the cart
      const addedIds: string[] = [];
      for (const [index, line] of trx.lines.entries()) {
        const qty = typeof line.qty === 'string' ? parseFloat(line.qty) : line.qty;
        const price = typeof line.price === 'string' ? parseFloat(line.price) : line.price;

        const cartItem = {
          id: `${line.product_id}-${line.product_variant_id}-${Date.now()}-${index}`,
          name: line.product?.name || "Produk",
          price: price,
          qty: qty,
          warehouse: trx.branch?.name || "Gudang Utama",
          image: line.product_variant?.media?.[0]?.url || line.product?.photo || "",
          weightKg: parseFloat(line.product_variant?.weight || "0") || 0,
          division: line.product_variant?.division,
          unit: "Sak",
          variant: line.product_variant?.variant_name,
          variant_id: line.product_variant_id,
          branch_id: trx.branch_id,
          product_id: line.product_id,
          branch_latitude: trx.branch?.lat,
          branch_longitude: trx.branch?.long,
          stock: 0, // Will be fetched from API
        };

        addedIds.push(cartItem.id);
        await addItem(
          cartItem,
          line.product_id,
          line.product_variant_id,
          trx.branch_id
        );
      }

      // Select the newly added items so checkout shows them
      addedIds.forEach((id) => toggleSelect(id));

      // Set checkout preferences based on previous order
      if (trx.customer_location_name && trx.customer_location_address) {
        const matchingAddress = ADDRESSES.find(
          (addr) => addr.label === trx.customer_location_name && addr.address === trx.customer_location_address
        );
        if (matchingAddress) {
          setAddress(matchingAddress);
        } else {
          // Create a custom address from the transaction
          const customAddress: Address = {
            id: trx.customer_location_id.toString(),
            label: trx.customer_location_name || "",
            recipient: trx.customer_location_name || "",
            phone: trx.customer_location_phone || "",
            address: trx.customer_location_address || "",
            city: trx.customer_location_city || "",
          };
          setAddress(customAddress);
        }
      }

      // Set warehouse based on branch
      if (trx.branch) {
        const matchingWarehouse = WAREHOUSES.find(
          (wh) => wh.name === trx.branch?.name
        );
        if (matchingWarehouse) {
          setWarehouse(matchingWarehouse);
        }
      }

      // Set fulfillment mode based on shipping method
      if (trx.shipping_method === "LOC") {
        setMode("diambil");
      } else {
        setMode("dikirim");
      }

      // Clear previous selections
      clearSelectedCartIds();

      toast.success("Produk ditambahkan ke keranjang");
      navigate({ to: "/checkout" });
    } catch (error) {
      console.error("Failed to buy again:", error);
      toast.error("Gagal menambahkan produk ke keranjang");
    } finally {
      setIsBuyingAgain(false);
    }
  };

  const handlePayment = async () => {
    console.log("handlePayment called");
    setIsProcessingPayment(true);
    paymentCreatedRef.current = false; // Reset payment created flag
    paymentInfoSentRef.current = false; // Reset GA4 payment-info flag
    try {
      // Generate Snap token first — its redirect_url reveals which
      // Midtrans environment (production vs sandbox) the backend used.
      console.log("Generating Snap token for trx_id:", trx.id);
      const response = await generateSnapToken(trx.id);
      console.log("Snap token generated:", response.token);
      console.log("Snap token response expiry_time:", response.expiry_time);

      const midtransEnv =
        response.redirect_url?.includes("app.sandbox.midtrans.com")
          ? "sandbox"
          : "production";

      // Load the matching Midtrans Snap SDK
      console.log(`Loading Midtrans Snap SDK (${midtransEnv})...`);
      await loadMidtransSnap(midtransEnv);
      console.log("Midtrans Snap SDK loaded");

      // Create the payment record as soon as the user initiates payment —
      // Snap callbacks only confirm the outcome, they don't create it.
      if (!paymentCreatedRef.current) {
        try {
          const paymentDate = new Date().toISOString().split('T')[0];
          await createPayment({
            trx_id: trx.id,
            customer_id: trx.customer_id || 0,
            payment_method: "midtrans",
            payment_date: paymentDate,
            total: trx.total.toString(),
            reference_id: trx.code,
            reference_type: "midtrans",
          });
          paymentCreatedRef.current = true;
          console.log("Payment record created");
        } catch (paymentError) {
          console.error("Failed to create payment record:", paymentError);
          toast.error("Gagal membuat data pembayaran. Silakan coba lagi.");
          setIsProcessingPayment(false);
          return;
        }
      }

      // Store expiry_time from token response for use in callbacks
      const expiryTime = response.expiry_time;

      // Reset loading state before opening Snap popup
      setIsProcessingPayment(false);

      // GA4 add_payment_info — fired from the Snap callbacks below, where the
      // customer has actually confirmed a payment method. The Snap result's
      // payment_type carries the real instrument (va/bank_transfer/qris/...);
      // falls back to "midtrans" when absent. Fired at most once per Snap
      // session so onPending→onSuccess can't double-fire.
      const fireAddPaymentInfo = (result: any) => {
        if (paymentInfoSentRef.current || trx.trx_type !== "order") return;
        paymentInfoSentRef.current = true;
        const items = trxToGA4Items(trx);
        trackAddPaymentInfo({
          value: items.reduce((s, i) => s + (i.price ?? 0) * (i.quantity ?? 1), 0),
          payment_type: result?.payment_type || "midtrans",
          items,
        });
      };

      console.log("Opening Snap popup...");
      // Open Snap popup
      (window as any).snap.pay(response.token, {
        onSuccess: async (result: any) => {
          console.log("Snap onSuccess:", result);
          toast.success("Pembayaran berhasil");
          fireAddPaymentInfo(result);

          // GA4 purchase — fires only on Snap-confirmed success, deduplicated
          // per transaction code (localStorage) so refreshes/revisits can't
          // re-trigger it. Pending payments (VA etc.) do NOT fire purchase.
          if (trx.trx_type === "order") {
            const items = trxToGA4Items(trx);
            // GA4 `value` = total item value EXCLUDING shipping and tax.
            // Computed from the same items array so value == Σ price×qty.
            const itemValue = items.reduce((s, i) => s + (i.price ?? 0) * (i.quantity ?? 1), 0);
            const coupon = trx.voucher_lines
              ?.map((vl) => vl.voucher?.code || vl.voucher?.name)
              .filter(Boolean)
              .join(",");
            trackPurchase({
              transaction_id: trx.code,
              value: itemValue,
              shipping: typeof trx.shipping_cost === 'string' ? parseFloat(trx.shipping_cost) : trx.shipping_cost,
              ...(coupon ? { coupon } : {}),
              items,
            });
          }

          await onRefresh();
        },
        onPending: async (result: any) => {
          console.log("Snap onPending:", result);
          toast.success("Pembayaran diproses");
          // Payment method confirmed but not yet settled — track
          // add_payment_info only; purchase waits for confirmed success.
          fireAddPaymentInfo(result);
          await onRefresh();
        },
        onError: (result: any) => {
          console.error("Snap onError:", result);
          toast.error("Pembayaran gagal. Silakan coba lagi.");
        },
        onClose: () => {
          console.log("Snap onClose triggered");
          // onClose is not creating payment since onPending/onSuccess already handles it
        },
      });
    } catch (error) {
      console.error("Failed to process payment:", error);
      toast.error("Gagal memproses pembayaran. Silakan coba lagi.");
      setIsProcessingPayment(false);
    }
  };

  const outline = (label: string, href?: string, onClick?: () => void, isDestructive?: boolean, disabled?: boolean) =>
    href ? (
      <a href={href} target="_blank" rel="noreferrer"
        className={`rounded-md border-2 px-5 py-2.5 text-sm font-bold hover:bg-opacity-5 ${isDestructive ? 'border-destructive text-destructive hover:bg-destructive/5' : 'border-primary text-primary hover:bg-primary/5'} ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}>
        {label}
      </a>
    ) : onClick ? (
      <button onClick={onClick} disabled={disabled} className={`rounded-md border-2 px-5 py-2.5 text-sm font-bold hover:bg-opacity-5 ${isDestructive ? 'border-destructive text-destructive hover:bg-destructive/5' : 'border-primary text-primary hover:bg-primary/5'} ${disabled ? 'opacity-50 cursor-not-allowed' : ''} flex items-center gap-2`}>
        {disabled && <Loader2 className="h-4 w-4 animate-spin" />}
        {label}
      </button>
    ) : (
      <button disabled={disabled} className={`rounded-md border-2 px-5 py-2.5 text-sm font-bold hover:bg-opacity-5 ${isDestructive ? 'border-destructive text-destructive hover:bg-destructive/5' : 'border-primary text-primary hover:bg-primary/5'} ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}>
        {label}
      </button>
    );
  const primary = (label: string, to?: string, onClick?: () => void, disabled?: boolean) =>
    to ? (
      <Link to={to as "/checkout/pembayaran"}
        className={`rounded-md bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground hover:bg-primary/90 ${disabled ? 'opacity-50 pointer-events-none' : ''}`}>
        {label}
      </Link>
    ) : onClick ? (
      <button onClick={onClick} disabled={disabled} className={`rounded-md bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2`}>
        {disabled && <Loader2 className="h-4 w-4 animate-spin" />}
        {label}
      </button>
    ) : (
      <button disabled={disabled} className={`rounded-md bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed`}>
        {label}
      </button>
    );

  const whatsapp = "https://wa.me/6281133331800";
  const canCancel = trx.status === "pending" || trx.status === "approve" || trx.status === "process";
  const isRefundReturn = trx.trx_type === "retur" && trx.retur_type === "dana";

  // Find lines that need review (trx_review is null)
  const linesNeedingReview = trx.lines?.filter(line => line.trx_review === null) || [];
  const hasItemsToReview = linesNeedingReview.length > 0;

  const [currentReviewIndex, setCurrentReviewIndex] = useState(0);
  const currentReviewLine = linesNeedingReview[currentReviewIndex];

  const firstLine = trx.lines?.[0];

  // Only set dialogProduct if there's a line to review
  // Reset index when linesNeedingReview changes (after refresh)
  useEffect(() => {
    setCurrentReviewIndex(0);
  }, [linesNeedingReview.length]);

  const dialogProduct = currentReviewLine ? {
    name: currentReviewLine.product?.name ?? "Produk",
    variant: currentReviewLine.product_variant?.variant_name,
    image: currentReviewLine.product_variant?.media?.[0]?.url ?? currentReviewLine.product?.photo,
    trxLineId: currentReviewLine.trx_line_id ?? currentReviewLine.id,
    productId: currentReviewLine.product_id,
    productVariantId: currentReviewLine.product_variant_id,
  } : null;

  const cancelDialog = (
    <CancelOrderDialog
      open={isCancelDialogOpen}
      onOpenChange={setIsCancelDialogOpen}
      onConfirm={handleCancel}
      isSubmitting={isCancelling}
      trigger={
        <button className="rounded-md border-2 border-destructive px-5 py-2.5 text-sm font-bold text-destructive hover:bg-destructive/5">
          Batalkan Pesanan
        </button>
      }
    />
  );

  let content: React.ReactNode = null;
  switch (trx.status) {
    case "pending":
      content = (
        <>
          {cancelDialog}
          {outline("Hubungi Penjual", whatsapp)}
        </>
      );
      break;
    case "approve":
      content = (
        <>
          {cancelDialog}
          {outline("Hubungi Penjual", whatsapp)}
          {(!trx.payments || !trx.payments.some((p) => p.status !== "draft")) && !isRefundReturn && !trx.is_pay_store && primary(
            isProcessingPayment ? "Memproses Pembayaran..." : isSavingPayment ? "Menyimpan pembayaran..." : "Bayar Sekarang",
            undefined,
            handlePayment,
            isProcessingPayment || isSavingPayment
          )}
        </>
      );
      break;
    case "process":
      content = (
        <>
          {cancelDialog}
          {outline("Hubungi Penjual", whatsapp)}
        </>
      );
      break;
    case "delivery":
      content = (
        <>
          {outline("Ajukan Pengembalian", undefined, () => setIsReturnOpen(true))}
          {primary("Pesanan Selesai", undefined, () => setIsConfirmDoneOpen(true), isMarkingDone)}
          <ReturnRequestDialog
            open={isReturnOpen}
            onOpenChange={setIsReturnOpen}
            warehouseName={firstLine?.product_variant?.division}
            branchName={trx.branch?.name || `Branch ${trx.branch_id}`}
            products={trx.lines.map(line => ({
              product_id: line.product_id,
              product_variant_id: line.product_variant_id,
              name: line.product?.name || "Produk",
              variant: line.product_variant?.variant_name,
              image: line.product_variant?.media?.[0]?.url || line.product?.photo,
              qty: typeof line.qty === 'string' ? parseFloat(line.qty) : line.qty,
              maxQty: typeof line.qty === 'string' ? parseFloat(line.qty) : line.qty,
            }))}
            address={{
              id: trx.customer_location_id,
              name: trx.customer_location?.name ?? trx.customer_location_name,
              phone: trx.customer_location?.phone ?? trx.customer_location_phone,
              address: trx.customer_location?.address ?? trx.customer_location_address,
              city: trx.customer_location_city,
              postalCode: trx.customer_location_postal_code,
              lat: trx.customer_location_lat,
              long: trx.customer_location_long,
            }}
            trxId={trx.id}
            onSubmit={async () => {
              await onRefresh();
            }}
          />
          <ConfirmReceivedDialog
            open={isConfirmDoneOpen}
            onOpenChange={setIsConfirmDoneOpen}
            isSubmitting={isMarkingDone}
            onConfirm={async () => {
              await handleMarkDone();
              setIsConfirmDoneOpen(false);
            }}
          />
        </>
      );
      break;
    case "done":
      content = (
        <>
          {outline("Beli Lagi", undefined, handleBuyAgain, false, isBuyingAgain)}
          {hasItemsToReview && primary("Nilai", undefined, () => setIsReviewOpen(true))}
          {dialogProduct && (
            <ReviewDialog
              open={isReviewOpen}
              onOpenChange={setIsReviewOpen}
              product={dialogProduct}
              onSubmit={async () => {
                await onRefresh();
                // Move to next item if there are more to review
                if (currentReviewIndex < linesNeedingReview.length - 1) {
                  setCurrentReviewIndex(currentReviewIndex + 1);
                  setIsReviewOpen(true);
                } else {
                  setIsReviewOpen(false);
                }
              }}
            />
          )}
        </>
      );
      break;
    case "cancel":
      content = (
        <>
          {outline("Rincian Pembatalan")}
        </>
      );
      break;
    case "retur":
      content = (
        <>
          {outline("Hubungi Penjual", whatsapp)}
        </>
      );
      break;
    case "reject":
      content = (
        <>
          {outline("Hubungi Penjual", whatsapp)}
        </>
      );
      break;
  }

  return (
    <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
      {content}
    </div>
  );
}

function SourceOrderRow({ trx }: { trx: Trx }) {
  if (trx.source_document_order_id == null) return null;
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-muted-foreground">No. Order</dt>
      <dd className="font-semibold">
        <Link
          to="/akun/transaksi/$id"
          params={{ id: trx.source_document_order_id.toString() }}
          className="font-mono text-primary underline decoration-primary/40 underline-offset-2 hover:text-primary/80 hover:decoration-primary"
        >
          {trx.source_trx?.code || trx.source_document_order_id}
        </Link>
      </dd>
    </div>
  );
}

function Row({ label, value, accent }: { label: string; value: string; accent?: "success" }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={`font-semibold ${accent === "success" ? "text-success" : "text-foreground"}`}>{value}</dd>
    </div>
  );
}
