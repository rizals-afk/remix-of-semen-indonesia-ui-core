export type AffiliateStatus = "unregistered" | "pending" | "approved" | "rejected" | "revision";
export type AffiliateTab = "profile" | "products" | "commissions" | "withdrawals";

export interface AffiliateApplicant {
  name: string;
  email: string;
  phone: string;
  address: string;
}

export interface AffiliateDocuments {
  ktp: string;
  npwp: string;
}

export interface AffiliateBankAccount {
  bank: string;
  accountNumber: string;
  accountHolder: string;
}

export const DEMO_APPLICANT: AffiliateApplicant = {
  name: "Moch Shohibur Rida’",
  email: "mridak03@gmail.com",
  phone: "085182295670",
  address: "Benowo, Surabaya",
};

export const DEMO_DOCUMENTS: AffiliateDocuments = {
  ktp: "KTP_Moch_Shohibur.jpg",
  npwp: "NPWP_Moch_Shohibur.pdf",
};

export const STATUS_LABELS: Record<AffiliateStatus, string> = {
  unregistered: "Belum Terdaftar",
  pending: "Menunggu Verifikasi",
  approved: "Active",
  rejected: "Ditolak",
  revision: "Perlu Revisi",
};

export function formatAffiliateCurrency(value: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
}

export interface AffiliateProduct {
  id: string;
  category: string;
  name: string;
  sku: string;
  active: boolean;
  commissionRate: number;
  clicks: number;
  orders: number;
  commission: number;
  addedAt: string;
  slug: string;
  link?: string;
}

export const MOCK_AFFILIATE_PRODUCTS: AffiliateProduct[] = [
  { id: "p-1", category: "Atap Fiber", name: "Atap Fiber Pilar 180 cm", sku: "AFP-180-GREY", active: true, commissionRate: 0.1, clicks: 124, orders: 8, commission: 164000, addedAt: "2026-12-10", slug: "atap-fiber-pilar-180" },
  { id: "p-2", category: "Semen Zak", name: "Semen Gresik PCC Zak 40 kg", sku: "SG-PCC-40KG", active: true, commissionRate: 0.1, clicks: 238, orders: 14, commission: 428000, addedAt: "2026-12-08", slug: "semen-gresik-pcc-40-kg", link: "https://bahanmaterial.com/produk/285?sku=10054056&ref=Aff-Cd-1226-0001-Hibur" },
  { id: "p-3", category: "Semen Zak", name: "Semen Merdeka PCC Zak 40 kg", sku: "SM-PCC-40KG", active: true, commissionRate: 0.1, clicks: 96, orders: 5, commission: 152000, addedAt: "2026-12-07", slug: "semen-merdeka-pcc-40-kg", link: "https://bahanmaterial.com/produk/301?sku=10054062&ref=Aff-Cd-1226-0001-Hibur" },
  { id: "p-4", category: "Semen Zak", name: "Semen Kujang PCC Zak 40 kg", sku: "SK-PCC-40KG", active: true, commissionRate: 0.1, clicks: 79, orders: 4, commission: 119000, addedAt: "2026-12-06", slug: "semen-kujang-pcc-40-kg" },
  { id: "p-5", category: "Atap Fiber", name: "Atap Fiber Pilar 240 cm", sku: "AFP-240-BROWN", active: false, commissionRate: 0.1, clicks: 41, orders: 1, commission: 22000, addedAt: "2026-12-05", slug: "atap-fiber-pilar-240" },
  { id: "p-6", category: "Mortar", name: "Mortar Perekat Bata Ringan 40 kg", sku: "MPBR-40KG", active: true, commissionRate: 0.15, clicks: 146, orders: 9, commission: 198000, addedAt: "2026-12-04", slug: "mortar-perekat-bata-ringan-40-kg", link: "https://bahanmaterial.com/produk/344?sku=200154&ref=Aff-Cd-1226-0001-Hibur" },
  { id: "p-7", category: "Baja Ringan", name: "Baja Ringan Kanal C 0.75 mm", sku: "BRC-075-6M", active: true, commissionRate: 0.1, clicks: 63, orders: 3, commission: 97000, addedAt: "2026-12-03", slug: "baja-ringan-kanal-c-075" },
  { id: "p-8", category: "Sanitasi", name: "Closet Duduk Minimalis S-101", sku: "CD-S101-WHT", active: true, commissionRate: 0.1, clicks: 52, orders: 2, commission: 124000, addedAt: "2026-12-02", slug: "closet-duduk-minimalis-s-101" },
  { id: "p-9", category: "Bata Ringan", name: "Bata Ringan 10 cm per m³", sku: "BR-10CM-M3", active: false, commissionRate: 0.1, clicks: 28, orders: 0, commission: 0, addedAt: "2026-11-30", slug: "bata-ringan-10-cm" },
  { id: "p-10", category: "Mortar", name: "Mortar Plester 40 kg", sku: "MP-40KG", active: true, commissionRate: 0.15, clicks: 88, orders: 6, commission: 138000, addedAt: "2026-11-28", slug: "mortar-plester-40-kg" },
  { id: "p-11", category: "Atap", name: "Atap UPVC Single Layer 3 m", sku: "UPVC-SL-3M", active: true, commissionRate: 0.1, clicks: 37, orders: 2, commission: 65000, addedAt: "2026-11-25", slug: "atap-upvc-single-layer-3m" },
  { id: "p-12", category: "Semen Zak", name: "Semen Gresik Portland Komposit 50 kg", sku: "SG-PCC-50KG", active: true, commissionRate: 0.1, clicks: 109, orders: 7, commission: 246000, addedAt: "2026-11-21", slug: "semen-gresik-pcc-50-kg" },
];

export type CommissionStatus = "Valid" | "Tertahan" | "Batal";

export interface CommissionDetailLine {
  variant: string;
  basis: string;
  originalSubtotal: number;
  refund: number;
  rate: string;
  initial: number;
  adjustment: number;
  net: number;
}

export interface AffiliateCommission {
  orderId: string;
  customer: string;
  source: "Link Produk" | "Kode Referral";
  net: number;
  status: CommissionStatus;
  line: CommissionDetailLine;
}

export const MOCK_COMMISSIONS: AffiliateCommission[] = [
  { orderId: "ORD-DM-00001", customer: "Dwi Prasetyo", source: "Link Produk", net: 20000, status: "Valid", line: { variant: "Semen Gresik PCC Zak 40 kg", basis: "Rp2.000.000 × 1%", originalSubtotal: 2000000, refund: 0, rate: "1%", initial: 20000, adjustment: 0, net: 20000 } },
  { orderId: "ORD-DM-00002", customer: "Rina Kurniawati", source: "Kode Referral", net: 15000, status: "Tertahan", line: { variant: "Mortar Perekat 40 kg", basis: "Rp1.500.000 × 1%", originalSubtotal: 1500000, refund: 0, rate: "1%", initial: 15000, adjustment: 0, net: 15000 } },
  { orderId: "ORD-DM-00003", customer: "Budi Santoso", source: "Link Produk", net: 0, status: "Batal", line: { variant: "Atap Fiber Pilar 180 cm", basis: "Pesanan dibatalkan", originalSubtotal: 850000, refund: 850000, rate: "1%", initial: 8500, adjustment: -8500, net: 0 } },
  { orderId: "ORD-DM-00004", customer: "Ayu Lestari", source: "Link Produk", net: 30000, status: "Valid", line: { variant: "Semen Gresik PCC Zak 40 kg", basis: "Rp3.000.000 × 1%", originalSubtotal: 3400000, refund: 400000, rate: "1%", initial: 34000, adjustment: -4000, net: 30000 } },
  { orderId: "ORD-DM-00005", customer: "Fajar Hidayat", source: "Link Produk", net: 12000, status: "Tertahan", line: { variant: "Baja Ringan Kanal C 0.75 mm", basis: "Rp1.200.000 × 1%", originalSubtotal: 1200000, refund: 0, rate: "1%", initial: 12000, adjustment: 0, net: 12000 } },
  { orderId: "ORD-DM-00006", customer: "Siti Rahma", source: "Kode Referral", net: 24500, status: "Valid", line: { variant: "Closet Duduk Minimalis S-101", basis: "Rp2.450.000 × 1%", originalSubtotal: 2450000, refund: 0, rate: "1%", initial: 24500, adjustment: 0, net: 24500 } },
  { orderId: "ORD-DM-00007", customer: "Agus Setiawan", source: "Link Produk", net: 7800, status: "Valid", line: { variant: "Mortar Plester 40 kg", basis: "Rp780.000 × 1%", originalSubtotal: 780000, refund: 0, rate: "1%", initial: 7800, adjustment: 0, net: 7800 } },
  { orderId: "ORD-DM-00008", customer: "Nadia Putri", source: "Link Produk", net: 0, status: "Batal", line: { variant: "Semen Merdeka PCC Zak 40 kg", basis: "Pesanan dibatalkan", originalSubtotal: 1800000, refund: 1800000, rate: "1%", initial: 18000, adjustment: -18000, net: 0 } },
];

export type WithdrawalStatus = "Diproses" | "Selesai" | "Ditolak";

export interface AffiliateWithdrawal {
  id: string;
  date: string;
  amount: number;
  fee: number;
  tax: number;
  transferred: number;
  status: WithdrawalStatus;
  bank: string;
  accountNumber: string;
  accountHolder: string;
  transferDate?: string;
  rejectionReason?: string;
}

export const MOCK_WITHDRAWALS: AffiliateWithdrawal[] = [
  { id: "WD-0001", date: "16 Desember 2026", amount: 10000, fee: 2500, tax: 0, transferred: 7500, status: "Diproses", bank: "BNI", accountNumber: "•••• 4821", accountHolder: "Moch Shohibur Rida’" },
  { id: "WD-0002", date: "10 Desember 2026", amount: 25000, fee: 2500, tax: 500, transferred: 22000, status: "Selesai", bank: "BNI", accountNumber: "•••• 4821", accountHolder: "Moch Shohibur Rida’", transferDate: "10 Desember 2026" },
  { id: "WD-0003", date: "15 Desember 2026", amount: 15000, fee: 2500, tax: 0, transferred: 12500, status: "Ditolak", bank: "BCA", accountNumber: "•••• 2719", accountHolder: "Moch Shohibur Rida’", rejectionReason: "Nama pemilik rekening tidak sesuai dengan data affiliator." },
  { id: "WD-0004", date: "12 Desember 2026", amount: 10000, fee: 2500, tax: 0, transferred: 7500, status: "Diproses", bank: "BNI", accountNumber: "•••• 4821", accountHolder: "Moch Shohibur Rida’" },
  { id: "WD-0005", date: "15 Desember 2026", amount: 10000, fee: 2500, tax: 0, transferred: 7500, status: "Diproses", bank: "BNI", accountNumber: "•••• 4821", accountHolder: "Moch Shohibur Rida’" },
  { id: "WD-0006", date: "08 Desember 2026", amount: 50000, fee: 2500, tax: 1000, transferred: 46500, status: "Selesai", bank: "Mandiri", accountNumber: "•••• 5512", accountHolder: "Moch Shohibur Rida’", transferDate: "09 Desember 2026" },
];