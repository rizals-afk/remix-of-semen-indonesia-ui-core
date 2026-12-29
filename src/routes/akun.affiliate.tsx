import { createFileRoute } from "@tanstack/react-router";
import { ComingSoon } from "@/components/common/ComingSoon";
// import { AffiliatePage } from "@/components/affiliate/AffiliatePage";

// Affiliate feature is disabled on main. Uncomment the block below on the
// feature branch to restore the full page.
//
// export const Route = createFileRoute("/akun/affiliate")({
//   head: () => ({
//     meta: [
//       { title: "Affiliate — BahanMaterial.com" },
//       { name: "description", content: "Daftar sebagai affiliator BahanMaterial dan kelola profil, link produk, komisi, serta pencairan dana." },
//       { property: "og:title", content: "Affiliate — BahanMaterial.com" },
//       { property: "og:description", content: "Program affiliate BahanMaterial untuk berbagi link produk dan memantau komisi." },
//       { property: "og:type", content: "website" },
//       { name: "twitter:card", content: "summary" },
//     ],
//   }),
//   component: AffiliatePage,
// });

export const Route = createFileRoute("/akun/affiliate")({
  component: () => <ComingSoon title="Affiliate" />,
});
