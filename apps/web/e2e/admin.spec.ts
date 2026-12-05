import { expect, test } from '@playwright/test';

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? 'admin123';

test.describe('Admin approve order', () => {
	test('login admin -> approve order -> halaman order menampilkan Sudah Dibayar', async ({
		page
	}) => {
		// Buat order baru lewat alur UI checkout
		await page.goto('/products');
		await page.locator('a[href^="/products/"]').first().click();
		await expect(page.getByRole('link', { name: 'Login' })).toBeVisible();

		await page.getByRole('button', { name: 'Tambah ke Cart' }).click();
		await page.getByRole('link', { name: /Cart/ }).click();
		await page.getByRole('link', { name: 'Lanjut ke Checkout' }).click();

		await page.getByLabel('Nama').fill('Siti Aminah');
		await page.getByLabel('Email').fill('siti@example.com');
		await page.getByLabel('Telepon').fill('081298765432');
		await page.getByLabel('Alamat Pengiriman').fill('Jl. Dago Atas No. 12, Bandung');
		await page.getByRole('button', { name: 'Buat Pesanan' }).click();

		await expect(page).toHaveURL(/\/order\/(ORD-[A-Z0-9]{8})$/);
		const orderUrl = page.url();
		const code = orderUrl.split('/').pop()!;
		await expect(page.getByText('Menunggu Pembayaran')).toBeVisible();

		// Login admin & approve order tersebut
		await page.goto('/admin');
		await page.getByLabel('Password Admin').fill(ADMIN_PASSWORD);
		await page.getByRole('button', { name: 'Masuk' }).click();

		const orderRow = page.locator('div.p-4', { hasText: code });
		await expect(orderRow).toBeVisible();
		await orderRow.getByRole('button', { name: 'Approve' }).click();
		await expect(orderRow).not.toBeVisible();

		// Kembali ke halaman order: status berubah menjadi Sudah Dibayar
		await page.goto(orderUrl);
		await expect(page.getByText('Sudah Dibayar')).toBeVisible();
		await expect(page.getByText(/Pembayaran diterima/)).toBeVisible();
		await expect(page.getByRole('heading', { name: 'Instruksi Pembayaran' })).not.toBeVisible();
	});

	test('login admin dengan password salah menampilkan error', async ({ page }) => {
		await page.goto('/admin');
		await page.getByLabel('Password Admin').fill('password-salah');
		await page.getByRole('button', { name: 'Masuk' }).click();

		await expect(page.getByText('Password salah.')).toBeVisible();
	});
});
