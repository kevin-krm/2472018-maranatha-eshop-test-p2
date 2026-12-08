# Testing — Maranatha

Panduan menjalankan dan menulis test di repo ini. Semua perintah di dokumen ini sudah dicoba dan sesuai dengan kode saat ini.

Ringkasan:

| Jenis | Lokasi | Framework | Jumlah | Butuh |
|---|---|---|---|---|
| Unit | `apps/api/tests/unit/*.test.ts` | `bun:test` | 33 test | tidak butuh DB / jaringan |
| Integration | `apps/api/tests/*.test.ts` | `bun:test` | 57 test | MySQL test di port **3308** |
| E2E | `apps/web/e2e/*.spec.ts` | Playwright | 10 test | MySQL dev di port **3306** (sudah migrate + seed), API + web jalan |

Piramida test: unit paling cepat dan terisolasi, integration menguji endpoint API + database MySQL nyata, dan E2E menguji alur utama pengguna lewat browser.

---

## 1. Peta test

### Unit — `apps/api/tests/unit/`

| File | Yang diuji | Jumlah | DB? | Jaringan? |
|---|---|---|---|---|
| `order-code.test.ts` | `generateOrderCode()`: format `ORD-` + 8 karakter, tanpa `I/O/0/1`, variasi di 1.000 sampel | 1 | – | – |
| `auth.test.ts` | `adminToken` stabil/unik per secret; `adminPasswordMatches` benar/salah & aman terhadap length mismatch; guard `requireAdmin` + cookie admin di Hono in-memory | 6 | – | – |
| `member-session.test.ts` | `memberToken` konsisten; `memberIdFromCookie` → id benar / `null` (tanpa cookie, invalid, secret lain, di luar `1..10000`); `setMemberCookie` & `clearMemberCookie` | 6 | – | – |
| `s3.test.ts` | `createS3Presigner`: tolak non-gambar (`INVALID_CONTENT_TYPE`), key `products/<uuid>-<nama>`, `publicUrl`, policy 5 MB, URL MinIO vs AWS | 3 | – | – (presign ditandatangani lokal) |
| `env.test.ts` | `envFromProcess()`: env lengkap → objek `Env`, default env opsional, env wajib hilang/kosong → `env <KEY> is required` | 12 | – | – |
| `shared.test.ts` | `createOrderSchema` (package `shared`): payload valid, email invalid, `qty` 1–99, `shippingAddress` ≥ 10 karakter, strip field harga dari client | 5 | – | – |

### Integration — `apps/api/tests/`

| File | Yang diuji | Jumlah | DB? | Jaringan? |
|---|---|---|---|---|
| `db.test.ts` | schema + seed: 8 produk aktif, seed idempotent, `orders.code` unik, member demo (`demo@maranatha.dev`) | 4 | ✔ | – |
| `products.test.ts` | `GET /api/products` (hanya aktif), `GET /api/products/:id` (404 untuk tidak ada/nonaktif), `GET /health` | 5 | ✔ | – |
| `orders.test.ts` | `POST /api/orders`: total dihitung server, snapshot item, `PRODUCT_UNAVAILABLE`, `OUT_OF_STOCK`, `VALIDATION`, retry `ER_DUP_ENTRY` (1× → 201, 3× → 500), `memberId` member vs guest/cookie palsu, edge `qty` 99/100 & `productId` 0/-1, `GET /api/orders/:code` (tanpa PII, `createdAt` ISO & `paidAt` `null`) | 17 | ✔ | – |
| `admin-auth.test.ts` | login admin, cookie `HttpOnly` + `SameSite=Lax`, endpoint terlindungi, token secret lain, logout | 6 | ✔ | – |
| `admin-orders.test.ts` | approve (stok berkurang, `paidAt` terisi), approve ulang `INVALID_STATE`, stok kurang `OUT_OF_STOCK`, cancel, list + filter status, `createdAt`/`paidAt` ISO string | 9 | ✔ | – |
| `admin-products.test.ts` | CRUD produk admin, update tampil di endpoint publik, arsip hilang dari publik & tidak bisa dipesan, `PATCH` tanpa `isActive` tidak mengaktifkan ulang produk arsip, presign upload | 10 | ✔ | – (presign lokal) |
| `member-auth.test.ts` | register (auto-login + `EMAIL_TAKEN`), login, `me`, logout | 6 | ✔ | – |
| `setup.ts` | **bukan test** — helper `setupTestDb`, `getTestPool`, `resetToSeed`, `teardownTestDb` | – | | |

### E2E — `apps/web/e2e/`

| File | Skenario | Jumlah |
|---|---|---|
| `storefront.spec.ts` | home & `/products` menampilkan kartu produk dengan **JavaScript dimatikan** (`javaScriptEnabled: false`, membuktikan SSR) | 2 |
| `cart.spec.ts` | tambah ke cart → badge bertambah → qty tersimpan setelah reload (`localStorage`); ubah qty & hapus item di `/cart` | 2 |
| `checkout.spec.ts` | checkout → `/order/:code` → "Menunggu Pembayaran" + "Instruksi Pembayaran" | 1 |
| `admin.spec.ts` | login admin → Approve → halaman order menampilkan "Sudah Dibayar"; login admin password salah | 2 |
| `member.spec.ts` | register → logout → login → logout; password salah; email sudah dipakai | 3 |
| `helpers.ts` | **bukan test** — `productCards`, `open`, `addFirstProductToCart`, `checkout` | – |

---

## 2. Cara menjalankan

### Prasyarat (sekali)

```bash
bun install                              # dari root repo
docker compose up -d mysql-test          # MySQL test :3308 (untuk integration test)
```

### Unit + integration (API)

Jalankan **dari folder `apps/api`** (lihat [Pemecahan masalah](#6-pemecahan-masalah-umum) kenapa):

```bash
cd apps/api
bun test                                  # semua: unit + integration (90 test)
bun test ./tests/unit                     # unit saja — tidak butuh Docker/MySQL
bun test ./tests/orders.test.ts           # satu file integration
bun test -t "memberId"                    # hanya test yang namanya mengandung "memberId"
bun test --watch ./tests/unit             # jalan ulang otomatis saat file berubah
# integration saja (bash/zsh): bun test ./tests/*.test.ts
```

Tidak perlu migrate/seed manual untuk `mysql-test`: `setupTestDb()` di `apps/api/tests/setup.ts` menjalankan migrasi dan seed ke `maranatha_test` saat file test dimulai.

### Typecheck

```bash
bun run typecheck                         # tsc --noEmit untuk apps/api (termasuk file test)
bun run --filter web check                # svelte-check untuk apps/web
```

> Di Bun, flag `--filter` harus diletakkan **sebelum** nama script (`bun run --filter web check`), bukan setelahnya (`bun run check --filter web`).

### E2E (Playwright)

Prasyarat tambahan:

```bash
docker compose up -d mysql                # MySQL dev :3306
cp .env.example .env                      # sekali, jika belum punya .env di root
bun run db:migrate                        # sekali, membuat tabel di DB dev
bun run db:seed                           # sekali, isi 8 produk + member demo
cd apps/web
bunx playwright install chromium          # sekali per mesin, download browser
```

Menjalankan:

```bash
bun run --filter web test:e2e             # dari root repo (atau: cd apps/web && bunx playwright test)
cd apps/web
bunx playwright test e2e/cart.spec.ts     # satu file
bunx playwright test -g "approve"         # filter berdasarkan nama test
bunx playwright test --headed             # browser terlihat
bunx playwright test --ui                 # mode UI interaktif (debug)
bunx playwright test --reporter=html      # buat laporan HTML (lokal default-nya reporter "list")
bunx playwright show-report               # buka laporan HTML terakhir
```

`apps/web/playwright.config.ts` otomatis menyalakan API (`:8787`, cek `/health`) dan web (`:5173`) lewat `bun run dev` jika belum jalan; jika sudah jalan (`reuseExistingServer: !process.env.CI`), server yang hidup dipakai ulang. Config juga memuat `.env` di root dengan nilai default dari `.env.example`.

> ⚠️ E2E menulis ke **database dev** (:3306): membuat order, meng-approve (stok berkurang), dan mendaftarkan member `e2e-…@example.com`. Jika stok habis setelah banyak run, kosongkan tabel lalu seed ulang.

### Variabel environment yang relevan

| Variabel | Dipakai oleh | Catatan |
|---|---|---|
| — (hardcoded) | integration test | DSN `mysql://root:root@localhost:3308/maranatha_test` ditulis langsung di `apps/api/tests/setup.ts` (`TEST_URL`). |
| `DATABASE_URL_TEST` | **tidak dipakai** | Ada di `.env.example`, tapi tidak dibaca oleh kode mana pun. Mengubahnya tidak berpengaruh. |
| `DATABASE_URL` | E2E (API dev), migrate/seed | Default `mysql://root:root@localhost:3306/maranatha`. `setupTestDb()` menimpanya ke `TEST_URL` saat integration test berjalan. |
| `ADMIN_PASSWORD` | E2E (`admin.spec.ts`) | Dibaca test untuk login admin (default fallback `admin123` dari `.env.example`). |
| `CI` | Playwright | Jika di-set: retry 1×, tidak memakai ulang server yang ada, reporter `list` + `html`. |

Unit & integration test **tidak** membaca `.env`: setiap file test membuat objek `Env` literal sendiri.

---

## 3. Cara menulis test baru

### 3a. Unit test

Untuk fungsi murni di `apps/api/src/lib/`, `apps/api/src/env.ts`, atau schema di `packages/shared`. Aturan: **jangan** sentuh DB/jaringan, **jangan** impor `src/index.ts` (membutuhkan env saat import) atau `tests/setup.ts`.

```ts
// apps/api/tests/unit/<modul>.test.ts
import { describe, expect, test } from "bun:test";
import { generateOrderCode } from "../../src/lib/order-code";

describe("generateOrderCode", () => {
  test("format ORD- + 8 karakter", () => {
    expect(generateOrderCode()).toMatch(/^ORD-[A-Z2-9]{8}$/);
  });
});
```

- Butuh `Context` Hono (mis. helper yang membaca cookie)? Buat instance `new Hono()` kecil tanpa DB — lihat `apps/api/tests/unit/auth.test.ts` atau `member-session.test.ts`.
- Mengubah `process.env`? Simpan salinan di `beforeEach` dan kembalikan di `afterEach` — lihat `apps/api/tests/unit/env.test.ts`.

### 3b. Integration test (API + MySQL)

Pola wajib (jangan buat pola kedua): `buildApp({ pool, env })` + `app.request(...)` **in-process** — tidak ada server/port yang dinyalakan. Contoh berdasarkan `apps/api/tests/admin-auth.test.ts` dan `orders.test.ts`:

```ts
import { describe, test, expect, beforeAll, afterAll } from "bun:test";
import { setupTestDb, getTestPool, teardownTestDb, resetToSeed } from "./setup";
import { buildApp } from "../src/app";
import { adminToken, ADMIN_COOKIE } from "../src/lib/auth";
import { memberToken, MEMBER_COOKIE } from "../src/lib/member-session";
import type { Env } from "../src/env";

let pool: ReturnType<typeof getTestPool>;

beforeAll(async () => {
  await setupTestDb();   // migrate + seed ke maranatha_test, buat pool
  pool = getTestPool();
});

afterAll(async () => {
  await teardownTestDb(); // tutup pool
});

// env literal milik test — jangan baca process.env
const env: Env = {
  adminPassword: "secret-admin",
  adminSessionSecret: "test-secret",
  shippingFlatFee: 15000,
  bankName: "BCA",
  bankAccountNumber: "1234567890",
  bankAccountHolder: "PT Test",
  s3Bucket: "maranatha",
  s3Region: "us-east-1",
  s3PublicBaseUrl: "http://localhost:9000/maranatha",
  awsAccessKeyId: "test",
  awsSecretAccessKey: "test",
};

// login dipalsukan: buat cookie langsung, tanpa round-trip ke /login
const adminCookie = `${ADMIN_COOKIE}=${adminToken(env.adminSessionSecret)}`;

describe("admin auth", () => {
  test("wrong password -> 401 without cookie", async () => {
    const app = buildApp({ pool, env });
    const res = await app.request("/api/admin/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password: "wrong" }),
    });
    expect(res.status).toBe(401);
    const body = (await res.json()) as { error: string };
    expect(body.error).toBe("WRONG_PASSWORD"); // assert kode persis
    expect(res.headers.get("set-cookie")).toBeNull();
  });

  test("endpoint admin dengan cookie valid -> 200", async () => {
    const app = buildApp({ pool, env });
    const res = await app.request("/api/admin/orders", { headers: { cookie: adminCookie } });
    expect(res.status).toBe(200);
  });

  test("order member tersimpan dengan memberId", async () => {
    const demoId = await resetToSeed(); // isolasi: DB kembali ke kondisi seed, return id member demo
    const memberCookie = `${MEMBER_COOKIE}=${memberToken(env.adminSessionSecret, demoId)}`;
    // ... app.request("/api/orders", { method: "POST", headers: { cookie: memberCookie, ... }, body })
  });
});
```

Tips:

- **Isolasi data**: panggil `await resetToSeed()` di awal test yang bergantung pada jumlah/isi data (stok, jumlah produk, urutan order). Jangan dipanggil di setiap test jika tidak perlu — tiap panggilan menghapus & mengisi ulang semua tabel. Semua file test memakai **satu** database `maranatha_test`, jadi jangan berasumsi DB kosong atau urutan file tertentu.
- **Query langsung ke DB** untuk verifikasi dengan tipe `RowDataPacket` agar lolos `tsc --noEmit`:
  ```ts
  import type { RowDataPacket } from "mysql2/promise";
  const [[row]] = await pool.query<(RowDataPacket & { stock: number })[]>(
    "SELECT stock FROM products WHERE id = ?", [id]
  );
  ```
- **Upload/S3**: `buildApp` otomatis membuat presigner via `createS3Presigner(env)` jika `uploads` tidak dikirim; kirim `uploads` sendiri (`createS3Presigner(env)` atau objek mock `UploadPresigner`) bila ingin mengontrolnya.
- **Fungsi acak** (mis. `generateOrderCode`): pakai `spyOn(orderCode, "generateOrderCode").mockReturnValueOnce(...)` dan **selalu** panggil `spy.mockRestore()` di `finally` — lihat test retry di `apps/api/tests/orders.test.ts`.

### 3c. E2E (Playwright)

```ts
// apps/web/e2e/<fitur>.spec.ts
import { expect, test } from '@playwright/test';
import { addFirstProductToCart, checkout } from './helpers';

test('checkout menampilkan instruksi transfer', async ({ page }) => {
  await addFirstProductToCart(page, 1);
  await checkout(page);
  await expect(page.getByText('Menunggu Pembayaran')).toBeVisible();
});
```

Aturan:

- Interaksi seperti pengguna: klik, isi form, cek teks yang **terlihat**. Jangan assert isi DB/localStorage/state internal.
- Selector berdasarkan peran/label/teks: `getByRole`, `getByLabel`, `getByText`. Gunakan `data-testid` hanya jika tidak ada alternatif (contoh: `cart-badge`).
- Tunggu hidrasi client Svelte sebelum mengklik tombol interaktif (`open(page, url)` di `apps/web/e2e/helpers.ts` menunggu kontrol auth di `header` muncul setelah `$effect` berjalan).
- Gunakan data unik per run (mis. email `e2e-${Date.now()}@example.com`) karena DB dev tidak di-reset.
- Selalu pakai `expect(...).toBeVisible()` / `toHaveText()` (auto-wait), hindari `waitForTimeout`.

---

## 4. Konvensi penamaan & struktur

| Pola | Jenis | Contoh |
|---|---|---|
| `apps/api/tests/unit/<modul>.test.ts` | unit — satu file per modul sumber | `tests/unit/s3.test.ts` ↔ `src/lib/s3.ts` |
| `apps/api/tests/<route>.test.ts` | integration — satu file per modul route | `tests/orders.test.ts` ↔ `src/routes/orders.ts` |
| `apps/web/e2e/<fitur>.spec.ts` | E2E Playwright — satu file per alur pengguna | `e2e/checkout.spec.ts` |
| `tests/setup.ts`, `e2e/helpers.ts` | helper (bukan test) | — |

- `bun test` (dari `apps/api`) menjalankan file berakhiran `.test.ts`, `_test.ts`, `.spec.ts`, atau `_spec.ts`; file helper (`setup.ts`) tidak ikut dijalankan. Playwright hanya membaca folder `apps/web/e2e` (`testDir`).
- Nama test menjelaskan **kondisi → hasil**, contoh: `"qty 100 ditolak -> 400 VALIDATION"`, `"unknown code -> 404"`.
- Kelompokkan test endpoint dengan `describe("<METHOD> <path>", ...)`.

---

## 5. Kontrak error

Semua error API berbentuk persis:

```json
{ "error": "KODE" }
```

Satu-satunya tambahan: `OUT_OF_STOCK` saat membuat order menyertakan `items`. Di test, **assert kode persisnya** (`expect(await res.json()).toEqual({ error: "VALIDATION" })` atau `expect(body.error).toBe("...")`), bukan hanya status HTTP.

| Kode | Status | Kapan |
|---|---|---|
| `VALIDATION` | 400 | body tidak lolos schema zod (order, register/login member, produk admin, presign) |
| `PRODUCT_UNAVAILABLE` | 400 | `POST /api/orders` berisi produk yang tidak ada atau nonaktif |
| `INVALID_CONTENT_TYPE` | 400 | presign upload dengan content-type selain jpeg/png/webp |
| `UNAUTHORIZED` | 401 | endpoint `/api/admin/*` tanpa cookie admin valid; `/api/auth/me` tanpa sesi member |
| `WRONG_PASSWORD` | 401 | `POST /api/admin/login` password salah |
| `WRONG_CREDENTIALS` | 401 | `POST /api/auth/login` email/password member salah |
| `NOT_FOUND` | 404 | produk/order tidak ada (produk nonaktif di endpoint publik juga 404) |
| `EMAIL_TAKEN` | 409 | register dengan email yang sudah terdaftar |
| `OUT_OF_STOCK` | 409 | order: `{ "error": "OUT_OF_STOCK", "items": [{ "productId", "available" }] }`; approve: stok tidak cukup |
| `INVALID_STATE` | 409 | approve/cancel order yang bukan `pending` |
| `INTERNAL` | 500 | fallback jika loop retry kode order selesai tanpa hasil |

Catatan: jika kode order tabrakan 3× berturut-turut, `orders.ts` melempar ulang error sehingga Hono membalas **500 dengan teks** `Internal Server Error` (bukan JSON) — test retry memang meng-assert status `500`.

---

## 6. Pemecahan masalah umum

| Gejala | Penyebab | Solusi |
|---|---|---|
| `Error: Can't find meta/_journal.json file` | Test integration dijalankan dari root (`bun run test` / `bun test apps/api/tests`). `runMigrations()` mencari `./drizzle` relatif ke folder aktif. | Jalankan dari `apps/api`: `cd apps/api && bun test`. (Unit test saja aman dijalankan dari root.) |
| `ECONNREFUSED ...:3308` | Container `mysql-test` belum jalan atau Docker Desktop mati. | Buka Docker Desktop, jalankan `docker compose up -d mysql-test`, tunggu status `healthy` (`docker compose ps`). |
| `ER_ACCESS_DENIED_ERROR` | Port `3308` (atau `3306`) dipakai MySQL lain dengan password berbeda, atau volume lama memakai password lain. Integration test selalu memakai `root:root`. | Cek proses/container di port `3308`/`3306`; hentikan proses lokal yang bentrok, atau recreate container + volume. |
| `port is already allocated` / port conflict saat `docker compose up` | Port `3308` atau `3306` sudah dipakai MySQL lokal/proses lain. | Matikan proses yang memakai port tersebut. Port test **hardcoded** di `apps/api/tests/setup.ts`, sehingga mengganti port berarti mengubah `TEST_URL`. |
| Test lolos sendirian tapi gagal saat semua dijalankan (flaky) | Data sisa dari file test lain di DB yang sama (contoh: jumlah produk bukan 8). | Panggil `await resetToSeed()` di awal test yang bergantung pada data; jangan bergantung pada urutan file. |
| `bun test` gagal setelah test `spyOn` | Mock tidak dikembalikan. | Selalu panggil `spy.mockRestore()` di blok `finally`. |
| Playwright: `Executable doesn't exist ... chromium` | Browser Chromium belum di-download. | `cd apps/web && bunx playwright install chromium`. |
| Playwright: halaman produk kosong / `500` | MySQL dev (`:3306`) mati, atau tabel belum di-migrate/seed. | `docker compose up -d mysql`, lalu jalankan `bun run db:migrate && bun run db:seed`. |
| Playwright: klik "Tambah ke Cart" tidak berefek | Klik terjadi sebelum hidrasi Svelte selesai. | Tunggu hidrasi lewat kontrol auth di `header` atau pakai `open(page, url)` dari `e2e/helpers.ts`. |
| Playwright: login admin gagal | `ADMIN_PASSWORD` di `.env` berbeda dengan server yang sedang berjalan. | Restart `bun run dev` agar server memakai `.env` yang sama dengan test. |

Melihat trace test yang gagal di Playwright: `cd apps/web && bunx playwright show-trace test-results/<folder>/trace.zip` (trace disimpan otomatis saat retry pertama / kegagalan).

---

## 7. Test di CI

`.github/workflows/ci.yml` berjalan pada setiap `pull_request` dan `push` ke `main`:

- job `api`: `bun run typecheck` → `cd apps/api && bun test` (dengan service `mysql:8` di port `3308`)
- job `web`: `bun run --filter web check` (`svelte-check`)
- job `e2e`: service `mysql:8` di port `3306` → `cp .env.example .env`, `bun run db:migrate`, `bun run db:seed` → `bun run --filter web test:e2e`; jika gagal, meng-upload artifact `playwright-artifacts` (`apps/web/test-results` dan `apps/web/playwright-report`)
- job `cd` (hanya `push` ke `main`, setelah `api`, `web`, `e2e` lulus): build & push image Docker `api` dan `web` ke GHCR (tag `<sha>` dan `latest`)

Sebelum push, jalankan perintah yang sama secara lokal agar CI tidak gagal.
