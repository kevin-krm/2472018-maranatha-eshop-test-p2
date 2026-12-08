# Tugas Praktikum

## a. Analisis Struktur Repository

### 1. Struktur direktori frontend
- Frontend berada di `apps/web` (aplikasi SvelteKit), dengan kode sumber utama di `apps/web/src`.
- `src/routes/`: halaman berbasis file-based routing SvelteKit, terdiri dari `/` (home), `/products`, `/products/[id]`, `/cart`, `/checkout`, `/order/[code]`, `/login`, `/register`, dan `/admin`, serta `+layout.svelte` dan `+error.svelte`.
  - Halaman dengan Server-Side Rendering (SSR) menggunakan `+page.server.ts`: `/` (home), `/products`, `/products/[id]`, dan `/order/[code]`.
  - Halaman yang berjalan di sisi client: `/cart`, `/checkout`, `/login`, `/register`, dan `/admin`.
- `src/lib/`: modul bersama di frontend:
  - `api.ts`: semua wrapper `fetch` ke API (termasuk grup `admin.*`).
  - `format.ts`: helper format mata uang (`formatIDR`).
  - `components/ProductCard.svelte`: komponen kartu produk.
  - `stores/cart.svelte.ts` dan `stores/member.svelte.ts`: state management keranjang (`localStorage`) dan sesi member menggunakan Svelte 5 runes.
- `src/hooks.server.ts`: server hook untuk reverse proxy `/api/*` ke backend (`API_INTERNAL_URL`) pada mode production.
- `src/app.html`, `src/app.css`, `src/app.d.ts`: template HTML utama, konfigurasi CSS Tailwind v4, dan deklarasi tipe SvelteKit.
- `static/`: aset statis publik seperti `robots.txt`.
- `e2e/`: suite E2E test Playwright (`storefront.spec.ts`, `cart.spec.ts`, `checkout.spec.ts`, `admin.spec.ts`, `member.spec.ts`, dan `helpers.ts`).
- File konfigurasi frontend: `vite.config.ts` (mengatur SvelteKit + `adapter-bun`, compiler runes, Tailwind, dan proxy `/api` saat dev — tanpa `svelte.config.js`), `playwright.config.ts`, `tsconfig.json`, `package.json`, `.npmrc` (`engine-strict=true`), dan `Dockerfile`.

### 2. Struktur direktori backend
- Backend berada di `apps/api` (REST API menggunakan Hono).
- `src/index.ts`: entry point server API. Memvalidasi `DATABASE_URL` dan env wajib, membuat connection pool, memanggil `buildApp()`, lalu menjalankan server Bun di port `8787` (`API_PORT`).
- `src/app.ts`: fungsi factory `buildApp()` yang merangkai seluruh route di bawah `/api`, endpoint `/health`, dan middleware `requireAdmin` untuk `/api/admin/*`.
- `src/routes/`: modul endpoint per domain, yaitu `products.ts`, `orders.ts`, `member-auth.ts`, `admin-auth.ts`, `admin-orders.ts`, dan `admin-products.ts`.
- `src/lib/`: utilitas dan logika pendukung:
  - `auth.ts`: autentikasi admin (HMAC token, perbandingan password `timingSafeEqual`, middleware & helper cookie).
  - `member-session.ts`: token dan resolusi cookie sesi member.
  - `order-code.ts`: generator kode order unik (`ORD-` + 8 karakter tanpa `I/O/0/1`).
  - `s3.ts`: pembuatan presigned POST upload ke S3/MinIO (whitelist `jpeg`/`png`/`webp`, batas 5 MB).
- `src/db/`: `schema.ts` (definisi tabel Drizzle), `client.ts` (connection pool `mysql2`), dan `migrate.ts` (menjalankan migrasi SQL).
- `src/env.ts`: membaca dan memvalidasi seluruh environment variable wajib.
- `src/seed.ts`: mengisi data awal (8 produk contoh dan akun member demo `demo@maranatha.dev`).
- `drizzle/`: folder berisi file migrasi SQL hasil generate `drizzle-kit`.
- `tests/`: test menggunakan `bun:test`, terdiri dari unit test tanpa DB/jaringan di `tests/unit/` (6 file, 33 test) dan integration test dengan MySQL nyata di `tests/*.test.ts` (7 file, 57 test) beserta helper `tests/setup.ts`.
- File konfigurasi backend: `drizzle.config.ts`, `tsconfig.json`, `package.json`, dan `Dockerfile`.

### 3. Struktur shared package
- Tersedia di `packages/shared` dengan nama package `shared`.
- Hanya berisi satu file sumber, yaitu `packages/shared/src/index.ts`, yang mendefinisikan schema validasi Zod (`productSchema`, `orderStatusSchema`, `orderItemSchema`, `paymentInfoSchema`, `orderSchema`, `adminOrderSchema`, `createOrderSchema`, `adminProductInputSchema`) serta tipe TypeScript hasil `z.infer`.
- Dipakai bersama oleh `apps/api` dan `apps/web` melalui dependency `"shared": "workspace:*"` sehingga kontrak data dan aturan validasi frontend dan backend selalu konsisten.
- Tidak memiliki proses build/dist; file `.ts` dikonsumsi langsung oleh Bun dan Vite.

### 4. Konfigurasi database
- Menggunakan **MySQL 8** yang dijalankan melalui Docker (`docker-compose.yml`):
  - service `mysql` untuk development & E2E di port `3306` (database `maranatha`);
  - service `mysql-test` untuk integration test di port `3308` (database `maranatha_test`).
- Koneksi diatur melalui environment variable `DATABASE_URL` (`mysql://user:pass@host:port/db`), sedangkan integration test memakai DSN `mysql://root:root@localhost:3308/maranatha_test` (`TEST_URL`) di `apps/api/tests/setup.ts`.
- Definisi tabel berada di `apps/api/src/db/schema.ts`: `products`, `members`, `orders`, dan `order_items`.
- `apps/api/drizzle.config.ts` mengatur `drizzle-kit` (dialect `mysql`, lokasi schema `./src/db/schema.ts`, output migrasi `./drizzle`).
- File migrasi SQL tersimpan di `apps/api/drizzle/`, connection pool dibuat di `apps/api/src/db/client.ts`, eksekusi migrasi di `apps/api/src/db/migrate.ts`, dan seeding data awal di `apps/api/src/seed.ts`.

### 5. File konfigurasi environment
- `.env.example` di root merupakan template konfigurasi environment yang disalin menjadi `.env` (file `.env` diabaikan oleh `.gitignore`).
- Variabel yang didefinisikan:
  - API & Database: `API_PORT`, `DATABASE_URL`, `DATABASE_URL_TEST`.
  - Admin Auth: `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET`.
  - Pembayaran: `SHIPPING_FLAT_FEE`, `BANK_NAME`, `BANK_ACCOUNT_NUMBER`, `BANK_ACCOUNT_HOLDER`.
  - Object Storage (S3/MinIO): `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_PUBLIC_BASE_URL`.
  - Web (SSR & proxy): `API_INTERNAL_URL`.
- `apps/api/src/env.ts` memvalidasi variabel wajib saat startup API dan melempar error `env <KEY> is required` jika ada yang belum diisi.
- `apps/web/playwright.config.ts` memuat `.env` root dengan fallback default dari `.env.example` saat menjalankan E2E.
- `tsconfig.base.json` di root menjadi konfigurasi TypeScript bersama (`strict: true`, `noUncheckedIndexedAccess: true`) yang di-extend oleh masing-masing workspace.

### 6. File konfigurasi Docker
- `docker-compose.yml` di root mengatur layanan container dengan pembagian profile:
  - **Default**: `mysql` (dev, `:3306`) dan `mysql-test` (test, `:3308`), lengkap dengan healthcheck `mysqladmin ping`.
  - **Profile `dev`**: `minio` (port `9000` API & `9001` console) dan `minio-init` (inisialisasi bucket `maranatha`).
  - **Profile `deploy`**: `api` (port `8788:8787`), `web` (port `3002:3000`), dan `migrate-seed` (menjalankan migrasi dan seed otomatis saat start).
- `apps/api/Dockerfile`: image produksi backend berbasis `oven/bun:1`.
- `apps/web/Dockerfile`: image produksi frontend berbasis `oven/bun:1` yang menjalankan `bun run build` (`adapter-bun`).
- Kedua Dockerfile menyalin `package.json` dan `bun.lock` lebih dulu lalu menjalankan `bun install --frozen-lockfile` sebelum menyalin source code agar layer cache Docker optimal.

### 7. File dokumentasi dan instruksi pengerjaan
- `README.md`: ringkasan proyek, badge status CI, langkah menjalankan lokal, akun demo, struktur proyek, dan panduan deploy Docker.
- `AGENTS.md`: panduan repository lengkap (perintah dev/test, arsitektur, lifecycle order, model auth, konvensi kode, dan QA).
- `TASK_FOR_YOU.md`: daftar instruksi tugas praktikum (unit test, integration test, E2E Playwright, CI/CD GitHub Actions, dokumentasi test).
- `docs/testing.md`: panduan lengkap testing (peta test, cara menjalankan, cara menulis test baru, konvensi penamaan, kontrak error, pemecahan masalah, dan konfigurasi CI).
- `docs/superpowers/specs/2026-12-02-toko-online-design.md` dan `docs/superpowers/plans/2026-12-02-toko-online.md`: dokumen spesifikasi desain dan rencana implementasi aplikasi.
- `apps/web/README.md`: dokumentasi bawaan template SvelteKit.
- `scripts/smoke.sh`: skrip smoke test berbasis `curl` + `python3` untuk alur checkout hingga approve admin.
- `.github/workflows/ci.yml`: konfigurasi GitHub Actions untuk CI/CD (`api`, `web`, `e2e`, dan `cd` ke GHCR).

---

## b. Analisis Teknologi yang Digunakan

### 1. Teknologi frontend
- **SvelteKit 3**: framework web full-stack untuk file-based routing, Server-Side Rendering (`+page.server.ts`), dan server hooks (`hooks.server.ts`) sebagai reverse proxy `/api/*`.
- **Svelte 5 (runes)**: library UI berbasis komponen dengan reaktivitas modern menggunakan `$state`, `$derived`, `$props`, dan `$effect`.
- **Vite 8**: development server (HMR dan proxy `/api` ke port `8787`) sekaligus bundler untuk build produksi.
- **Tailwind CSS v4** (`@tailwindcss/vite`): framework CSS utility-first untuk styling antarmuka.
- **TypeScript & `svelte-check`**: pengecekan tipe statis pada kode TypeScript dan komponen `.svelte` (`bun run --filter web check`).
- **`@sveltejs/adapter-bun`**: adapter untuk meng-compile aplikasi SvelteKit menjadi server produksi berbasis runtime Bun (`build/index.js`).
- **`localStorage`**: penyimpanan sisi browser untuk mempertahankan data keranjang belanja (`cart`).
- **Playwright (`@playwright/test`)**: framework E2E testing lintas halaman di browser Chromium nyata (termasuk verifikasi SSR dengan `javaScriptEnabled: false`).

### 2. Teknologi backend
- **Hono 4**: web framework yang ringan dan cepat untuk membangun REST API, routing modular, middleware auth, manajemen cookie, serta mendukung pengujian in-process via `app.request()`.
- **Zod 4**: library validasi schema input request menggunakan definisi bersama dari package `shared` (`400 VALIDATION` jika gagal).
- **AWS SDK v3** (`@aws-sdk/client-s3`, `@aws-sdk/s3-presigned-post`, `@aws-sdk/s3-request-presigner`): menghasilkan presigned POST URL agar browser dapat mengunggah gambar produk langsung ke S3/MinIO.
- **`crypto` (`createHmac`, `timingSafeEqual`)**: pembuatan dan verifikasi token sesi berbasis HMAC-SHA256 pada cookie `HttpOnly` untuk admin dan member.
- **`Bun.password`**: API bawaan Bun untuk hashing dan verifikasi password member secara aman.
- **`bun:test`**: test runner dan assertion library bawaan Bun untuk unit test dan integration test API.
- **TypeScript**: memberi tipe statis di seluruh kode API & test (`bun run typecheck` dengan `tsc --noEmit`), sementara eksekusi dijalankan langsung oleh Bun tanpa langkah kompilasi terpisah.

### 3. Database yang digunakan
- **MySQL 8**: sistem manajemen basis data relasional untuk menyimpan tabel `products`, `members`, `orders`, dan `order_items`.
- Dipisahkan menjadi dua instance container: `mysql` (`:3306`) untuk development/E2E dan `mysql-test` (`:3308`) untuk integration test agar data pengujian terisolasi.
- Menggunakan transaksi database dan row locking (`SELECT ... FOR UPDATE`) saat admin melakukan *approve* order agar pengurangan stok aman dari *race condition*.
- Nilai uang disimpan dalam satuan rupiah bertipe integer (`int unsigned`), bukan tipe floating-point.
- **MinIO / S3**: object storage pendukung (non-relasional) untuk menyimpan file gambar produk yang diunggah admin.

### 4. ORM atau library untuk mengakses database
- **Drizzle ORM (`drizzle-orm`)**: ORM TypeScript yang type-safe untuk mendefinisikan schema tabel (`schema.ts`), menyusun query, dan mengelola transaksi. Memetakan nama kolom `camelCase` di TypeScript ke `snake_case` di MySQL (misalnya `imageUrl` ↔ `image_url`).
- **Drizzle Kit (`drizzle-kit`)**: CLI untuk menghasilkan file migrasi SQL dari perubahan schema ke folder `apps/api/drizzle/`.
- **`mysql2` (`mysql2/promise`)**: driver MySQL untuk Node/Bun yang dipakai Drizzle di balik layar untuk membuat connection pool dan mengeksekusi query (termasuk query langsung pada integration test).

### 5. Runtime dan package manager
- **Bun (`engines.bun >= 1.1`)**: digunakan secara terpadu sebagai:
  - runtime JavaScript/TypeScript (mengeksekusi `.ts` langsung tanpa build step saat dev dan production API);
  - package manager tunggal (`bun install`, dengan satu lockfile `bun.lock`);
  - test runner (`bun test`) dan bundler (`bun build`).
- **Bun Workspaces (Monorepo)**: mengelola `apps/api`, `apps/web`, dan `packages/shared` dalam satu repository dan satu lockfile (`bun.lock`), dengan dukungan eksekusi paralel/terfilter (`bun run --filter '*' dev`, `bun run --filter web check`).
- Proyek mewajibkan penggunaan Bun saja (tidak menggunakan npm, yarn, atau pnpm; dipertegas oleh `apps/web/.npmrc`).

### 6. Docker dan fungsinya dalam proyek
- **Docker**: mengemas database, object storage, dan aplikasi ke dalam container agar lingkungan development, testing, dan deployment seragam di setiap mesin tanpa instalasi MySQL/MinIO secara manual.
- **Docker Compose (`docker-compose.yml`)**: orkestrasi multi-container dengan pemisahan profile:
  - Default: menjalankan `mysql` (`:3306`) dan `mysql-test` (`:3308`).
  - `dev`: menjalankan `minio` dan `minio-init` untuk kebutuhan upload gambar lokal.
  - `deploy`: menjalankan seluruh stack produksi (`mysql`, `migrate-seed`, `api`, dan `web`).
- **Dockerfile (`apps/api/Dockerfile`, `apps/web/Dockerfile`)**: membangun image produksi berbasis `oven/bun:1` (juga diotomasi oleh workflow CD GitHub Actions untuk di-push ke GHCR).
- **Volumes (`mysql_data`, `minio_data`)**: menjaga data database dan file object storage tetap persisten meskipun container di-restart.
- **Network (`maranatha-net`)**: jaringan internal container sehingga layanan seperti `api` dan `web` dapat berkomunikasi menggunakan nama service (`mysql`, `api`, `minio`).
