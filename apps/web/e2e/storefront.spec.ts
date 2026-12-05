import { expect, test } from '@playwright/test';

// Pastikan konten produk dirender di server (SSR) tanpa bergantung JS client
test.use({ javaScriptEnabled: false });

test.describe('Storefront SSR', () => {
	test('halaman home menampilkan kartu produk dari SSR', async ({ page }) => {
		await page.goto('/');

		await expect(page.getByRole('heading', { name: 'Maranatha', level: 1 })).toBeVisible();
		await expect(page.getByRole('heading', { name: 'Produk Terbaru' })).toBeVisible();

		const cards = page.locator('a[href^="/products/"]');
		expect(await cards.count()).toBeGreaterThanOrEqual(4);

		const firstCard = cards.first();
		await expect(firstCard.locator('h3')).not.toBeEmpty();
		await expect(firstCard.locator('p')).toContainText('Rp');
	});

	test('halaman /products menampilkan daftar kartu produk dari SSR', async ({ page }) => {
		await page.goto('/products');

		await expect(page.getByRole('heading', { name: 'Semua Produk', level: 1 })).toBeVisible();

		const cards = page.locator('a[href^="/products/"]');
		expect(await cards.count()).toBeGreaterThanOrEqual(8);

		await expect(cards.first().locator('img')).toBeVisible();
		await expect(cards.first().locator('h3')).not.toBeEmpty();
		await expect(cards.first().locator('p')).toContainText('Rp');
	});
});
