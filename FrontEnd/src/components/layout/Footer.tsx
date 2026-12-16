import { Link } from "react-router-dom";
import { Logo } from "@/components/layout/Logo";

const NAVIGASI = [
  { to: "/", label: "Beranda" },
  { to: "/katalog", label: "Katalog" },
  { to: "/pesanan", label: "Pesanan Saya" },
  { to: "/profil", label: "Profil" },
];

export function Footer() {
  return (
    <footer className="mt-16 bg-surface">
      <div className="container-page grid gap-8 py-13 sm:grid-cols-2 lg:grid-cols-[1.2fr_1fr_1fr_1fr]">
        <div className="flex flex-col gap-3">
          <Logo />
          <p className="max-w-[230px] text-[13px] leading-relaxed text-muted">
            Toko tembakau dan perlengkapan racik. Pilih, pesan, dan pantau pesananmu dalam satu tempat.
          </p>
        </div>

        <div className="flex flex-col gap-2.5">
          <h2 className="text-[13px] font-semibold text-text">Navigasi</h2>
          {NAVIGASI.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="w-fit text-[13px] text-muted transition-colors duration-[120ms] hover:text-accent"
            >
              {item.label}
            </Link>
          ))}
        </div>

        <div className="flex flex-col gap-2.5">
          <h2 className="text-[13px] font-semibold text-text">Informasi Toko</h2>
          <p className="flex items-center gap-2 text-[13px] text-muted">
            Toko Tisman Tasar, Jl. Sembilang No.184A, Kelurahan Lembah Sari, Rumbai Pesisir, Pekanbaru City, Riau 28261
          </p>
          <p className="flex items-center gap-2 text-[13px] text-muted">
            08.00 - 22.00 WIB, Senin - Minggu
          </p>
        </div>

        <div className="flex flex-col gap-2.5">
          <h2 className="text-[13px] font-semibold text-text">Kontak</h2>
          <p className="flex items-center gap-2 text-[13px] text-muted">
            WhatsApp: +62 896-7215-6947
          </p>
          <p className="flex items-center gap-2 text-[13px] text-muted">
            Instagram: @tismantobak
          </p>
        </div>
      </div>

      <div className="border-t border-border/60">
        <div className="container-page py-5">
          <p className="text-[11px] leading-relaxed text-muted/70">
            Prototype UI Tisman Bako. Produk, harga, stok, dan akun tersimpan di database. Pembayaran QRIS
            masih simulasi; email OTP, payment gateway, dan API ekspedisi belum terhubung.
          </p>
        </div>
      </div>
    </footer>
  );
}
