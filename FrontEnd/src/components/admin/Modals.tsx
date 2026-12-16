import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { api, unggahFoto } from "@/lib/api";
import { rupiah } from "@/lib/format";
import { KATEGORI, type Kategori, type Paket, type Produk } from "@/types/models";

const PESAN_FOTO = "Foto harus berformat JPG/PNG maksimal 2 MB.";

function validasiFoto(file: File | null): string | null {
  if (!file) return null;
  const tipe = ["image/jpeg", "image/png"];
  if (!tipe.includes(file.type)) return PESAN_FOTO;
  if (file.size > 2 * 1024 * 1024) return PESAN_FOTO;
  return null;
}

function InputFoto({
  onPilih,
  galat,
}: {
  onPilih: (file: File | null) => void;
  galat: string | null;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor="foto-produk" className="text-[13px] font-semibold text-text">
        Foto produk (JPG atau PNG, maks. 2 MB)
      </label>
      <input
        id="foto-produk"
        type="file"
        accept="image/jpeg,image/png"
        onChange={(e) => onPilih(e.target.files?.[0] ?? null)}
        className="w-full rounded-xl border border-border bg-field px-3 py-2 text-[12px] text-muted file:mr-3 file:rounded-md file:border-0 file:bg-surface-2 file:px-3 file:py-1.5 file:text-[12px] file:text-text"
      />
      <p className={galat ? "text-xs text-danger" : "text-xs text-muted"}>
        {galat ?? "Format JPG/PNG, maks. 2 MB. Kosongkan bila tidak mengganti foto."}
      </p>
    </div>
  );
}

/* ---------------- Tambah / edit produk ---------------- */

export function ModalProduk({
  buka,
  produk,
  onTutup,
  onSelesai,
}: {
  buka: boolean;
  produk: Produk | null;
  onTutup: () => void;
  onSelesai: () => void;
}) {
  const { tampilkan } = useToast();
  const [nama, setNama] = useState(produk?.nama ?? "");
  const [kategori, setKategori] = useState<Kategori>(produk?.kategori ?? "Tembakau");
  const [ukuran, setUkuran] = useState(produk?.ukuran ?? "");
  const [harga, setHarga] = useState(produk ? String(produk.harga) : "");
  const [stok, setStok] = useState(produk ? String(produk.stok) : "0");
  const [status, setStatus] = useState(produk?.is_aktif === false ? "nonaktif" : "aktif");
  const [deskripsi, setDeskripsi] = useState(produk?.deskripsi ?? "");
  const [galat, setGalat] = useState<string | null>(null);
  const [galatFoto, setGalatFoto] = useState<string | null>(null);
  const [berkasFoto, setBerkasFoto] = useState<File | null>(null);
  const [berat, setBerat] = useState(produk?.berat_gram ? String(produk.berat_gram) : "500");
  const [mengirim, setMengirim] = useState(false);

  const simpan = async () => {
    setGalat(null);
    if (!nama.trim() || !ukuran.trim() || !harga.trim() || !berat.trim() || Number(berat) <= 0) {
      setGalat("Nama produk, ukuran, harga, dan berat wajib diisi.");
      return;
    }
    if (galatFoto) {
      setGalat(galatFoto);
      return;
    }
    setMengirim(true);
    try {
      const fotoUrl = berkasFoto ? await unggahFoto(berkasFoto) : null;
      const muatan = {
        nama: nama.trim(),
        kategori,
        ukuran: ukuran.trim(),
        harga: Number(harga),
        stok: Number(stok),
        status,
        deskripsi: deskripsi.trim(),
        berat_gram: Number(berat),
        ...(fotoUrl ? { foto: fotoUrl } : {}),
      };
      if (produk) await api.patch<Produk>(`/admin/produk/${produk.id}`, muatan);
      else await api.post<Produk>("/admin/produk", muatan);
      tampilkan(produk ? "Produk diperbarui." : "Produk ditambahkan.");
      onSelesai();
      onTutup();
    } catch (error: unknown) {
      setGalat(error instanceof Error ? error.message : "Gagal menyimpan produk.");
    } finally {
      setMengirim(false);
    }
  };

  return (
    <Modal
      buka={buka}
      judul={produk ? "Edit produk" : "Tambah produk"}
      onTutup={onTutup}
      aksi={
        <>
          <Button variant="secondary" onClick={onTutup}>
            Batal
          </Button>
          <Button onClick={simpan} disabled={mengirim}>
            {mengirim ? "Menyimpan…" : "Simpan"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Input label="Nama produk" wajib value={nama} onChange={(e) => setNama(e.target.value)} />

        <div className="flex flex-col gap-1.5">
          <label htmlFor="kategori-produk" className="text-[13px] font-semibold text-text">
            Kategori
          </label>
          <select
            id="kategori-produk"
            value={kategori}
            onChange={(e) => setKategori(e.target.value as Kategori)}
            className="h-11 rounded-xl border border-border bg-field px-3 text-[13px] text-text focus-visible:border-accent/60 focus-visible:outline-none"
          >
            {KATEGORI.filter((k) => k !== "Paket").map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
        </div>

        <Input label="Ukuran / berat" value={ukuran} onChange={(e) => setUkuran(e.target.value)} />
        <Input
          label="Berat (gram)"
          wajib
          inputMode="numeric"
          value={berat}
          onChange={(e) => setBerat(e.target.value)}
          hint="Dipakai untuk menghitung ongkos kirim."
        />
        <Input label="Harga (Rp)" inputMode="numeric" value={harga} onChange={(e) => setHarga(e.target.value)} />
        <Input label="Stok awal" inputMode="numeric" value={stok} onChange={(e) => setStok(e.target.value)} />

        <div className="flex flex-col gap-1.5">
          <label htmlFor="status-produk" className="text-[13px] font-semibold text-text">
            Status
          </label>
          <select
            id="status-produk"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="h-11 rounded-xl border border-border bg-field px-3 text-[13px] text-text focus-visible:border-accent/60 focus-visible:outline-none"
          >
            <option value="aktif">Aktif</option>
            <option value="nonaktif">Nonaktif</option>
          </select>
        </div>

        <Input label="Deskripsi" value={deskripsi} onChange={(e) => setDeskripsi(e.target.value)} />
        <InputFoto
          galat={galatFoto}
          onPilih={(file) => {
            const galatBaru = file ? validasiFoto(file) : null;
            setGalatFoto(galatBaru);
            setBerkasFoto(galatBaru ? null : file);
          }}
        />

        {galat ? (
          <p role="alert" className="rounded-lg border border-danger/30 bg-danger/5 px-3 py-2 text-[13px] text-danger">
            {galat}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

/* ---------------- Barang masuk ---------------- */

export function ModalBarangMasuk({
  buka,
  daftarProduk,
  produkIdAwal,
  onTutup,
  onSelesai,
}: {
  buka: boolean;
  daftarProduk: Produk[];
  produkIdAwal?: number;
  onTutup: () => void;
  onSelesai: () => void;
}) {
  const { tampilkan } = useToast();
  const [produkId, setProdukId] = useState(String(produkIdAwal ?? daftarProduk[0]?.id ?? ""));
  const [jumlah, setJumlah] = useState("1");
  const [tanggal, setTanggal] = useState(new Date().toISOString().slice(0, 10));
  const [pemasok, setPemasok] = useState("");
  const [galat, setGalat] = useState<string | null>(null);
  const [mengirim, setMengirim] = useState(false);

  const simpan = async () => {
    setGalat(null);
    if (Number(jumlah) <= 0 || !pemasok.trim() || !tanggal) {
      setGalat("Jumlah kuantitas barang masuk harus lebih dari 0 dan data wajib diisi");
      return;
    }
    setMengirim(true);
    try {
      await api.post<null>("/admin/barang-masuk", {
        produk_id: Number(produkId),
        qty: Number(jumlah),
        tanggal,
        pemasok: pemasok.trim(),
      });
      tampilkan("Barang masuk dicatat.");
      onSelesai();
      onTutup();
    } catch (error: unknown) {
      setGalat(error instanceof Error ? error.message : "Gagal menyimpan barang masuk.");
    } finally {
      setMengirim(false);
    }
  };

  return (
    <Modal
      buka={buka}
      judul="Barang masuk (restock)"
      onTutup={onTutup}
      aksi={
        <>
          <Button variant="secondary" onClick={onTutup}>
            Batal
          </Button>
          <Button onClick={simpan} disabled={mengirim}>
            {mengirim ? "Menyimpan…" : "Simpan Barang Masuk"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="produk-masuk" className="text-[13px] font-semibold text-text">
            Produk
          </label>
          <select
            id="produk-masuk"
            value={produkId}
            onChange={(e) => setProdukId(e.target.value)}
            className="h-11 rounded-xl border border-border bg-field px-3 text-[13px] text-text focus-visible:border-accent/60 focus-visible:outline-none"
          >
            {daftarProduk.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nama}
              </option>
            ))}
          </select>
        </div>

        <Input
          label="Jumlah barang masuk"
          inputMode="numeric"
          value={jumlah}
          onChange={(e) => setJumlah(e.target.value)}
        />
        <Input label="Tanggal masuk" type="date" value={tanggal} onChange={(e) => setTanggal(e.target.value)} />
        <Input label="Nama pemasok" wajib value={pemasok} onChange={(e) => setPemasok(e.target.value)} />

        {galat ? (
          <p role="alert" className="rounded-lg border border-danger/30 bg-danger/5 px-3 py-2 text-[13px] text-danger">
            {galat}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

/* ---------------- Buat paket ---------------- */

export function ModalBuatPaket({
  buka,
  daftarProduk,
  paket,
  onTutup,
  onSelesai,
}: {
  buka: boolean;
  daftarProduk: Produk[];
  paket?: Paket | null;
  onTutup: () => void;
  onSelesai: () => void;
}) {
  const { tampilkan } = useToast();
  const isiAwal: Record<number, number> = {};
  if (paket) {
    for (const item of paket.item) {
      const produk = daftarProduk.find((p) => p.nama === item.nama);
      if (produk) isiAwal[produk.id] = item.qty;
    }
  }
  const [nama, setNama] = useState(paket?.nama ?? "");
  const [deskripsi, setDeskripsi] = useState(paket?.deskripsi ?? "");
  const [isi, setIsi] = useState<Record<number, number>>(isiAwal);
  const [harga, setHarga] = useState(paket ? String(paket.harga_paket) : "");
  const [status, setStatus] = useState(paket?.aktif === false ? "nonaktif" : "aktif");
  const [diBeranda, setDiBeranda] = useState(paket?.tampil_beranda ?? false);
  const [galat, setGalat] = useState<string | null>(null);
  const [galatFoto, setGalatFoto] = useState<string | null>(null);
  const [berkasFoto, setBerkasFoto] = useState<File | null>(null);
  const [berat, setBerat] = useState(paket?.berat_gram ? String(paket.berat_gram) : "250");
  const [mengirim, setMengirim] = useState(false);

  const dipilih = Object.entries(isi).filter(([, qty]) => qty > 0);
  const hargaNormal = dipilih.reduce((total, [id, qty]) => {
    const produk = daftarProduk.find((p) => p.id === Number(id));
    return total + (produk?.harga ?? 0) * qty;
  }, 0);

  const simpan = async () => {
    setGalat(null);
    if (
      !nama.trim() ||
      dipilih.length === 0 ||
      !harga.trim() ||
      !berat.trim() ||
      Number(berat) <= 0
    ) {
      setGalat("Nama paket, isi paket, harga paket, dan berat wajib diisi.");
      return;
    }
    if (galatFoto) {
      setGalat(galatFoto);
      return;
    }
    setMengirim(true);
    try {
      const fotoUrl = berkasFoto ? await unggahFoto(berkasFoto) : null;
      const muatan = {
        nama: nama.trim(),
        deskripsi: deskripsi.trim(),
        harga_paket: Number(harga),
        status,
        tampil_beranda: diBeranda,
        berat_gram: Number(berat),
        ...(fotoUrl ? { foto: fotoUrl } : {}),
        item: dipilih.map(([id, qty]) => ({ produk_id: Number(id), qty })),
      };
      if (paket) await api.patch<Paket>(`/admin/paket/${paket.id}`, muatan);
      else await api.post<Paket>("/admin/paket", muatan);
      tampilkan(paket ? "Paket diperbarui." : "Paket dibuat.");
      onSelesai();
      onTutup();
    } catch (error: unknown) {
      setGalat(error instanceof Error ? error.message : "Gagal menyimpan paket.");
    } finally {
      setMengirim(false);
    }
  };

  return (
    <Modal
      buka={buka}
      judul={paket ? "Edit paket" : "Buat paket"}
      onTutup={onTutup}
      aksi={
        <>
          <Button variant="secondary" onClick={onTutup}>
            Batal
          </Button>
          <Button onClick={simpan} disabled={mengirim}>
            {mengirim ? "Menyimpan…" : "Simpan paket"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Input label="Nama paket" wajib value={nama} onChange={(e) => setNama(e.target.value)} />
        <Input label="Deskripsi" value={deskripsi} onChange={(e) => setDeskripsi(e.target.value)} />

        <div className="flex flex-col gap-2">
          <p className="text-[13px] font-semibold text-text">
            Isi paket <span className="text-accent">*</span>{" "}
            <span className="font-normal text-muted">(pilih produk apa saja beserta jumlahnya)</span>
          </p>
          <div className="max-h-[220px] overflow-y-auto rounded-xl border border-border bg-field p-3">
            <div className="flex flex-col gap-3">
              {daftarProduk.map((produk) => {
                const qty = isi[produk.id] ?? 0;
                return (
                  <div key={produk.id} className="flex flex-col gap-1.5">
                    <label className="flex cursor-pointer items-start gap-2 text-[13px] text-text">
                      <input
                        type="checkbox"
                        checked={qty > 0}
                        onChange={(e) =>
                          setIsi((lama) => ({ ...lama, [produk.id]: e.target.checked ? 1 : 0 }))
                        }
                        className="mt-0.5 size-4 rounded-sm accent-accent"
                      />
                      <span>
                        <span className="block font-semibold">{produk.nama}</span>
                        <span className="block text-[11px] text-muted">
                          {produk.kategori} · {rupiah(produk.harga)}
                        </span>
                      </span>
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={qty || 1}
                      disabled={qty === 0}
                      onChange={(e) => setIsi((lama) => ({ ...lama, [produk.id]: Number(e.target.value) }))}
                      aria-label={`Jumlah ${produk.nama}`}
                      className="h-8 w-[70px] rounded-lg border border-border bg-surface px-2 text-[12px] text-text disabled:opacity-40 focus-visible:border-accent/60 focus-visible:outline-none"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <Input label="Harga paket (Rp)" inputMode="numeric" value={harga} onChange={(e) => setHarga(e.target.value)} />
        <Input
          label="Berat paket (gram)"
          wajib
          inputMode="numeric"
          value={berat}
          onChange={(e) => setBerat(e.target.value)}
          hint="Dipakai untuk menghitung ongkos kirim."
        />
        <p className="text-[12px] text-muted">
          {dipilih.length} produk dipilih · Harga normal {rupiah(hargaNormal)}
        </p>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="status-paket" className="text-[13px] font-semibold text-text">
            Status
          </label>
          <select
            id="status-paket"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="h-11 rounded-xl border border-border bg-field px-3 text-[13px] text-text focus-visible:border-accent/60 focus-visible:outline-none"
          >
            <option value="aktif">Aktif</option>
            <option value="nonaktif">Nonaktif</option>
          </select>
        </div>

        <label className="flex cursor-pointer items-center gap-2.5 text-[13px] text-text">
          <input
            type="checkbox"
            checked={diBeranda}
            onChange={(e) => setDiBeranda(e.target.checked)}
            className="size-4 rounded-sm accent-accent"
          />
          Tampilkan di Rekomendasi Paket (beranda)
        </label>

        <InputFoto
          galat={galatFoto}
          onPilih={(file) => {
            const galatBaru = file ? validasiFoto(file) : null;
            setGalatFoto(galatBaru);
            setBerkasFoto(galatBaru ? null : file);
          }}
        />

        {galat ? (
          <p role="alert" className="rounded-lg border border-danger/30 bg-danger/5 px-3 py-2 text-[13px] text-danger">
            {galat}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}
