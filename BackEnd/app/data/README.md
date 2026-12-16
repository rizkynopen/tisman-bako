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

## Sertifikat CA database

`prod-ca-2021.crt` adalah sertifikat **Supabase Root 2021 CA** yang dipakai
untuk memverifikasi koneksi TLS ke PostgreSQL Supabase saat `DB_SSL_VERIFY=1`.
Diunduh dari
<https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt>.
Ini sertifikat publik, bukan kunci rahasia.
