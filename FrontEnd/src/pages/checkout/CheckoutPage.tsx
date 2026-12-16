import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { ProductImage } from "@/components/product/ProductImage";
import { Button } from "@/components/ui/Button";
import { Steps } from "@/components/ui/Steps";
import { Modal } from "@/components/ui/Modal";
import { ModalAlamat } from "@/components/alamat/ModalAlamat";
import { useAsync } from "@/hooks/useAsync";
import { useToast } from "@/components/ui/Toast";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { api } from "@/lib/api";
import { bacaBeliSekarang, hapusBeliSekarang } from "@/lib/beliSekarang";
import { rupiah } from "@/lib/format";
import type { Alamat, BarisCheckout, Kurir, RingkasanCheckout } from "@/types/models";
import { cn } from "@/lib/cn";

const PILIHAN_KURIR: { nama: Kurir; estimasi: string }[] = [
  { nama: "J&T Reguler", estimasi: "Estimasi 3-5 hari" },
  { nama: "JNE Reguler", estimasi: "Estimasi 3-4 hari" },
];

export default function CheckoutPage({ langsung = false }: { langsung?: boolean }) {
  const { user } = useAuth();
  const { item, kosongkan, memuat } = useCart();
  const navigate = useNavigate();
  const { tampilkan } = useToast();
  const [itemLangsung] = useState(() => (langsung ? bacaBeliSekarang() : []));
  const itemAktif = langsung ? itemLangsung : item;

  const [kurir, setKurir] = useState<Kurir>("J&T Reguler");
  const [setuju, setSetuju] = useState(false);
  const [mengirim, setMengirim] = useState(false);
  const [dialogAlamat, setDialogAlamat] = useState(false);
  const [dialogTambah, setDialogTambah] = useState(false);
  const [alamatId, setAlamatId] = useState<number | null>(null);
  const [pesananDibuat, setPesananDibuat] = useState(false);

  const daftarAlamat = useAsync(() => api.get<Alamat[]>("/alamat").then((hasil) => hasil.data), []);

  /* Alamat & kode pos menentukan ongkir — dihitung server lewat /checkout/ringkasan. */
  const alamatTerpilih =
    daftarAlamat.data?.find((a) => a.id === alamatId) ??
    daftarAlamat.data?.find((a) => a.is_utama) ??
    null;
  const kodePos = alamatTerpilih?.kode_pos ?? "";
  const kota = alamatTerpilih?.kota ?? "";

  const barisCheckout: BarisCheckout[] = itemAktif.map((i) => ({
    produk_id: i.produk_id,
    varian_id: i.varian_id ?? null,
    varian_nama: i.varian ?? null,
    qty: i.qty,
    opsi: (i.opsi ?? []).map((o) => ({ produk_id: o.produk_id, qty: o.qty })),
  }));
  const kunciRingkasan = `${JSON.stringify(barisCheckout)}|${kurir}|${kota}|${kodePos}`;

  const ringkasan = useAsync(
    () =>
      Promise.all(
        PILIHAN_KURIR.map((k) =>
          api
            .post<RingkasanCheckout>("/checkout/ringkasan", {
                items: barisCheckout,
                kurir: k.nama,
                kota,
                kode_pos: kodePos,
            })
            .then((hasil) => [k.nama, hasil.data] as const),
        ),
      ).then((pasangan) => Object.fromEntries(pasangan) as Record<Kurir, RingkasanCheckout>),
    [kunciRingkasan],
  );

  if (memuat && !langsung) {
    return (
      <div className="container-page py-10 text-[13px] text-muted">Memuat keranjang…</div>
    );
  }

  /* Setelah pesanan dibuat keranjang memang kosong — jangan sampai penjaga ini
     mengalihkan ke /keranjang sebelum halaman pembayaran terbuka. */
  if (itemAktif.length === 0 && !pesananDibuat) {
    return <Navigate to={langsung ? "/katalog" : "/keranjang"} replace />;
  }

  const ringkasanAktif = ringkasan.data?.[kurir] ?? null;
  const subtotal = ringkasanAktif?.subtotal ?? itemAktif.reduce((n, i) => n + i.harga * i.qty, 0);
  const ongkir = ringkasanAktif?.ongkir ?? null;
  const total = ringkasanAktif?.total ?? subtotal;
  const alamat = alamatTerpilih
    ? `${alamatTerpilih.alamat_lengkap}, ${alamatTerpilih.kota} ${alamatTerpilih.kode_pos}`
    : (user?.alamat_utama ?? "");

  const buatPesanan = async () => {
    if (!setuju) return;
    setMengirim(true);
    try {
      const baris: BarisCheckout[] = itemAktif.map((i) => ({
        produk_id: i.produk_id,
        varian_id: i.varian_id ?? null,
        varian_nama: i.varian ?? null,
        qty: i.qty,
        opsi: (i.opsi ?? []).map((o) => ({ produk_id: o.produk_id, qty: o.qty })),
      }));
      const { data } = await api.post<{ kode: string; total: number }>("/checkout/pesanan", {
        items: baris,
        kurir,
        alamat_id: alamatTerpilih?.id ?? null,
        alamat,
        kota,
        kode_pos: kodePos,
        setuju_tnc: setuju,
        dari_keranjang: !langsung,
      });
      // Tandai selesai dulu, baru kosongkan keranjang, agar penjaga keranjang
      // kosong tidak menyalip navigasi ke halaman pembayaran.
      setPesananDibuat(true);
      navigate(`/bayar/${data.kode}`, { replace: true });
      if (langsung) hapusBeliSekarang();
      else void kosongkan();
    } catch (error: unknown) {
      tampilkan(error instanceof Error ? error.message : "Gagal membuat pesanan.", "galat");
    } finally {
      setMengirim(false);
    }
  };

  return (
    <section className="container-page py-6">
      <Link
        to="/keranjang"
        className="inline-flex items-center gap-1.5 text-[13px] text-muted transition-colors duration-[120ms] hover:text-accent"
      >
        <span aria-hidden="true">‹</span> Kembali
      </Link>

      <div className="mt-5">
        <Steps aktif={1} />
      </div>

      <div className="mt-6 grid gap-9 lg:grid-cols-[7fr_5fr] lg:items-start">
        <div className="flex flex-col gap-5">
          {/* Alamat */}
          <div className="rounded-2xl border border-border bg-surface p-5">
            <h2 className="font-display text-[17px] font-bold">Alamat pengiriman</h2>

            <div className="mt-4 rounded-xl border border-accent/50 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-[14px] font-bold text-text">
                      {alamatTerpilih?.nama_penerima ?? user?.nama}
                    </span>
                    {alamatTerpilih?.is_utama ?? !alamatTerpilih ? (
                      <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-semibold text-accent">
                        Alamat Utama
                      </span>
                    ) : null}
                  </p>
                  <p className="mt-1 text-[13px] text-muted">{alamatTerpilih?.no_hp ?? user?.no_hp}</p>
                  <p className="mt-0.5 text-[13px] text-muted">{alamat || "Alamat belum diisi."}</p>
                </div>
                <Link
                  to="/alamat"
                  className="shrink-0 text-[13px] font-medium text-accent hover:text-accent-soft"
                >
                  Ubah
                </Link>
              </div>
            </div>
            {alamatTerpilih &&
            (!alamatTerpilih.kota.trim() || !alamatTerpilih.kode_pos.trim()) ? (
              <p
                role="alert"
                className="mt-3 rounded-lg border border-danger/30 bg-danger/5 px-3 py-2 text-[12px] text-danger"
              >
                Lengkapi kota dan kode pos alamat di{" "}
                <Link to="/alamat" className="font-semibold underline">
                  Alamat Saya
                </Link>{" "}
                agar ongkos kirim dapat dihitung.
              </p>
            ) : null}

            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="outline" ukuran="sm" onClick={() => setDialogTambah(true)}>
                + Tambah alamat baru
              </Button>
              <button
                type="button"
                onClick={() => setDialogAlamat(true)}
                className="flex h-9 items-center justify-center rounded-full border-[1.5px] border-accent px-4 text-[13px] font-semibold text-accent transition-colors duration-[120ms] hover:bg-accent/10"
              >
                Pilih alamat lain
              </button>
            </div>
          </div>

          {/* Pengiriman */}
          <div className="rounded-2xl border border-border bg-surface p-5">
            <h2 className="font-display text-[17px] font-bold">Metode pengiriman</h2>

            <div className="mt-4 flex flex-col gap-2.5">
              {PILIHAN_KURIR.map(({ nama, estimasi }) => {
                const aktif = kurir === nama;
                return (
                  <label
                    key={nama}
                    className={cn(
                      "flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 transition-colors duration-[120ms]",
                      aktif ? "border-accent/60 bg-accent/[0.04]" : "border-border hover:border-accent/30",
                    )}
                  >
                    <input
                      type="radio"
                      name="kurir"
                      value={nama}
                      checked={aktif}
                      onChange={() => setKurir(nama)}
                      className="size-4 accent-accent"
                    />
                    <span className="flex-1">
                      <span className="block text-[13px] font-semibold text-text">{nama}</span>
                      <span className="block text-[11px] text-muted">{estimasi}</span>
                    </span>
                    <span className="text-[13px] font-semibold text-text">
                      {ringkasan.data?.[nama] ? rupiah(ringkasan.data[nama].ongkir) : "…"}
                    </span>
                  </label>
                );
              })}
            </div>

            <p className="mt-3 text-[11px] leading-relaxed text-muted">
              Ongkos kirim dihitung berdasarkan alamat dan kurir yang dipilih.
            </p>
            {ringkasan.error ? (
              <div
                role="alert"
                className="mt-3 rounded-lg border border-danger/30 bg-danger/5 px-3 py-3 text-[12px] text-danger"
              >
                <p>{ringkasan.error}</p>
                <Button
                  variant="secondary"
                  ukuran="sm"
                  className="mt-2"
                  onClick={() => ringkasan.reload()}
                >
                  Hitung ulang
                </Button>
              </div>
            ) : null}
          </div>

          {/* Pembayaran */}
          <div className="rounded-2xl border border-border bg-surface p-5">
            <h2 className="font-display text-[17px] font-bold">Pembayaran</h2>
            <div className="mt-4 flex items-center gap-3 rounded-xl border border-accent/60 bg-accent/[0.04] px-4 py-3">
              <input type="radio" name="bayar" checked readOnly className="size-4 accent-accent" />
              <span>
                <span className="block text-[13px] font-semibold text-text">QRIS</span>
                <span className="block text-[11px] text-muted">
                  Instruksi pembayaran muncul setelah pesanan dibuat
                </span>
              </span>
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 text-[13px] text-text">
            <input
              type="checkbox"
              checked={setuju}
              onChange={(e) => setSetuju(e.target.checked)}
              className="size-4 rounded-sm accent-accent"
            />
            Saya setuju dengan syarat &amp; ketentuan
          </label>
        </div>

        {/* Ringkasan */}
        <aside className="rounded-2xl border border-border bg-surface p-5">
          <h2 className="font-display text-[17px] font-bold">Ringkasan pesanan</h2>

          <div className="mt-4 flex flex-col gap-3">
            {itemAktif.map((i) => (
              <div key={i.kunci} className="flex items-center gap-3">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-surface-2 p-1">
                  <ProductImage src={i.foto} alt="" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12px] font-medium text-text">
                    {i.nama}
                    {i.varian ? ` · ${i.varian}` : ""}
                  </p>
                  <p className="text-[11px] text-muted">Jumlah: {i.qty}</p>
                  {(i.opsi ?? []).map((o) => (
                    <p key={o.produk_id} className="text-[11px] text-muted">
                      + {o.nama} ×{o.qty}
                    </p>
                  ))}
                </div>
                <span className="text-[12px] font-semibold text-text">{rupiah(i.harga * i.qty)}</span>
              </div>
            ))}
          </div>

          <dl className="mt-4 flex flex-col gap-2 border-t border-border-soft pt-4 text-[13px]">
            <div className="flex items-center justify-between">
              <dt className="text-muted">Subtotal</dt>
              <dd className="text-text">{rupiah(subtotal)}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-muted">Ongkos kirim</dt>
              <dd className="text-text">{ongkir === null ? "Menghitung…" : rupiah(ongkir)}</dd>
            </div>
            <div className="mt-1 flex items-center justify-between">
              <dt className="font-display text-[15px] font-bold text-text">Total tagihan</dt>
              <dd className="font-display text-[17px] font-extrabold text-accent">{rupiah(total)}</dd>
            </div>
          </dl>

          <Button
            className="mt-4 w-full"
            disabled={!setuju || mengirim || ongkir === null}
            onClick={buatPesanan}
            aria-describedby={!setuju ? "alasan-tnc" : undefined}
          >
            {mengirim ? "Membuat pesanan…" : "Buat pesanan"}
          </Button>

          {!setuju ? (
            <p id="alasan-tnc" className="mt-2 text-center text-[11px] text-muted">
              Centang syarat &amp; ketentuan untuk melanjutkan.
            </p>
          ) : null}
        </aside>
      </div>

      <Modal
        buka={dialogAlamat}
        judul="Pilih alamat"
        onTutup={() => setDialogAlamat(false)}
        aksi={
          <Button variant="secondary" onClick={() => setDialogAlamat(false)}>
            Tutup
          </Button>
        }
      >
        <div className="flex flex-col gap-2">
          {(daftarAlamat.data ?? []).map((a) => {
            const teks = `${a.alamat_lengkap}, ${a.kota} ${a.kode_pos}`;
            return (
              <label
                key={a.id}
                className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-surface-2 px-3 py-3"
              >
                <input
                  type="radio"
                  name="alamat-checkout"
                  checked={alamatTerpilih?.id === a.id}
                  onChange={() => setAlamatId(a.id)}
                  className="mt-1 size-4 accent-accent"
                />
                <span className="flex flex-col">
                  <span className="text-[14px] font-semibold text-text">
                    {a.nama_penerima}
                    {a.is_utama ? <span className="ml-2 text-[11px] font-medium text-ok">· Alamat Utama</span> : null}
                  </span>
                  <span className="text-[12.5px] text-muted">{teks}</span>
                </span>
              </label>
            );
          })}
        </div>
      </Modal>
      {dialogTambah ? (
        <ModalAlamat
          buka
          onTutup={() => setDialogTambah(false)}
          onSelesai={(baru) => {
            setDialogTambah(false);
            setAlamatId(baru.id);
            daftarAlamat.reload();
          }}
        />
      ) : null}
    </section>
  );
}
