import { expect, test } from '@playwright/test';

test.describe('Checkout order', () => {
	test('checkout order -> redirect ke /order/:code -> status pending + instruksi transfer', async ({
		page
	}) => {
		await page.goto('/products');
		await page.locator('a[href^="/products/"]').first().click();
		await expect(page.getByRole('link', { name: 'Login' })).toBeVisible();

		const productName = (await page.locator('h1').textContent())?.trim() ?? '';
		await page.getByRole('button', { name: 'Tambah ke Cart' }).click();
		await expect(page.getByTestId('cart-badge')).toHaveText('1');

		await page.getByRole('link', { name: /Cart/ }).click();
		await page.getByRole('link', { name: 'Lanjut ke Checkout' }).click();
		await expect(page).toHaveURL('/checkout');

		await page.getByLabel('Nama').fill('Budi Santoso');
		await page.getByLabel('Email').fill('budi@example.com');
		await page.getByLabel('Telepon').fill('081234567890');
		await page.getByLabel('Alamat Pengiriman').fill('Jl. Surya Sumantri No. 65, Bandung');

		await page.getByRole('button', { name: 'Buat Pesanan' }).click();

		await expect(page).toHaveURL(/\/order\/ORD-[A-Z0-9]{8}$/);
		await expect(page.getByText('Menunggu Pembayaran')).toBeVisible();
		await expect(page.getByRole('heading', { name: 'Instruksi Pembayaran' })).toBeVisible();
		await expect(page.getByText(/Transfer/)).toBeVisible();
		await expect(page.getByText(/a\.n\./)).toBeVisible();
		await expect(page.getByText(productName)).toBeVisible();
		await expect(page.getByTestId('cart-badge')).not.toBeVisible();
	});
});
