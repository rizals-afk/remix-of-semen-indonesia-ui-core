import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, Mail, Trash2 } from "lucide-react";
import { MainLayout } from "@/components/layout/MainLayout";

export const Route = createFileRoute("/delete-account")({
  head: () => ({
    meta: [
      { title: "Penghapusan Akun — BahanMaterial.com" },
      {
        name: "description",
        content:
          "Panduan penghapusan akun dan data pribadi pengguna aplikasi BahanMaterial.com sesuai kebijakan privasi.",
      },
      { property: "og:title", content: "Penghapusan Akun — BahanMaterial.com" },
      {
        property: "og:description",
        content:
          "Informasi dan panduan penghapusan akun beserta data pribadi yang terkait pada aplikasi BahanMaterial.",
      },
    ],
  }),
  component: DeleteAccountPage,
});

const STEPS = [
  "Buka aplikasi Bahan Material dan login menggunakan akun Anda.",
  "Masuk ke menu Profile.",
  "Pilih tombol Edit pada halaman Profile.",
  "Pilih menu Hapus Akun.",
  "Ikuti instruksi konfirmasi penghapusan akun yang ditampilkan aplikasi.",
];

const DELETED_DATA = [
  "Informasi profil pengguna.",
  "Informasi kontak yang terdaftar.",
  "Informasi akun dan autentikasi pengguna.",
  "Data pribadi lain yang tidak diwajibkan untuk disimpan berdasarkan ketentuan hukum.",
];

function DeleteAccountPage() {
  return (
    <MainLayout>
      {/* Hero */}
      <section className="border-b border-border bg-background">
        <div className="container mx-auto max-w-3xl px-4 py-16 text-center md:px-6">
          <div className="mx-auto mb-6 grid h-16 w-16 place-items-center rounded-full bg-accent/15">
            <Trash2 className="h-8 w-8 text-accent" />
          </div>
          <h1 className="text-4xl font-extrabold text-primary md:text-5xl">Penghapusan Akun</h1>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground md:text-lg">
            Kami menghargai privasi dan keamanan data Anda. Jika Anda tidak ingin menggunakan
            layanan Bahan Material lagi, Anda dapat mengajukan penghapusan akun beserta data
            pribadi yang terkait.
          </p>
        </div>
      </section>

      <div className="container mx-auto max-w-3xl space-y-14 px-4 py-16 md:px-6">
        {/* Cara menghapus akun */}
        <section>
          <h2 className="text-2xl font-bold text-foreground">Bagaimana Cara Menghapus Akun?</h2>
          <p className="mt-3 text-base leading-relaxed text-muted-foreground">
            Pengguna dapat menghapus akun secara langsung melalui aplikasi Bahan Material dengan
            mengikuti langkah-langkah berikut:
          </p>
          <ol className="mt-6 space-y-4">
            {STEPS.map((step, i) => (
              <li key={i} className="flex gap-4">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                  {i + 1}
                </span>
                <p className="pt-1 text-base leading-relaxed text-muted-foreground">{step}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Data yang dihapus */}
        <section>
          <h2 className="text-2xl font-bold text-foreground">Data Apa Saja yang Akan Dihapus?</h2>
          <p className="mt-3 text-base leading-relaxed text-muted-foreground">
            Data yang terkait dengan akun pengguna akan dihapus sesuai kebijakan penghapusan
            data, termasuk:
          </p>
          <ul className="mt-6 space-y-3">
            {DELETED_DATA.map((item) => (
              <li key={item} className="flex gap-3 text-base leading-relaxed text-muted-foreground">
                <CheckCircle2 className="mt-1 h-5 w-5 shrink-0 text-accent" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* Data yang tetap disimpan */}
        <section>
          <h2 className="text-2xl font-bold text-foreground">
            Apakah Ada Data yang Tetap Disimpan?
          </h2>
          <p className="mt-3 text-base leading-relaxed text-muted-foreground">
            Beberapa informasi tertentu, seperti catatan transaksi atau informasi yang
            diwajibkan untuk disimpan berdasarkan ketentuan hukum dan regulasi yang berlaku,
            mungkin tetap disimpan untuk jangka waktu tertentu. Data tersebut hanya disimpan
            selama diperlukan sesuai tujuan dan kewajiban yang berlaku.
          </p>
        </section>

        {/* Alternatif pengajuan */}
        <section className="rounded-lg border border-border bg-muted/40 p-6">
          <h2 className="flex items-center gap-2 text-xl font-bold text-foreground">
            <Mail className="h-5 w-5 text-accent" />
            Tidak Dapat Mengakses Aplikasi?
          </h2>
          <p className="mt-3 text-base leading-relaxed text-muted-foreground">
            Jika Anda tidak dapat login ke aplikasi Bahan Material, silakan hubungi tim customer
            service melalui email{" "}
            <a
              href="mailto:sales@bahanmaterial.com"
              className="font-medium text-primary underline underline-offset-2 hover:text-accent"
            >
              sales@bahanmaterial.com
            </a>{" "}
            untuk mendapatkan bantuan pengajuan penghapusan akun.
          </p>
        </section>

        {/* Tautan terkait */}
        <section className="border-t border-border pt-8 text-sm text-muted-foreground">
          <p>
            Untuk informasi lebih lanjut, silakan baca{" "}
            <Link to="/privasi" className="font-medium text-primary underline underline-offset-2 hover:text-accent">
              Kebijakan Privasi
            </Link>{" "}
            dan{" "}
            <Link to="/syarat" className="font-medium text-primary underline underline-offset-2 hover:text-accent">
              Syarat &amp; Ketentuan
            </Link>
            .
          </p>
        </section>
      </div>
    </MainLayout>
  );
}
