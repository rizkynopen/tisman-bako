# Data wilayah & kode pos

`wilayah_kodepos.json.gz` berisi 11.557 kombinasi unik provinsi, kota/kabupaten,
kecamatan, dan kode pos Indonesia.

Sumber data:

- <https://github.com/cahyadsn/wilayah> (`db/wilayah.sql`, data Kepmendagri
  No. 300.2.2-2138 Tahun 2025)
- <https://github.com/cahyadsn/wilayah_kodepos> (`db/wilayah_kodepos.sql`)

Keduanya berlisensi MIT. Data diolah dengan menggabungkan kode wilayah desa,
nama provinsi/kota/kecamatan, dan kode pos, lalu mengambil kombinasi unik.
Digunakan untuk autocomplete serta memastikan pengguna hanya bisa memilih
kombinasi kota dan kode pos yang nyata (tanpa memakai kuota RajaOngkir).
