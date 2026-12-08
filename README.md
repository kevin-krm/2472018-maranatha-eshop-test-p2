# Maranatha — Toko Online Sederhana

[![CI](https://github.com/kevin-krm/2472018-maranatha-eshop-test-p2/actions/workflows/ci.yml/badge.svg)](https://github.com/kevin-krm/2472018-maranatha-eshop-test-p2/actions/workflows/ci.yml)

Toko online contoh untuk belajar full-stack development:

- **Backend**: Hono (API) + MySQL via Drizzle ORM — port `8787`
- **Frontend**: SvelteKit — port `5173` (dev)
- **Pembayaran**: transfer bank **manual** — checkout → order menunggu (`pending`) → admin approve (`paid`) atau cancel

## Prasyarat

1. **[Bun](https://bun.sh)** ≥ 1.1 — runtime + package manager (menggantikan Node + npm)
   ```bash
   powershell -c "irm bun.sh/install.ps1|iex"
   ```
2. **Docker** — hanya untuk menjalankan MySQL. (Tidak perlu instal MySQL langsung.)

## Cara Menjalankan (5 langkah)

```bash
# 1. Nyalakan database MySQL di Docker
docker compose up -d mysql

# 2. Salin file environment
cp .env.example .env

# 3. Install semua dependensi
bun install

# 4. Buat tabel + isi data contoh
bun run db:migrate
bun run db:seed

# 5. Jalankan aplikasi
bun run dev
```

Buka **http://localhost:5173** di browser. Selesai!

> Kalau `bun run dev` dihentikan lalu dijalankan lagi, langkah 4 tidak perlu diulang.

## Akun untuk Mencoba

| Akun | Alamat | Password |
|---|---|---|
| Admin | http://localhost:5173/admin | `admin123` (dari `ADMIN_PASSWORD` di `.env`) |
| Pembeli demo | login di web | email `demo@maranatha.dev` / `demo1234` |

## Alur Belanja

1. Pilih produk → masukkan keranjang → checkout
2. Order dibuat dengan status **`pending`** + muncul instruksi transfer di halaman `/order/:kode`
3. Admin buka `/admin` → **approve** → status jadi `paid` (stok produk dikurangi)
   atau **cancel** → status jadi `cancelled`

> Catatan: total harga **selalu dihitung di server** — angka dari browser tidak dipercaya.

## Struktur Proyek

```
apps/api         API Hono: products, orders, auth admin & member, upload gambar (S3/MinIO)
apps/web         SvelteKit: storefront, cart (localStorage), halaman admin
packages/shared  Tipe & skema zod yang dipakai keduanya
scripts/smoke.sh Uji E2E cepat: buat order → admin approve → status paid
docs/            Spesifikasi desain & rencana implementasi
```

Panduan detail untuk kontributor ada di [AGENTS.md](AGENTS.md).
Daftar tugas latihan (testing & CI/CD) ada di [TASK_FOR_YOU.md](TASK_FOR_YOU.md).
Panduan lengkap (unit, integration, E2E Playwright, cara menulis test, kontrak error, pemecahan masalah) ada di [docs/testing.md](docs/testing.md).

## Menjalankan Test API

Test butuh database MySQL kedua (port `3308`), sudah disiapkan di docker-compose:

```bash
docker compose up -d mysql-test
cd apps/api; bun test
```

## Deploy dengan Docker (opsional)

```bash
docker compose --profile deploy build
docker compose --profile deploy up -d   # web di :3002, api di :8788
```

`migrate-seed` otomatis berjalan sekali saat start. Untuk fitur upload gambar:
`docker compose --profile dev up -d minio minio-init`

## CI/CD (GitHub Actions)
 
Workflow: [`.github/workflows/ci.yml`](.github/workflows/ci.yml), berjalan saat `push` ke `main` dan setiap pull request.
 
| Job | Isi |
|---|---|
| `api` | Berurutan: `bun run typecheck` (tsc) → unit test → integration test (MySQL service di :3308) |
| `web` | Pengecekan tipe dan error Svelte dengan `svelte-check` |
| `e2e` | MySQL service → `db:migrate` + `db:seed` → `bunx playwright test`; laporan & trace di-upload sebagai artifact jika gagal |
| `docker` | Hanya berjalan saat push ke `main` dan **setelah semua job di atas hijau**: build & push image `ghcr.io/<owner>/maranatha-api` dan `ghcr.io/<owner>/maranatha-web` (tag `latest` + SHA commit) |
 
> Pada pull request, hanya job `api`, `web`, dan `e2e` yang berjalan. Job `docker` dilewati.
 
### Deploy (manual, belum ada server)
 
Di server yang sudah terpasang Docker:
 
1. Clone repo.
2. Isi file `.env`.
3. Jalankan:
 
```bash
docker compose --profile deploy up -d --build
```
 
Hasilnya:
 
- Web berjalan di port `3002`
- API berjalan di port `8788`
- `migrate-seed` berjalan otomatis
 